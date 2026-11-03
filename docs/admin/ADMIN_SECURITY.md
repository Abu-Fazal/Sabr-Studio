# 🔒 Sabr Studio — Admin Security & Hardening Architecture

<p align="center">
  <img src="https://img.shields.io/badge/Security-Zero_Trust_Admin-101010?style=for-the-badge&logo=security&logoColor=white" alt="Zero Trust Admin" />
  <img src="https://img.shields.io/badge/Hashing-Bcrypt_Cost_10-059669?style=for-the-badge&logo=gnupg&logoColor=white" alt="Bcrypt Hashing" />
  <img src="https://img.shields.io/badge/Cookie-HTTP_Only_SameSite-2563EB?style=for-the-badge&logo=firefox&logoColor=white" alt="HTTP Only Cookie" />
  <img src="https://img.shields.io/badge/Defense-Anti_Tamper_Ledger-DC2626?style=for-the-badge" alt="Anti Tamper Ledger" />
</p>

---

## 📑 Table of Contents

- [Security Principles & Zero-Trust Posture](#security-principles--zero-trust-posture)
- [1. Authentication & Password Hardening](#1-authentication--password-hardening)
- [2. Session Lifecycle & Cryptographic Tokens](#2-session-lifecycle--cryptographic-tokens)
- [3. Route Guarding & Account Status Verification](#3-route-guarding--account-status-verification)
- [4. Brute-Force & Rate-Limiting Defenses](#4-brute-force--rate-limiting-defenses)
- [5. Anti-Tamper E-Commerce & Financial Immutability](#5-anti-tamper-e-commerce--financial-immutability)
- [6. Media Upload Sandboxing & Magic Byte Validation](#6-media-upload-sandboxing--magic-byte-validation)
- [7. Audit Trail & Incident Response Guidelines](#7-audit-trail--incident-response-guidelines)

---

## Security Principles & Zero-Trust Posture

The Sabr Studio Administrative Operations surface is architected under the principle of **Least Privilege and Defense-in-Depth**. Because the admin portal governs real financial transactions, customer PII (phone numbers, delivery addresses), and brand assets, strict security boundaries are enforced between the client, backend controllers, database queries, and external payment gateways.

---

## 1. Authentication & Password Hardening

### Cryptographic Hashing
- Administrative passwords are never stored in plaintext or reversible encryption.
- In `backend/models/admin.model.js`, a Mongoose `pre('save')` hook intercepts password mutations:
  ```javascript
  adminSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  });
  ```
- Password comparison uses `bcrypt.compare()` which executes in constant time to prevent timing attacks.

### Bootstrap & Environment Separation
- Production instances seed the primary administrative account via `auth.service.js` only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are present in runtime environment variables.
- Once created, passwords can only be updated via verified administrative workflows.
- Environment variables are strictly quarantined from public git tracking via `.gitignore`.

---

## 2. Session Lifecycle & Cryptographic Tokens

### Stateless JWT with HTTP-Only Cookie Transport
Instead of storing session tokens in browser `localStorage` (which is vulnerable to XSS exfiltration), Sabr Studio issues administrative sessions exclusively via secure HTTP cookies:

| Cookie Attribute | Production Setting | Defense Mechanism |
|:---|:---|:---|
| **`httpOnly`** | `true` | Prevents JavaScript access via `document.cookie` |
| **`secure`** | `true` (in prod) | Cookie is transmitted strictly over TLS/HTTPS |
| **`sameSite`** | `'strict'` | Eliminates Cross-Site Request Forgery (CSRF) across origins |
| **`maxAge`** | `24h` / `7d` | Automatically expires idle sessions |

---

## 3. Route Guarding & Account Status Verification

### Backend Verification Middleware (`protect.middleware.js`)
Every incoming request to `/api/admin/*` must pass through the `protect` middleware before execution:

```
[ Request to /api/admin/* ]
         │
         ▼
[ Extract Token from Cookie / Bearer ] ──► (Missing) ──► 401 Unauthorized
         │ (Present)
         ▼
[ jwt.verify(token, JWT_SECRET) ] ────────► (Invalid/Expired) ──► 401 Unauthorized
         │ (Valid)
         ▼
[ Query Admin by Subject ID ] ───────────► (Not Found) ──► 401 Unauthorized
         │ (Found)
         ▼
[ Verify admin.status === 'active' ] ─────► (Inactive/Suspended) ──► 403 Forbidden
         │ (Active)
         ▼
[ Attach req.admin & Call next() ]
```

---

## 4. Brute-Force & Rate-Limiting Defenses

The system implements tiered, in-memory IP rate limiting using `express-rate-limit`:

1. **Authentication Limiter (`authLimiter`)**:
   - Mapped to `POST /api/auth/login`.
   - Allows only **5 attempts per 15-minute window**.
   - Mitigates automated dictionary attacks and password stuffing.
2. **Administrative Limiter (`adminLimiter`)**:
   - Mapped to all routes under `/api/admin/*`.
   - Allows up to **100 requests per 15-minute window**.
   - Mitigates denial-of-service (DoS) attempts against admin database operations.

---

## 5. Anti-Tamper E-Commerce & Financial Immutability

> [!CAUTION]
> **Financial Integrity Guarantee:**
> Under no circumstances can an administrative user alter payment amounts, paid statuses, or transaction hashes through the admin dashboard.

In `backend/controllers/order.controller.js`:
- The `updateOrderStatus` method strictly destructures input parameters:
  ```javascript
  const { orderStatus, status, ...disallowed } = req.body || {};
  ```
- If an admin user attempts to inject `"paymentStatus": "paid"` or `"totalAmount": 0`, the backend rejects the disallowed parameters.
- **Payment Verification Exclusivity**: Only the Razorpay webhook endpoint (`POST /api/orders/webhook`)—verified by cryptographic HMAC SHA-256 signatures—can alter an order's `paymentStatus` to `paid`.

---

## 6. Media Upload Sandboxing & Magic Byte Validation

The image upload pipeline (`POST /api/admin/uploads`) defends against malicious file execution:

1. **Memory Storage**: Uploads are parsed into transient RAM buffers via Multer, never written to local server disk storage.
2. **Magic Byte Signature Inspection**: The backend does not rely on the client-provided file extension or MIME string. It inspects the binary file signature (magic bytes) to guarantee that incoming files are authentic `image/jpeg`, `image/png`, or `image/webp` streams.
3. **Cloudinary Isolation**: Files are streamed directly into an isolated Cloudinary cloud container with automatic WebP compression, stripping malicious EXIF payloads before client delivery.

---

## 7. Audit Trail & Incident Response Guidelines

### Security Logging
- Administrative logins, failed authentication attempts, and order status transitions are emitted through the structured Winston logger (`backend/utils/logger.js`).
- Timestamps, remote IP addresses, and request identifiers (`X-Request-Id`) are attached to every operational entry.

### Emergency Account Revocation
In the event of administrative credential compromise:
1. Access the MongoDB Atlas console or production shell.
2. Update the compromised administrator document:
   ```javascript
   db.admins.updateOne({ email: "admin@sabrstudio.in" }, { $set: { status: "inactive" } });
   ```
3. Because `protect.middleware.js` queries `admin.status` on every request, session tokens are invalidated instantaneously without waiting for JWT expiration.
