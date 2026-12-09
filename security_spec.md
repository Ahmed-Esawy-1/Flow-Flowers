# Flow Security Rules Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: User profiles (`users/{userId}`) and orders (`orders/{orderId}`) contain PII (phone, address, email). Only the owning authenticated user (`request.auth.uid == userId`) or a verified Admin/Owner can read them. Guest orders (`userId == null`) cannot be read back by anonymous or unowned accounts.
2. **Role Escalation Prevention**: Regular users creating their profile can only assign `role: 'user'`. Only verified Owners (`aesawy995@gmail.com` or `ahmed12esawy@gmail.com`) can promote a user to `'admin'` or demote an `'admin'` to `'user'`.
3. **Catalog & Settings Integrity**: Only verified Admins/Owners can create, update, or delete `products`, `categories`, `packages`, `governorates`, `internalOffers`, and `settings`.
4. **Authenticated Reviews Only**: Only verified signed-in users (`email_verified == true`) can create a review, strictly bound to their `request.auth.uid`, with `rating` between 1 and 5.
5. **Order State & Tamper Resistance**: New orders must start with `status == 'pending'`, `isUnreadByAdmin == true`, valid positive totals, and bounded item arrays (`1..50`). Only Admins/Owners can mutate order status or mark unread notifications as read.
6. **Path & Size Bounds**: Every document ID path variable matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`, and every string and array enforces explicit length caps.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Promotion on Signup**: User creates `/users/uid1` with `role: 'owner'` or `role: 'admin'`.
2. **Profile Role Escalation on Update**: Regular user updates `/users/uid1` changing `role` from `'user'` to `'admin'`.
3. **Cross-User PII Read**: Authenticated User A attempts `get` or `list` on `/users/uid2`.
4. **Shadow Field Injection on User**: User adds unexpected key `isVip: true` on `/users/uid1`.
5. **Unverified Admin Email Spoof**: User with unverified token (`email_verified: false`) claims owner email to write `/products/p1`.
6. **Guest Order Enumeration**: Unauthenticated or unrelated user queries `/orders` to read customer phones/addresses.
7. **Order Status Shortcutting**: Customer creates `/orders/o1` directly with `status: 'delivered'` or updates their own order status.
8. **Product Price Poisoning**: Non-admin user attempts to update `/products/p1` setting `price: 1`.
9. **Anonymous Review Spoof**: Unauthenticated request or user impersonating another `userId` attempts to create `/reviews/r1`.
10. **Oversized ID Poisoning**: Request targets `/products/<2000-char-id>` to bypass ID format constraints.
11. **Timestamp Forgery**: Client attempts to create `/orders/o1` with backdated `createdAt` not equal to `request.time`.
12. **Unbounded Array Attack**: Request creates `/products/p1` with 200 image URLs or `/orders/o1` with 200 line items.
