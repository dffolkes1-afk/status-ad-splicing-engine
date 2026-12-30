-- YardFlex Publisher Ad Platform
-- Central publisher inventory, partner registry, project installations and verified revenue ledger.
create table if not exists public.yardflex_ad_partners (
 id uuid primary key default gen_random_uuid(), partner_key text not null unique, display_name text not null,
 partner_type text not null check (partner_type in ('web_ad_network','mobile_ad_network','mediation','ad_server','direct_sales')),
 integration_mode text not null default 'manual' check (integration_mode in ('sdk','tag','oauth_api','mediation','manual')),
 status text not null default 'planned' check (status in ('planned','application_pending','approved','connected','paused','rejected')),
 account_reference text, publisher_id text, country_codes text[] not null default '{}', supported_surfaces text[] not null default '{}',
 public_notes text, secret_ref text, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.yardflex_ad_properties (
 id uuid primary key default gen_random_uuid(), property_key text not null unique, display_name text not null,
 property_type text not null check (property_type in ('website','android_app','ios_app','video','game','other')),
 canonical_origin text, store_listing_url text, app_bundle_id text, country_codes text[] not null default '{}',
 status text not null default 'preparing' check (status in ('preparing','verification_pending','approved','live','paused','rejected')),
 owner_notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.yardflex_ad_placements (
 id uuid primary key default gen_random_uuid(), property_id uuid not null references public.yardflex_ad_properties(id) on delete cascade,
 placement_key text not null unique, display_name text not null,
 surface_type text not null check (surface_type in ('banner','in_content','native','video','rewarded','interstitial','environmental','other')),
 provider_key text not null default 'google-adsense', provider_ad_unit_id text,
 status text not null default 'draft' check (status in ('draft','test','approved','live','paused')),
 is_personalized boolean not null default false, child_directed boolean not null default false,
 density_cap_per_session integer not null default 3 check (density_cap_per_session between 0 and 20),
 emergency_suppressed boolean not null default true, configuration jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.yardflex_ad_project_installations (
 id uuid primary key default gen_random_uuid(), property_id uuid not null references public.yardflex_ad_properties(id) on delete cascade,
 project_key text not null, project_name text not null,
 integration_type text not null default 'sdk' check (integration_type in ('web_tag','web_sdk','android_sdk','ios_sdk','video_sdk','manual')),
 environment text not null default 'development' check (environment in ('development','staging','production')),
 status text not null default 'not_installed' check (status in ('not_installed','configured','verified','blocked','paused')),
 version text, last_verified_at timestamptz, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(property_id, project_key, environment)
);
create table if not exists public.yardflex_ad_partner_events (
 id uuid primary key default gen_random_uuid(), partner_id uuid references public.yardflex_ad_partners(id) on delete set null,
 event_key text not null, event_type text not null check (event_type in ('application_submitted','account_approved','account_rejected','connection_verified','report_imported','payment_reported','connection_error')),
 event_status text not null default 'recorded', event_data jsonb not null default '{}'::jsonb,
 occurred_at timestamptz, received_at timestamptz not null default now(), unique(partner_id,event_key)
);
create table if not exists public.yardflex_ad_revenue_daily (
 id uuid primary key default gen_random_uuid(), partner_id uuid not null references public.yardflex_ad_partners(id) on delete cascade,
 property_id uuid references public.yardflex_ad_properties(id) on delete set null, report_date date not null,
 currency_code char(3) not null default 'USD', impressions bigint not null default 0 check (impressions >= 0),
 clicks bigint not null default 0 check (clicks >= 0), estimated_earnings numeric(18,6) not null default 0 check (estimated_earnings >= 0),
 finalized_earnings numeric(18,6) not null default 0 check (finalized_earnings >= 0),
 payment_status text not null default 'unconfirmed' check (payment_status in ('unconfirmed','pending','paid','on_hold','adjusted')),
 source_report_ref text, imported_at timestamptz not null default now(), unique(partner_id,property_id,report_date,currency_code)
);
create table if not exists public.yardflex_ad_audit_log (
 id uuid primary key default gen_random_uuid(), actor_user_id uuid, action text not null, resource_type text not null,
 resource_id text, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
alter table public.yardflex_ad_partners enable row level security;
alter table public.yardflex_ad_properties enable row level security;
alter table public.yardflex_ad_placements enable row level security;
alter table public.yardflex_ad_project_installations enable row level security;
alter table public.yardflex_ad_partner_events enable row level security;
alter table public.yardflex_ad_revenue_daily enable row level security;
alter table public.yardflex_ad_audit_log enable row level security;
revoke all on public.yardflex_ad_partners,public.yardflex_ad_properties,public.yardflex_ad_placements,public.yardflex_ad_project_installations,public.yardflex_ad_partner_events,public.yardflex_ad_revenue_daily,public.yardflex_ad_audit_log from anon,authenticated;
grant all on public.yardflex_ad_partners,public.yardflex_ad_properties,public.yardflex_ad_placements,public.yardflex_ad_project_installations,public.yardflex_ad_partner_events,public.yardflex_ad_revenue_daily,public.yardflex_ad_audit_log to service_role;
create index if not exists yardflex_ad_placements_property_status_idx on public.yardflex_ad_placements(property_id,status);
create index if not exists yardflex_ad_revenue_partner_date_idx on public.yardflex_ad_revenue_daily(partner_id,report_date desc);
create index if not exists yardflex_ad_installations_project_idx on public.yardflex_ad_project_installations(project_key,status);
create index if not exists yardflex_ad_audit_created_idx on public.yardflex_ad_audit_log(created_at desc);
