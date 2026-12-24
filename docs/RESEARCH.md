# Research Report — Freelancing Marketplace (WorkNest)

**Internship:** AarYou Full Stack Web Development Internship
**Project:** Freelancing Marketplace (assigned scope: freelancer profiles, service listings, proposals, contracts, project milestones)
**Reference platforms studied:** Upwork, Fiverr, Toptal
**Design inspiration:** Pinterest — "freelance marketplace UI", "freelancer profile web design"

## 1. What the reference platforms do
- **Fiverr:** sellers publish fixed-price "gigs"; buyers browse, compare ratings/prices and order. Strength: instant discovery.
- **Upwork:** clients post jobs; freelancers send proposals; accepted proposals become contracts with milestones. Strength: structured hiring.
- **Toptal:** curated talent, premium positioning. Strength: trust and quality signals.

WorkNest combines Fiverr-style gig discovery with Upwork-style proposals, contracts and milestones.

## 2. User flows
1. **Client:** register → search/filter gigs → open gig → send proposal (details + budget) → freelancer accepts → contract created → track milestones → complete.
2. **Freelancer:** register → complete profile (skills/bio) → publish gig → receive proposal notification → accept/decline → work through milestones.
3. **Admin:** sign in → view platform metrics → moderate gigs/users.

## 3. Features implemented
Profiles, gigs CRUD, search + category filters + sorting + pagination, proposals, automatic contract creation on acceptance, 3-milestone payment split (30/40/30), milestone status lifecycle (pending → in-progress → completed), notifications, role-based access, admin dashboard, responsive UI, validation and error states.

## 4. Tech stack and why
- **Node.js + Express:** one language across stack, fast REST APIs, easy Vercel deployment.
- **Vanilla JS frontend:** no build step, fast load, full control of responsive design.
- **scrypt + HMAC tokens:** secure password hashing without external dependencies.
- **Vercel:** free hosting, automatic HTTPS, serverless scaling.

## 5. Database schema (production design)
- `users(id, name, email unique, password_hash, role, bio, rating, jobs_done, created_at)`
- `skills(id, name)` + `user_skills(user_id, skill_id)`
- `gigs(id, owner_id FK, title, category, description, price, delivery_days, status, created_at)`
- `proposals(id, gig_id FK, client_id FK, freelancer_id FK, message, budget, status, created_at)`
- `contracts(id, proposal_id FK, gig_id FK, client_id FK, freelancer_id FK, title, amount, status, created_at)`
- `milestones(id, contract_id FK, title, amount, status, due_date)`
- `notifications(id, user_id FK, text, is_read, created_at)`
- `reviews(id, contract_id FK, reviewer_id FK, rating, comment, created_at)`

Demo note: the deployed demo stores data in server memory with seeded records; the schema above is the production PostgreSQL design (Supabase/Neon) to connect next.

## 6. Weekly milestones (one-month plan)
- **Week 1:** research, flows, schema, UI design, auth + profiles.
- **Week 2:** gigs CRUD, search/filters/pagination, freelancer listing.
- **Week 3:** proposals, contracts, milestones, notifications, admin dashboard.
- **Week 4:** testing, polish, deployment, documentation, final submission (deadline 20 January 2027).

## 7. Security
Password hashing (scrypt + salt), signed expiring tokens, role checks on every protected route, input validation, HTML escaping in the UI, secrets only via environment variables.

## 6. Rebuild update (v2)
WorkNest was rebuilt as a premium marketplace: separate Buyer/Seller/Admin
accounts, multi-step gig publishing with Basic/Standard/Premium packages,
rich seller profiles (cover, portfolio, languages, response time, seller
level), full milestone lifecycle (create/edit/submit/approve/revision/
release with due dates and progress), orders and earnings dashboards, saved
gigs, buyer–seller chat, reviews, notifications and admin moderation.
Data layer: PostgreSQL (Supabase) via `DATABASE_URL` with auto-created
tables and seeding (`docs/supabase-schema.sql`); in-memory seeded fallback
for demo mode, reported honestly by `GET /api/health`.
