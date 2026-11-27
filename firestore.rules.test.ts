/**
 * Security Rules Specification Test Matrix for New Shoes Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: {
    uid: string | null;
    email?: string;
    email_verified?: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const dirtyDozenSecurityTests: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Reject self-assigned admin role on user registration',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/users/cust_1',
    payload: {
      uid: 'cust_1',
      displayName: 'Attacker',
      email: 'buyer@example.com',
      photoURL: '',
      phone: '01000000000',
      governorate: 'القاهرة',
      address: '123 Street',
      wishlist: [],
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Reject role escalation during user profile update',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'update',
    path: '/users/cust_1',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Reject cross-user PII read on another customer profile',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'get',
    path: '/users/cust_2',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Reject creating order with spoofed userId',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/orders/order_spoof_1',
    payload: {
      orderNumber: 'NS-1001',
      userId: 'cust_2',
      status: 'pending',
      stockDeducted: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Reject creating order with terminal delivered status',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/orders/order_shortcut_1',
    payload: {
      orderNumber: 'NS-1002',
      userId: 'cust_1',
      status: 'delivered',
      stockDeducted: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Reject shadow field injection on order creation',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/orders/order_shadow_1',
    payload: {
      orderNumber: 'NS-1003',
      userId: 'cust_1',
      status: 'pending',
      isPaidByAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Reject forged client timestamp not equal to request.time',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/orders/order_time_1',
    payload: {
      orderNumber: 'NS-1004',
      userId: 'cust_1',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Reject unverified email spoofing admin to edit store payment numbers',
    actor: { uid: 'spoof_uid', email: 'mk1916844@gmail.com', email_verified: false },
    operation: 'update',
    path: '/settings/store',
    payload: { vodafoneCashNumber: '01099999999' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Reject non-admin customer modifying product price',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'update',
    path: '/products/shoe_1',
    payload: { price: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Reject orphaned review when parent product does not exist',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/products/nonexistent_shoe/reviews/rev_1',
    payload: {
      productId: 'nonexistent_shoe',
      userId: 'cust_1',
      userName: 'Customer',
      rating: 5,
      comment: 'Great shoe',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Reject invalid document ID path poisoning',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/orders/bad$id!@#',
    payload: { orderNumber: 'NS-1005', userId: 'cust_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Reject review value poisoning with out-of-range rating and oversized comment',
    actor: { uid: 'cust_1', email: 'buyer@example.com', email_verified: true },
    operation: 'create',
    path: '/products/shoe_1/reviews/rev_bad',
    payload: {
      productId: 'shoe_1',
      userId: 'cust_1',
      userName: 'Customer',
      rating: 99,
      comment: 'A'.repeat(2000),
    },
    expected: 'PERMISSION_DENIED',
  },
];
