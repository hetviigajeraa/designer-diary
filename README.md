# Designer Diary

[![checks](https://github.com/hetviigajeraa/designer-diary/actions/workflows/checks.yml/badge.svg)](https://github.com/hetviigajeraa/designer-diary/actions/workflows/checks.yml)

A unisex fashion store where the order is placed on the site and confirmed on WhatsApp.

![Designer Diary home page](docs/screenshots/home.webp)

| Shop | Product |
|---|---|
| ![Shop](docs/screenshots/shop.webp) | ![Product page](docs/screenshots/product.webp) |

*Screenshots use the sample catalogue. The clothes are AI-generated placeholders, not the label's products.*

## The problem

Many small fashion labels sell through chat. Customers like it, but stock, prices and orders end up scattered across conversations, and the same last piece gets promised twice.

## The solution

The store keeps the conversation and adds the missing record. Checkout reserves the stock and saves the order first, then opens WhatsApp with the message already written. The owner confirms payment in the admin panel.

## Features

- **Homepage:** clothes hang on a rail and turn to face you as you move along it, by mouse, touch or keyboard
- **Storefront:** search, filters, colour and size variants, wishlist, guest bag that merges on sign-in, order tracking
- **Admin:** products and images, categories, orders with notes and history, customers, store settings
- **Accounts:** email sign-in, saved addresses, optional phone OTP

## Architecture

```mermaid
flowchart LR
  W[React storefront and admin] -->|sign-in only| A[Supabase Auth]
  W --> API[Express API]
  API -->|service role| DB[(Supabase PostgreSQL)]
  API --> ST[Supabase Storage]
  DB --- F[place_order: locks stock, reads prices]
  W -->|order message| WA[WhatsApp]
```

**Status:** installs, type-checks, builds and passes its unit tests. It has not been run against a live Supabase project yet. See [docs/TESTING.md](docs/TESTING.md).

## Quick start

1. Install Node.js 20 or newer.
2. Create a Supabase project and run the SQL files — see [docs/SETUP.md](docs/SETUP.md).
3. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then fill them in.
4. In this folder:

```bash
npm install
npm run typecheck
npm test
npm run create-admin
npm run dev:api      # terminal 1 → http://localhost:4000
npm run dev:web      # terminal 2 → http://localhost:5173
```

Admin panel: `http://localhost:5173/admin`.

Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Test status and launch checklist: [docs/TESTING.md](docs/TESTING.md).

## Structure

```
frontend/   React + Vite + TypeScript + Tailwind + GSAP + Framer Motion
backend/    Express + TypeScript API
supabase/   migrations, sample seed data, database tests
docs/       setup, deployment, testing
```

## How ordering works

1. The customer checks out. The API validates the details and calls `place_order()` in the database.
2. In one transaction the database re-reads prices and stock, locks the variants, reserves stock and saves the order as **pending confirmation / unpaid**.
3. The site opens `https://wa.me/<your number>?text=...` with the order filled in. The customer must press Send.
4. You confirm on WhatsApp and share payment details.
5. In **Admin → Orders** you check the money arrived, then choose **Mark as PAID**. Nothing marks an order paid automatically.

An order exists in your dashboard even if the customer never sends the message.

### Business rules (adjust if they don't suit you)

| Rule | Where to change |
| --- | --- |
| Unpaid, unconfirmed prepaid orders are cancelled and restocked after 48 hours | Admin → Settings (0 turns it off) |
| A prepaid order cannot be marked shipped until payment is verified | `set_order_status()` |
| Maximum 3 pending orders per phone number | `place_order()` |
| Maximum 10 of one variant per order | `place_order()`, `schemas.ts` |
| Cash on Delivery is off | Admin → Settings |
| Cancelling an order (including a shipped one) restocks it | `set_order_status()` |
| Products that appear on orders are archived, not erased | `delete_product()` |

"Discount" at checkout is the saving from sale prices. There are no coupon codes.

## Security model

- The browser uses Supabase only for authentication. Store data goes through the API.
- The service-role key lives only on the server.
- Admin access is checked on every admin API request against the `user_roles` table.
- Row Level Security limits direct database access: customers see only their own data and cannot write orders, prices or payments.
- Money, stock and status changes happen only in server-only database functions.

## Before launch

- Replace the sample products and placeholder images with your own. The homepage clothes are in `frontend/public/rail` and listed in `frontend/src/lib/garments.ts`, which explains how to hang a real product.
- Add your WhatsApp number, contact details and return policy in Admin → Settings.
- Have the privacy, terms, shipping and returns text reviewed for your business. It is starter wording, not legal advice.

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS 4 · GSAP · Framer Motion · Express 5 · Zod · Supabase (PostgreSQL, Auth, Storage)

## Known limitations

- Social link previews (WhatsApp, Instagram) show the default title for every page, because the site renders in the browser. Per-product previews need prerendering or server rendering.
- The sitemap is generated at build time. Redeploy after adding products to refresh it.
- No automatic order emails or SMS; communication happens on WhatsApp.
- Admin accounts are created from the command line only.

## Author

**Hetvi Gajera** · [Portfolio](https://hetvi-gajera.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/hetvi-gajera-687953258/) · [GitHub](https://github.com/hetviigajeraa)

© 2026 Hetvi Gajera. All rights reserved.
