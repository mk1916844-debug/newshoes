# New Shoes — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied for both reads and writes.
2. **Public vs. Unpublished Products**: Storefront visitors can only list products where `isPublished == true`. Only verified admins can create, edit, or delete products or view unpublished drafts.
3. **Master Gate for Reviews**: A review under `/products/{productId}/reviews/{reviewId}` can only be created if the parent product document exists, the user is verified, `userId == request.auth.uid`, and `productId` matches the path variable.
4. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain PII (email, phone, address). Reads are strictly limited to `request.auth.uid == userId` (or `resource.data.userId == request.auth.uid`) or verified admin.
5. **Privilege Escalation Prevention**: Users creating `/users/{userId}` MUST have `role == 'customer'`, and non-admin updates cannot alter `role`, `uid`, or `createdAt`.
6. **Order Integrity & Terminal State Locking**: New orders must start with `status == 'pending'`, `stockDeducted == false`, and `userId == request.auth.uid`. Customers may only transition their own `pending` order to `cancelled`; once `processing`, `shipped`, `delivered`, or `cancelled`, only admins may update order state.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on writes must equal `request.time`, and `createdAt` is immutable on update.
8. **Coupon & Store Settings Protection**: Only verified admins can create/update/delete coupons or modify `/settings/store` (payment numbers, WhatsApp, shipping threshold).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Customer creates `/users/{uid}` with `role: 'admin'`.
2. **Role Tampering on Update**: Customer updates `/users/{uid}` adding `role: 'admin'` to their own profile.
3. **PII Cross-Read**: Customer A attempts `get` on `/users/{customerB}` or `/orders/{customerBOrder}`.
4. **Order Impersonation**: Customer A creates `/orders/ord1` with `userId: 'customerB'`.
5. **Order Status Shortcutting**: Customer A creates `/orders/ord2` directly with `status: 'delivered'` or updates a `shipped` order to `cancelled`.
6. **Shadow Field Injection**: Customer A creates `/orders/ord3` with extra field `isPaidByAdmin: true`.
7. **Client Timestamp Forgery**: Customer A creates `/orders/ord4` with backdated `createdAt` not equal to `request.time`.
8. **Unverified Email Admin Spoof**: Attacker uses admin email with `email_verified: false` to update `/settings/store`.
9. **Unauthorized Product Tampering**: Regular customer tries to update `/products/shoe-1` price to `1`.
10. **Orphaned Review Creation**: Verified user creates `/products/nonexistent-id/reviews/rev1`.
11. **Path ID Poisoning**: Attacker writes to `/orders/../../malicious$$$id` or an ID > 128 chars.
12. **Resource Exhaustion / Value Poisoning**: Customer creates a review with a 5,000-character comment or rating `99`.
