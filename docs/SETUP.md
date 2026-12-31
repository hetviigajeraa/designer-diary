# Setup

## 1. Supabase project

1. Sign in at supabase.com and create a **new project** for Designer Diary (region: Mumbai / `ap-south-1`). Keep it separate from other businesses.
2. Open **SQL Editor** and run these files, one at a time, in order:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_functions.sql`
   3. `supabase/migrations/0003_rls.sql`
   4. `supabase/migrations/0004_storage.sql`
   5. `supabase/seed.sql` — optional sample products. Run it once only. For the collection shown on the homepage, run `npm run add-collection -w backend` after filling in `backend/.env`.
3. Never run `supabase/tests/*` on a Supabase project; they are for a local throwaway database.

With the Supabase CLI instead: `supabase init`, `supabase link --project-ref <ref>`, `supabase db push`.

## 2. Keys

**Project Settings → API**:

| Value | Goes in |
| --- | --- |
| Project URL | `SUPABASE_URL` (backend) and `VITE_SUPABASE_URL` (frontend) |
| anon / publishable key | `VITE_SUPABASE_ANON_KEY` (frontend) |
| service_role / secret key | `SUPABASE_SERVICE_ROLE_KEY` (**backend only**) |

## 3. Authentication

**Authentication → URL Configuration**: set Site URL to your storefront address and add these redirect URLs for local and live domains: `/account` and `/account/profile`
(for example `http://localhost:5173/account`).

**Email**: enabled by default. Supabase's built-in email sender is heavily rate-limited; set up your own SMTP before launch.

**Phone OTP** (optional):
1. **Authentication → Providers → Phone**: enable it and connect a supported SMS provider (such as Twilio). SMS is billed by the provider, and sending to Indian numbers requires DLT registration.
2. Set `VITE_ENABLE_PHONE_OTP=true` in `frontend/.env`.
3. Add CAPTCHA / rate limits in Supabase Auth settings to limit SMS abuse.

## 4. WhatsApp

Set `WHATSAPP_BUSINESS_NUMBER` in `backend/.env` as country code followed by the number, digits only (for India: `91` then your 10 digits), or enter it in **Admin → Settings**. The admin value wins. Checkout is disabled until a valid number exists, so no stock is reserved for orders that cannot be sent.

## 5. First administrator

Set `ADMIN_EMAIL` (not already used by a customer) and `ADMIN_PASSWORD` (12+ characters) in `backend/.env`, run `npm run create-admin`, then remove the password from the file. Sign in at `/admin`.
