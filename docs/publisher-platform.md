# YardFlex Publisher Advertising Platform

## Purpose
One shared publisher monetization control plane for YardFlex and approved Sankofa ecosystem properties. It manages partner readiness, web/app properties, placements, project installations, privacy settings, audit history and verified revenue reporting. It does not buy ads and does not fabricate ad demand, impressions or earnings.

## Current control plane
- Supabase project: `jwkktgwhmwowkstymaok`
- Edge Function: `/functions/v1/yardflex-ad-platform`
- Health: `GET /health`
- Admin overview: `GET /v1/admin/overview` (requires a signed-in user with an approved `yardflex_profiles.role=admin`)
- Public placement config: `GET /v1/placement?key=<placement_key>` (returns only live placement config)
- Admin create routes: `POST /v1/admin/partners`, `/properties`, `/placements`, `/installations`
- Database tables: partners, properties, placements, project installations, partner events, daily revenue and audit log. RLS is enabled; direct anon/authenticated table access is revoked. Server-side service role access is used only after the edge function verifies an approved administrator.

## Initial partner registry
1. Google AdSense — planned website publisher demand.
2. Google AdMob — planned mobile-app publisher demand.
3. InMobi — candidate additional mobile demand/mediation partner, subject to account and adapter eligibility.

Registry status is not proof of approval or connection. Do not set a partner to connected until the publisher account is approved and the integration has been verified.

## Web SDK
`packages/web-sdk/yardflex-ads.js` is the web loader. Add it to a property only after the property is approved:
```html
<div id="yardflex-ad-slot"></div>
<script
  async
  src="/path/to/yardflex-ads.js"
  data-endpoint="https://jwkktgwhmwowkstymaok.supabase.co/functions/v1/yardflex-ad-platform"
  data-placement="YOUR_PLACEMENT_KEY"
  data-target="#yardflex-ad-slot"
  data-consent="granted"></script>
```
The page must provide the appropriate consent decision before setting `data-consent="granted"`, or dispatch `yardflex:ad-consent` with `{status:"granted"}`. The SDK does not track users, fingerprint devices or send click/impression events to our database. Google remains responsible for ad delivery and its own measurement. The Google publisher client ID belongs in the placement's public configuration only after Google approves the property; never put OAuth client secrets or service-role keys in browser code.

## Mobile apps
AdMob is integrated through the official Android/iOS SDKs, not this web JavaScript loader. App store listing, AdMob app registration, app-ads.txt where applicable, policy review, test ad units and release checks must be completed before live serving.

## Revenue integrity
Only partner-generated reports and payout statements are authoritative. Estimated earnings, finalized earnings and paid status are separate. Do not infer payment from impressions or from estimated revenue. Monthly payout timing and minimum thresholds are set by each partner and may change.

## Safety and release gates
- Keep new placements in draft/test until property and partner approval are confirmed.
- Use test ads during development; never click live ads to test.
- No child-directed behavioural ads; mark child-directed inventory and apply the provider's child-directed treatment requirements.
- Respect consent and applicable privacy rules; no cross-site identity stitching or device fingerprinting.
- Emergency suppression is enabled by default.
- Before live activation: verify site ownership, provider approval, ad unit IDs, privacy disclosures/CMP, test-mode rendering, app-store compliance, partner reporting access and payout profile.
- This repository contains the integration contract and web SDK. The Edge Function and schema are deployed to the existing Supabase project. The account-level Google OAuth/API connection and publisher approvals are still pending owner-side authorization.
