import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Cloud,
  Heart,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  TrendingDown,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppLink,
  cancelOwnOrder,
  deleteReturnRequest,
  formatArabicDate,
  subscribeUserOrders,
  subscribeUserReturns,
  updateUserProfile,
} from '../services/storeService';
import {
  formatEGP,
  getShippingRegionsList,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  REFUND_METHOD_LABELS,
  RETURN_STATUS_LABELS,
  RETURN_TYPE_LABELS,
  type Order,
  type OrderStatus,
  type Product,
  type ReturnRequest,
  type ReturnStatus,
} from '../types/store';
import { calcLoyaltyDiscount } from '../types/store';
import { GuestOrderTracker } from './GuestOrderTracker';
import { OrderInvoice } from './OrderInvoice';
import { ProductCard } from './ProductCard';
import { ReturnRequestModal } from './ReturnRequestModal';
import { ShoeImage } from './ShoeImage';
import {
  detectGovernorateMismatch,
  isGibberishText,
  validateEgyptianPhone,
} from '../utils/addressValidator';

interface AccountOrdersViewProps {
  onSelectProduct: (product: Product, scrollToReviews?: boolean) => void;
}

const PROGRESS_STEPS: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered'];
const RETURN_PROGRESS_STEPS: ReturnStatus[] = ['pending', 'approved', 'received', 'completed'];

export const AccountOrdersView: React.FC<AccountOrdersViewProps> = ({ onSelectProduct }) => {
  const {
    user,
    userProfile,
    userPriceAlerts,
    removePriceAlert,
    userNotifications,
    unreadNotificationsCount,
    markAllNotificationsAsRead,
    products,
    wishlist,
    clearWishlist,
    setWishlistOpen,
    settings,
    signInWithGoogle,
    logoutUser,
    refreshUserProfile,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<'orders' | 'returns' | 'price_alerts' | 'wishlist' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [withdrawingReturnId, setWithdrawingReturnId] = useState<string | null>(null);
  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);

  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [address, setAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<{
    phone?: string;
    governorate?: string;
    address?: string;
  }>({});
  const [confirmClearWishlist, setConfirmClearWishlist] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setPhone(userProfile.phone || '');
      setGovernorate(userProfile.governorate || 'القاهرة');
      setAddress(userProfile.address || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setReturnsList([]);
      return;
    }
    setLoadingOrders(true);
    const unsubOrders = subscribeUserOrders(
      user.uid,
      (list) => {
        setOrders(list);
        setLoadingOrders(false);
      },
      () => {
        setLoadingOrders(false);
      }
    );
    const unsubReturns = subscribeUserReturns(
      user.uid,
      (list) => {
        setReturnsList(list);
      },
      () => {
        setReturnsList([]);
      }
    );
    return () => {
      unsubOrders();
      unsubReturns();
    };
  }, [user]);

  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const nextErrors: { phone?: string; governorate?: string; address?: string } = {};
    let cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanPhone) {
      const phoneCheck = validateEgyptianPhone(cleanPhone);
      if (!phoneCheck.valid) {
        nextErrors.phone = phoneCheck.error || 'يرجى إدخال رقم موبايل مصري صحيح.';
      } else {
        cleanPhone = phoneCheck.normalized;
      }
    }

    if (cleanAddress) {
      if (cleanAddress.length < 10 || isGibberishText(cleanAddress, 5)) {
        nextErrors.address =
          'يرجى كتابة عنوان حقيقي ومفصل (الحي/المدينة، اسم الشارع، رقم العمارة والشقة).';
      } else {
        const mismatchGov = detectGovernorateMismatch(governorate, cleanAddress, '');
        if (mismatchGov) {
          nextErrors.governorate = `العنوان المكتوب يتبع محافظة «${mismatchGov}» بينما المحافظة المختارة هي «${governorate}». يرجى تصحيح المحافظة أو العنوان.`;
        }
      }
    }

    setProfileErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showToast('يرجى مراجعة رقم الموبايل أو العنوان قبل الحفظ.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      await updateUserProfile(user.uid, {
        phone: cleanPhone,
        governorate,
        address: cleanAddress,
      });
      setPhone(cleanPhone);
      await refreshUserProfile();
      showToast('تم حفظ بيانات التوصيل بنجاح');
    } catch {
      showToast('تعذر حفظ البيانات حالياً', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelOwnOrder(orderId);
      showToast('تم إلغاء الطلب بنجاح', 'info');
    } catch {
      showToast('تعذر إلغاء الطلب. ربما بدأ تجهيزه بالفعل.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handleWithdrawReturn = async (ret: ReturnRequest) => {
    setWithdrawingReturnId(ret.id);
    try {
      await deleteReturnRequest(ret.id);
      showToast(`تم سحب طلب المرتجع #${ret.returnNumber}`, 'info');
    } catch {
      showToast('تعذر سحب طلب المرتجع حالياً.', 'error');
    } finally {
      setWithdrawingReturnId(null);
    }
  };

  const canAcceptReturns =
    settings.returnsEnabled !== false &&
    (settings.exchangesEnabled !== false || settings.refundsEnabled !== false);

  return (
    <div className="py-10 lg:py-14">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Account Header */}
        <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {user ? (
            <>
              <div className="flex items-center gap-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'صورة الحساب'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full border border-zinc-200 dark:border-zinc-700 object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                    <UserIcon className="w-6 h-6 text-zinc-500 dark:text-zinc-400" />
                  </div>
                )}
                <div>
                  <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-zinc-100">
                    {user.displayName || 'عميل New Shoes'}
                  </h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void logoutUser()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-zinc-100">
                  حسابك وطلباتك في {settings.storeName}
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  سجّل الدخول بحساب جوجل لمتابعة حالة شحن طلباتك وحفظ عنوان التوصيل والمفضلة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>تسجيل الدخول بحساب جوجل</span>
              </button>
            </>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-1 glass-chip rounded-xl overflow-x-auto w-fit max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>طلباتي ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>المرتجعات ({returnsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('price_alerts')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'price_alerts'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <TrendingDown className="w-4 h-4" />
            <span>تنبيهات الأسعار ({userPriceAlerts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wishlist')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'wishlist'
                ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>قائمة الرغبات ({wishlistProducts.length})</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>عنوان التوصيل</span>
            </button>
          )}
        </div>

        {user && (
          <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  نقاط الولاء: <span className="font-mono-num">{Math.max(0, Math.floor(Number(userProfile?.loyaltyPoints || 0)))}</span> نقطة
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  كل 100 جنيه = نقطة، والنقطة = جنيه خصم في طلبك الجاي.
                  {calcLoyaltyDiscount(userProfile?.loyaltyPoints || 0) > 0 && (
                    <> قيمتها دلوقتي <strong className="font-mono-num">{formatEGP(calcLoyaltyDiscount(userProfile?.loyaltyPoints || 0))}</strong>.</>
                  )}
                </p>
              </div>
            </div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">فعّل «استخدام النقاط» عند إتمام الطلب.</span>
          </div>
        )}

        {!user && <GuestOrderTracker />}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {user && userNotifications.length > 0 && (
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#1D3A72] dark:text-blue-400" />
                    <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                      آخر تحديثات وإشعارات طلباتك ({userNotifications.length})
                    </h2>
                  </div>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsAsRead()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1D3A72] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>تحديد كمقروء</span>
                    </button>
                  )}
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {userNotifications.slice(0, 4).map((ntf) => (
                    <div key={ntf.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#0F172A] dark:text-zinc-100">
                          {ntf.title}
                        </p>
                        <p className="text-zinc-600 dark:text-zinc-400">{ntf.message}</p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-400 shrink-0">
                        {ntf.emailSent && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Mail className="w-3 h-3" />
                            <span>بالبريد</span>
                          </span>
                        )}
                        <span>{formatArabicDate(ntf.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!user ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  سجّل الدخول بحساب جوجل لعرض سجل طلباتك وتتبع الشحن.
                </p>
              </div>
            ) : loadingOrders ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                جاري تحميل طلباتك...
              </div>
            ) : orders.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-2">
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  لا توجد طلبات حتى الآن
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  عندما تكمل أول طلب لك، ستظهر جميع تفاصيله ومراحل شحنه هنا.
                </p>
              </div>
            ) : (
              orders.map((order) => {
                const currentStepIndex = PROGRESS_STEPS.indexOf(order.status);
                return (
                  <div
                    key={order.id}
                    className="glass-card rounded-2xl p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                            #{order.orderNumber}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {formatArabicDate(order.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {order.governorate}
                          </span>
                          {order.paymentReceiptUrl && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              · <ImageIcon className="w-3 h-3" /> مرفق إيصال التحويل
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span
                          className={`text-xs font-semibold ${
                            order.status === 'cancelled'
                              ? 'text-red-600 dark:text-red-400'
                              : order.status === 'delivered'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#1D3A72] dark:text-blue-400'
                          }`}
                        >
                          الحالة: {ORDER_STATUS_LABELS[order.status]}
                        </span>
                        <span className="font-mono-num text-base font-bold text-[#0F172A] dark:text-zinc-100">
                          {formatEGP(order.total)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Progress Steps */}
                    {order.status !== 'cancelled' && (
                      <div className="grid grid-cols-4 gap-2">
                        {PROGRESS_STEPS.map((step, idx) => {
                          const done = currentStepIndex >= idx;
                          return (
                            <div key={step} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-full ${
                                  done
                                    ? 'bg-[#1D3A72] dark:bg-blue-500'
                                    : 'bg-zinc-200 dark:bg-zinc-800'
                                }`}
                              />
                              <span
                                className={`block text-[11px] sm:text-xs ${
                                  done
                                    ? 'text-[#0F172A] dark:text-zinc-100 font-medium'
                                    : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[step]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {(order.loyaltyEarned || 0) > 0 && <>كسبت <strong className="font-mono-num">+{order.loyaltyEarned}</strong> نقطة من الطلب ده · </>}
                        {(order.loyaltyRedeemed || 0) > 0 && <>استخدمت <strong className="font-mono-num">{order.loyaltyRedeemed}</strong> نقطة · </>}
                        فاتورتك جاهزة للتحميل أو الطباعة
                      </span>
                      <OrderInvoice order={order} settings={settings} />
                    </div>

                    {/* Items List */}
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                      {order.items.map((item, idx) => {
                        const matchedProduct = products.find((p) => p.id === item.productId);
                        return (
                          <div
                            key={`${item.productId}-${item.size}-${idx}`}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                                {item.name}
                              </span>
                              <span className="text-xs text-zinc-500 dark:text-zinc-400 mr-2">
                                (مقاس <span className="font-mono-num">{item.size}</span> ·{' '}
                                {item.color} ×{' '}
                                <span className="font-mono-num">{item.quantity}</span>)
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              {order.status !== 'cancelled' && matchedProduct && (
                                <button
                                  type="button"
                                  onClick={() => onSelectProduct(matchedProduct, true)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                                >
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                  <span>قيّم هذا الحذاء</span>
                                </button>
                              )}
                              <span className="font-mono-num text-zinc-700 dark:text-zinc-300">
                                {formatEGP(item.price * item.quantity)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <a
                        href={buildWhatsAppLink(
                          settings.whatsappNumber,
                          `مرحباً ${settings.storeName}، أريد المتابعة بخصوص طلبي رقم ${order.orderNumber}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>متابعة الطلب عبر واتساب</span>
                      </a>

                      <div className="flex flex-wrap items-center gap-4">
                        {(() => {
                          const existingReturn = returnsList.find((r) => r.orderId === order.id);
                          if (existingReturn) {
                            return (
                              <button
                                type="button"
                                onClick={() => setActiveTab('returns')}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>
                                  مرتجع #{existingReturn.returnNumber} (
                                  {RETURN_STATUS_LABELS[existingReturn.status]})
                                </span>
                              </button>
                            );
                          }
                          if (canAcceptReturns && order.status !== 'cancelled') {
                            return (
                              <button
                                type="button"
                                onClick={() => setReturnModalOrder(order)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>طلب استرجاع / استبدال</span>
                              </button>
                            );
                          }
                          return null;
                        })()}

                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={cancellingId === order.id}
                            onClick={() => void handleCancelOrder(order.id)}
                            className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {cancellingId === order.id ? 'جاري الإلغاء...' : 'إلغاء الطلب'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Returns & Exchanges Tab */}
        {activeTab === 'returns' && (
          <div className="space-y-4">
            {settings.returnPolicyText && (
              <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    سياسة الاسترجاع والاستبدال ({settings.returnWindowDays ?? 14} يوماً)
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {settings.returnPolicyText}
                  </p>
                </div>
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-mono-num whitespace-nowrap shrink-0">
                  رسوم شحن المرتجع:{' '}
                  {Number(settings.returnShippingFee ?? 0) > 0
                    ? formatEGP(Number(settings.returnShippingFee))
                    : 'مجانية'}
                </span>
              </div>
            )}

            {!user ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
                سجّل الدخول بحساب جوجل لمتابعة طلبات المرتجعات والاستبدال.
              </div>
            ) : returnsList.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-2">
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  لا توجد طلبات مرتجع أو استبدال حالياً
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  يمكنك تقديم طلب استبدال مقاس أو استرجاع بسهولة من تبويب «طلباتي» بجانب أي طلب.
                </p>
              </div>
            ) : (
              returnsList.map((ret) => {
                const stepIdx = RETURN_PROGRESS_STEPS.indexOf(ret.status);
                return (
                  <div
                    key={ret.id}
                    className="glass-card rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                            #{ret.returnNumber}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="text-xs font-semibold text-[#1D3A72] dark:text-blue-400">
                            {RETURN_TYPE_LABELS[ret.requestType]}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                            الطلب #{ret.orderNumber}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          السبب: {ret.reason} · {formatArabicDate(ret.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span
                          className={`text-xs font-semibold ${
                            ret.status === 'rejected'
                              ? 'text-red-600 dark:text-red-400'
                              : ret.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#1D3A72] dark:text-blue-400'
                          }`}
                        >
                          {RETURN_STATUS_LABELS[ret.status]}
                        </span>
                        {ret.requestType === 'refund' && (
                          <span className="font-mono-num text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                            {formatEGP(ret.refundAmount)}
                          </span>
                        )}
                      </div>
                    </div>

                    {ret.status !== 'rejected' && (
                      <div className="grid grid-cols-4 gap-2">
                        {RETURN_PROGRESS_STEPS.map((step, idx) => {
                          const done = stepIdx >= idx;
                          return (
                            <div key={step} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-full ${
                                  done
                                    ? 'bg-[#1D3A72] dark:bg-blue-500'
                                    : 'bg-zinc-200 dark:bg-zinc-800'
                                }`}
                              />
                              <span
                                className={`block text-[11px] sm:text-xs ${
                                  done
                                    ? 'text-[#0F172A] dark:text-zinc-100 font-medium'
                                    : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              >
                                {RETURN_STATUS_LABELS[step]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
                      {ret.requestType === 'exchange' && ret.requestedSize && (
                        <p>
                          المقاس البديل المطلوب:{' '}
                          <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                            {ret.requestedSize}
                          </strong>
                        </p>
                      )}
                      {ret.requestType === 'refund' && (
                        <p>
                          طريقة الاسترداد: {REFUND_METHOD_LABELS[ret.refundMethod]}
                          {ret.refundAccount ? ` (${ret.refundAccount})` : ''}
                        </p>
                      )}
                      {ret.adminNotes && (
                        <div className="mt-2 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-[#0F172A] dark:text-zinc-200">
                          <span className="font-semibold text-[#1D3A72] dark:text-blue-400">
                            رد إدارة المتجر:{' '}
                          </span>
                          {ret.adminNotes}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <a
                        href={buildWhatsAppLink(
                          settings.whatsappNumber,
                          `مرحباً ${settings.storeName}، أريد المتابعة بخصوص طلب المرتجع رقم ${ret.returnNumber} للطلب ${ret.orderNumber}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>متابعة المرتجع عبر واتساب</span>
                      </a>

                      {ret.status === 'pending' && (
                        <button
                          type="button"
                          disabled={withdrawingReturnId === ret.id}
                          onClick={() => void handleWithdrawReturn(ret)}
                          className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {withdrawingReturnId === ret.id ? 'جاري السحب...' : 'سحب طلب المرتجع'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Price Alerts Tab */}
        {activeTab === 'price_alerts' && (
          <div className="space-y-4">
            {!user ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
                سجّل الدخول بحساب جوجل لعرض وإدارة تنبيهات انخفاض السعر الخاصة بك.
              </div>
            ) : userPriceAlerts.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-2">
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  لم تفعّل أي تنبيه لانخفاض السعر بعد
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  افتح أي حذاء واضغط على «تنبيه انخفاض السعر» ليصلك إشعار بريدي وفوري بمجرد عمل خصم عليه.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {userPriceAlerts.map((alert) => {
                  const matchedProduct = products.find((p) => p.id === alert.productId);
                  const livePrice = matchedProduct ? matchedProduct.price : alert.notifiedPrice || alert.initialPrice;
                  const dropped = livePrice < alert.initialPrice;
                  const saved = Math.max(0, alert.initialPrice - livePrice);

                  return (
                    <div
                      key={alert.id}
                      className={`glass-card rounded-2xl p-5 flex items-start gap-4 border ${
                        dropped || alert.status === 'notified'
                          ? 'border-emerald-300/80 dark:border-emerald-700/70'
                          : 'border-zinc-200/80 dark:border-zinc-800'
                      }`}
                    >
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
                        <ShoeImage
                          src={matchedProduct?.imageUrl || alert.productImageUrl}
                          alt={alert.productName}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100 truncate">
                            {matchedProduct?.name || alert.productName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => void removePriceAlert(alert.id)}
                            aria-label="إلغاء التنبيه"
                            title="إلغاء التنبيه"
                            className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-baseline gap-2 font-mono-num text-xs">
                          <span className="text-sm font-bold text-[#0F172A] dark:text-white">
                            {formatEGP(livePrice)}
                          </span>
                          {dropped && (
                            <>
                              <span className="text-zinc-400 line-through">
                                {formatEGP(alert.initialPrice)}
                              </span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                وفّر {formatEGP(saved)}
                              </span>
                            </>
                          )}
                        </div>

                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 break-all">
                          البريد: <span className="font-mono-num">{alert.email}</span>
                          {alert.targetPrice > 0
                            ? ` · السعر المستهدف: ${formatEGP(alert.targetPrice)}`
                            : ' · تنبيه عند أي خصم'}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span
                            className={`text-[11px] font-semibold ${
                              dropped || alert.status === 'notified'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#1D3A72] dark:text-[#E6C08A]'
                            }`}
                          >
                            {dropped
                              ? 'انخفض السعر الآن!'
                              : alert.status === 'notified'
                                ? 'تم إرسال إشعار الخصم'
                                : 'مراقبة السعر مفعّلة'}
                          </span>

                          {matchedProduct && (
                            <button
                              type="button"
                              onClick={() => onSelectProduct(matchedProduct)}
                              className="text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                            >
                              {dropped ? 'اشترِ بالعرض الآن' : 'عرض الحذاء'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Wishlist Tab */}
        {activeTab === 'wishlist' && (
          <div className="space-y-5">
            <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 dark:bg-red-400/15 flex items-center justify-center shrink-0">
                  <Cloud
                    className={`w-5 h-5 ${
                      user
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[#1D3A72] dark:text-[#E6C08A]'
                    }`}
                  />
                </div>
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-zinc-100">
                    {user
                      ? 'قائمة رغباتك محفوظة ومتزامنة سحابياً'
                      : 'قائمة رغباتك محفوظة مؤقتاً على هذا الجهاز'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {user
                      ? 'تُحفظ تلقائياً في حسابك ويمكنك الوصول إليها من أي جهاز في أي وقت.'
                      : 'سجّل الدخول بحساب جوجل لحفظ القائمة سحابياً ومزامنتها تلقائياً على جميع أجهزتك.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>مزامنة بحساب جوجل</span>
                  </button>
                )}

                {wishlistProducts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setWishlistOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-white/60 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                      <span>إضافة سريعة للسلة</span>
                    </button>

                    {confirmClearWishlist ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void clearWishlist();
                            setConfirmClearWishlist(false);
                          }}
                          className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
                        >
                          تأكيد الإفراغ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearWishlist(false)}
                          className="px-2.5 py-2 rounded-lg text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearWishlist(true)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إفراغ القائمة</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {wishlistProducts.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/10 flex items-center justify-center mb-2">
                  <Heart className="w-6 h-6 text-red-500" />
                </div>
                <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                  قائمة الرغبات فارغة حالياً
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  اضغط على أيقونة القلب على أي حذاء يعجبك لحفظه هنا والعودة إليه لاحقاً بسهولة.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {wishlistProducts.map((p) => (
                  <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saved Address Tab */}
        {activeTab === 'profile' && user && (
          <form
            onSubmit={handleSaveProfile}
            className="glass-card rounded-2xl p-6 max-w-xl space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
              بيانات التوصيل الافتراضية
            </h2>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                رقم الموبايل
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (profileErrors.phone) setProfileErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                dir="ltr"
                placeholder="01012345678"
                className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm text-right font-mono-num focus:outline-none ${
                  profileErrors.phone
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                }`}
              />
              {profileErrors.phone && (
                <p className="text-xs text-red-600 dark:text-red-400">{profileErrors.phone}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                المحافظة
              </label>
              <select
                value={governorate}
                onChange={(e) => {
                  setGovernorate(e.target.value);
                  if (profileErrors.governorate) {
                    setProfileErrors((prev) => ({ ...prev, governorate: undefined }));
                  }
                }}
                className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm focus:outline-none ${
                  profileErrors.governorate
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                }`}
              >
                {getShippingRegionsList(settings).map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
              {profileErrors.governorate && (
                <p className="text-xs text-red-600 dark:text-red-400">{profileErrors.governorate}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                العنوان التفصيلي
              </label>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (profileErrors.address || profileErrors.governorate) {
                    setProfileErrors((prev) => ({
                      ...prev,
                      address: undefined,
                      governorate: undefined,
                    }));
                  }
                }}
                placeholder="مثال: مدينة نصر، شارع عباس العقاد، عمارة 14، شقة/دور 3، بجوار بنك مصر"
                className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm focus:outline-none ${
                  profileErrors.address
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                }`}
              />
              {profileErrors.address ? (
                <p className="text-xs text-red-600 dark:text-red-400">{profileErrors.address}</p>
              ) : (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  يتم التحقق من صحة رقم الموبايل ومطابقة العنوان للمحافظة قبل الحفظ، وتأكيده على الخريطة مجاناً عند إتمام الطلب.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer disabled:bg-zinc-400 dark:disabled:bg-zinc-700"
            >
              {savingProfile ? 'جاري الحفظ...' : 'حفظ البيانات'}
            </button>
          </form>
        )}
      </div>

      <ReturnRequestModal
        order={returnModalOrder}
        onClose={() => setReturnModalOrder(null)}
        onCreated={() => setActiveTab('returns')}
      />
    </div>
  );
};
