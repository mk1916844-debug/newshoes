import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { FileText, Loader2, Printer, X } from 'lucide-react';
import { formatArabicDate } from '../services/storeService';
import {
  formatEGP,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type Order,
  type StoreSettings,
} from '../types/store';
import { ShoeImage } from './ShoeImage';

interface OrderInvoiceProps {
  order: Order;
  settings: StoreSettings;
}

async function loadQrLib(): Promise<{ toDataURL: (text: string, opts?: object) => Promise<string> }> {
  const mod = await import('qrcode');
  return (mod as unknown as { default: { toDataURL: (text: string, opts?: object) => Promise<string> } }).default;
}

async function loadJsPdf(): Promise<{
  jsPDF: new (opts: object) => {
    setFontSize: (n: number) => void;
    setTextColor: (r: number, g: number, b: number) => void;
    setFillColor: (r: number, g: number, b: number) => void;
    setDrawColor: (r: number, g: number, b: number) => void;
    text: (text: string | string[], x: number, y: number, opts?: object) => void;
    rect: (x: number, y: number, w: number, h: number, style?: string) => void;
    roundedRect: (x: number, y: number, w: number, h: number, rx: number, ry: number, style?: string) => void;
    addImage: (data: string, fmt: string, x: number, y: number, w: number, h: number) => void;
    splitTextToSize: (text: string, width: number) => string[];
    save: (name: string) => void;
  };
}> {
  const mod = await import('jspdf');
  return mod as unknown as {
    jsPDF: new (opts: object) => {
      setFontSize: (n: number) => void;
      setTextColor: (r: number, g: number, b: number) => void;
      setFillColor: (r: number, g: number, b: number) => void;
      setDrawColor: (r: number, g: number, b: number) => void;
      text: (text: string | string[], x: number, y: number, opts?: object) => void;
      rect: (x: number, y: number, w: number, h: number, style?: string) => void;
      roundedRect: (x: number, y: number, w: number, h: number, rx: number, ry: number, style?: string) => void;
      addImage: (data: string, fmt: string, x: number, y: number, w: number, h: number) => void;
      splitTextToSize: (text: string, width: number) => string[];
      save: (name: string) => void;
    };
  };
}

export const OrderInvoice: React.FC<OrderInvoiceProps> = ({ order, settings }) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const storeName = settings.storeName || 'New Shoes';
  const qrText = useMemo(
    () =>
      [
        storeName,
        `Order: ${order.orderNumber}`,
        `Customer: ${order.customerName}`,
        `Phone: ${order.phone}`,
        `Total: ${order.total} EGP`,
        `Status: ${ORDER_STATUS_LABELS[order.status]}`,
      ].join('\n'),
    [order, storeName]
  );

  const handleDownloadPdf = async () => {
    setBusy(true);
    setError('');
    try {
      const [{ jsPDF }, QRCode] = await Promise.all([loadJsPdf(), loadQrLib()]);
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const W = 210;
      const M = 14;
      let y = 14;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, W, 30, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text(storeName, W - M, 14, { align: 'right' });
      doc.setFontSize(11);
      doc.text(`Order #${order.orderNumber}`, W - M, 22, { align: 'right' });
      doc.setTextColor(230, 192, 138);
      doc.text('INVOICE / فاتورة طلب', M, 14);
      doc.text(formatArabicDate(order.createdAt), M, 22);
      y = 40;

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      const lines: [string, string][] = [
        ['Customer / العميل', `${order.customerName} — ${order.phone}`],
        ['Address / العنوان', `${order.governorate} - ${order.address}`],
        ['Payment / الدفع', PAYMENT_METHOD_LABELS[order.paymentMethod]],
        ['Status / الحالة', ORDER_STATUS_LABELS[order.status]],
      ];
      lines.forEach(([label, value]) => {
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text(label, W - M, y, { align: 'right' });
        doc.setTextColor(15, 23, 42);
        const wrapped = doc.splitTextToSize(value, 110);
        doc.text(wrapped, W - M - 42, y, { align: 'right' });
        y += 6;
      });
      y += 4;

      doc.setFillColor(241, 245, 249);
      doc.roundedRect(M, y - 5, W - M * 2, 9, 2, 2, 'F');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Item / المنتج', W - M - 4, y, { align: 'right' });
      doc.text('Qty', 95, y, { align: 'center' });
      doc.text('Total', M + 4, y, { align: 'left' });
      y += 10;

      order.items.forEach((item) => {
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        const name = `${item.name} (${item.size} / ${item.color})`;
        doc.text(doc.splitTextToSize(name, 95), W - M - 4, y, { align: 'right' });
        doc.text(String(item.quantity), 95, y, { align: 'center' });
        doc.text(formatEGP(item.price * item.quantity), M + 4, y, { align: 'left' });
        y += 7;
      });

      y += 3;
      doc.setDrawColor(203, 213, 225);
      doc.rect(M, y, W - M * 2, 0.3, 'F');
      y += 8;
      const totals: [string, string][] = [
        ['Subtotal / المجموع الفرعي', formatEGP(order.subtotal)],
        ...(order.discount > 0 ? [['Discount / الخصم', `- ${formatEGP(order.discount)}`] as [string, string]] : []),
        ...((order.loyaltyRedeemed || 0) > 0
          ? [['Loyalty points used / نقاط مستخدمة', `- ${order.loyaltyRedeemed} نقطة`] as [string, string]]
          : []),
        ['Shipping / الشحن', order.shippingFee === 0 ? 'مجاني' : formatEGP(order.shippingFee)],
        ...((order.loyaltyEarned || 0) > 0
          ? [['Points earned / نقاط مكتسبة', `+${order.loyaltyEarned}`] as [string, string]]
          : []),
      ];
      totals.forEach(([label, value]) => {
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text(label, W - M, y, { align: 'right' });
        doc.setTextColor(15, 23, 42);
        doc.text(value, M + 4, y, { align: 'left' });
        y += 6;
      });
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Total / الإجمالي', W - M, y + 2, { align: 'right' });
      doc.text(formatEGP(order.total), M + 4, y + 2, { align: 'left' });
      y += 12;

      try {
        const qrDataUrl = await QRCode.toDataURL(qrText, { width: 320, margin: 1 });
        doc.addImage(qrDataUrl, 'PNG', W - M - 34, y, 34, 34);
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text('امسح الكود لعرض بيانات الطلب عند الاستلام', W - M - 17, y + 38, { align: 'center' });
      } catch {
        // QR is decorative; invoice still valid without it.
      }

      doc.save(`invoice-${order.orderNumber}.pdf`);
    } catch {
      setError('تعذّر إنشاء ملف PDF حالياً، جرّب الطباعة من المعاينة.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = () => {
    setPreviewOpen(true);
    window.setTimeout(() => window.print(), 350);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F172A] dark:bg-[#E6C08A] text-white dark:text-[#0B101B] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
          <span>{busy ? 'جاري إنشاء الفاتورة...' : 'فاتورة PDF'}</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-chip text-xs font-bold text-[#0F172A] dark:text-zinc-100 hover:border-[#1D3A72] dark:hover:border-[#E6C08A] transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>معاينة / طباعة</span>
        </button>
        {error && <span className="text-[11px] text-red-600 dark:text-red-400">{error}</span>}
      </div>

      {previewOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4 print:hidden"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="معاينة فاتورة الطلب"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white text-[#0F172A] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-200 sticky top-0 bg-white">
              <span className="font-bold text-sm">فاتورة #{order.orderNumber}</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 rounded-lg hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="bg-[#0F172A] text-white rounded-xl px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="font-display font-bold">{storeName}</p>
                  <p className="text-[11px] text-white/70 font-mono-num">#{order.orderNumber}</p>
                </div>
                <p className="text-[11px] text-[#E6C08A]">{formatArabicDate(order.createdAt)}</p>
              </div>
              <div className="space-y-1 text-xs">
                <p><strong>العميل:</strong> {order.customerName} — <span className="font-mono-num">{order.phone}</span></p>
                <p><strong>العنوان:</strong> {order.governorate} - {order.address}</p>
                <p><strong>الدفع:</strong> {PAYMENT_METHOD_LABELS[order.paymentMethod]} · <strong>الحالة:</strong> {ORDER_STATUS_LABELS[order.status]}</p>
              </div>
              <div className="divide-y divide-zinc-100">
                {order.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="py-2 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-zinc-100 overflow-hidden shrink-0">
                      <ShoeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-zinc-500">مقاس {item.size} · {item.color} × {item.quantity}</p>
                    </div>
                    <span className="font-mono-num font-bold">{formatEGP(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-xs border-t border-zinc-200 pt-3">
                <div className="flex justify-between"><span>المجموع الفرعي</span><span className="font-mono-num">{formatEGP(order.subtotal)}</span></div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>الخصم</span><span className="font-mono-num">- {formatEGP(order.discount)}</span></div>
                )}
                {(order.loyaltyRedeemed || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>نقاط مستخدمة</span><span className="font-mono-num">- {order.loyaltyRedeemed} نقطة</span></div>
                )}
                <div className="flex justify-between"><span>الشحن</span><span className="font-mono-num">{order.shippingFee === 0 ? 'مجاني' : formatEGP(order.shippingFee)}</span></div>
                {(order.loyaltyEarned || 0) > 0 && (
                  <div className="flex justify-between"><span>نقاط مكتسبة</span><span className="font-mono-num">+{order.loyaltyEarned}</span></div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1"><span>الإجمالي</span><span className="font-mono-num">{formatEGP(order.total)}</span></div>
              </div>
              <p className="text-[11px] text-zinc-500">أظهر هذه الفاتورة لمندوب الشحن عند الاستلام. رقم الطلب: <span className="font-mono-num">{order.orderNumber}</span></p>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> طباعة الفاتورة
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </>
  );
};
