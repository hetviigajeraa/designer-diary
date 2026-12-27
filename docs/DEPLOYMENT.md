# Deployment

Push the folder to a private Git repository first. `.env` files are ignored by Git; keep it that way.
Run `npm install` locally once and commit the generated `package-lock.json`.

## Backend (Render, Railway, Fly.io or any Node host)

| Setting | Value |
| --- | --- |
| Root directory | repository root |
| Build command | `npm install --include=dev && npm run build -w backend` |
| Start command | `npm run start -w backend` |
| Health check | `/api/health` |

Environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WHATSAPP_BUSINESS_NUMBER`, `WHATSAPP_BUSINESS_NAME`,
`FRONTEND_URL` (your Vercel / custom domain, comma-separated if several), `TRUST_PROXY=1`. Most hosts set `PORT` themselves.

On a free plan that sleeps, the first visit is slow and the 15-minute reservation cleanup pauses (it also runs on each checkout and admin view).

## Frontend (Vercel)

1. Import the repository and set **Root Directory** to `frontend`. `vercel.json` handles routing.
2. Environment variables: `VITE_API_URL` (backend address, no trailing slash), `VITE_SITE_URL` (storefront address),
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ENABLE_PHONE_OTP`.
3. Deploy. The build writes `sitemap.xml` and `robots.txt`.

## After deploying

- Update `FRONTEND_URL` on the backend and the Supabase redirect URLs with the live domain.
- Work through `docs/TESTING.md`.
- Submit `/sitemap.xml` in Google Search Console.
- Enable database backups in Supabase.
