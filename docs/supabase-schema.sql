-- WorkNest — Supabase / PostgreSQL schema
-- The API creates these tables automatically on boot when DATABASE_URL is set
-- and seeds demo sellers/gigs/reviews if the users table is empty.
-- You can also run this file manually in the Supabase SQL editor.
--
-- Each marketplace collection is stored as JSONB documents with a primary key,
-- which keeps the schema stable while the product evolves. Indexes below speed
-- up the common lookups if you later migrate to fully normalised columns.

create table if not exists worknest_users (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_gigs (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_proposals (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_contracts (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_milestones (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_messages (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_reviews (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_notifications (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);
create table if not exists worknest_favorites (
  id text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);

create table if not exists worknest_requests (
  id text primary key, data jsonb not null, created_at timestamptz default now()
);
create table if not exists worknest_reports (
  id text primary key, data jsonb not null, created_at timestamptz default now()
);
create table if not exists worknest_offers (
  id text primary key, data jsonb not null, created_at timestamptz default now()
);

-- Row Level Security: no policies = anon/authenticated PostgREST access denied.
-- The API connects as table owner via DATABASE_URL and is unaffected.
alter table worknest_users enable row level security;
alter table worknest_gigs enable row level security;
alter table worknest_proposals enable row level security;
alter table worknest_contracts enable row level security;
alter table worknest_milestones enable row level security;
alter table worknest_messages enable row level security;
alter table worknest_reviews enable row level security;
alter table worknest_notifications enable row level security;
alter table worknest_favorites enable row level security;
alter table worknest_requests enable row level security;
alter table worknest_offers enable row level security;

-- Helpful expression indexes (optional)
create index if not exists idx_worknest_users_email on worknest_users ((data->>'email'));
create index if not exists idx_worknest_users_role on worknest_users ((data->>'role'));
create index if not exists idx_worknest_gigs_owner on worknest_gigs ((data->>'ownerId'));
create index if not exists idx_worknest_gigs_status on worknest_gigs ((data->>'status'));
create index if not exists idx_worknest_contracts_buyer on worknest_contracts ((data->>'buyerId'));
create index if not exists idx_worknest_contracts_seller on worknest_contracts ((data->>'sellerId'));
create index if not exists idx_worknest_milestones_contract on worknest_milestones ((data->>'contractId'));
create index if not exists idx_worknest_requests_status on worknest_requests ((data->>'status'));
create index if not exists idx_worknest_offers_request on worknest_offers ((data->>'requestId'));

-- Setup steps for permanent storage:
-- 1. Create a free project at https://supabase.com
-- 2. Project Settings -> Database -> Connection string (URI, "Transaction" pooler)
-- 3. In Vercel project settings -> Environment Variables, add:
--      DATABASE_URL = <that connection string>
--      JWT_SECRET   = <a long random string>
--      ADMIN_EMAIL / ADMIN_PASSWORD = your admin login (optional but recommended)
-- 4. Redeploy. GET /api/health should report "dbMode": "postgres".
-- Never commit the connection string or passwords to Git.
create table if not exists worknest_reports (
  id text primary key, data jsonb not null, created_at timestamptz default now()
);
-- Uploaded files (profile photos, gig thumbnails/gallery, intro/gig videos,
-- chat and delivery attachments). Served by GET /api/media/:id; never bulk-loaded.
create table if not exists worknest_media (
  id text primary key, data jsonb not null, created_at timestamptz default now()
);
alter table worknest_reports enable row level security;
alter table worknest_media enable row level security;

-- Uploads: with SUPABASE_SERVICE_ROLE_KEY set in the server environment,
-- the API creates a private Supabase Storage bucket "worknest-media"
-- (SUPABASE_STORAGE_BUCKET to override) and stores new uploads there,
-- serving short-lived signed URLs via GET /api/media/:id.
-- worknest_media rows then hold metadata + storagePath instead of base64.

-- Shared rate-limit buckets + single-use proof-of-work captcha nonces
-- (created automatically by the API on boot; keys are SHA-256 hashes).
create table if not exists worknest_rate_limits (
  key text primary key, count int not null, reset_at timestamptz not null
);
create table if not exists worknest_challenges (
  nonce text primary key, expires_at timestamptz not null
);
alter table worknest_rate_limits enable row level security;
alter table worknest_challenges enable row level security;
