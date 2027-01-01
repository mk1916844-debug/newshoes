import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  Check,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { STUDIO_IMAGE_PRESETS } from '../data/seedData';
import { useStore } from '../context/StoreContext';
import {
  createCustomerNotification,
  deleteCoupon,
  deleteOrder,
  deleteProduct,
  formatArabicDate,
  buildWhatsAppLink,
  markAbandonedCartStatus,
  markPriceAlertNotified,
  saveCoupon,
  saveProduct,
  saveStoreSettings,
  seedInitialStoreData,
  subscribeAllOrders,
  subscribeAllPriceAlerts,
  subscribeAllProducts,
  subscribeAllReturns,
  subscribeAbandonedCarts,
  subscribeAllStockAlerts,
  subscribeCoupons,
  updateOrderStatus,
} from '../services/storeService';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type AbandonedCart,
  type Coupon,
  type Order,
  type OrderStatus,
  type PriceAlert,
  type Product,
  type ReturnRequest,
  type ShoeCategory,
  type StockAlert,
  type StoreSettings,
} from '../types/store';
import {
  buildOrderStatusNotificationCopy,
  getAllOrderWhatsAppPresets,
  getSmartOrderWhatsApp,
} from '../utils/whatsappTemplates';
import { AdminAccountingPanel } from './AdminAccountingPanel';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminReturnsPanel } from './AdminReturnsPanel';
import { AdminShippingRatesEditor } from './AdminShippingRatesEditor';
import { AdminStockAlertsPanel } from './AdminStockAlertsPanel';
import { ShoeImage } from './ShoeImage';
import { Tilt3DCard } from './Tilt3DCard';

type AdminTab = 'orders' | 'returns' | 'alerts' | 'accounting' | 'abandoned' | 'products' | 'coupons' | 'settings';

const EMPTY_SIZES: Record<string, number> = {
  '38': 0,
  '39': 0,
  '40': 4,
  '41': 6,
  '42': 8,
  '43': 6,
  '44': 4,
  '45': 2,
  '46': 0,
};

export const AdminDashboard: React.FC = () => {
  const {
    adminSession,
    loginAdminPortal,
    loginAdminWithOwnerGoogle,
    logoutAdminPortal,
    user,
    signInWithGoogle,
    settings,
    showToast,
  } = useStore();

  // Login Gate state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [usingCustomCredentials, setUsingCustomCredentials] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [serverBackendAvailable, setServerBackendAvailable] = useState(true);
  const [emailStatus, setEmailStatus] = useState<{ configured: boolean; provider: string }>({
    configured: false,
    provider: 'none',
  });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          setServerBackendAvailable(false);
          return null;
        }
        setServerBackendAvailable(true);
        return res.json();
      })
      .then(
        (
          data: {
            usingCustomCredentials?: boolean;
            emailConfigured?: boolean;
            emailProvider?: string;
          } | null
        ) => {
          if (data) {
            if (typeof data.usingCustomCredentials === 'boolean') {
              setUsingCustomCredentials(data.usingCustomCredentials);
            }
            setEmailStatus({
              configured: Boolean(data.emailConfigured),
              provider: data.emailProvider || 'none',
            });
          }
        }
      )
      .catch(() => {
        setServerBackendAvailable(false);
      });
  }, [adminSession.authenticated]);

  // Dashboard Tabs & Live Data
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allReturns, setAllReturns] = useState<ReturnRequest[]>([]);
  const [allStockAlerts, setAllStockAlerts] = useState<StockAlert[]>([]);
  const [allPriceAlerts, setAllPriceAlerts] = useState<PriceAlert[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>([]);
  const [cloudAccessError, setCloudAccessError] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Order filter, auto-notify toggle, receipt lightbox & delete confirmation
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [autoNotifyCustomer, setAutoNotifyCustomer] = useState(true);
  const [viewingReceiptOrder, setViewingReceiptOrder] = useState<Order | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCategory, setPCategory] = useState<ShoeCategory>('sneakers');
  const [pPrice, setPPrice] = useState('1950');
  const [pOldPrice, setPOldPrice] = useState('0');
  const [pCostPrice, setPCostPrice] = useState('1150');
  const [pMaterial, setPMaterial] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pColorsText, setPColorsText] = useState('أبيض، أسود');
  const [pImageUrl, setPImageUrl] = useState(STUDIO_IMAGE_PRESETS[0].url);
  const [pSizes, setPSizes] = useState<Record<string, number>>(EMPTY_SIZES);
  const [pFeatured, setPFeatured] = useState(false);
  const [pPublished, setPPublished] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Coupon Form
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'fixed'>('percent');
  const [cValue, setCValue] = useState('10');
  const [cMinOrder, setCMinOrder] = useState('1000');
  const [cDescription, setCDescription] = useState('');
  const [savingCoupon, setSavingCoupon] = useState(false);

  // Store Settings Form
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(settings);
    const defaultRecipient = user?.email || settings.supportEmail || '';
    if (!testEmailTo && defaultRecipient) {
      setTestEmailTo(defaultRecipient);
    }
  }, [settings, testEmailTo, user?.email]);

  // Attach Admin Firestore listeners when both Admin Portal is unlocked and Firebase user is active
  useEffect(() => {
    if (!adminSession.authenticated || !user) return;
    setCloudAccessError(false);

    const unsubOrders = subscribeAllOrders(
      (list) => setAllOrders(list),
      () => setCloudAccessError(true)
    );
    const unsubReturns = subscribeAllReturns(
      (list) => setAllReturns(list),
      () => setCloudAccessError(true)
    );
    const unsubStockAlerts = subscribeAllStockAlerts(
      (list) => setAllStockAlerts(list),
      () => setCloudAccessError(true)
    );
    const unsubPriceAlerts = subscribeAllPriceAlerts(
      (list) => setAllPriceAlerts(list),
      () => setCloudAccessError(true)
    );
    const unsubProducts = subscribeAllProducts(
      (list) => setAllProducts(list),
      () => setCloudAccessError(true)
    );
    const unsubCoupons = subscribeCoupons(
      (list) => setCoupons(list),
      () => setCloudAccessError(true)
    );
    const unsubAbandoned = subscribeAbandonedCarts(
      (list) => setAbandonedCarts(list),
      () => undefined
    );

    return () => {
      unsubOrders();
      unsubReturns();
      unsubStockAlerts();
      unsubPriceAlerts();
      unsubProducts();
      unsubCoupons();
      unsubAbandoned();
    };
  }, [adminSession.authenticated, user]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    const res = await loginAdminPortal(username, password);
    setLoggingIn(false);
    if (!res.ok) {
      setLoginError(res.error || 'بيانات الدخول غير صحيحة.');
    } else {
      setPassword('');
    }
  };

  const kpis = useMemo(() => {
    const validOrders = allOrders.filter((o) => o.status !== 'cancelled');
    const revenue = validOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const pendingCount = allOrders.filter((o) => o.status === 'pending').length;
    const publishedCount = allProducts.filter((p) => p.isPublished).length;
    return {
      revenue,
      totalOrders: allOrders.length,
      pendingCount,
      publishedCount,
    };
  }, [allOrders, allProducts]);

  const filteredOrders = useMemo(
    () =>
      orderStatusFilter === 'all'
        ? allOrders
        : allOrders.filter((o) => o.status === orderStatusFilter),
    [allOrders, orderStatusFilter]
  );

  const alertsBadgeCount = useMemo(() => {
    const pendingCustomerRequests = allStockAlerts.filter((a) => a.status === 'pending').length;
    const activePriceAlertsCount = allPriceAlerts.filter((a) => a.status === 'active').length;
    let lowSizesCount = 0;
    allProducts.forEach((p) => {
      ALL_EU_SIZES.forEach((sz) => {
        const qty = Number(p.sizes?.[sz] ?? 0);
        if (qty <= 2) lowSizesCount += 1;
      });
    });
    return pendingCustomerRequests + activePriceAlertsCount + lowSizesCount;
  }, [allStockAlerts, allPriceAlerts, allProducts]);

  const openCreateProduct = () => {
    setEditingProductId(null);
    setPName('');
    setPSku(`NS-${101 + allProducts.length}`);
    setPCategory('sneakers');
    setPPrice('1950');
    setPOldPrice('0');
    setPCostPrice('1150');
    setPMaterial('جلد طبيعي مع نعل مطاطي مريح');
    setPDescription('');
    setPColorsText('أبيض، أسود');
    setPImageUrl(STUDIO_IMAGE_PRESETS[0].url);
    setPSizes({ ...EMPTY_SIZES });
    setPFeatured(false);
    setPPublished(true);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setPName(product.name);
    setPSku(product.sku || '');
    setPCategory(product.category);
    setPPrice(String(product.price));
    setPOldPrice(String(product.oldPrice || 0));
    setPCostPrice(String(product.costPrice ?? 0));
    setPMaterial(product.material);
    setPDescription(product.description);
    setPColorsText((product.colors || []).join('، '));
    setPImageUrl(product.imageUrl);
    const mergedSizes: Record<string, number> = {};
    ALL_EU_SIZES.forEach((sz) => {
      mergedSizes[sz] = Number(product.sizes?.[sz] || 0);
    });
    setPSizes(mergedSizes);
    setPFeatured(Boolean(product.featured));
    setPPublished(Boolean(product.isPublished));
    setProductModalOpen(true);
  };

  const dispatchSinglePriceDropAlert = async (
    alert: PriceAlert,
    newPrice: number,
    referenceOldPrice: number
  ): Promise<{ emailSent: boolean }> => {
    let emailSent = false;
    const oldPriceForMsg = Math.max(referenceOldPrice, alert.initialPrice);
    const saved = Math.max(0, Math.round(oldPriceForMsg - newPrice));
    const pct =
      oldPriceForMsg > newPrice && oldPriceForMsg > 0
        ? Math.round(((oldPriceForMsg - newPrice) / oldPriceForMsg) * 100)
        : 0;

    if (
      alert.email &&
      adminSession.token &&
      adminSession.token !== 'firebase-owner-session' &&
      emailStatus.configured
    ) {
      try {
        const resp = await fetch('/api/notifications/price-drop', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession.token}`,
          },
          body: JSON.stringify({
            to: alert.email,
            storeName: settings.storeName,
            supportPhone: settings.supportPhone,
            customerName: alert.customerName,
            productName: alert.productName,
            oldPrice: oldPriceForMsg,
            newPrice,
            storeUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as { sent?: boolean };
        emailSent = Boolean(data.sent);
      } catch {
        // Non-blocking: in-app notification still delivers
      }
    }

    await markPriceAlertNotified(alert.id, newPrice, emailSent);

    if (alert.userId) {
      try {
        await createCustomerNotification({
          userId: alert.userId,
          orderId: alert.productId,
          orderNumber: '',
          type: 'price_drop',
          status: 'discounted',
          title: `انخفض سعر ${alert.productName}${pct > 0 ? ` (-${pct}%)` : ''}!`,
          message:
            saved > 0
              ? `خبر سار! أصبح سعر الحذاء ${formatEGP(newPrice)} بدلاً من ${formatEGP(oldPriceForMsg)} (توفير ${formatEGP(saved)}). اضغط لعرض المنتج قبل نفاد المقاسات.`
              : `خبر سار! يتوفر خصم جديد على حذاء ${alert.productName} بسعر ${formatEGP(newPrice)} الآن.`,
          emailSent,
        });
      } catch {
        // Non-blocking notification persistence
      }
    }

    return { emailSent };
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pName.trim().length < 2 || pDescription.trim().length < 5) {
      showToast('يرجى إدخال اسم الحذاء والوصف بشكل كامل', 'error');
      return;
    }
    setSavingProduct(true);
    try {
      const previousProduct = editingProductId
        ? allProducts.find((p) => p.id === editingProductId)
        : undefined;
      const nextPrice = Math.max(1, Number(pPrice) || 1000);
      const nextOldPrice = Math.max(0, Number(pOldPrice) || 0);
      const colors = pColorsText
        .split(/[،,]/)
        .map((c) => c.trim())
        .filter(Boolean);
      const slug = editingProductId || `shoe-${Date.now()}`;
      const savedId = await saveProduct(
        {
          name: pName.trim(),
          sku: pSku.trim().toUpperCase(),
          slug,
          category: pCategory,
          price: nextPrice,
          oldPrice: nextOldPrice,
          costPrice: Math.max(0, Number(pCostPrice) || 0),
          material: pMaterial.trim() || 'خامة عالية الجودة',
          description: pDescription.trim(),
          colors: colors.length > 0 ? colors : ['أبيض'],
          sizes: pSizes,
          imageUrl: pImageUrl.trim() || STUDIO_IMAGE_PRESETS[0].url,
          featured: pFeatured,
          isPublished: pPublished,
        },
        editingProductId || undefined
      );
      setProductModalOpen(false);

      // Automatically notify matching active price-drop alert subscribers when a discount is applied
      const eligibleAlerts = editingProductId
        ? allPriceAlerts.filter(
            (a) =>
              a.productId === savedId &&
              a.status === 'active' &&
              nextPrice < a.initialPrice &&
              (a.targetPrice <= 0 || nextPrice <= a.targetPrice)
          )
        : [];

      if (eligibleAlerts.length > 0) {
        const refOldPrice = Math.max(previousProduct?.price || 0, nextOldPrice);
        let emailsSentCount = 0;
        for (const alert of eligibleAlerts) {
          try {
            const res = await dispatchSinglePriceDropAlert(alert, nextPrice, refOldPrice);
            if (res.emailSent) emailsSentCount += 1;
          } catch {
            // Continue notifying remaining subscribers
          }
        }
        showToast(
          emailsSentCount > 0
            ? `تم تحديث السعر وإرسال إشعار الخصم وبريد إلكتروني إلى ${eligibleAlerts.length} عميل!`
            : `تم تحديث السعر وإرسال إشعار فوري بانخفاض السعر إلى ${eligibleAlerts.length} عميل!`
        );
      } else {
        showToast(editingProductId ? 'تم تحديث بيانات الحذاء بنجاح' : 'تمت إضافة الحذاء الجديد بنجاح');
      }
    } catch {
      showToast('تعذر حفظ المنتج. تأكد من تفعيل جلسة الحفظ السحابي.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProduct(productId);
      setConfirmDeleteProductId(null);
      showToast('تم حذف المنتج من قاعدة البيانات', 'info');
    } catch {
      showToast('تعذر حذف المنتج حالياً', 'error');
    }
  };

  const handleOrderStatusChange = async (
    order: Order,
    nextStatus: OrderStatus,
    deductStock = false
  ) => {
    try {
      await updateOrderStatus(order.id, nextStatus, deductStock ? order : undefined);

      let emailSent = false;

      if (autoNotifyCustomer) {
        // 1. Optional server-side email notification (if Resend/SMTP is configured)
        if (
          order.customerEmail &&
          adminSession.token &&
          adminSession.token !== 'firebase-owner-session' &&
          emailStatus.configured
        ) {
          try {
            const resp = await fetch('/api/notifications/order-status', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminSession.token}`,
              },
              body: JSON.stringify({
                to: order.customerEmail,
                storeName: settings.storeName,
                supportPhone: settings.supportPhone,
                orderNumber: order.orderNumber,
                customerName: order.customerName,
                status: nextStatus,
                governorate: order.governorate,
                address: order.address,
                total: order.total,
                items: order.items,
              }),
            });
            const data = (await resp.json().catch(() => ({}))) as { sent?: boolean };
            emailSent = Boolean(data.sent);
          } catch {
            // Email failure must not block status update or in-app notification
          }
        }

        // 2. Persist real-time in-app notification for the customer
        if (order.userId) {
          try {
            const copy = buildOrderStatusNotificationCopy(order.orderNumber, nextStatus);
            await createCustomerNotification({
              userId: order.userId,
              orderId: order.id,
              orderNumber: order.orderNumber,
              type: 'order_status',
              status: nextStatus,
              title: copy.title,
              message: copy.message,
              emailSent,
            });
          } catch {
            // Non-blocking notification persistence
          }
        }
      }

      const baseMsg = deductStock
        ? `تم تأكيد الطلب #${order.orderNumber} وخصم المخزون`
        : `تم تحديث حالة الطلب #${order.orderNumber} إلى «${ORDER_STATUS_LABELS[nextStatus]}»`;

      if (!autoNotifyCustomer) {
        showToast(baseMsg);
      } else if (emailSent) {
        showToast(`${baseMsg} + تم إرسال إشعار فوري وبريد إلكتروني للعميل`);
      } else {
        showToast(`${baseMsg} + تم إرسال إشعار فوري للعميل داخل المتجر`);
      }
    } catch {
      showToast('تعذر تحديث حالة الطلب', 'error');
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    setDeletingOrderId(order.id);
    try {
      await deleteOrder(order.id);
      setConfirmDeleteOrderId(null);
      showToast(`تم مسح الطلب #${order.orderNumber} بكافة بياناته نهائياً`, 'info');
    } catch {
      showToast('تعذر مسح الطلب حالياً. تأكد من تفعيل جلسة الحفظ السحابي.', 'error');
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cCode.trim().toUpperCase();
    if (cleaned.length < 2) {
      showToast('أدخل كود خصم صالح بحروف إنجليزية وأرقام فقط', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      await saveCoupon({
        code: cleaned,
        type: cType,
        value: Number(cValue) || 10,
        minOrder: Number(cMinOrder) || 0,
        active: true,
        description: cDescription.trim() || `خصم باستخدام كود ${cleaned}`,
      });
      setCCode('');
      setCDescription('');
      showToast(`تم حفظ كود الخصم ${cleaned}`);
    } catch {
      showToast('تعذر حفظ كود الخصم', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    try {
      await saveCoupon({
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        minOrder: coupon.minOrder,
        active: !coupon.active,
        description: coupon.description,
      });
      showToast(coupon.active ? 'تم إيقاف الكوبون' : 'تم تفعيل الكوبون', 'info');
    } catch {
      showToast('تعذر تحديث حالة الكوبون', 'error');
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      await deleteCoupon(code);
      showToast('تم حذف الكوبون', 'info');
    } catch {
      showToast('تعذر حذف الكوبون', 'error');
    }
  };

  const saveDraftSettingsNow = async () => {
    setSavingSettings(true);
    try {
      await saveStoreSettings(settingsDraft);
      showToast('تم حفظ إعدادات المتجر وأسعار الشحن حسب المحافظات وتحديث الموقع فوراً');
    } catch {
      showToast('تعذر حفظ الإعدادات. تأكد من تفعيل جلسة الحفظ السحابي.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDraftSettingsNow();
  };

  const handleSendTestEmail = async () => {
    const recipient = testEmailTo.trim();
    if (!recipient || !recipient.includes('@')) {
      showToast('أدخل عنوان بريد إلكتروني صحيح لإجراء الاختبار', 'error');
      return;
    }
    if (!emailStatus.configured || !adminSession.token || adminSession.token === 'firebase-owner-session') {
      showToast('إرسال البريد الخارجي اختياري ويتطلب ضبط RESEND_API_KEY أو SMTP على الخادم.', 'info');
      return;
    }
    setSendingTestEmail(true);
    try {
      const resp = await fetch('/api/notifications/test-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSession.token}`,
        },
        body: JSON.stringify({
          to: recipient,
          storeName: settingsDraft.storeName || settings.storeName,
          supportPhone: settingsDraft.supportPhone || settings.supportPhone,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        sent?: boolean;
        reason?: string;
      };
      if (data.sent) {
        showToast(`تم إرسال رسالة الاختبار بنجاح إلى ${recipient}`);
      } else {
        showToast(data.reason || 'تعذر إرسال البريد التجريبي. حاول مرة أخرى.', 'error');
      }
    } catch {
      showToast('تعذر الاتصال بخدمة البريد الإلكتروني', 'error');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSeedDatabase = async () => {
    if (!user) {
      showToast('يرجى الضغط على «تفعيل الحفظ السحابي» وتسجيل الدخول بحساب المالك أولاً', 'error');
      return;
    }
    setSeeding(true);
    try {
      await seedInitialStoreData();
      showToast('تمت تعبئة التشكيلة الافتراضية والإعدادات وكوبونات الخصم في Firestore بنجاح');
    } catch {
      showToast('تعذر تعبئة البيانات. تأكد من تفعيل الحفظ السحابي بحساب المالك.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]';
  const modalInputClass =
    'w-full px-3.5 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]';

  // Dedicated Admin Login Screen (Username: newshoes2026 + Password)
  if (!adminSession.authenticated) {
    return (
      <div className="py-14 lg:py-20">
        <div className="max-w-md mx-auto px-4">
          <div className="glass-card rounded-2xl p-8 space-y-6">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-zinc-100">
                دخول لوحة الإدارة
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                بوابة إدارة متجر {settings.storeName} (منفصلة عن حسابات العملاء).
              </p>
            </div>

            {usingCustomCredentials && (
              <div className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg px-3.5 py-3 leading-relaxed">
                تنبيه: تم تعيين بيانات دخول مخصصة في إعدادات المتغيرات (Secrets) للخادم (
                <span className="font-mono-num font-semibold">ADMIN_USERNAME</span> /{' '}
                <span className="font-mono-num font-semibold">ADMIN_PASSWORD</span>). استخدم كلمة
                المرور التي قمت بحفظها في Secrets، أو احذفها من Secrets للعودة إلى بيانات الدخول
                الافتراضية.
              </div>
            )}

            {!serverBackendAvailable ? (
              <div className="space-y-4">
                <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3.5 py-3 leading-relaxed text-center">
                  تسجيل الدخول المحمي بحساب مالك المتجر على Google يمنحك صلاحية كاملة ومباشرة لإدارة
                  المنتجات والطلبات وقاعدة بيانات Firebase.
                </p>

                {loginError && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3.5 py-2.5 leading-relaxed">
                    {loginError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={loggingIn}
                  onClick={async () => {
                    setLoginError('');
                    setLoggingIn(true);
                    const res = await loginAdminWithOwnerGoogle();
                    setLoggingIn(false);
                    if (!res.ok) {
                      setLoginError(res.error || 'تعذر تسجيل الدخول بحساب المالك.');
                    }
                  }}
                  className="w-full py-3 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-400 dark:disabled:bg-zinc-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loggingIn ? 'جاري التحقق...' : 'دخول مباشر بحساب مالك المتجر (Google)'}</span>
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      اسم المستخدم
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="newshoes2026"
                      dir="ltr"
                      className={`${inputClass} text-right font-mono-num`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        dir="ltr"
                        className={`${inputClass} pl-10 text-right font-mono-num`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3.5 py-2.5 leading-relaxed">
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full py-3 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-400 dark:disabled:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    {loggingIn ? 'جاري التحقق...' : 'دخول إلى لوحة التحكم'}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
                  <span className="px-3 text-xs text-zinc-500 dark:text-zinc-400">أو</span>
                  <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
                </div>

                <button
                  type="button"
                  disabled={loggingIn}
                  onClick={async () => {
                    setLoginError('');
                    setLoggingIn(true);
                    const res = await loginAdminWithOwnerGoogle();
                    setLoggingIn(false);
                    if (!res.ok) {
                      setLoginError(res.error || 'تعذر تسجيل الدخول بحساب المالك.');
                    }
                  }}
                  className="w-full py-2.5 px-4 glass-chip rounded-lg text-sm font-semibold text-[#0F172A] dark:text-zinc-100 hover:border-[#1D3A72] dark:hover:border-[#E6C08A] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
                  <span>دخول مباشر بحساب مالك المتجر (Google)</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-8 lg:py-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Admin Top Header */}
        <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              لوحة التحكم · الحساب الإداري{' '}
              <span className="font-mono-num text-[#0F172A] dark:text-zinc-200">
                {adminSession.username}
              </span>
            </p>
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-zinc-100 mt-0.5">
              إدارة متجر {settings.storeName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user && !cloudAccessError && allProducts.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedDatabase()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D3A72] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-[#142B57] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Database className="w-4 h-4" />
                <span>{seeding ? 'جاري التعبئة...' : 'تعبئة المنتجات الافتراضية في القاعدة'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void logoutAdminPortal()}
              className="inline-flex items-center gap-2 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>خروج من الإدارة</span>
            </button>
          </div>
        </div>

        {/* Cloud Write Authorization Banner */}
        {(!user || cloudAccessError) && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-sm font-bold text-amber-950 dark:text-amber-200">
                تفعيل جلسة الحفظ السحابي على Firebase
              </h2>
              <p className="text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
                لأسباب أمنية لحماية قاعدة بيانات Firestore من التعديل الخارجي، اربط جلسة الكتابة
                بحساب مالك المشروع بضغطة واحدة لتتمكن من حفظ المنتجات والطلبات وتعديل أرقام الدفع
                والتواصل بشكل دائم.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>تفعيل الحفظ السحابي</span>
            </button>
          </div>
        )}

        {/* 4-Column 3D Glass KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Tilt3DCard maxTilt={7} liftY={-4} revealDelay={0} innerClassName="glass-card rounded-2xl p-5 space-y-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">إجمالي المبيعات</span>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-100">
              {formatEGP(kpis.revenue)}
            </p>
          </Tilt3DCard>
          <Tilt3DCard maxTilt={7} liftY={-4} revealDelay={0.05} innerClassName="glass-card rounded-2xl p-5 space-y-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">إجمالي الطلبات</span>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-100">
              {kpis.totalOrders}
            </p>
          </Tilt3DCard>
          <Tilt3DCard maxTilt={7} liftY={-4} revealDelay={0.1} innerClassName="glass-card rounded-2xl p-5 space-y-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">طلبات قيد المراجعة</span>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#1D3A72] dark:text-[#E6C08A]">
              {kpis.pendingCount}
            </p>
          </Tilt3DCard>
          <Tilt3DCard maxTilt={7} liftY={-4} revealDelay={0.15} innerClassName="glass-card rounded-2xl p-5 space-y-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">الأحذية المنشورة</span>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-100">
              {kpis.publishedCount}
            </p>
          </Tilt3DCard>
        </div>

        {/* Visual Analytics Charts (Recharts) */}
        <AdminAnalyticsPanel
          orders={allOrders}
          products={allProducts}
          returnsList={allReturns}
        />

        {/* Admin Section Tabs */}
        <div className="flex items-center gap-1.5 p-1 glass-chip rounded-xl overflow-x-auto w-fit max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>الطلبات ({allOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>المرتجعات ({allReturns.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'alerts'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>تنبيهات المخزون والأسعار ({alertsBadgeCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('accounting')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'accounting'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>الحسابات وصافي الربح</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>المنتجات ({allProducts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coupons')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'coupons'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>كوبونات الخصم ({coupons.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>سلات مهجورة ({abandonedCarts.filter((c) => c.status === 'pending').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>إعدادات الموقع والبريد والتواصل</span>
          </button>
        </div>

        {/* TAB 1: ORDERS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        orderStatusFilter === st
                          ? 'bg-brown-cta border-transparent text-white dark:text-[#0B101B]'
                          : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-500'
                      }`}
                    >
                      {st === 'all' ? 'كل الطلبات' : ORDER_STATUS_LABELS[st]}
                    </button>
                  )
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-lg px-3.5 py-2 cursor-pointer w-fit">
                  <input
                    type="checkbox"
                    checked={autoNotifyCustomer}
                    onChange={(e) => setAutoNotifyCustomer(e.target.checked)}
                    className="w-4 h-4 accent-[#1D3A72] dark:accent-[#E6C08A]"
                  />
                  <Bell className="w-3.5 h-3.5 text-[#1D3A72] dark:text-[#E6C08A]" />
                  <span>إرسال إشعار فوري للعميل داخل الموقع عند تغيير حالة الطلب</span>
                </label>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                لا توجد طلبات في هذا التصنيف حالياً.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const smartWa = getSmartOrderWhatsApp(order, settings.storeName);
                  const allWaPresets = getAllOrderWhatsAppPresets(order, settings.storeName);

                  return (
                    <div
                      key={order.id}
                      className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-200/70 dark:border-zinc-800 pb-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                              #{order.orderNumber}
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="font-semibold text-[#0F172A] dark:text-zinc-100">
                              {order.customerName}
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="font-mono-num text-zinc-600 dark:text-zinc-400">
                              {order.phone}
                            </span>
                            {order.customerEmail && (
                              <>
                                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                                <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                                  {order.customerEmail}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {order.governorate} — {order.address} ·{' '}
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                            {order.paymentReference ? ` (مرجع: ${order.paymentReference})` : ''} ·{' '}
                            {formatArabicDate(order.createdAt)}
                          </p>
                          {order.notes && (
                            <p className="text-xs text-zinc-600 dark:text-zinc-400">
                              ملاحظة العميل: {order.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono-num text-base font-bold text-[#0F172A] dark:text-zinc-100">
                            {formatEGP(order.total)}
                          </span>

                          <select
                            value={order.status}
                            onChange={(e) =>
                              void handleOrderStatusChange(order, e.target.value as OrderStatus)
                            }
                            aria-label="تحديث حالة الطلب"
                            className="bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                          >
                            {(['pending', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {ORDER_STATUS_LABELS[st]}
                                </option>
                              )
                            )}
                          </select>

                          {!order.stockDeducted && order.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleOrderStatusChange(
                                  order,
                                  order.status === 'pending' ? 'processing' : order.status,
                                  true
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1D3A72] hover:bg-[#142B57] text-white text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>تأكيد وخصم المخزون</span>
                            </button>
                          )}

                          {/* Smart Status-Aware WhatsApp Button */}
                          <a
                            href={smartWa.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={smartWa.message}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{smartWa.buttonLabel}</span>
                          </a>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteOrderId(
                                confirmDeleteOrderId === order.id ? null : order.id
                              )
                            }
                            aria-label={`مسح الطلب #${order.orderNumber}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-lg hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>مسح</span>
                          </button>
                        </div>
                      </div>

                      {/* Quick WhatsApp Presets + Transfer Receipt Thumbnail Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                          <span className="font-medium">رسائل واتساب جاهزة:</span>
                          {allWaPresets.map((preset) => (
                            <a
                              key={preset.key}
                              href={preset.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap ${
                                preset.key === order.status
                                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                                  : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-emerald-400'
                              }`}
                            >
                              {preset.shortLabel}
                            </a>
                          ))}
                        </div>

                        {order.paymentReceiptUrl && (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptOrder(order)}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <img
                              src={order.paymentReceiptUrl}
                              alt="إيصال التحويل"
                              className="w-6 h-6 rounded object-cover border border-emerald-300 dark:border-emerald-700"
                            />
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>معاينة إيصال التحويل</span>
                          </button>
                        )}
                      </div>

                      {confirmDeleteOrderId === order.id && (
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs">
                          <span className="font-medium text-red-800 dark:text-red-300">
                            هل أنت متأكد من مسح الطلب <strong className="font-mono-num">#{order.orderNumber}</strong> وكافة بيانات العميل والمنتجات المرتبطة به نهائياً من الموقع؟
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => void handleDeleteOrder(order)}
                              className="px-3.5 py-1.5 bg-red-600 text-white font-semibold rounded-md hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {deletingOrderId === order.id ? 'جاري المسح...' : 'تأكيد المسح النهائي'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-medium rounded-md hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              تراجع
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="divide-y divide-zinc-200/60 dark:divide-zinc-800 text-sm">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.productId}-${item.size}-${idx}`}
                            className="py-2 flex items-center justify-between gap-4"
                          >
                            <span className="text-[#0F172A] dark:text-zinc-200">
                              {item.name} — مقاس{' '}
                              <strong className="font-mono-num">{item.size}</strong> · {item.color} ×{' '}
                              <strong className="font-mono-num">{item.quantity}</strong>
                            </span>
                            <span className="font-mono-num text-zinc-700 dark:text-zinc-300">
                              {formatEGP(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RETURNS & EXCHANGES MANAGEMENT */}
        {activeTab === 'returns' && (
          <AdminReturnsPanel returnsList={allReturns} orders={allOrders} />
        )}

        {/* TAB 3: LOW-STOCK, BACK-IN-STOCK & PRICE DROP ALERTS */}
        {activeTab === 'alerts' && (
          <AdminStockAlertsPanel
            products={allProducts}
            stockAlerts={allStockAlerts}
            priceAlerts={allPriceAlerts}
            onEditProduct={openEditProduct}
            onNotifyPriceAlert={dispatchSinglePriceDropAlert}
          />
        )}

        {/* TAB 4: ACCOUNTING, NET PROFIT & COMPLETE STORE REPORTS */}
        {activeTab === 'accounting' && (
          <AdminAccountingPanel
            orders={allOrders}
            returnsList={allReturns}
            products={allProducts}
            coupons={coupons}
          />
        )}

        {/* TAB: ABANDONED CARTS RECOVERY */}
        {activeTab === 'abandoned' && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              عملاء سابوا منتجات في السلة من غير ما يكملوا الطلب. ابعتلهم رسالة واتساب جاهزة فيها
              محتويات السلة، وعلّم الحالة بعد التواصل.
            </p>
            {abandonedCarts.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
                مفيش سلات مهجورة حالياً.
              </div>
            ) : (
              abandonedCarts.map((cart) => {
                const lines = [
                  `مرحباً ${cart.customerName || 'عميلنا العزيز'}، معاك متجر ${settings.storeName}. لاحظنا إنك سيبت طلبك من غير ما تكمله:`,
                  '',
                  ...(cart.items || []).map(
                    (it, idx) =>
                      `${idx + 1}. ${it.name} — مقاس ${it.size} · ${it.color} × ${it.quantity} (${formatEGP(it.price * it.quantity)})`
                  ),
                  '',
                  `المجموع: ${formatEGP(cart.subtotal)}`,
                  'لو تحب تكمل طلبك أو تسأل عن أي حاجة، رد عليّ هنا.',
                ];
                return (
                  <div key={cart.id} className="glass-card rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                          {cart.customerName}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">{cart.phone}</p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          cart.status === 'pending'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : cart.status === 'recovered'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {cart.status === 'pending' ? 'لسه متابعة' : cart.status === 'recovered' ? 'اتعملت طلب' : 'مُهملة'}
                      </span>
                    </div>
                    <ul className="text-sm text-zinc-700 dark:text-zinc-300 space-y-1">
                      {(cart.items || []).map((it, idx) => (
                        <li key={idx}>
                          {it.name} — مقاس <span className="font-mono-num">{it.size}</span> · {it.color} ×{' '}
                          <span className="font-mono-num">{it.quantity}</span> ({formatEGP(it.price * it.quantity)})
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-sm font-bold font-mono-num text-[#0F172A] dark:text-zinc-100">
                        {formatEGP(cart.subtotal)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={buildWhatsAppLink(cart.phone, lines.join('\n'))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>مراسلة واتساب</span>
                        </a>
                        {cart.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void markAbandonedCartStatus(cart.id, 'recovered').then(() => showToast('اتعلمت كطلب مكتمل')).catch(() => showToast('تعذّر تحديث الحالة', 'error'))}
                              className="px-3.5 py-2 glass-chip text-xs font-bold rounded-lg text-emerald-700 dark:text-emerald-400 cursor-pointer"
                            >
                              اتعملت طلب
                            </button>
                            <button
                              type="button"
                              onClick={() => void markAbandonedCartStatus(cart.id, 'dismissed').then(() => showToast('تم تجاهل السلة', 'info')).catch(() => showToast('تعذّر تحديث الحالة', 'error'))}
                              className="px-3.5 py-2 glass-chip text-xs font-bold rounded-lg text-zinc-600 dark:text-zinc-400 cursor-pointer"
                            >
                              تجاهل
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 5: PRODUCTS MANAGEMENT */}
        {activeTab === 'products' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                أضف أحذية جديدة أو عدّل أسعار البيع والتكلفة (الجملة) والمقاسات المتوفرة في المخزون.
              </p>
              <div className="flex items-center gap-3">
                {user && !cloudAccessError && allProducts.length === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedDatabase()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#0F172A] dark:text-zinc-100 text-sm font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    <span>تعبئة التشكيلة الافتراضية</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateProduct}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة حذاء جديد</span>
                </button>
              </div>
            </div>

            {allProducts.length === 0 ? (
              <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-3">
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  قاعدة المنتجات فارغة حالياً في Firestore
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {user && !cloudAccessError
                    ? 'اضغط على «تعبئة التشكيلة الافتراضية» لإضافة موديلات جاهزة بصور الاستوديو، أو أضف أول حذاء يدوياً.'
                    : 'فعّل الحفظ السحابي بحساب المالك أولاً من الشريط العلوي لتتمكن من تعبئة أو إضافة المنتجات.'}
                </p>
              </div>
            ) : (
              <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 text-xs">
                      <tr>
                        <th className="py-3 px-4 font-semibold">الحذاء</th>
                        <th className="py-3 px-4 font-semibold">الكود</th>
                        <th className="py-3 px-4 font-semibold">القسم</th>
                        <th className="py-3 px-4 font-semibold">البيع / التكلفة</th>
                        <th className="py-3 px-4 font-semibold">ربح القطعة</th>
                        <th className="py-3 px-4 font-semibold">المخزون</th>
                        <th className="py-3 px-4 font-semibold">الحالة</th>
                        <th className="py-3 px-4 font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                      {allProducts.map((p) => {
                        const stock = getTotalStock(p.sizes);
                        const cost = Math.max(0, Number(p.costPrice) || 0);
                        const unitProfit = p.price - cost;
                        const lowSizesCount = ALL_EU_SIZES.filter(
                          (sz) => Number(p.sizes?.[sz] ?? 0) <= 2
                        ).length;
                        return (
                          <tr key={p.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-10 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 overflow-hidden shrink-0">
                                  <ShoeImage
                                    src={p.imageUrl}
                                    alt={p.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <span className="font-semibold text-[#0F172A] dark:text-zinc-100">
                                  {p.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              {p.sku || '—'}
                            </td>
                            <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                              {CATEGORY_LABELS[p.category]}
                            </td>
                            <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                              <div className="font-semibold text-[#0F172A] dark:text-zinc-100">
                                {formatEGP(p.price)}
                              </div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                تكلفة: {formatEGP(cost)}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs font-bold whitespace-nowrap">
                              <span
                                className={
                                  unitProfit >= 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {formatEGP(unitProfit)}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              <div>{stock} قطعة</div>
                              {lowSizesCount > 0 && (
                                <div className="text-[11px] text-amber-700 dark:text-amber-400">
                                  {lowSizesCount} مقاس منخفض/نافد
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <span
                                className={
                                  p.isPublished
                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                    : 'text-zinc-400 dark:text-zinc-500 font-medium'
                                }
                              >
                                {p.isPublished ? 'منشور' : 'مسودة مخفية'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-medium text-[#0F172A] dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>تعديل</span>
                                </button>

                                {confirmDeleteProductId === p.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteProduct(p.id)}
                                      className="px-2.5 py-1.5 bg-red-600 text-white rounded-md text-xs font-medium cursor-pointer"
                                    >
                                      تأكيد الحذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteProductId(null)}
                                      className="px-2 py-1.5 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProductId(p.id)}
                                    aria-label="حذف المنتج"
                                    className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: COUPONS MANAGEMENT */}
        {activeTab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveCoupon}
              className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                إنشاء كود خصم جديد
              </h2>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  الكود (حروف إنجليزية وأرقام)
                </label>
                <input
                  type="text"
                  required
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value.toUpperCase())}
                  placeholder="NEW15"
                  dir="ltr"
                  className={`${inputClass} text-right font-mono-num`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    نوع الخصم
                  </label>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as 'percent' | 'fixed')}
                    className={inputClass}
                  >
                    <option value="percent">نسبة مئوية (%)</option>
                    <option value="fixed">مبلغ ثابت (ج.م)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    القيمة
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={cValue}
                    onChange={(e) => setCValue(e.target.value)}
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  الحد الأدنى للطلب (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cMinOrder}
                  onChange={(e) => setCMinOrder(e.target.value)}
                  className={`${inputClass} font-mono-num`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  وصف مختصر
                </label>
                <input
                  type="text"
                  value={cDescription}
                  onChange={(e) => setCDescription(e.target.value)}
                  placeholder="مثال: خصم موسم الشتاء 15%"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={savingCoupon}
                className="w-full py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
              >
                {savingCoupon ? 'جاري الحفظ...' : 'حفظ كود الخصم'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {coupons.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  لا توجد كوبونات خصم مضافة في قاعدة البيانات بعد.
                </div>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="glass-card rounded-2xl p-5 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                          {c.code}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="font-mono-num text-[#1D3A72] dark:text-blue-400 font-semibold">
                          {c.type === 'percent' ? `${c.value}%` : formatEGP(c.value)}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span
                          className={
                            c.active
                              ? 'text-emerald-700 dark:text-emerald-400 text-xs'
                              : 'text-zinc-400 dark:text-zinc-500 text-xs'
                          }
                        >
                          {c.active ? 'مفعّل' : 'متوقف'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {c.description} (الحد الأدنى:{' '}
                        <span className="font-mono-num">{formatEGP(c.minOrder)}</span>)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleCoupon(c)}
                        className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-[#0F172A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {c.active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCoupon(c.code)}
                        aria-label="حذف الكوبون"
                        className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 6: LIVE STORE SETTINGS, SHIPPING RATES, CONTACT & PAYMENT NUMBERS */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="glass-card rounded-2xl p-6 sm:p-8 space-y-8 max-w-5xl"
          >
            <div className="space-y-1 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-zinc-100">
                تحديث محتوى الموقع وأرقام الدفع والتواصل
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                أي تعديل تحفظه هنا ينعكس فوراً على جميع زوار موقع {settingsDraft.storeName} دون
                الحاجة لتعديل الكود.
              </p>
            </div>

            {/* Section A: Branding & Live Copy */}
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                1. نصوص الواجهة والهوية
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    اسم المتجر
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={settingsDraft.storeName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, storeName: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    نص الشريط الإعلاني العلوي
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  العنوان الرئيسي بالواجهة الافتتاحية (Hero)
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={settingsDraft.heroTitle}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  الوصف الترحيبي أسفل العنوان
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={300}
                  value={settingsDraft.heroSubtitle}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {/* Section B: Contact & WhatsApp Numbers */}
            <div className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                2. أرقام التواصل والواتساب وخدمة العملاء
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    رقم واتساب لاستقبال الطلبات والاستفسارات (بكود الدولة مثال: 201141751758)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    dir="ltr"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                    }
                    className={`${inputClass} text-right font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    رقم الهاتف / خدمة العملاء الظاهر للعملاء
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    dir="ltr"
                    value={settingsDraft.supportPhone}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, supportPhone: e.target.value })
                    }
                    className={`${inputClass} text-right font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    بريد خدمة العملاء
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    dir="ltr"
                    value={settingsDraft.supportEmail}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })
                    }
                    className={`${inputClass} text-right font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    العنوان / منطقة الخدمة
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={settingsDraft.storeAddress}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, storeAddress: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Section C: Payment Numbers & Shipping Fees */}
            <div className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                3. أرقام الدفع ومصاريف الشحن
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    رقم محفظة فودافون كاش (اتركه فارغاً لإخفاء الخيار)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    dir="ltr"
                    value={settingsDraft.vodafoneCashNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, vodafoneCashNumber: e.target.value })
                    }
                    className={`${inputClass} text-right font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    حساب أو رقم إنستاباي / InstaPay (اتركه فارغاً لإخفاء الخيار)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    dir="ltr"
                    value={settingsDraft.instapayHandle}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, instapayHandle: e.target.value })
                    }
                    className={`${inputClass} text-right font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    حد الشحن المجاني (ج.م)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.freeShippingThreshold}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        freeShippingThreshold: Number(e.target.value) || 0,
                      })
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    سعر الشحن الأساسي للقاهرة والجيزة (ج.م)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.defaultShippingFee}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        defaultShippingFee: Number(e.target.value) || 0,
                      })
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F172A] dark:text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.codEnabled}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, codEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#0F172A] dark:accent-blue-500"
                />
                <span>تفعيل الدفع عند الاستلام (Cash on Delivery)</span>
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  تعليمات الدفع الظاهرة في صفحة إتمام الطلب
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={settingsDraft.paymentInstructions}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, paymentInstructions: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {/* Section D: Governorate & Region Shipping Costs */}
            <AdminShippingRatesEditor
              settingsDraft={settingsDraft}
              onChangeDraft={setSettingsDraft}
              onQuickSave={saveDraftSettingsNow}
              saving={savingSettings}
            />

            {/* Section E: In-App Customer Notifications & Optional SMTP/Resend Email */}
            <div className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
                  <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                    4. إشعارات العملاء وتحديثات الطلبات
                  </h3>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {emailStatus.configured
                    ? `الإشعارات الفورية + البريد (${emailStatus.provider === 'resend' ? 'Resend' : 'SMTP'}) مفعّلة`
                    : 'الإشعارات الفورية داخل الموقع وواتساب مفعّلة'}
                </span>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                عند تحديث حالة أي طلب من لوحة التحكم، يصل للعميل إشعار فوري داخل حسابه في المتجر، كما يمكنك مراسلته مباشرة عبر واتساب بنقرة واحدة من بطاقة الطلب.
              </p>

              {emailStatus.configured && (
                <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
                  <input
                    type="email"
                    dir="ltr"
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                    placeholder="customer@example.com"
                    className={`${inputClass} text-right font-mono-num flex-1`}
                  />
                  <button
                    type="button"
                    disabled={sendingTestEmail}
                    onClick={() => void handleSendTestEmail()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingTestEmail ? 'جاري الإرسال...' : 'إرسال بريد تجريبي'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-3 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ وتحديث المتجر الآن'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ADD / EDIT PRODUCT MODAL */}
        {productModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setProductModalOpen(false)}
          >
            <div
              className="glass-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-4">
                <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                  {editingProductId ? 'تعديل بيانات الحذاء' : 'إضافة حذاء جديد'}
                </h2>
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      اسم الحذاء *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      className={modalInputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      كود المنتج (SKU)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      dir="ltr"
                      value={pSku}
                      onChange={(e) => setPSku(e.target.value.toUpperCase())}
                      placeholder="NS-108"
                      className={`${modalInputClass} text-right font-mono-num uppercase`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      القسم *
                    </label>
                    <select
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value as ShoeCategory)}
                      className={modalInputClass}
                    >
                      {(['sneakers', 'running', 'classic', 'summer', 'casual', 'boots'] as ShoeCategory[]).map(
                        (c) => (
                          <option key={c} value={c}>
                            {CATEGORY_LABELS[c]}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      السعر الحالي (ج.م) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                      className={`${modalInputClass} font-mono-num`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      السعر قبل الخصم (0 إذا لا يوجد خصم)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pOldPrice}
                      onChange={(e) => setPOldPrice(e.target.value)}
                      className={`${modalInputClass} font-mono-num`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      سعر التكلفة / الجملة (ج.م) — للأدمن فقط
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pCostPrice}
                      onChange={(e) => setPCostPrice(e.target.value)}
                      className={`${modalInputClass} font-mono-num`}
                    />
                    {Number(pPrice) > 0 && (
                      <p className="text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400">
                        ربح القطعة: {formatEGP((Number(pPrice) || 0) - (Number(pCostPrice) || 0))} (
                        {Math.round(
                          (((Number(pPrice) || 0) - (Number(pCostPrice) || 0)) /
                            Math.max(1, Number(pPrice) || 1)) *
                            100
                        )}
                        %)
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      الخامة *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={pMaterial}
                      onChange={(e) => setPMaterial(e.target.value)}
                      className={modalInputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      الألوان المتوفرة (افصل بفاصلة)
                    </label>
                    <input
                      type="text"
                      value={pColorsText}
                      onChange={(e) => setPColorsText(e.target.value)}
                      placeholder="أبيض، أسود، رمادي"
                      className={modalInputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    الوصف *
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={1200}
                    value={pDescription}
                    onChange={(e) => setPDescription(e.target.value)}
                    className={modalInputClass}
                  />
                </div>

                {/* Image Picker & Custom URL */}
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    صورة الحذاء (اختر من صور الاستوديو أو الصق رابط صورة)
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STUDIO_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setPImageUrl(preset.url)}
                        className={`aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                          pImageUrl === preset.url
                            ? 'border-[#1D3A72] dark:border-blue-500'
                            : 'border-zinc-200 dark:border-zinc-700'
                        }`}
                        title={preset.label}
                      >
                        <ShoeImage
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={500}
                    dir="ltr"
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="https://... أو مسار الصورة"
                    className={`${modalInputClass} text-xs text-right font-mono-num`}
                  />
                </div>

                {/* Per-Size Stock Grid */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    الكمية المتوفرة لكل مقاس (EU)
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                    {ALL_EU_SIZES.map((sz) => (
                      <div key={sz} className="space-y-1 text-center">
                        <span className="text-xs font-mono-num text-zinc-600 dark:text-zinc-400 block">
                          {sz}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={pSizes[sz] ?? 0}
                          onChange={(e) =>
                            setPSizes({ ...pSizes, [sz]: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full px-1.5 py-1.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded text-center text-xs font-mono-num"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-[#0F172A] dark:text-zinc-200">
                  <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pPublished}
                      onChange={(e) => setPPublished(e.target.checked)}
                      className="w-4 h-4 accent-[#0F172A] dark:accent-blue-500"
                    />
                    <span>منشور في المتجر</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pFeatured}
                      onChange={(e) => setPFeatured(e.target.checked)}
                      className="w-4 h-4 accent-[#0F172A] dark:accent-blue-500"
                    />
                    <span>عرض ضمن الموديلات المميزة</span>
                  </label>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="px-4 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-6 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer disabled:bg-zinc-400 dark:disabled:bg-zinc-700"
                  >
                    {savingProduct ? 'جاري الحفظ...' : 'حفظ المنتج'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* TRANSFER RECEIPT SCREENSHOT PREVIEW MODAL */}
        {viewingReceiptOrder && viewingReceiptOrder.paymentReceiptUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setViewingReceiptOrder(null)}
          >
            <div
              className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                    إيصال التحويل — طلب #{viewingReceiptOrder.orderNumber}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {viewingReceiptOrder.customerName} ·{' '}
                    {PAYMENT_METHOD_LABELS[viewingReceiptOrder.paymentMethod]} ·{' '}
                    <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                      {formatEGP(viewingReceiptOrder.total)}
                    </span>
                    {viewingReceiptOrder.paymentReference
                      ? ` · مرجع: ${viewingReceiptOrder.paymentReference}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingReceiptOrder(null)}
                  className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-2 flex items-center justify-center">
                <img
                  src={viewingReceiptOrder.paymentReceiptUrl}
                  alt={`إيصال تحويل طلب #${viewingReceiptOrder.orderNumber}`}
                  className="max-h-[58vh] w-auto object-contain rounded"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                {!viewingReceiptOrder.stockDeducted && viewingReceiptOrder.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleOrderStatusChange(viewingReceiptOrder, 'processing', true);
                      setViewingReceiptOrder(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1D3A72] hover:bg-[#142B57] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>تأكيد التحويل وخصم المخزون فوراً</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingReceiptOrder(null)}
                  className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
