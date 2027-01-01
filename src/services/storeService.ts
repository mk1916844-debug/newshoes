import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEFAULT_STORE_SETTINGS, INITIAL_COUPONS, INITIAL_PRODUCTS } from '../data/seedData';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AbandonedCart,
  AbandonedCartStatus,
  Coupon,
  CustomerNotification,
  NotificationType,
  Order,
  OrderItem,
  OrderStatus,
  PriceAlert,
  Product,
  RefundMethod,
  ReturnRequest,
  ReturnRequestType,
  ReturnStatus,
  Review,
  ShoeFitFeedback,
  StockAlert,
  StoreSettings,
  UserProfile,
} from '../types/store';

function clampString(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
  return cleaned || `item-${Date.now()}`;
}

export function subscribePublishedProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('isPublished', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: Product[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snap) => {
      const items: Product[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function saveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId ? sanitizeId(existingId) : sanitizeId(product.slug || `shoe-${Date.now()}`);
  const path = `products/${id}`;
  const ref = doc(db, 'products', id);
  const safeColors = product.colors
    .map((c) => clampString(c, 40))
    .filter(Boolean)
    .slice(0, 8);
  const safeSizes: Record<string, number> = {};
  Object.entries(product.sizes || {}).forEach(([k, v]) => {
    if (Object.keys(safeSizes).length < 15) {
      safeSizes[clampString(k, 10)] = Math.max(0, Math.floor(Number(v) || 0));
    }
  });
  if (Object.keys(safeSizes).length === 0) {
    safeSizes['42'] = 5;
  }

  try {
    const snap = await getDoc(ref);
    const basePayload = {
      name: clampString(product.name, 120),
      sku: clampString(product.sku || '', 40).toUpperCase(),
      slug: sanitizeId(product.slug || id),
      category: product.category,
      price: Math.max(1, Number(product.price) || 1),
      oldPrice: Math.max(0, Number(product.oldPrice) || 0),
      costPrice: Math.max(0, Number(product.costPrice) || 0),
      description: clampString(product.description, 1200),
      material: clampString(product.material, 160),
      colors: safeColors.length > 0 ? safeColors : ['أبيض'],
      sizes: safeSizes,
      imageUrl: clampString(product.imageUrl, 500),
      featured: Boolean(product.featured),
      isPublished: Boolean(product.isPublished),
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        ratingAvg: 0,
        reviewCount: 0,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeProductReviews(
  productId: string,
  onData: (reviews: Review[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `products/${productId}/reviews`;
  const q = query(
    collection(db, 'products', productId, 'reviews'),
    where('productId', '==', productId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Review[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Review, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function addProductReview(
  productId: string,
  orderId: string | null,
  userId: string,
  userName: string,
  rating: number,
  comment: string,
  extras?: {
    title?: string;
    fitFeedback?: ShoeFitFeedback;
    purchasedSize?: string;
  }
): Promise<void> {
  const reviewId = sanitizeId(userId);
  const path = `products/${productId}/reviews/${reviewId}`;
  const reviewRef = doc(db, 'products', productId, 'reviews', reviewId);
  const productRef = doc(db, 'products', productId);
  const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));
  const cleanComment = clampString(comment, 500);
  const cleanTitle = clampString(extras?.title || '', 100);
  const fitFeedback: ShoeFitFeedback = extras?.fitFeedback || 'true_to_size';
  const cleanPurchasedSize = clampString(extras?.purchasedSize || '', 10);
  const cleanOrderId = orderId ? sanitizeId(orderId) : '';
  const isVerifiedPurchase = Boolean(cleanOrderId);

  try {
    const [existingReviewSnap, existingReviewsSnap] = await Promise.all([
      getDoc(reviewRef),
      getDocs(
        query(collection(db, 'products', productId, 'reviews'), where('productId', '==', productId))
      ),
    ]);

    const ratingsByUid = new Map<string, number>();
    existingReviewsSnap.docs.forEach((d) => {
      const data = d.data() as Partial<Review>;
      if (typeof data.rating === 'number') {
        ratingsByUid.set(d.id, data.rating);
      }
    });
    ratingsByUid.set(reviewId, clampedRating);

    const reviewCount = ratingsByUid.size;
    const totalStars = Array.from(ratingsByUid.values()).reduce((sum, r) => sum + r, 0);
    const ratingAvg = reviewCount > 0 ? Math.round((totalStars / reviewCount) * 10) / 10 : 0;

    const batch = writeBatch(db);
    if (existingReviewSnap.exists()) {
      batch.update(reviewRef, {
        rating: clampedRating,
        title: cleanTitle,
        fitFeedback,
        comment: cleanComment,
      });
    } else {
      batch.set(reviewRef, {
        productId,
        orderId: cleanOrderId,
        verifiedPurchase: isVerifiedPurchase,
        userId,
        userName: clampString(userName || 'عميل New Shoes', 100),
        rating: clampedRating,
        title: cleanTitle,
        fitFeedback,
        purchasedSize: cleanPurchasedSize,
        comment: cleanComment,
        createdAt: serverTimestamp(),
      });
    }

    batch.update(productRef, {
      ratingAvg,
      reviewCount,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductReview(productId: string, reviewId: string): Promise<void> {
  const cleanReviewId = sanitizeId(reviewId);
  const path = `products/${productId}/reviews/${cleanReviewId}`;
  const reviewRef = doc(db, 'products', productId, 'reviews', cleanReviewId);
  const productRef = doc(db, 'products', productId);

  try {
    const existingReviewsSnap = await getDocs(
      query(collection(db, 'products', productId, 'reviews'), where('productId', '==', productId))
    );

    const ratingsByUid = new Map<string, number>();
    existingReviewsSnap.docs.forEach((d) => {
      if (d.id === cleanReviewId) return;
      const data = d.data() as Partial<Review>;
      if (typeof data.rating === 'number') {
        ratingsByUid.set(d.id, data.rating);
      }
    });

    const reviewCount = ratingsByUid.size;
    const totalStars = Array.from(ratingsByUid.values()).reduce((sum, r) => sum + r, 0);
    const ratingAvg = reviewCount > 0 ? Math.round((totalStars / reviewCount) * 10) / 10 : 0;

    const batch = writeBatch(db);
    batch.delete(reviewRef);
    batch.update(productRef, {
      ratingAvg,
      reviewCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const pendingProfileSyncs = new Map<string, Promise<UserProfile>>();

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const existingPromise = pendingProfileSyncs.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncTask = (async (): Promise<UserProfile> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const newProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
      uid: user.uid,
      displayName: clampString(user.displayName || 'عميل New Shoes', 120),
      email: clampString(user.email || '', 160),
      photoURL: clampString(user.photoURL || '', 500),
      phone: '',
      governorate: 'القاهرة',
      address: '',
      wishlist: [],
      role: 'customer',
    };

    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) {
          return snap.data() as UserProfile;
        }
        tx.set(ref, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return newProfile;
      });
    } catch (error) {
      // If another tab or session created the profile simultaneously, read and return it cleanly
      try {
        const retrySnap = await getDoc(ref);
        if (retrySnap.exists()) {
          return retrySnap.data() as UserProfile;
        }
      } catch {
        // Fall through to structured Firestore error handler
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  })();

  pendingProfileSyncs.set(user.uid, syncTask);
  try {
    return await syncTask;
  } finally {
    pendingProfileSyncs.delete(user.uid);
  }
}

export async function adjustLoyaltyPoints(uid: string, delta: number): Promise<void> {
  const path = `users/${uid}`;
  const safeDelta = Math.max(-100000, Math.min(100000, Math.round(Number(delta) || 0)));
  if (!safeDelta) return;
  try {
    const { increment } = await import('firebase/firestore');
    await updateDoc(doc(db, 'users', uid), {
      loyaltyPoints: increment(safeDelta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function trackOrderByPhoneAndNumber(
  phone: string,
  orderNumber: string
): Promise<Order | null> {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  const num = (orderNumber || '').trim().toUpperCase();
  if (digits.length < 10 || !num) return null;
  try {
    const snap = await getDocs(query(collection(db, 'orders'), where('orderNumber', '==', num)));
    for (const d of snap.docs) {
      const data = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
      const orderDigits = (data.phone || '').replace(/[^0-9]/g, '');
      if (orderDigits === digits) return data;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function saveAbandonedCart(payload: {
  userId: string;
  phone: string;
  customerName: string;
  items: OrderItem[];
  subtotal: number;
}): Promise<string> {
  const uid = clampString(payload.userId, 128);
  const id = sanitizeId(`abn-${uid.slice(0, 24)}`);
  const path = `abandonedCarts/${id}`;
  try {
    const ref = doc(db, 'abandonedCarts', id);
    const snap = await getDoc(ref);
    const data = {
      userId: uid,
      phone: clampString(payload.phone, 30),
      customerName: clampString(payload.customerName || 'عميل New Shoes', 120),
      items: payload.items.slice(0, 20),
      subtotal: Math.max(0, Number(payload.subtotal) || 0),
      status: 'pending' as const,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, { ...data, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAbandonedCarts(
  onData: (carts: AbandonedCart[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'abandonedCarts';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AbandonedCart, 'id'>) })));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function markAbandonedCartStatus(id: string, status: AbandonedCartStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'abandonedCarts', id), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `abandonedCarts/${id}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'phone' | 'governorate' | 'address' | 'wishlist' | 'loyaltyPoints'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) clean.displayName = clampString(updates.displayName, 120);
  if (updates.phone !== undefined) clean.phone = clampString(updates.phone, 30);
  if (updates.governorate !== undefined) clean.governorate = clampString(updates.governorate, 60);
  if (updates.address !== undefined) clean.address = clampString(updates.address, 300);
  if (updates.loyaltyPoints !== undefined) {
    clean.loyaltyPoints = Math.max(0, Math.floor(Number(updates.loyaltyPoints) || 0));
  }
  if (updates.wishlist !== undefined) {
    clean.wishlist = Array.from(
      new Set(updates.wishlist.map((id) => clampString(id, 128)).filter(Boolean))
    ).slice(0, 50);
  }

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as UserProfile);
      } else {
        onData(null);
      }
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function createOrder(
  payload: Omit<Order, 'id' | 'status' | 'stockDeducted' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = sanitizeId(`ord-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`);
  const path = `orders/${id}`;
  try {
    await setDoc(doc(db, 'orders', id), {
      orderNumber: clampString(payload.orderNumber.toUpperCase(), 32),
      userId: payload.userId,
      customerName: clampString(payload.customerName, 120),
      customerEmail: clampString(payload.customerEmail, 160),
      phone: clampString(payload.phone, 30),
      governorate: clampString(payload.governorate, 60),
      address: clampString(payload.address, 300),
      notes: clampString(payload.notes, 400),
      paymentMethod: payload.paymentMethod,
      paymentReference: clampString(payload.paymentReference, 100),
      paymentReceiptUrl:
        typeof payload.paymentReceiptUrl === 'string' &&
        payload.paymentReceiptUrl.length <= 260000 &&
        (payload.paymentReceiptUrl === '' ||
          /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(payload.paymentReceiptUrl))
          ? payload.paymentReceiptUrl
          : '',
      items: payload.items.slice(0, 20),
      subtotal: Math.max(0, Number(payload.subtotal) || 0),
      discount: Math.max(0, Number(payload.discount) || 0),
      couponCode: clampString(payload.couponCode, 40),
      shippingFee: Math.max(0, Number(payload.shippingFee) || 0),
      total: Math.max(0, Number(payload.total) || 0),
      status: 'pending',
      stockDeducted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserOrders(
  userId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const list: Order[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllOrders(
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: Order[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  deductStockFromOrder?: Order
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    if (deductStockFromOrder && !deductStockFromOrder.stockDeducted) {
      const batch = writeBatch(db);
      for (const item of deductStockFromOrder.items) {
        const prodRef = doc(db, 'products', item.productId);
        const prodSnap = await getDoc(prodRef);
        if (prodSnap.exists()) {
          const prodData = prodSnap.data() as Product;
          const currentSizes = { ...(prodData.sizes || {}) };
          const currentQty = Number(currentSizes[item.size] || 0);
          currentSizes[item.size] = Math.max(0, currentQty - item.quantity);
          batch.update(prodRef, {
            sizes: currentSizes,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'orders', orderId), {
        status,
        stockDeducted: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createReturnRequest(
  payload: Omit<ReturnRequest, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = sanitizeId(`ret-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`);
  const path = `returns/${id}`;
  try {
    await setDoc(doc(db, 'returns', id), {
      returnNumber: clampString(payload.returnNumber.toUpperCase(), 32),
      orderId: sanitizeId(payload.orderId),
      orderNumber: clampString(payload.orderNumber.toUpperCase(), 32),
      userId: clampString(payload.userId, 128),
      customerName: clampString(payload.customerName, 120),
      phone: clampString(payload.phone, 30),
      requestType: payload.requestType,
      reason: clampString(payload.reason, 120),
      customerNotes: clampString(payload.customerNotes, 500),
      items: payload.items.slice(0, 20),
      requestedSize: clampString(payload.requestedSize, 20),
      refundMethod: payload.refundMethod,
      refundAccount: clampString(payload.refundAccount, 100),
      refundAmount: Math.max(0, Number(payload.refundAmount) || 0),
      status: payload.status || 'pending',
      adminNotes: clampString(payload.adminNotes || '', 500),
      stockRestored: Boolean(payload.stockRestored),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserReturns(
  userId: string,
  onData: (returns: ReturnRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'returns';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const list: ReturnRequest[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllReturns(
  onData: (returns: ReturnRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'returns';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: ReturnRequest[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReturnRequest, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function updateReturnRequest(
  returnId: string,
  updates: Partial<{
    status: ReturnStatus;
    requestType: ReturnRequestType;
    reason: string;
    customerNotes: string;
    requestedSize: string;
    refundMethod: RefundMethod;
    refundAccount: string;
    refundAmount: number;
    adminNotes: string;
    stockRestored: boolean;
  }>,
  restockFromReturn?: ReturnRequest
): Promise<void> {
  const path = `returns/${returnId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status !== undefined) clean.status = updates.status;
  if (updates.requestType !== undefined) clean.requestType = updates.requestType;
  if (updates.reason !== undefined) clean.reason = clampString(updates.reason, 120);
  if (updates.customerNotes !== undefined) clean.customerNotes = clampString(updates.customerNotes, 500);
  if (updates.requestedSize !== undefined) clean.requestedSize = clampString(updates.requestedSize, 20);
  if (updates.refundMethod !== undefined) clean.refundMethod = updates.refundMethod;
  if (updates.refundAccount !== undefined) clean.refundAccount = clampString(updates.refundAccount, 100);
  if (updates.refundAmount !== undefined) clean.refundAmount = Math.max(0, Number(updates.refundAmount) || 0);
  if (updates.adminNotes !== undefined) clean.adminNotes = clampString(updates.adminNotes, 500);
  if (updates.stockRestored !== undefined) clean.stockRestored = Boolean(updates.stockRestored);

  try {
    if (restockFromReturn && !restockFromReturn.stockRestored) {
      const batch = writeBatch(db);
      for (const item of restockFromReturn.items) {
        const prodRef = doc(db, 'products', item.productId);
        const prodSnap = await getDoc(prodRef);
        if (prodSnap.exists()) {
          const prodData = prodSnap.data() as Product;
          const currentSizes = { ...(prodData.sizes || {}) };
          const currentQty = Number(currentSizes[item.size] || 0);
          currentSizes[item.size] = currentQty + Math.max(1, Number(item.quantity) || 1);
          batch.update(prodRef, {
            sizes: currentSizes,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'returns', returnId), {
        ...clean,
        stockRestored: true,
      });
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'returns', returnId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReturnRequest(returnId: string): Promise<void> {
  const path = `returns/${returnId}`;
  try {
    await deleteDoc(doc(db, 'returns', returnId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function validateCouponCode(rawCode: string, subtotal: number): Promise<Coupon | null> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || code.length < 2) return null;
  const path = `coupons/${code}`;
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (!snap.exists()) {
      // Fallback check against welcome coupon before initial admin seed
      const fallback = INITIAL_COUPONS.find((c) => c.code === code && c.active);
      if (fallback && subtotal >= fallback.minOrder) {
        return { id: fallback.code, ...fallback };
      }
      return null;
    }
    const coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
    if (!coupon.active || subtotal < coupon.minOrder) {
      return null;
    }
    return coupon;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeCoupons(
  onData: (coupons: Coupon[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'coupons';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list: Coupon[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Coupon, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function saveCoupon(
  coupon: Omit<Coupon, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  const path = `coupons/${code}`;
  const ref = doc(db, 'coupons', code);
  try {
    const snap = await getDoc(ref);
    const payload = {
      code,
      type: coupon.type,
      value: Math.max(1, Number(coupon.value) || 1),
      minOrder: Math.max(0, Number(coupon.minOrder) || 0),
      active: Boolean(coupon.active),
      description: clampString(coupon.description, 160),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCoupon(code: string): Promise<void> {
  const path = `coupons/${code}`;
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'settings/store';
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_STORE_SETTINGS, ...(snap.data() as StoreSettings) });
      } else {
        onData(DEFAULT_STORE_SETTINGS);
      }
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  const safeShippingRates: Record<string, number> = {};
  if (settings.shippingRates && typeof settings.shippingRates === 'object') {
    for (const [region, fee] of Object.entries(settings.shippingRates)) {
      if (Object.keys(safeShippingRates).length >= 60) break;
      const cleanRegion = clampString(region, 60);
      if (!cleanRegion) continue;
      const numFee = Number(fee);
      safeShippingRates[cleanRegion] = Math.min(
        5000,
        Math.max(0, Number.isFinite(numFee) ? Math.round(numFee) : 0)
      );
    }
  }

  try {
    await setDoc(doc(db, 'settings', 'store'), {
      storeName: clampString(settings.storeName || 'New Shoes', 80),
      heroTitle: clampString(settings.heroTitle, 140),
      heroSubtitle: clampString(settings.heroSubtitle, 300),
      announcementText: clampString(settings.announcementText, 160),
      whatsappNumber: clampString(settings.whatsappNumber, 30),
      supportPhone: clampString(settings.supportPhone, 30),
      supportEmail: clampString(settings.supportEmail, 160),
      storeAddress: clampString(settings.storeAddress, 200),
      freeShippingThreshold: Math.max(0, Number(settings.freeShippingThreshold) || 0),
      defaultShippingFee: Math.max(0, Number(settings.defaultShippingFee) || 0),
      shippingRates: safeShippingRates,
      codEnabled: Boolean(settings.codEnabled),
      vodafoneCashNumber: clampString(settings.vodafoneCashNumber, 40),
      instapayHandle: clampString(settings.instapayHandle, 80),
      paymentInstructions: clampString(settings.paymentInstructions, 400),
      returnsEnabled: settings.returnsEnabled !== false,
      refundsEnabled: settings.refundsEnabled !== false,
      exchangesEnabled: settings.exchangesEnabled !== false,
      returnWindowDays: Math.min(365, Math.max(0, Math.round(Number(settings.returnWindowDays ?? 14)))),
      returnShippingFee: Math.min(5000, Math.max(0, Number(settings.returnShippingFee ?? 0))),
      returnPolicyText: clampString(
        settings.returnPolicyText ?? DEFAULT_STORE_SETTINGS.returnPolicyText ?? '',
        600
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createStockAlert(
  payload: Omit<StockAlert, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = sanitizeId(`stk-${payload.productId}-${payload.size}-${payload.userId.slice(0, 12)}`);
  const path = `stockAlerts/${id}`;
  try {
    await setDoc(doc(db, 'stockAlerts', id), {
      productId: sanitizeId(payload.productId),
      productName: clampString(payload.productName, 120),
      productSku: clampString(payload.productSku || '', 40).toUpperCase(),
      size: clampString(payload.size, 10),
      userId: clampString(payload.userId, 128),
      customerName: clampString(payload.customerName, 120),
      phone: clampString(payload.phone, 30),
      email: clampString(payload.email || '', 160),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAllStockAlerts(
  onData: (alerts: StockAlert[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'stockAlerts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: StockAlert[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StockAlert, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function markStockAlertNotified(alertId: string): Promise<void> {
  const path = `stockAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'stockAlerts', alertId), {
      status: 'notified',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStockAlert(alertId: string): Promise<void> {
  const path = `stockAlerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'stockAlerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function getPriceAlertDocId(productId: string, userId: string): string {
  return sanitizeId(`prc-${productId}-${userId.slice(0, 16)}`);
}

export async function savePriceAlert(payload: {
  productId: string;
  productName: string;
  productImageUrl: string;
  userId: string;
  customerName: string;
  email: string;
  initialPrice: number;
  targetPrice: number;
}): Promise<string> {
  const cleanProductId = sanitizeId(payload.productId);
  const cleanUserId = clampString(payload.userId, 128);
  const id = getPriceAlertDocId(cleanProductId, cleanUserId);
  const path = `priceAlerts/${id}`;
  const ref = doc(db, 'priceAlerts', id);

  const cleanEmail = clampString(payload.email, 160).toLowerCase();
  const cleanCustomerName = clampString(payload.customerName || 'عميل New Shoes', 120);
  const safeInitialPrice = Math.min(1000000, Math.max(1, Number(payload.initialPrice) || 1));
  const rawTarget = Number(payload.targetPrice) || 0;
  const safeTargetPrice = rawTarget > 0 ? Math.min(1000000, Math.max(1, Math.round(rawTarget))) : 0;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        customerName: cleanCustomerName,
        email: cleanEmail,
        initialPrice: safeInitialPrice,
        targetPrice: safeTargetPrice,
        notifiedPrice: 0,
        status: 'active',
        emailSent: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        productId: cleanProductId,
        productName: clampString(payload.productName, 120),
        productImageUrl: clampString(payload.productImageUrl || '', 500),
        userId: cleanUserId,
        customerName: cleanCustomerName,
        email: cleanEmail,
        initialPrice: safeInitialPrice,
        targetPrice: safeTargetPrice,
        notifiedPrice: 0,
        status: 'active',
        emailSent: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserPriceAlerts(
  userId: string,
  onData: (alerts: PriceAlert[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'priceAlerts';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const list: PriceAlert[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PriceAlert, 'id'>) }))
        .sort((a, b) => getMillis(b.updatedAt || b.createdAt) - getMillis(a.updatedAt || a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllPriceAlerts(
  onData: (alerts: PriceAlert[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'priceAlerts';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: PriceAlert[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PriceAlert, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function markPriceAlertNotified(
  alertId: string,
  notifiedPrice: number,
  emailSent: boolean
): Promise<void> {
  const path = `priceAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'priceAlerts', alertId), {
      status: 'notified',
      notifiedPrice: Math.min(1000000, Math.max(0, Number(notifiedPrice) || 0)),
      emailSent: Boolean(emailSent),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePriceAlert(alertId: string): Promise<void> {
  const path = `priceAlerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'priceAlerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function buildPriceDropMailtoLink(params: {
  email: string;
  customerName: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  storeName: string;
}): string {
  const saved = Math.max(0, Math.round(params.oldPrice - params.newPrice));
  const pct =
    params.oldPrice > params.newPrice && params.oldPrice > 0
      ? Math.round(((params.oldPrice - params.newPrice) / params.oldPrice) * 100)
      : 0;
  const subject = `انخفض سعر ${params.productName}${pct > 0 ? ` بخصم ${pct}%` : ''} — ${params.storeName}`;
  const body = [
    `مرحباً ${params.customerName || 'عميلنا العزيز'}،`,
    '',
    `خبر سار! انخفض سعر الحذاء الذي تتابعه في ${params.storeName}:`,
    `• المنتج: ${params.productName}`,
    `• السعر السابق: ${Math.round(params.oldPrice).toLocaleString('en-US')} ج.م`,
    `• السعر الجديد بعد الخصم: ${Math.round(params.newPrice).toLocaleString('en-US')} ج.م`,
    saved > 0 ? `• قيمة التوفير: ${saved.toLocaleString('en-US')} ج.م${pct > 0 ? ` (${pct}%)` : ''}` : '',
    '',
    'بادر بالطلب الآن قبل نفاد مقاسك!',
    `مع تحيات فريق ${params.storeName}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
  return `mailto:${encodeURIComponent(params.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function createCustomerNotification(payload: {
  userId: string;
  orderId?: string;
  orderNumber?: string;
  type: NotificationType;
  status: string;
  title: string;
  message: string;
  emailSent: boolean;
}): Promise<string> {
  const id = sanitizeId(`ntf-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`);
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      userId: clampString(payload.userId, 128),
      orderId: clampString(payload.orderId || '', 128),
      orderNumber: clampString(payload.orderNumber || '', 32),
      type: payload.type,
      status: clampString(payload.status, 40),
      title: clampString(payload.title, 140),
      message: clampString(payload.message, 500),
      emailSent: Boolean(payload.emailSent),
      read: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserNotifications(
  userId: string,
  onData: (notifications: CustomerNotification[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const list: CustomerNotification[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerNotification, 'id'>) }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt))
        .slice(0, 30);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notifications: CustomerNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function seedInitialStoreData(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('يجب تفعيل الحفظ السحابي بحساب جوجل المالك أولاً قبل تعبئة البيانات.');
  }
  try {
    const batch = writeBatch(db);
    for (const p of INITIAL_PRODUCTS) {
      const ref = doc(db, 'products', p.id);
      batch.set(ref, {
        name: p.name,
        sku: p.sku || '',
        slug: p.slug,
        category: p.category,
        price: p.price,
        oldPrice: p.oldPrice,
        costPrice: p.costPrice ?? 0,
        description: p.description,
        material: p.material,
        colors: p.colors,
        sizes: p.sizes,
        imageUrl: p.imageUrl,
        featured: p.featured,
        isPublished: p.isPublished,
        ratingAvg: 0,
        reviewCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const c of INITIAL_COUPONS) {
      batch.set(doc(db, 'coupons', c.code), {
        ...c,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'settings', 'store'), {
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed-initial-store');
  }
}

export function getMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

export function formatArabicDate(ts: unknown): string {
  const ms = getMillis(ts);
  if (!ms) return 'الآن';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  const formatted = digits.startsWith('01') ? `2${digits}` : digits || '201141751758';
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}
