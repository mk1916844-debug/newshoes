import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from '../data/seedData';
import { auth, googleProvider } from '../lib/firebase';
import {
  deletePriceAlert,
  ensureUserProfile,
  markAllNotificationsRead,
  markNotificationRead,
  savePriceAlert,
  subscribePublishedProducts,
  subscribeStoreSettings,
  subscribeUserNotifications,
  subscribeUserOrders,
  subscribeUserPriceAlerts,
  subscribeUserProfile,
  updateUserProfile,
} from '../services/storeService';
import type {
  CartItem,
  CustomerNotification,
  Order,
  PriceAlert,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface AdminSession {
  authenticated: boolean;
  username: string | null;
  token: string | null;
}

export type ThemeMode = 'light' | 'dark';

export interface FlyingCartItem {
  id: number;
  imageUrl: string;
  name: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  size: number;
}

export interface AddToCartOptions {
  sourceElement?: HTMLElement | null;
  openDrawer?: boolean;
}

interface StoreContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  userOrders: Order[];
  userPriceAlerts: PriceAlert[];
  getPriceAlertForProduct: (productId: string) => PriceAlert | undefined;
  upsertPriceAlert: (params: {
    product: Product;
    email: string;
    targetPrice: number;
  }) => Promise<boolean>;
  removePriceAlert: (alertId: string) => Promise<void>;
  userNotifications: CustomerNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (notificationId: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  getVerifiedOrderForProduct: (productId: string) => Order | undefined;
  products: Product[];
  productsLoading: boolean;
  isUsingSeedPreview: boolean;
  settings: StoreSettings;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  flyingItems: FlyingCartItem[];
  cartBumpKey: number;
  wishlist: string[];
  wishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  wishlistBumpKey: number;
  addToCart: (item: CartItem, options?: AddToCartOptions) => void;
  updateCartQty: (productId: string, size: string, color: string, delta: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  clearWishlist: () => Promise<void>;
  signInWithGoogle: () => Promise<User | null>;
  logoutUser: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  adminSession: AdminSession;
  loginAdminPortal: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdminWithOwnerGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logoutAdminPortal: () => Promise<void>;
  toasts: ToastMessage[];
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'new_shoes_cart_v1';
const WISHLIST_STORAGE_KEY = 'new_shoes_wishlist_v1';
const THEME_STORAGE_KEY = 'new_shoes_theme';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [userPriceAlerts, setUserPriceAlerts] = useState<PriceAlert[]>([]);
  const [userNotifications, setUserNotifications] = useState<CustomerNotification[]>([]);
  const knownNotificationIdsRef = useRef<Set<string>>(new Set());
  const notificationsInitializedRef = useRef(false);
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [wishlistBumpKey, setWishlistBumpKey] = useState(0);
  const [flyingItems, setFlyingItems] = useState<FlyingCartItem[]>([]);
  const [cartBumpKey, setCartBumpKey] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [localWishlist, setLocalWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [adminSession, setAdminSession] = useState<AdminSession>({
    authenticated: false,
    username: null,
    token: null,
  });

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist cart & local wishlist
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(localWishlist));
    } catch {
      // Ignore storage quota issues
    }
  }, [localWishlist]);

  // Admin portal token is held strictly in React state memory (SPA navigation preserves it)

  // Firebase Auth listener + Guest-to-Firebase Wishlist Merge + Live Profile Sync
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(firebaseUser);
          let guestIds: string[] = [];
          try {
            const rawLocal = localStorage.getItem(WISHLIST_STORAGE_KEY);
            if (rawLocal) {
              const parsed = JSON.parse(rawLocal);
              if (Array.isArray(parsed)) {
                guestIds = parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
              }
            }
          } catch {
            // Ignore storage read errors
          }

          const existingCloud = Array.isArray(profile.wishlist) ? profile.wishlist : [];
          const newToCloud = guestIds.filter((id) => !existingCloud.includes(id));

          if (newToCloud.length > 0) {
            const merged = Array.from(new Set([...existingCloud, ...newToCloud])).slice(0, 50);
            setUserProfile({ ...profile, wishlist: merged });
            try {
              await updateUserProfile(firebaseUser.uid, { wishlist: merged });
              setLocalWishlist([]);
              showToast(`تمت مزامنة ${newToCloud.length} من أحذيتك المفضلة مع حسابك في Firebase`, 'info');
            } catch (mergeErr) {
              console.error('Failed to merge local wishlist:', mergeErr);
            }
          } else {
            setUserProfile(profile);
            if (guestIds.length > 0) {
              setLocalWishlist([]);
            }
          }

          unsubProfile = subscribeUserProfile(
            firebaseUser.uid,
            (liveProfile) => {
              if (liveProfile) {
                setUserProfile(liveProfile);
              }
            },
            (err) => {
              console.error('User profile live sync error:', err);
            }
          );
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
      } else {
        setUserProfile(null);
      }
    });
    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, [showToast]);

  // Live published products listener
  useEffect(() => {
    const unsub = subscribePublishedProducts(
      (items) => {
        setFirestoreProducts(items);
        setProductsLoading(false);
      },
      (err) => {
        console.error('Products listener error:', err);
        setProductsLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Live store settings listener
  useEffect(() => {
    const unsub = subscribeStoreSettings(
      (liveSettings) => {
        setSettings(liveSettings);
      },
      (err) => {
        console.error('Settings listener error:', err);
      }
    );
    return () => unsub();
  }, []);

  // Live customer orders listener (used for verified-purchase review eligibility)
  useEffect(() => {
    if (!user) {
      setUserOrders([]);
      return;
    }
    const unsub = subscribeUserOrders(
      user.uid,
      (orders) => {
        setUserOrders(orders);
      },
      () => {
        setUserOrders([]);
      }
    );
    return () => unsub();
  }, [user]);

  // Live customer price-drop alerts listener
  useEffect(() => {
    if (!user) {
      setUserPriceAlerts([]);
      return;
    }
    const unsub = subscribeUserPriceAlerts(
      user.uid,
      (alerts) => {
        setUserPriceAlerts(alerts);
      },
      () => {
        setUserPriceAlerts([]);
      }
    );
    return () => unsub();
  }, [user]);

  // Live customer notifications listener (instant order status & restock alerts)
  useEffect(() => {
    knownNotificationIdsRef.current = new Set();
    notificationsInitializedRef.current = false;
    if (!user) {
      setUserNotifications([]);
      return;
    }
    const unsub = subscribeUserNotifications(
      user.uid,
      (list) => {
        if (notificationsInitializedRef.current) {
          const incomingUnread = list.filter(
            (n) => !n.read && !knownNotificationIdsRef.current.has(n.id)
          );
          if (incomingUnread.length > 0) {
            showToast(`${incomingUnread[0].title}: ${incomingUnread[0].message}`, 'info');
          }
        }
        knownNotificationIdsRef.current = new Set(list.map((n) => n.id));
        notificationsInitializedRef.current = true;
        setUserNotifications(list);
      },
      () => {
        setUserNotifications([]);
      }
    );
    return () => unsub();
  }, [user, showToast]);

  const unreadNotificationsCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const markNotificationAsRead = useCallback(async (notificationId: string) => {
    try {
      await markNotificationRead(notificationId);
    } catch {
      // Non-blocking read receipt
    }
  }, []);

  const markAllNotificationsAsRead = useCallback(async () => {
    try {
      await markAllNotificationsRead(userNotifications);
    } catch {
      // Non-blocking read receipt
    }
  }, [userNotifications]);

  const getVerifiedOrderForProduct = useCallback(
    (productId: string) =>
      userOrders.find(
        (o) => o.status !== 'cancelled' && o.items.some((item) => item.productId === productId)
      ),
    [userOrders]
  );

  const getPriceAlertForProduct = useCallback(
    (productId: string) => userPriceAlerts.find((a) => a.productId === productId),
    [userPriceAlerts]
  );

  const upsertPriceAlert = useCallback(
    async (params: { product: Product; email: string; targetPrice: number }): Promise<boolean> => {
      if (!user) {
        showToast('سجّل الدخول بحساب جوجل أولاً لتفعيل تنبيه انخفاض السعر', 'info');
        return false;
      }
      const cleanEmail = params.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        showToast('يرجى إدخال عنوان بريد إلكتروني صحيح', 'error');
        return false;
      }
      if (params.targetPrice > 0 && params.targetPrice >= params.product.price) {
        showToast('يجب أن يكون السعر المستهدف أقل من السعر الحالي للمنتج', 'error');
        return false;
      }
      try {
        await savePriceAlert({
          productId: params.product.id,
          productName: params.product.name,
          productImageUrl: params.product.imageUrl,
          userId: user.uid,
          customerName: userProfile?.displayName || user.displayName || 'عميل New Shoes',
          email: cleanEmail,
          initialPrice: params.product.price,
          targetPrice: params.targetPrice > 0 ? Math.round(params.targetPrice) : 0,
        });
        showToast(
          params.targetPrice > 0
            ? `تم تفعيل تنبيه السعر! سنراسلك على ${cleanEmail} إذا وصل السعر إلى ${Math.round(params.targetPrice).toLocaleString('en-US')} ج.م أو أقل.`
            : `تم تفعيل تنبيه انخفاض السعر! سنرسل لك إشعاراً على ${cleanEmail} فور عمل خصم على هذا الحذاء.`
        );
        return true;
      } catch {
        showToast('تعذر حفظ تنبيه انخفاض السعر حالياً. تأكد من أن المنتج منشور وحاول مجدداً.', 'error');
        return false;
      }
    },
    [user, userProfile, showToast]
  );

  const removePriceAlert = useCallback(
    async (alertId: string) => {
      try {
        await deletePriceAlert(alertId);
        showToast('تم إلغاء تنبيه انخفاض السعر', 'info');
      } catch {
        showToast('تعذر إلغاء التنبيه حالياً', 'error');
      }
    },
    [showToast]
  );

  const isUsingSeedPreview = !productsLoading && firestoreProducts.length === 0;
  const products = useMemo(
    () => (firestoreProducts.length > 0 ? firestoreProducts : INITIAL_PRODUCTS),
    [firestoreProducts]
  );

  const wishlist = useMemo(
    () => (userProfile ? userProfile.wishlist : localWishlist),
    [userProfile, localWishlist]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const addToCart = useCallback(
    (incomingItem: CartItem, options?: AddToCartOptions) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.productId === incomingItem.productId &&
            i.size === incomingItem.size &&
            i.color === incomingItem.color
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(updated[idx].maxStock || 10, updated[idx].quantity + incomingItem.quantity);
          updated[idx] = { ...updated[idx], quantity: nextQty };
          return updated;
        }
        return [...prev, incomingItem];
      });

      const shouldOpenDrawer = options?.openDrawer !== false;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cartBtn =
        typeof document !== 'undefined' ? document.getElementById('navbar-cart-button') : null;

      if (!prefersReducedMotion && cartBtn) {
        const endRect = cartBtn.getBoundingClientRect();
        const sourceRect = options?.sourceElement?.getBoundingClientRect();
        const startX = sourceRect
          ? sourceRect.left + sourceRect.width / 2
          : window.innerWidth / 2;
        const startY = sourceRect
          ? sourceRect.top + sourceRect.height / 2
          : window.innerHeight / 2;
        const flyId = Date.now() + Math.floor(Math.random() * 10000);
        const startSize = sourceRect
          ? Math.min(116, Math.max(72, Math.round(Math.min(sourceRect.width, sourceRect.height) * 0.45)))
          : 88;

        setFlyingItems((prev) => [
          ...prev.slice(-4),
          {
            id: flyId,
            imageUrl: incomingItem.imageUrl,
            name: incomingItem.name,
            startX,
            startY,
            endX: endRect.left + endRect.width / 2,
            endY: endRect.top + endRect.height / 2,
            size: startSize,
          },
        ]);

        window.setTimeout(() => {
          setCartBumpKey((prev) => prev + 1);
          showToast(`تمت إضافة "${incomingItem.name}" (مقاس ${incomingItem.size}) إلى السلة`);
        }, 620);

        window.setTimeout(() => {
          setFlyingItems((prev) => prev.filter((item) => item.id !== flyId));
        }, 760);

        if (shouldOpenDrawer) {
          window.setTimeout(() => {
            setCartOpen(true);
          }, 880);
        }
      } else {
        setCartBumpKey((prev) => prev + 1);
        if (shouldOpenDrawer) {
          setCartOpen(true);
        }
        showToast(`تمت إضافة "${incomingItem.name}" (مقاس ${incomingItem.size}) إلى السلة`);
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback((productId: string, size: string, color: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId === productId && item.size === size && item.color === color) {
            const nextQty = Math.min(item.maxStock || 10, item.quantity + delta);
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null)
    );
  }, []);

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size && item.color === color)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlist.includes(productId);
      if (!exists && wishlist.length >= 50) {
        showToast('وصلت للحد الأقصى لقائمة الرغبات (50 منتجاً). أزل منتجاً لإضافة غيره.', 'info');
        return;
      }
      const next = exists ? wishlist.filter((id) => id !== productId) : [productId, ...wishlist].slice(0, 50);
      if (!exists) {
        setWishlistBumpKey((prev) => prev + 1);
      }

      if (user && userProfile) {
        const previousWishlist = userProfile.wishlist;
        setUserProfile({ ...userProfile, wishlist: next });
        try {
          await updateUserProfile(user.uid, { wishlist: next });
          showToast(
            exists
              ? 'تمت الإزالة من قائمة الرغبات'
              : 'تم الحفظ في قائمة الرغبات ومزامنتها بحسابك',
            exists ? 'info' : 'success'
          );
        } catch {
          setUserProfile({ ...userProfile, wishlist: previousWishlist });
          showToast('تعذر تحديث قائمة الرغبات حالياً', 'error');
        }
      } else {
        setLocalWishlist(next);
        showToast(
          exists
            ? 'تمت الإزالة من قائمة الرغبات'
            : 'تم الحفظ في قائمة الرغبات — سجّل دخولك لحفظها على كل أجهزتك',
          exists ? 'info' : 'success'
        );
      }
    },
    [user, userProfile, wishlist, showToast]
  );

  const clearWishlist = useCallback(async () => {
    if (wishlist.length === 0) return;
    if (user && userProfile) {
      const previousWishlist = userProfile.wishlist;
      setUserProfile({ ...userProfile, wishlist: [] });
      try {
        await updateUserProfile(user.uid, { wishlist: [] });
        showToast('تم إفراغ قائمة الرغبات بنجاح', 'info');
      } catch {
        setUserProfile({ ...userProfile, wishlist: previousWishlist });
        showToast('تعذر إفراغ قائمة الرغبات حالياً', 'error');
      }
    } else {
      setLocalWishlist([]);
      showToast('تم إفراغ قائمة الرغبات', 'info');
    }
  }, [user, userProfile, wishlist.length, showToast]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(result.user);
      setUserProfile(profile);
      showToast(`أهلاً بك ${result.user.displayName || 'في New Shoes'}`);
      return result.user;
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('تعذر إتمام تسجيل الدخول بحساب جوجل. حاول مرة أخرى.', 'error');
      }
      return null;
    }
  }, [showToast]);

  const logoutUser = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    showToast('تم تسجيل الخروج بنجاح', 'info');
  }, [showToast]);

  const refreshUserProfile = useCallback(async () => {
    if (!user) return;
    const profile = await ensureUserProfile(user);
    setUserProfile(profile);
  }, [user]);

  const loginAdminPortal = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return {
            ok: false,
            error:
              'الموقع يعمل على استضافة مجانية بدون خادم خلفي؛ استخدم زر «دخول مباشر بحساب مالك المتجر (Google)» للدخول الآمن.',
          };
        }
        const data = (await res.json()) as {
          authenticated?: boolean;
          username?: string;
          token?: string;
          error?: string;
        };
        if (!res.ok || !data.authenticated || !data.token) {
          return { ok: false, error: data.error || 'بيانات الدخول غير صحيحة.' };
        }
        setAdminSession({
          authenticated: true,
          username: data.username || username,
          token: data.token,
        });
        showToast('تم تسجيل الدخول إلى لوحة الإدارة بنجاح');
        return { ok: true };
      } catch {
        return {
          ok: false,
          error:
            'تعذر الاتصال بخادم التحقق. يمكنك استخدام زر «دخول مباشر بحساب مالك المتجر (Google)».',
        };
      }
    },
    [showToast]
  );

  const loginAdminWithOwnerGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      const profile = await ensureUserProfile(activeUser);
      setUserProfile(profile);
      const email = (activeUser.email || '').toLowerCase();
      const isAuthorizedOwner =
        (activeUser.emailVerified &&
          (email === 'mk1916844@gmail.com' || email === 'newshoes2026@newshoes.store')) ||
        profile.role === 'admin';

      if (!isAuthorizedOwner) {
        return {
          ok: false,
          error: 'هذا الحساب غير مصرح له بإدارة المتجر. يرجى تسجيل الدخول بحساب مالك المتجر.',
        };
      }

      setAdminSession({
        authenticated: true,
        username: activeUser.email || activeUser.displayName || 'owner',
        token: 'firebase-owner-session',
      });
      showToast('تم فتح لوحة الإدارة بحساب المالك بنجاح');
      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('popup-closed-by-user')) {
        return { ok: false, error: 'تم إلغاء نافذة تسجيل الدخول.' };
      }
      return { ok: false, error: 'تعذر التحقق من حساب المالك عبر Google. حاول مرة أخرى.' };
    }
  }, [showToast]);

  const logoutAdminPortal = useCallback(async () => {
    setAdminSession({ authenticated: false, username: null, token: null });
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    showToast('تم إغلاق جلسة الإدارة', 'info');
  }, [showToast]);

  const value: StoreContextValue = {
    theme,
    toggleTheme,
    user,
    authReady,
    userProfile,
    userOrders,
    userPriceAlerts,
    getPriceAlertForProduct,
    upsertPriceAlert,
    removePriceAlert,
    userNotifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    getVerifiedOrderForProduct,
    products,
    productsLoading,
    isUsingSeedPreview,
    settings,
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    flyingItems,
    cartBumpKey,
    wishlist,
    wishlistOpen,
    setWishlistOpen,
    wishlistBumpKey,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    clearWishlist,
    signInWithGoogle,
    logoutUser,
    refreshUserProfile,
    adminSession,
    loginAdminPortal,
    loginAdminWithOwnerGoogle,
    logoutAdminPortal,
    toasts,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
