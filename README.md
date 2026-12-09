# Flow — Bridal & Floral E-Commerce Platform

A full-featured Arabic (RTL) bridal and natural floral e-commerce storefront and admin dashboard built with **Next.js (App Router) + React + TypeScript + Tailwind CSS**, backed by **Firebase Firestore**, **Firebase Authentication**, WebP image optimization via **Cloudinary**, and instant **Telegram** order alerts.

---

## Key Features

- **Next.js App Router Storefront (RTL Arabic)**: Editorial hero showcase, discounts swiper, curated products, bundle packages, customer reviews, smart shop filters, governorate delivery rates, cart, checkout, order tracking, and user profiles.
- **Unified Next.js Backend (`src/app/api/`)**: All server-side routes (Firebase bearer token verification, Cloudinary signed uploads, Telegram order alerts) live directly in Next.js Route Handlers alongside `src/app/sitemap.ts` and `src/app/robots.ts`.
- **Role-Based Access Control (`owner` / `admin` / `user`)**: Enforced through hardened **Firestore Security Rules** and server-side Firebase JWT verification (`src/config/ownerEmails.ts`).
- **Automatic Image Optimization**: Client-side WebP compression and cropping with secure signed **Cloudinary** uploads.
- **Comprehensive Admin Dashboard**: Paginated management for products, hero showcase, categories, colors, packages, governorates, internal promotional offers, orders (with live unread notifications + Telegram alerts), revenue analytics, customer reviews, site/SEO settings, and user role administration.

---

## Project Structure

```text
├── public/
│   └── images/                  # Static public images (/images/flow-logo.webp)
├── src/
│   ├── app/                     # Next.js App Router pages, layouts & API routes
│   │   ├── api/                 # Unified Next.js backend Route Handlers
│   │   ├── admin/               # Admin dashboard routes & layout
│   │   ├── shop/                # Storefront catalog route
│   │   ├── product/[token]/     # Dynamic product detail route
│   │   ├── cart/                # Shopping cart route
│   │   ├── checkout/            # Order checkout route
│   │   ├── orders/              # Customer order tracking route
│   │   ├── governorates/        # Delivery pricing route
│   │   ├── login/               # Authentication route
│   │   ├── profile/             # Customer profile route
│   │   ├── layout.tsx           # Root Next.js Server Layout & SEO metadata
│   │   ├── page.tsx             # Storefront home page
│   │   ├── sitemap.ts           # Dynamic XML sitemap
│   │   ├── robots.ts            # Robots directives
│   │   └── globals.css          # Global Tailwind CSS v4 styles
│   ├── components/              # UI components (common, providers, storefront, admin)
│   ├── config/                  # Static app configuration (e.g. ownerEmails.ts)
│   ├── context/                 # React Client contexts (AuthContext, StoreContext)
│   ├── data/                    # Static metadata & section definitions
│   ├── lib/                     # Firebase client SDK & server-side verification helpers
│   ├── services/                # Firestore & notification client services
│   ├── types/                   # Shared TypeScript interfaces
│   └── utils/                   # Image optimizer, sanitizer, smart search, URL codec
├── next.config.ts               # Next.js + OpenNext Cloudflare dev config
├── open-next.config.ts          # OpenNext Cloudflare adapter configuration
├── wrangler.jsonc               # Cloudflare Workers & assets configuration
├── postcss.config.mjs           # PostCSS Tailwind v4 plugin configuration
├── firestore.rules              # Firestore security rules
└── firebase-blueprint.json      # Firestore schema blueprint
```

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create local environment file
cp .env.example .env.local
# Fill in NEXT_PUBLIC_APP_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, and optional Telegram keys

# 3. Start the Next.js development server on port 3000
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Changing the Bootstrapped Owner Account

When signing in with Google for the first time, any email listed in the owner allowlist is automatically granted the **`owner`** role. To change or replace the bootstrapped owner emails:

1. **`src/config/ownerEmails.ts`** — Update the `BOOTSTRAPPED_OWNER_EMAILS` array (used by both client auth context and Next.js `/api/*` server verification).
2. **`firestore.rules`** — Update the matching email list inside `isBootstrappedOwner()`, then redeploy your rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

---

## Firebase Setup

- `firebase-applet-config.json` stores the Firebase web configuration and `firestoreDatabaseId`.
- When moving to a different Firebase project:
  1. Create a Web App in your Firebase project and update `firebase-applet-config.json` (set `"firestoreDatabaseId": "(default)"` if using the default Firestore database).
  2. Enable **Google** and **Email/Password** providers in **Firebase Console → Authentication → Sign-in method**.
  3. Add your production domain (and `localhost`) to **Authentication → Settings → Authorized domains**.
  4. Deploy the security rules from `firestore.rules`.

---

## Environment Variables & Cloudflare Deployment

Configure your environment secrets in Cloudflare Workers (**Settings → Variables and Secrets**) or `.dev.vars` for local Cloudflare preview:

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Public / Client | Canonical deployed site URL (e.g. `https://your-domain.com`) |
| `APP_URL` | Server Only | Canonical site URL fallback for server routes & sitemap |
| `CLOUDINARY_CLOUD_NAME` | Server Only | Cloudinary cloud name (required for image uploads) |
| `CLOUDINARY_API_KEY` | Server Only | Cloudinary API key (required for image uploads) |
| `CLOUDINARY_API_SECRET` | Server Only | Cloudinary API secret (required for image uploads) |
| `TELEGRAM_BOT_TOKEN` | Server Only | (Optional) Telegram bot token for instant new-order alerts |
| `TELEGRAM_CHAT_ID` | Server Only | (Optional) Telegram chat ID to receive order alerts |

### Cloudflare Workers Build Settings

- **Package manager lockfile**: `package-lock.json` (`npm` only)
- **Build command**: `npm run build:cf` (or `npx opennextjs-cloudflare build`)
- **Deploy command**: `npx wrangler deploy` (or `npm run deploy`)
- **Output directory**: `.open-next/assets` (Worker entry: `.open-next/worker.js`)

---

## Scripts

```bash
npm run dev       # Start Next.js development server on port 3000
npm run lint      # TypeScript type-checking (tsc --noEmit)
npm run build     # Production Next.js build into .next/
npm run build:cf  # Build Next.js + adapt for Cloudflare Workers into .open-next/
npm run preview   # Build and preview locally on Cloudflare Workers (wrangler)
npm run deploy    # Build and deploy to Cloudflare Workers
npm run start     # Start production Next.js Node server on port 3000
```
