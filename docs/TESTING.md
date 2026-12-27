# Testing status

## Verified while building

| Check | How |
| --- | --- |
| Migrations and seed apply cleanly | local PostgreSQL 16 with a minimal Supabase stand-in |
| 46 database checks: server-side pricing, stock reservation, no duplicate on retry, oversell rejection, status and payment rules, expiry, cart merge, product save/delete, Row Level Security | `supabase/tests/run.sh` |
| 20 simultaneous buyers for 5 units: 5 orders, 15 refused | local PostgreSQL |
| 8 unit tests: WhatsApp number, message and URL, totals, checkout validation, image sniffing | the `npm test` file, run with tsx |
| `npm ci`, `npm run typecheck`, `npm test`, `npm run build` all pass | real packages, Windows 11, Node.js 24, December 2026 |
| Home, shop and product pages load without script errors | production build, with the sample catalogue served by a local stand-in for the API |
| Pages render without script errors or sideways scrolling at desktop and phone widths, **layout only** | stand-in router, animation and auth libraries with mock data |

The stand-in is not Supabase. Re-check on your real project.

## NOT yet verified

The application has **never been started** against a real Supabase project. Sign-in, checkout, uploads and the admin panel still need that check.

## Manual checklist (do all before launch)

- [x] `npm install`, `npm run typecheck`, `npm test`, `npm run build` succeed
- [ ] Register, confirm email, sign in, sign out, reset password
- [ ] Phone OTP (only if configured)
- [ ] Products load; search, size / colour / price filters, sorting, load more
- [ ] Variant selection, stock messages, image zoom (desktop and phone)
- [ ] Guest bag survives reload; merges on sign-in; quantity and remove work
- [ ] Wishlist as guest and signed in
- [ ] Checkout rejects bad phone / PIN; order appears in Supabase with items
- [ ] WhatsApp opens with the right number and message on Android, iPhone and desktop
- [ ] Stock decreases on order and returns on cancel
- [ ] A customer account cannot open admin APIs; a signed-out visitor cannot either
- [ ] Admin: add, edit, delete product; upload images; edit categories and settings
- [ ] Admin: confirm → verify payment → process → ship → deliver; notes and history
- [ ] Phone, tablet and desktop layouts, including the admin tables
- [ ] Lighthouse run for performance, accessibility and SEO
