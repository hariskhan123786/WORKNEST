# WorkNest — Freelancing Marketplace

**Live:** https://worknest-freelance-marketplace.vercel.app
**Repository:** https://github.com/hariskhan123786/WORKNEST

A full-stack freelancing marketplace in the style of Fiverr/Upwork. One
account works in buyer mode and seller mode (switch from the profile menu),
with gigs and priced packages, proposals that become contracts, a complete
milestone lifecycle, chat with attachments, reviews and an admin dashboard.

## Account types (enforced server-side)

- **Buyer** — browse/search gigs, save favourites, send order requests,
  manage contracts and milestones, approve work and release payment, chat,
  leave reviews after completion.
- **Seller / Creator** — rich public profile (cover, avatar, bio, skills,
  languages, portfolio, rating, response time, member since, seller level),
  multi-step gig publishing, order requests received (accept/decline),
  milestone submission, earnings dashboard.
- **Admin** — platform metrics (buyers, sellers, gigs, proposals, contracts,
  revenue volume), user suspend/activate, gig moderation
  (approve / hold / remove), proposal and contract lists. The admin account is
  provisioned only from `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment
  variables — no credentials are in the code or UI.

## Features

- Plain professional responsive UI: search, category list, gig cards with
  seller-uploaded thumbnails (plain title-card fallback), seller profiles
  with photo, cover and introduction video uploads
- Uploads: profile photo/cover, introduction video, gig thumbnail, gallery
  images (up to 3), gig video, portfolio images, chat and delivery
  attachments — magic-byte validated, size-capped, served from
  `/api/media/:id` (image 3MB, video 8MB, document 5MB)
- Account: buyer/seller mode switch, sign out from header/sidebar/mobile
  menu, forgot-password email reset (Supabase Auth), change password,
  vacation mode, follow sellers, seller replies to reviews, contract disputes
- Search, category chips, price/rating/delivery/online filters, sorting
  (recommended, rating, orders, fastest, price, newest), pagination
- Gig detail: video + image gallery, Basic/Standard/Premium package
  tabs and comparison table, seller card, reviews, related gigs, order form
- Premium gig studio: live buyer preview, gig-quality checklist/score,
  autosaved drafts, category picker, subcategory, search tags, description
  templates, thumbnail/gallery/video uploads, package earnings estimate, gig extras and
  FAQ editors, requirements quick-add, publish confirmation
- Seller gig management: pause/resume, duplicate, delete guard for active
  work, analytics (views, orders, conversion, revenue, pending orders)
- Buyer requests with custom offers buyers can accept into a contract;
  recently viewed gigs, share/copy gig links, report gigs to admin
- Proposals → auto-created contract + first milestone on seller accept
- Milestones: create, edit, delete, due dates, overdue flags, submit work,
  buyer approve (release) / request revision with notes, progress bar
- Orders section, seller earnings (released/pending + monthly chart),
  saved gigs / wishlist
- Buyer–seller chat per proposal and per contract
- Notifications, star reviews after completion, profile editing
- Auth: **Supabase Auth** (email/password, refresh tokens, email confirmation)
  when `SUPABASE_ANON_KEY` is set — profiles/roles sync into the marketplace
  database and pre-existing local accounts migrate on first login. Local
  scrypt + HMAC tokens remain as fallback and for the env-provisioned admin.
  Role-based API routes, suspended accounts blocked, auth + write rate
  limiting, security headers/CSP, RLS enabled on all tables (no anon
  PostgREST access), server-priced orders (buyers cannot underpay packages),
  duplicate proposal/offer/report guards, milestone totals capped at the
  contract amount, off-platform contact details blocked in gigs, profiles,
  requests and chat, change-password flow, no-store API responses

## Fiverr-style marketplace features

- Professional generated gig thumbnails with category artwork, tags and trust badges
- Gig extras, FAQs, queue count, online seller badge and seller quality metrics
- Buyer requests / briefs with seller custom offers
- Seeded sellers, buyers, gigs, reviews and open buyer requests on first database boot

## Tech stack

- Frontend: HTML5, CSS3, vanilla JavaScript SPA (hash routing, no build step)
- Backend: Node.js + Express REST API (`api/index.js`)
- Database: PostgreSQL via `pg` when `DATABASE_URL` is set (Supabase-ready,
  tables auto-created and seeded on boot); otherwise an in-memory seeded
  demo store so the site works immediately
- Deployment: Vercel serverless

## Run locally

```bash
npm install
npm start
# open http://localhost:3000
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase/Postgres connection string for permanent data |
| `JWT_SECRET` | Local/admin token signing secret (long random value) |
| `SUPABASE_ANON_KEY` | Enables Supabase Auth (public anon key from Supabase → Settings → API) |
| `SUPABASE_URL` | Optional; derived from `DATABASE_URL` pooler user when omitted |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates/updates the admin account on boot |

See [`docs/supabase-schema.sql`](docs/supabase-schema.sql) for the schema and
step-by-step Supabase setup. `GET /api/health` reports the active database
mode (`postgres` = permanent, `memory` = demo data that resets on restart).

## API overview

`GET /api/health` · `GET /api/categories` · `GET /api/gigs` (search/filter/
sort/paginate) · `GET /api/gigs/:id` · `POST/PATCH/DELETE /api/gigs` (seller) ·
`GET /api/sellers`, `GET /api/sellers/:id` ·
`POST /api/auth/register|login` · `GET /api/auth/me` · `PATCH /api/profile` ·
`GET/POST /api/favorites` · `POST/GET/PATCH /api/proposals` ·
`GET/PATCH /api/contracts` · milestones CRUD + `submit|approve|revision` ·
contract/proposal messages · `POST /api/contracts/:id/review` ·
`GET /api/notifications` · `GET /api/dashboard` ·
admin: `GET /api/admin/stats|users|gigs|proposals|contracts`,
`PATCH /api/admin/users/:id`, `PATCH /api/admin/gigs/:id`

## Notes

- Demo seed sellers/gigs/reviews are sample marketplace content.
- Payments are modelled as milestone release states; connect a payment
  provider (e.g. Stripe) before handling real money.

## Demo data, storage, email, captcha, 2FA, payments

- **Demo data:** sample sellers/gigs/reviews/requests are labelled **Demo**
  in the marketplace. Admin → Overview → *Remove all demo data* deletes
  them (real accounts are kept). Set `SEED_DEMO_DATA=false` so a fresh
  database never re-seeds demo content.
- **Supabase Storage uploads:** set `SUPABASE_SERVICE_ROLE_KEY`
  (Supabase → Settings → API → service_role key) in the server
  environment only — never in chat or Git. The API creates the private
  `worknest-media` bucket (override with `SUPABASE_STORAGE_BUCKET`),
  uploads new files there, and serves them via short-lived signed URLs
  from `/api/media/:id`. Without the key, uploads fall back to Postgres.
  `/api/health` reports `storageMode`.
- **Email notifications (Resend):** set `RESEND_API_KEY` and
  `EMAIL_FROM` (a sender on a Resend-verified domain). Order, message,
  milestone and review notifications then also email the user; users can
  opt out in Profile → Notifications. Without these, only in-app
  notifications are sent (`emailMode: "off"` in `/api/health`).
- **Captcha:** set `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`
  (Cloudflare Turnstile) to show a captcha on sign-in, register and
  forgot-password. Without Turnstile keys, a built-in single-use
  proof-of-work challenge (shared via Postgres) + honeypot protects
  those forms. Rate limits are also shared across serverless instances
  via the `worknest_rate_limits` table (hashed IP/email buckets).
- **Sessions:** access/refresh tokens are `httpOnly` `SameSite=Lax`
  cookies (never localStorage); cross-site mutation requests are
  rejected. Private uploads (chat/milestone attachments, documents)
  require a participant session or a 24h signed link; public profile/gig
  media stays public. Seller completion/on-time/repeat-client stats are
  computed from real contracts — new sellers honestly show 0.
- **Two-factor authentication:** users enable TOTP 2FA in
  Profile → Two-factor authentication (Supabase Auth). After enrolment,
  sign-in requires the 6-digit authenticator code, and password-only
  (aal1) sessions cannot access the API.
- **Payments:** tracking-only. Milestone amounts/approvals are recorded,
  but no real money moves until a Stripe / JazzCash / Easypaisa merchant
  account is connected. This is stated in the UI and in
  `/refund.html`.
- **SEO/legal:** canonical + Open Graph/Twitter meta, JSON-LD,
  `/robots.txt`, `/sitemap.xml`, `/og-image.svg`, and legal pages
  `/terms.html`, `/privacy.html`, `/refund.html`.
