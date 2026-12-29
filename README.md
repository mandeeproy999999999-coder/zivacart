# ZIVACART — Mobile-First Cosmetics E-Commerce Store

A complete, production-ready, mobile-first cosmetic e-commerce web application built with **Next.js (App Router)**, **Tailwind CSS**, **MongoDB (Mongoose)**, and **Cloudinary**.

## Features

- **Full Store Settings CMS (`/admin` → Store Settings)**: Edit Store Name, Tagline, Site Description, Primary Theme Color, Logo, Banner Image (auto-compressed WebP), Show/Hide Banner, Top Announcement Bar, Delivery Charge (₹30 default), Packaging Charge (₹15 default), WhatsApp Number & Greeting, and Footer details without touching code.
- **WhatsApp-Optimized Link Previews**: Dynamic `generateMetadata` on `/` and `/c/[slug]` automatically transforms Cloudinary banner URLs (`/upload/w_1200,h_630,c_fill,f_jpg,q_auto:good/`) or falls back to `/banner.jpg` so shared links always render rich preview cards.
- **Per-Size Variants & Stock Tracking**: Add multiple sizes/shades per product with individual remaining quantities, low-stock notices (`Only X left`), and cart caps per `productId + size`.
- **Dynamic Category Management**: Auto-seeds 8 default categories (`Lipsticks`, `Skincare`, `Face Makeup`, `Eye Makeup`, `Haircare`, `Nails`, `Fragrances`, `Combos`) with inline `+ Add` and `Manage` delete controls in `/admin`.
- **GPS-Enabled WhatsApp Checkout & 10-Hour Shareable Cart (`/c/[slug]`)**: Captures optional GPS pin on checkout, computes server-side fees & grand total, saves a 10-hour TTL snapshot (`expireAfterSeconds: 36000`), clears the cart cleanly, and redirects directly to WhatsApp.
- **Admin Stock Deduction (`/c/[slug]`)**: Logged-in shop owners see an **Order Sent & Deduct Stock** button on `/c/[slug]` that atomically deducts exact per-size quantities once and prevents double deduction.

## Setup & Deploy to Vercel

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials (`MONGODB_URI`, `CLOUDINARY_*`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `JWT_SECRET`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_SITE_URL`).

3. **Run locally**
   ```bash
   npm run dev
   ```

4. **Push to GitHub & Deploy on Vercel**
   ```bash
   git add .
   git commit -m "Deploy ZIVACART storefront & admin CMS"
   git push
   ```
   Import the repo in Vercel, add the same environment variables from `.env.example`, and deploy.
