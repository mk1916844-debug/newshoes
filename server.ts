import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function cleanEnvValue(raw: string | undefined, placeholders: string[]): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!trimmed || placeholders.includes(trimmed)) return null;
  return trimmed;
}

// Optional explicit portal override via ADMIN_PORTAL_USERNAME / ADMIN_PORTAL_PASSWORD
const CUSTOM_PORTAL_USERNAME = cleanEnvValue(process.env.ADMIN_PORTAL_USERNAME, ['MY_ADMIN_USERNAME']);
const CUSTOM_PORTAL_PASSWORD = cleanEnvValue(process.env.ADMIN_PORTAL_PASSWORD, [
  'CHANGE_ME_STRONG_PASSWORD',
  'MY_ADMIN_PASSWORD',
]);

const ADMIN_USERNAME = CUSTOM_PORTAL_USERNAME || 'newshoes2026';
const USING_CUSTOM_CREDENTIALS = Boolean(CUSTOM_PORTAL_PASSWORD);

// Server-side salted scrypt verifier for the store's configured admin portal credential
const PORTAL_SCRYPT_SALT = '39373e3fad01dd69ca2b5f6d130960dc';
const PORTAL_SCRYPT_HASH =
  'cd1a9820815ba853aa84f3ec0f8ebe11207c1cabd24fef813ae12d863c5faba544ca237c43f9c3328eda06df09a9b1b7f53682b75bfaa4dbf0ff5636307cde0a';

const SESSION_SECRET =
  cleanEnvValue(process.env.ADMIN_SESSION_SECRET, ['CHANGE_ME_RANDOM_HEX_SECRET']) ||
  crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Lightweight per-IP brute-force protection for admin login
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 15;
const failedLoginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedLoginAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedLoginAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedLoginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedLoginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPortalPassword(submittedPassword: string): boolean {
  if (CUSTOM_PORTAL_PASSWORD) {
    return safeCompare(submittedPassword, CUSTOM_PORTAL_PASSWORD);
  }
  const derived = crypto.scryptSync(submittedPassword, PORTAL_SCRYPT_SALT, 64);
  const expected = Buffer.from(PORTAL_SCRYPT_HASH, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function createSignedToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      u: username,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string | undefined): { valid: boolean; username?: string } {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false };
  }
  const [payload, sig] = token.split('.');
  if (!payload || !sig) {
    return { valid: false };
  }
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeCompare(sig, expectedSig)) {
    return { valid: false };
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u?: string;
      exp?: number;
    };
    if (!decoded.u || !decoded.exp || decoded.exp < Date.now()) {
      return { valid: false };
    }
    return { valid: true, username: decoded.u };
  } catch {
    return { valid: false };
  }
}

// ---------------------------------------------------------------------------
// Automatic Order Status Email Service (Resend API or Nodemailer SMTP)
// ---------------------------------------------------------------------------
type OrderStatusKey = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

const VALID_ORDER_STATUSES: ReadonlySet<OrderStatusKey> = new Set([
  'pending',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
]);

const EMAIL_STATUS_COPY: Record<
  OrderStatusKey,
  { subjectPrefix: string; heading: string; intro: string; accent: string; badgeText: string }
> = {
  pending: {
    subjectPrefix: 'تم استلام طلبك بنجاح',
    heading: 'تم استلام طلبك وهو الآن قيد المراجعة',
    intro: 'شكراً لتسوقك معنا! استلمنا طلبك وجاري مراجعة تفاصيله وسنتواصل معك لتأكيد الشحن قريباً.',
    accent: '#D97706',
    badgeText: 'قيد المراجعة',
  },
  processing: {
    subjectPrefix: 'تم تأكيد طلبك وجاري تجهيزه',
    heading: 'طلبك قيد التجهيز والتغليف الآن',
    intro: 'خبر رائع! تم تأكيد طلبك ويجري حالياً فحص الأحذية وتجهيزها وتغليفها لتسليمها لشركة الشحن.',
    accent: '#4F46E5',
    badgeText: 'جاري التجهيز',
  },
  shipped: {
    subjectPrefix: 'طلبك خرج للشحن مع المندوب',
    heading: 'شحنتك في الطريق إليك الآن',
    intro: 'انطلق طلبك مع مندوب التوصيل! يرجى إبقاء هاتفك متاحاً للرد على مكالمة المندوب عند الوصول.',
    accent: '#1D3A72',
    badgeText: 'خرج للتوصيل',
  },
  delivered: {
    subjectPrefix: 'تم توصيل طلبك بنجاح',
    heading: 'نتمنى أن ينال حذاءك الجديد إعجابك!',
    intro: 'تم تسليم طلبك بنجاح. يسعدنا جداً مشاركة تقييمك ورأيك في صفحة المنتج لمساعدة عملائنا الآخرين.',
    accent: '#059669',
    badgeText: 'تم التسليم',
  },
  cancelled: {
    subjectPrefix: 'تحديث بخصوص إلغاء طلبك',
    heading: 'تم إلغاء الطلب',
    intro: 'نود إعلامك بأنه تم إلغاء هذا الطلب. إذا كان لديك أي استفسار أو ترغب في إعادة الطلب، يسعدنا تواصلك معنا في أي وقت.',
    accent: '#DC2626',
    badgeText: 'ملغي',
  },
};

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function getEmailProviderConfig() {
  const resendApiKey = cleanEnvValue(process.env.RESEND_API_KEY, ['MY_RESEND_API_KEY']);
  const smtpHost = cleanEnvValue(process.env.SMTP_HOST, ['MY_SMTP_HOST']);
  const smtpPort = Number(cleanEnvValue(process.env.SMTP_PORT, []) || '587') || 587;
  const smtpUser = cleanEnvValue(process.env.SMTP_USER, ['MY_SMTP_USER']);
  const smtpPass = cleanEnvValue(process.env.SMTP_PASS, ['MY_SMTP_PASS']);
  const smtpFrom = cleanEnvValue(process.env.SMTP_FROM, []);

  if (resendApiKey) {
    return {
      configured: true,
      provider: 'resend' as const,
      resendApiKey,
      from: smtpFrom || 'New Shoes <onboarding@resend.dev>',
    };
  }

  if (smtpHost && smtpUser && smtpPass) {
    return {
      configured: true,
      provider: 'smtp' as const,
      smtpHost,
      smtpPort,
      smtpUser,
      smtpPass,
      from: smtpFrom || `New Shoes <${smtpUser}>`,
    };
  }

  return {
    configured: false,
    provider: 'none' as const,
    from: '',
  };
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{
  sent: boolean;
  configured: boolean;
  provider: string;
  messageId?: string;
  reason?: string;
}> {
  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      sent: false,
      configured: false,
      provider: 'none',
      reason: 'EMAIL_NOT_CONFIGURED',
    };
  }

  if (cfg.provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      return {
        sent: false,
        configured: true,
        provider: 'resend',
        reason: data.message || `Resend HTTP ${response.status}`,
      };
    }
    return {
      sent: true,
      configured: true,
      provider: 'resend',
      messageId: data.id,
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: cfg.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return {
    sent: true,
    configured: true,
    provider: 'smtp',
    messageId: info.messageId,
  };
}

interface OrderEmailPayload {
  to: string;
  storeName: string;
  supportPhone: string;
  orderNumber: string;
  customerName: string;
  status: OrderStatusKey;
  governorate: string;
  address: string;
  total: number;
  items: { name: string; size: string; color: string; quantity: number; price: number }[];
}

function buildOrderStatusEmail(payload: OrderEmailPayload) {
  const copy = EMAIL_STATUS_COPY[payload.status];
  const safeStore = escapeHtml(payload.storeName || 'New Shoes');
  const safeCustomer = escapeHtml(payload.customerName || 'عميلنا العزيز');
  const safeOrderNum = escapeHtml(payload.orderNumber);
  const safeGov = escapeHtml(payload.governorate);
  const safeAddress = escapeHtml(payload.address);
  const safePhone = escapeHtml(payload.supportPhone);
  const formattedTotal = `${Math.round(Number(payload.total) || 0).toLocaleString('en-US')} ج.م`;

  const itemsRowsHtml = (payload.items || [])
    .slice(0, 20)
    .map((item) => {
      const lineTotal = `${Math.round((Number(item.price) || 0) * (Number(item.quantity) || 1)).toLocaleString('en-US')} ج.م`;
      return `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #e4e4e7;font-size:14px;color:#2B180E;">
            <strong>${escapeHtml(item.name)}</strong><br/>
            <span style="font-size:12px;color:#71717a;">مقاس ${escapeHtml(item.size)} · ${escapeHtml(item.color)} × ${Number(item.quantity) || 1}</span>
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #e4e4e7;font-size:14px;color:#2B180E;text-align:left;font-family:monospace;white-space:nowrap;">
            ${lineTotal}
          </td>
        </tr>
      `;
    })
    .join('');

  const subject = `${copy.subjectPrefix} — طلب #${payload.orderNumber} | ${payload.storeName || 'New Shoes'}`;

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;padding:24px;background-color:#F3F6FC;font-family:Tahoma,Arial,sans-serif;color:#0F172A;direction:rtl;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #DDE5F2;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="background:linear-gradient(135deg,#0B101B,#1A2B4C);padding:22px 24px;color:#ffffff;">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#F6E4C8;">${safeStore}</div>
          <div style="font-size:12px;color:#B6C2D6;margin-top:4px;">تحديث حالة الطلب #${safeOrderNum}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <div style="display:inline-block;padding:4px 12px;border-radius:6px;background:${copy.accent}15;color:${copy.accent};font-size:12px;font-weight:700;margin-bottom:12px;">
            حالة الطلب: ${copy.badgeText}
          </div>
          <h1 style="margin:0 0 10px 0;font-size:20px;color:#0F172A;">${copy.heading}</h1>
          <p style="margin:0 0 18px 0;font-size:14px;line-height:1.7;color:#495875;">
            مرحباً ${safeCustomer}،<br/>
            ${copy.intro}
          </p>

          <div style="background:#F8FAFD;border:1px solid #DDE5F2;border-radius:10px;padding:16px;margin-bottom:18px;">
            <div style="font-size:12px;color:#637391;margin-bottom:8px;">ملخص المنتجات</div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              ${itemsRowsHtml}
              <tr>
                <td style="padding-top:12px;font-size:15px;font-weight:700;color:#0F172A;">الإجمالي النهائي</td>
                <td style="padding-top:12px;font-size:16px;font-weight:800;color:${copy.accent};text-align:left;font-family:monospace;">${formattedTotal}</td>
              </tr>
            </table>
          </div>

          <div style="font-size:13px;color:#495875;line-height:1.7;margin-bottom:16px;">
            <strong>عنوان التوصيل:</strong> ${safeGov} — ${safeAddress}
          </div>

          ${
            safePhone
              ? `<p style="margin:0;font-size:12px;color:#637391;">لأي استفسار أو مساعدة، تواصل معنا على: <strong style="color:#0F172A;font-family:monospace;">${safePhone}</strong></p>`
              : ''
          }
        </td>
      </tr>
      <tr>
        <td style="background:#F8FAFD;border-top:1px solid #DDE5F2;padding:14px 24px;text-align:center;font-size:11px;color:#637391;">
          رسالة آلية من متجر ${safeStore} · شكراً لثقتك بنا
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `مرحباً ${payload.customerName}،`,
    `${copy.heading} (طلب #${payload.orderNumber})`,
    copy.intro,
    `الإجمالي: ${formattedTotal}`,
    `العنوان: ${payload.governorate} - ${payload.address}`,
    payload.supportPhone ? `للتواصل: ${payload.supportPhone}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

interface PriceDropEmailPayload {
  to: string;
  storeName: string;
  supportPhone: string;
  customerName: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  storeUrl?: string;
}

function buildPriceDropEmail(payload: PriceDropEmailPayload) {
  const safeStore = escapeHtml(payload.storeName || 'New Shoes');
  const safeCustomer = escapeHtml(payload.customerName || 'عميلنا العزيز');
  const safeProduct = escapeHtml(payload.productName);
  const safePhone = escapeHtml(payload.supportPhone);
  const oldPriceNum = Math.max(0, Math.round(Number(payload.oldPrice) || 0));
  const newPriceNum = Math.max(0, Math.round(Number(payload.newPrice) || 0));
  const savedAmount = Math.max(0, oldPriceNum - newPriceNum);
  const discountPct =
    oldPriceNum > newPriceNum && oldPriceNum > 0
      ? Math.round(((oldPriceNum - newPriceNum) / oldPriceNum) * 100)
      : 0;

  const formattedOld = `${oldPriceNum.toLocaleString('en-US')} ج.م`;
  const formattedNew = `${newPriceNum.toLocaleString('en-US')} ج.م`;
  const formattedSaved = `${savedAmount.toLocaleString('en-US')} ج.م`;

  const subject = `انخفض سعر «${payload.productName}»${discountPct > 0 ? ` بخصم ${discountPct}%` : ''} | ${payload.storeName || 'New Shoes'}`;

  const safeUrl =
    payload.storeUrl && /^https?:\/\//i.test(payload.storeUrl) ? escapeHtml(payload.storeUrl) : '';

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;padding:24px;background-color:#F3F6FC;font-family:Tahoma,Arial,sans-serif;color:#0F172A;direction:rtl;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #DDE5F2;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="background:linear-gradient(135deg,#0B101B,#1A2B4C);padding:22px 24px;color:#ffffff;">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#F6E4C8;">${safeStore}</div>
          <div style="font-size:12px;color:#B6C2D6;margin-top:4px;">تنبيه انخفاض السعر</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <div style="display:inline-block;padding:4px 12px;border-radius:6px;background:#05966918;color:#059669;font-size:12px;font-weight:700;margin-bottom:12px;">
            ${discountPct > 0 ? `خصم ${discountPct}% متاح الآن` : 'عرض خاص متاح الآن'}
          </div>
          <h1 style="margin:0 0 10px 0;font-size:20px;color:#0F172A;">انخفض سعر الحذاء الذي تتابعه!</h1>
          <p style="margin:0 0 18px 0;font-size:14px;line-height:1.7;color:#495875;">
            مرحباً ${safeCustomer}،<br/>
            بناءً على طلبك لتنبيه انخفاض السعر، يسعدنا إبلاغك بأن حذاء <strong>${safeProduct}</strong> أصبح بسعر مخفض الآن.
          </p>

          <div style="background:#F8FAFD;border:1px solid #DDE5F2;border-radius:10px;padding:18px;margin-bottom:18px;">
            <div style="font-size:15px;font-weight:700;color:#0F172A;margin-bottom:10px;">${safeProduct}</div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              ${
                oldPriceNum > newPriceNum
                  ? `<tr>
                      <td style="padding:4px 0;font-size:13px;color:#637391;">السعر السابق</td>
                      <td style="padding:4px 0;font-size:14px;color:#94A3B8;text-decoration:line-through;text-align:left;font-family:monospace;">${formattedOld}</td>
                    </tr>`
                  : ''
              }
              <tr>
                <td style="padding:6px 0;font-size:14px;font-weight:700;color:#0F172A;">السعر الجديد بعد الخصم</td>
                <td style="padding:6px 0;font-size:18px;font-weight:800;color:#059669;text-align:left;font-family:monospace;">${formattedNew}</td>
              </tr>
              ${
                savedAmount > 0
                  ? `<tr>
                      <td style="padding:4px 0;font-size:13px;color:#059669;font-weight:700;">قيمة التوفير</td>
                      <td style="padding:4px 0;font-size:13px;color:#059669;font-weight:700;text-align:left;font-family:monospace;">وفّر ${formattedSaved}${discountPct > 0 ? ` (${discountPct}%)` : ''}</td>
                    </tr>`
                  : ''
              }
            </table>
          </div>

          ${
            safeUrl
              ? `<div style="margin-bottom:18px;text-align:center;">
                  <a href="${safeUrl}" style="display:inline-block;padding:12px 26px;background:#1D3A72;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;">تسوق الحذاء الآن قبل نفاد المقاسات</a>
                </div>`
              : ''
          }

          ${
            safePhone
              ? `<p style="margin:0;font-size:12px;color:#637391;">للطلب السريع أو الاستفسار، تواصل معنا على: <strong style="color:#0F172A;font-family:monospace;">${safePhone}</strong></p>`
              : ''
          }
        </td>
      </tr>
      <tr>
        <td style="background:#F8FAFD;border-top:1px solid #DDE5F2;padding:14px 24px;text-align:center;font-size:11px;color:#637391;">
          وصلك هذا الإشعار لأنك فعّلت تنبيه انخفاض السعر في متجر ${safeStore}
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `مرحباً ${payload.customerName}،`,
    `انخفض سعر حذاء ${payload.productName} في متجر ${payload.storeName || 'New Shoes'}!`,
    oldPriceNum > newPriceNum ? `السعر السابق: ${formattedOld}` : '',
    `السعر الجديد: ${formattedNew}`,
    savedAmount > 0 ? `قيمة التوفير: ${formattedSaved}${discountPct > 0 ? ` (${discountPct}%)` : ''}` : '',
    payload.storeUrl ? `رابط المتجر: ${payload.storeUrl}` : '',
    payload.supportPhone ? `للتواصل: ${payload.supportPhone}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/admin/status', (_req, res) => {
    const emailCfg = getEmailProviderConfig();
    res.json({
      usingCustomCredentials: USING_CUSTOM_CREDENTIALS,
      emailConfigured: emailCfg.configured,
      emailProvider: emailCfg.provider,
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات الدخول المسموح بها. يرجى المحاولة بعد 15 دقيقة.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!username || !password) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
      return;
    }

    const userMatch = safeCompare(username.toLowerCase(), ADMIN_USERNAME.toLowerCase());
    const passMatch = verifyPortalPassword(password);

    if (!userMatch || !passMatch) {
      recordFailedAttempt(clientIp);
      res.status(401).json({
        error: 'بيانات الدخول غير صحيحة. تأكد من اسم المستخدم وكلمة المرور.',
      });
      return;
    }

    failedLoginAttempts.delete(clientIp);
    const token = createSignedToken(ADMIN_USERNAME);
    res.json({
      authenticated: true,
      username: ADMIN_USERNAME,
      token,
    });
  });

  app.get('/api/admin/session', (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const result = verifySignedToken(token);
    if (!result.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: result.username });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // Protected: Automatic Order Status Email Dispatch (Admin Portal Token Required)
  app.post('/api/notifications/order-status', async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    if (!verifySignedToken(token).valid) {
      res.status(401).json({ ok: false, error: 'غير مصرح بإرسال رسائل البريد الإلكتروني.' });
      return;
    }

    const body = req.body as Partial<OrderEmailPayload> | undefined;
    const to = typeof body?.to === 'string' ? body.to.trim() : '';
    const status = body?.status as OrderStatusKey;
    const orderNumber = typeof body?.orderNumber === 'string' ? body.orderNumber.trim().slice(0, 32) : '';

    if (!to || !isValidEmailAddress(to)) {
      res.status(400).json({ ok: false, sent: false, reason: 'INVALID_RECIPIENT_EMAIL' });
      return;
    }
    if (!VALID_ORDER_STATUSES.has(status) || !orderNumber) {
      res.status(400).json({ ok: false, sent: false, reason: 'INVALID_ORDER_PAYLOAD' });
      return;
    }

    const safeItems = Array.isArray(body?.items)
      ? body.items.slice(0, 20).map((it) => ({
          name: String(it?.name || '').slice(0, 120),
          size: String(it?.size || '').slice(0, 10),
          color: String(it?.color || '').slice(0, 40),
          quantity: Math.max(1, Math.min(99, Number(it?.quantity) || 1)),
          price: Math.max(0, Number(it?.price) || 0),
        }))
      : [];

    const emailContent = buildOrderStatusEmail({
      to,
      storeName: String(body?.storeName || 'New Shoes').slice(0, 80),
      supportPhone: String(body?.supportPhone || '').slice(0, 30),
      orderNumber,
      customerName: String(body?.customerName || 'عميلنا العزيز').slice(0, 120),
      status,
      governorate: String(body?.governorate || '').slice(0, 60),
      address: String(body?.address || '').slice(0, 300),
      total: Math.max(0, Number(body?.total) || 0),
      items: safeItems,
    });

    try {
      const result = await dispatchEmail({
        to,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Order status email dispatch failed:', err);
      res.status(500).json({
        ok: false,
        sent: false,
        configured: true,
        reason: 'EMAIL_SEND_FAILED',
      });
    }
  });

  // Protected: Test Email Dispatch from Admin Settings
  app.post('/api/notifications/test-email', async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    if (!verifySignedToken(token).valid) {
      res.status(401).json({ ok: false, error: 'غير مصرح بإجراء اختبار البريد الإلكتروني.' });
      return;
    }

    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const storeName = String(req.body?.storeName || 'New Shoes').slice(0, 80);

    if (!to || !isValidEmailAddress(to)) {
      res.status(400).json({ ok: false, sent: false, reason: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }

    const emailContent = buildOrderStatusEmail({
      to,
      storeName,
      supportPhone: String(req.body?.supportPhone || '').slice(0, 30),
      orderNumber: 'NS-TEST-2026',
      customerName: 'عميل تجريبي',
      status: 'shipped',
      governorate: 'القاهرة',
      address: 'رسالة اختبار لخدمة البريد التلقائي',
      total: 2250,
      items: [{ name: 'حذاء تجريبي من متجر New Shoes', size: '42', color: 'أبيض', quantity: 1, price: 2250 }],
    });

    try {
      const result = await dispatchEmail({
        to,
        subject: `[اختبار] ${emailContent.subject}`,
        html: emailContent.html,
        text: emailContent.text,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Test email failed:', err);
      res.status(500).json({ ok: false, sent: false, configured: true, reason: 'EMAIL_SEND_FAILED' });
    }
  });

  // Protected: Price Drop Alert Email Dispatch (Admin Portal Token Required)
  app.post('/api/notifications/price-drop', async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    if (!verifySignedToken(token).valid) {
      res.status(401).json({ ok: false, error: 'غير مصرح بإرسال رسائل تنبيه انخفاض السعر.' });
      return;
    }

    const body = req.body as Partial<PriceDropEmailPayload> | undefined;
    const to = typeof body?.to === 'string' ? body.to.trim() : '';
    const productName = typeof body?.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
    const newPrice = Math.max(0, Number(body?.newPrice) || 0);
    const oldPrice = Math.max(0, Number(body?.oldPrice) || 0);

    if (!to || !isValidEmailAddress(to)) {
      res.status(400).json({ ok: false, sent: false, reason: 'INVALID_RECIPIENT_EMAIL' });
      return;
    }
    if (!productName || newPrice <= 0) {
      res.status(400).json({ ok: false, sent: false, reason: 'INVALID_PRICE_DROP_PAYLOAD' });
      return;
    }

    const emailContent = buildPriceDropEmail({
      to,
      storeName: String(body?.storeName || 'New Shoes').slice(0, 80),
      supportPhone: String(body?.supportPhone || '').slice(0, 30),
      customerName: String(body?.customerName || 'عميلنا العزيز').slice(0, 120),
      productName,
      oldPrice,
      newPrice,
      storeUrl: typeof body?.storeUrl === 'string' ? body.storeUrl.slice(0, 300) : undefined,
    });

    try {
      const result = await dispatchEmail({
        to,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Price drop email dispatch failed:', err);
      res.status(500).json({
        ok: false,
        sent: false,
        configured: true,
        reason: 'EMAIL_SEND_FAILED',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`New Shoes server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
