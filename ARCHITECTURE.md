# Mimlaposh Collection — Architecture, Schema, API & Operations Guide

## 1. System Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), SPA history routing (`src/App.tsx`), global store/cart/auth context (`src/context/StoreContext.tsx`).
- **Backend**: Express REST API (`server.ts`, `src/routes/*.ts`), Zod request validation, sliding-window rate limiting (`src/middleware/rateLimit.ts`), Firebase Admin ID token & RBAC verification (`src/middleware/auth.ts`).
- **Database**: Cloud SQL PostgreSQL with Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`). Monetary amounts are stored in **Kobo** (`integer`) to prevent floating-point rounding discrepancies; `order_items` snapshots product name, SKU, size, colour, and unit price independently of live catalog edits.
- **Payments**: Server-side Paystack & Flutterwave initialization, callback verification (`/api/payments/verify`), and HMAC-SHA512 / `verif-hash` webhook handlers (`/api/webhooks/paystack`, `/api/webhooks/flutterwave`).

## 2. Database Entities (`src/db/schema.ts`)
`roles`, `users`, `categories`, `products`, `product_images`, `product_variants`, `inventory_transactions`, `carts`, `cart_items`, `shipping_addresses`, `coupons`, `orders`, `order_items`, `payments`, `reviews`, `wishlists`, `wishlist_items`, `website_settings`, `notifications`, `audit_logs`, `contact_submissions`, `newsletter_subscribers`.

## 3. Core REST API Endpoints
- **Storefront**: `GET /api/bootstrap`, `GET /api/products`, `GET /api/products/:slug`, `POST /api/products/:slug/reviews`, `GET/POST/PATCH/DELETE /api/cart*`, `POST /api/cart/coupon`, `POST /api/contact`, `POST /api/newsletter`
- **Checkout & Tracking**: `POST /api/checkout/calculate`, `POST /api/checkout/orders`, `GET /api/payments/verify`, `POST /api/webhooks/paystack`, `POST /api/webhooks/flutterwave`, `GET /api/orders/track/:reference`
- **Customer Account** (`Authorization: Bearer <Firebase ID Token>`): `GET /api/account/me`, `PATCH /api/account/profile`, `GET/POST/DELETE /api/account/addresses`, `GET /api/account/orders`, `GET/POST/DELETE /api/account/wishlist/:productId`
- **Admin Dashboard** (`requireAuth` + `requireAdmin`): `GET /api/admin/analytics`, `POST /api/admin/upload`, `GET/POST/PATCH/DELETE /api/admin/products`, `POST /api/admin/categories`, `GET /api/admin/inventory`, `PATCH /api/admin/variants/:id/stock`, `GET/PATCH /api/admin/orders`, `GET /api/admin/orders/export`, `GET /api/admin/customers`, `GET/POST/PATCH /api/admin/coupons`, `GET/PUT /api/admin/settings/:key`, `GET /api/admin/audit-logs`, `GET /api/admin/contact-submissions`
- **SEO**: `GET /sitemap.xml`, `GET /robots.txt`

## 4. Environment Variables (`.env.example`)
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (Cloud SQL runtime & Drizzle Kit)
- `PAYSTACK_SECRET_KEY`: Paystack sandbox (`sk_test_...`) or live secret key (server-side only)
- `FLUTTERWAVE_SECRET_KEY`: Flutterwave sandbox or live secret key (server-side only)
- `FLUTTERWAVE_WEBHOOK_HASH`: Flutterwave webhook verification hash
- `ADMIN_EMAILS`: Optional comma-separated administrator emails (`ademolove@gmail.com` is configured by default)
- `APP_URL`: Public HTTPS origin for payment callbacks and XML sitemap generation

## 5. Deployment, Testing & Maintenance
- **Build & Run**: `npm run build` followed by `NODE_ENV=production npm start` (`node server.ts` on port `3000`).
- **Pre-Launch Verification**:
  1. Sign in with `ademolove@gmail.com` and open `/admin` to replace `Sample Demo` products with real inventory.
  2. Configure `PAYSTACK_SECRET_KEY` and/or `FLUTTERWAVE_SECRET_KEY` in environment secrets and test a sandbox checkout flow end-to-end.
  3. Register webhook endpoints `/api/webhooks/paystack` and `/api/webhooks/flutterwave` in your Paystack/Flutterwave dashboards.
  4. Verify automated Cloud SQL backups and monitor `/api/admin/inventory` low-stock alerts and `/api/admin/audit-logs`.
