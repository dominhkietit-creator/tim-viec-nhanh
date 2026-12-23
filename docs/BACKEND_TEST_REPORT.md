# Backend Test Report

## Full regression — 2026-12-23 (final)

Command: `mvn '-DforkCount=0' test` from `backend/` (Maven 3.10.2, Java 21).
Pass: **313 tests**, 0 failures, 0 errors, 0 skipped:

- Auth User: 8
- CV: 34
- AI: 53
- Job Recruitment: 142
- Subscription: 76

The full reactor and Flyway/schema tests passed. Maven temp files were redirected
to D: because the C: drive had no free space.

The earlier report documented a 297-test baseline; the current request references
298. That baseline discrepancy has not been independently reconciled. A prior
full run before the service-specific JWT MVC tests passed 309 tests; the final
313-test count is from the full reactor run above.

## Authentication integration additions

- Production-mode Job WebMvc test validates signed Bearer identity, ignores forged
  identity headers, rejects expired/wrong-signature/refresh/wrong-role tokens, enforces
  Candidate/Recruiter/Admin boundaries, and separates internal-token access.
- Production-mode CV, AI, and Subscription WebMvc tests validate Bearer JWT access
  and role restrictions in those resource services.
- Auth User Candidate contract test verifies AI context fields and denial without CV
  analysis consent.
- AI ExternalServices test verifies ownership before internal CV payload retrieval,
  internal-token authentication, minimal AI-context retrieval, and no user identity
  headers on those calls.
- Company asset test denies a recruiter owner access to a document outside their company.
- Plan test verifies omitted `maxActiveJobs` defaults to 20 for Recruiter and 3 for Candidate.
- Trust-signal test verifies history counts are not truncated at 50 events.

## Phase 2 regression

- Company verification controller/service and state workflow tests passed.
- Company asset ownership/private-document tests passed.
- Dynamic `maxActiveJobs`, Job Management V2 quota, and Subscription plan tests passed.
- Job Flyway V10 and Subscription Flyway V3 persistence tests passed.

## Docker runtime integration — 2026-12-23

- Docker Desktop 4.103.0, Engine 29.10.2, Compose v5.8.1 (`desktop-linux`).
- `docker compose config --quiet`: PASS.
- `start-docker.cmd`: PASS; backend Maven package build completed and all eight
  containers reached healthy status: MySQL, Auth, CV, AI, Job, Subscription,
  Mailpit, and frontend. Containers were left running.
- Fresh local MySQL volume only: MySQL health/authentication succeeded. Auth
  uses Hibernate schema update; Flyway succeeded at CV v4 (4 migrations), AI v1
  (1), Job v10 (10), and Subscription v3 (3).
- Runtime API checks: Admin and Recruiter login/JWT session, admin company/job
  APIs, recruiter dashboard, company profile/completeness/trust/history, job
  listing, ATS application list/detail, subscription quota, and recruiter JD
  analysis all passed. Forged identity headers returned 401; cross-company job
  and private-document access were denied.
- On the new empty local database, demo seeding completed: 12 companies, 96 jobs
  (36 published), 30 CVs, 36 applications, and 3 interview sessions. AI analysis,
  matching, and interview calls completed in local `RULES` mode; this does not
  validate a Gemini/model integration.
- Only frontend `127.0.0.1:3000` and Mailpit `127.0.0.1:8025` are published to
  the host. Backend services remain on the internal Compose network.
- Flyway emitted a compatibility warning because MySQL 8.4 is newer than the
  version tested by the bundled Flyway release (8.1); migrations still passed.

## Not tested

- Browser automation/E2E across the UI.
- Immediate access-token invalidation after account lock/role change; current resource
  services are stateless and accept an already issued access JWT until its 15-minute
  expiry.
