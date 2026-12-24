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
- Environment bootstrap: PASS for a fresh `.env`, repair of the existing partial
  `.env`, preservation/idempotence, Git ignore, and refusal to invent database
  credentials when an existing MySQL volume cannot provide the originals.
- `start-docker.cmd`: PASS; backend Maven package build completed and all eight
  containers reached healthy status: MySQL, Auth, CV, AI, Job, Subscription,
  Mailpit, and frontend. Containers were left running.
- Fresh local MySQL volume only: MySQL health/authentication succeeded. Auth
  uses Hibernate schema update; Flyway succeeded at CV v4 (4 migrations), AI v1
  (1), Job v10 (10), and Subscription v3 (3).
- Runtime API checks: Admin login, JWT session/refresh/logout, Admin company/job
  APIs, Recruiter login/session, dashboard (8 jobs, 3 active, 3 applications),
  company profile/completeness/trust/history, job listing, ATS application
  list/detail, subscription quota, and recruiter JD analysis all passed.
  Forged identity headers returned 401, Candidate-to-Admin returned 403, and
  cross-company job/private-document access was denied.
- On the new empty local database, demo seeding completed: 12 companies, 96 jobs
  (36 published), 30 CVs, 36 applications, and 3 interview sessions. AI analysis,
  matching, and interview calls completed in local `RULES` mode; this does not
  validate a Gemini/model integration.
- The local seed workflow now uploads explicitly marked synthetic verification
  PDFs and respects each recruiter's `maxActiveJobs` quota; rerunning it completed
  successfully against the already seeded demo database.
- Only frontend `127.0.0.1:3000` and Mailpit `127.0.0.1:8025` are published to
  the host. Backend services remain on the internal Compose network.
- Flyway emitted a compatibility warning because MySQL 8.4 is newer than the
  version tested by the bundled Flyway release (8.1); migrations still passed.
  One existing migration also emits MySQL's integer display-width deprecation
  warning; it did not affect startup.

## Not tested

- Browser automation/E2E across the UI.
- Immediate access-token invalidation after account lock/role change; current resource
  services are stateless and accept an already issued access JWT until its 15-minute
  expiry.

## Phase 3 recruiter application workflow — 2026-12-23

- Job Recruitment Service regression: `mvn -pl job-recruitment-service test` —
  **150 tests passed**, 0 failures, 0 errors, 0 skipped. The MySQL persistence
  tests applied V11 to the dedicated `tvn_job_db_test` database and validated
  the JPA schema/repositories.
- Compose image build and `docker compose config --quiet`: PASS.
- V11 was applied to the live local Compose `tvn_job_db` without deleting or
  reseeding data. Flyway reports version 11 successful; all 36 existing
  applications were retained and all 36 legacy JSON history events were
  backfilled into relational history. Five workflow tables are present.
- Only `job-recruitment-service` was recreated. It became healthy; all eight
  Compose containers remained healthy. Job health endpoint returned 200,
  unauthenticated recruiter history/offers returned 401, and Job-to-Mailpit's
  local HTTP API was reachable (200). No email was sent.
- Recruiter workflow mutations, valid-user recruiter API calls, and Mailpit
  offer delivery were not replayed against live seed records to avoid changing
  persisted application data or emailing candidate addresses. Workflow,
  ownership, offer and dashboard behavior is covered by the Job service tests.
- Compatibility note: recruiter stages `OFFER_ACCEPTED`/`HIRED` are exposed to
  recruiter APIs while the existing Candidate-facing legacy status remains
  `OFFERED`; see the Phase 3 contract in `API_CONTRACT.md`.

## Phase 3 feedback, discovery, summary and verification — 2026-12-23

- Job Recruitment Service: `mvn -pl job-recruitment-service test` — **155
  tests passed**, 0 failures, 0 errors, 0 skipped. Coverage includes recruiter
  dashboard, Candidate Discovery entitlement/error classification, Admin job
  summary JPQL/controller, company verification workflow/privacy, and MySQL
  schema/repository tests using the dedicated `tvn_job_db_test` database.
- Subscription Service: `mvn -pl subscription-service test` — **77 tests
  passed**, 0 failures, 0 errors, 0 skipped. Includes expiry-aware recruiter
  quota behavior. No Subscription schema change was needed.
- `docker compose config --quiet`: PASS.
- `docker compose up -d --build job-recruitment-service subscription-service`:
  PASS. Only those two services were recreated; all eight containers remained
  healthy. Job Flyway validated 11 migrations and confirmed schema version 11
  is current; Subscription validated 3 migrations and confirmed version 3 is
  current. No migration was added or modified in this work.
- Runtime health endpoints returned `{"status":"UP"}` for Job on 8083 and
  Subscription on 8085. Unauthenticated Admin job summary, recruiter dashboard,
  recruiter Discovery, and subscription self-service requests all returned
  401, confirming their authentication boundary. No valid user JWT was used for
  authenticated aggregate or Discovery reads in this pass.
- Verification integration fixture exercises submission, additional-document
  request, resubmission, approval, rejection, revocation, history, private
  document authorization, and omission of the Admin-only note from recruiter
  history in the isolated MySQL test database; transaction rollback preserves
  demo data. No state-changing verification call was made against live demo
  companies.
- Discovery now separates missing entitlement, exhausted quota, expired
  subscription, missing eligible job, and subscription-service outage without
  changing plan benefits. The internal quota contract's `subscriptionExpired`
  field is additive.
- Admin summary endpoint is an unpaginated aggregate. The reported historical
  values `96` total and `36` published are semantically consistent; Dashboard's
  old value of 36 represented published jobs, not total jobs. The new
  `GET /api/admin/jobs/summary` separates draft, pending review, published,
  active published, expired published, hidden, rejected, and closed counts.
  The illustrative numbers in `API_CONTRACT.md` are not a live response.

## AI integration audit — 2026-12-23

- The only configured external AI provider in the inspected service is Google
  Gemini (`CoachingEngine` and Gemini Live token provider). At the time of this
  earlier audit snapshot, runtime mode was `RULES` (`RULES-v1`) and
  `GEMINI_API_KEY` was not configured; that snapshot is superseded by the
  Phase 3.5 runtime observation below.
- The AI service contains no trained weights/model files in the repository
  search (`.pt`, `.pth`, `.onnx`, `.safetensors`, `.gguf`, `.bin`). The backend
  Dockerfile packages only service JARs and has no model mount.
- Candidate CV coaching and interview turn/closing coaching can call Gemini
  when mode is `GEMINI`; with `RULES`, those outputs use deterministic
  rule-based engines. Matching, SmartScoring, interview scoring, recruiter JD
  skill/risk extraction, and recruiter interview question suggestions are
  rule-based. Recruiter JD analysis can optionally use Gemini for coaching in
  `GEMINI` mode and explicitly labels the rules fallback on provider failure.
  AI Chat is unavailable in `RULES` mode and returns 503; Gemini Live token
  issuance also requires server-side Gemini configuration.
- Relevant environment variable names: `AI_MODE`, `GEMINI_API_KEY`,
  `GEMINI_MODEL`, `AI_DAILY_REQUEST_LIMIT`. No model artifact, prompt, inference
  contract, or AI dependency was changed. A model trained by a team member is
  not verifiable from this repository/runtime evidence.

## Remaining verification boundaries

- Authenticated runtime calls to the new Admin summary, recruiter analytics,
  and Discovery endpoints were not executed; use the documented routes with
  normal application credentials for frontend integration. Existing JWT and
  ownership behavior has automated coverage; no valid token was exposed or
  written to logs during this validation.
- Offer delivery remains development-only through Mailpit. No offer was sent
  and no live ATS/verification record was changed.
- Compose startup still reports the known Flyway support warning for MySQL 8.4
  against the bundled Flyway version; migrations validate and the services are
  healthy.

## Phase 3.5 calendar, offers, and Admin summary — 2026-12-23

- `mvn -f backend/pom.xml -pl job-recruitment-service test`: **162 tests
  passed**, 0 failures, 0 errors, 0 skipped. Includes ATS service/WebMvc tests,
  isolated Business Verification workflow test, Admin summary tests, and MySQL
  repository tests for calendar/offer tenant scoping and `WITHDRAWN`.
- Full backend reactor `mvn -f backend/pom.xml test`: **334 tests passed**
  (Auth 8, CV 34, AI 53, Job 162, Subscription 77), 0 failures, 0 errors,
  0 skipped. This includes Candidate-facing CV/AI regression; no Candidate
  source was changed.
- Focused test rerun for workflow/offer/WebMvc/Admin/MySQL suites: **18 tests
  passed**, 0 failures, 0 errors.
- `docker compose config --quiet`: PASS.
- Built only the Job Recruitment Service image and recreated only that service.
  Compose build succeeded; all eight containers remained healthy.
- Flyway validated 12 Job migrations, applied additive V12
  `offer withdrawal status` to the existing local database, and reached schema
  version 12. No prior migration or database volume was modified.
- Runtime health endpoint returned 200. Authenticated read-only smoke tests
  returned 200 for Admin dashboard/job summary and Recruiter interview
  calendar/offers/offer summary. Recruiter→Admin and Admin→Recruiter requests
  returned 403. Both temporary sessions were logged out (204). No token or
  password was printed.
- Admin runtime aggregate and a complete two-page read-only Admin jobs listing
  agreed on **96 total jobs, 60 DRAFT, 36 PUBLISHED**; all other job statuses
  were zero at the time checked. The earlier Dashboard value of 36 represented
  published jobs, not a paginated total.
- At the Phase 3.5 snapshot, no live ATS/verification mutation or email delivery
  was performed. Phase 3.6 later exercised synthetic QA records; see below.
- AI runtime is configured with `AI_MODE=GEMINI`; the Gemini key is present
  (value withheld). No Gemini inference request was sent, so provider operation
  is **NOT TESTED**. No trained-model artifacts or model volume were found in
  the workspace/Compose image configuration.
- At that Phase 3.5 snapshot, the Next.js rewrite for
  `/api/admin/dashboard/summary` was missing and returned 404. Phase 3.6 later
  confirmed an authenticated request through the rewrite returned 200.
- The Compose healthcheck for AI may need a brief startup window after other
  services are recreated; final `docker compose ps -a` showed all eight
  containers healthy.

## Phase 4 Candidate API and Offer withdrawal — 2026-12-23

- Command: `mvn -f backend/pom.xml -pl job-recruitment-service test`.
- Result: **181 tests passed**, 0 failures, 0 errors, 0 skipped.
- The dedicated MySQL 8.4.3 database `tvn_job_db_test` validated 13 Flyway
  migrations and reported schema version 13 current. This verifies V13 against
  the isolated test database only; the running Compose `tvn_job_db` was not
  migrated/recreated in this pass.
- Coverage includes public job filtering/expired-job exclusion, public company
  listing and hidden/expired exclusion, Candidate history ownership/privacy,
  Offer withdrawal/replacement service behavior, candidate-safe WebMvc response
  coverage, public company detail/active-job filtering, and the existing
  verification integration tests.
- Two implementation/test setup issues were caught during the run and fixed:
  the public job controller response generic still referenced the removed
  internal DTO, and focused fixtures lacked recruiter ownership/used an
  unset generated ID as their assertion. The final full suite passed.
- Docker inspection showed the existing eight Compose containers running and
  healthy. No Compose service was rebuilt/recreated, no live database schema
  was changed, no Mailpit message was sent, and no demo data/volume was
  modified.
- `docker compose config --quiet`: PASS; no Compose configuration was changed.
- A cross-role runtime fixture was not run. The existing
  `docker/seed-qa-phase36.mjs` mutates the selected Compose runtime and has no
  cleanup path; running it against the shared stack would leave QA records.
  See [QA_FIXTURE_GUIDE.md](./QA_FIXTURE_GUIDE.md) and
  [CROSS_ROLE_E2E_REPORT.md](./CROSS_ROLE_E2E_REPORT.md) for precise
  pass/blocked distinctions.
- `mvn` emitted a non-blocking metadata 401 for a Flyway GitHub package
  repository and Flyway's known compatibility warning that MySQL 8.4 is newer
  than its tested support version 8.1. The build/tests completed successfully.
- No AI/Gemini calls, frontend changes, Notification/RabbitMQ work, commit or
  push occurred.

## Phase 3.6 runtime integration

- Full backend reactor `mvn -f backend/pom.xml test`: **336 passed**, 0
  failures, 0 errors, 0 skipped (Auth 8, CV 34, AI 53, Job 164, Subscription
  77). Candidate/Auth, CV and AI regression suites passed.
- `docker compose config --quiet`: PASS. Rebuilt only
  `job-recruitment-service`; all eight containers remained healthy. Flyway
  reports Job schema V12 current with no new migration.
- Runtime fixture: `node docker/seed-qa-phase36.mjs --apply`. The fixture uses
  only `qa36-phase36-*` accounts and synthetic PDFs/jobs/applications; it
  reads its password from local `.env`, prints no password, and leaves all
  pre-existing demo-company states unchanged.
- Business Verification runtime PASS for request, additional documents,
  resubmit, approve, reject, revoke and history. Admin-only notes did not appear
  in recruiter history. Cross-company private-document access returned 404.
- ATS runtime PASS for stage/history, internal note/evaluation privacy,
  duplicate application (409), cross-company access (403), interview scheduling
  and concurrent optimistic rescheduling (one successful update, one
  `409 JOB_409`, one history event), and Offer draft/update/send/accept/confirm
  hire through local Mailpit. The Candidate legacy status remained `OFFERED`;
  the recruiter dashboard counted the confirmed QA hire.
- Authenticated `GET /api/admin/dashboard/summary` through the Next.js origin
  and `GET /api/admin/jobs/summary` both returned 200 and matched. QA-period
  totals were 97 jobs / 37 published (the established 96 / 36 plus one
  synthetic published job). Summary remains `PARTIAL` for metrics owned by
  other services.
- Interview feedback and completion/cancellation were not exercised live:
  the synthetic interview is scheduled in the future. Their automated Job
  tests pass. Offer withdrawal/re-issue policy remains unchanged and needs a
  separate product decision.
- Recruiter CV summary access for QA candidates without sharing consent
  returned 403; no consent was changed and no CV data was disclosed. This
  matches the existing CV privacy gate.
- Historical analytics audit: the 36 pre-Phase-3.6 application-history rows
  have zero `from_stage` and zero `to_stage` values. Historical conversion and
  time-to-hire remain unavailable. A read-only MySQL `EXPLAIN FORMAT=JSON`
  for the dashboard's owner/period query estimated cost 4.55 and selected
  existing company-owner, company-job and application-job indexes. No load test
  was performed, so no index or query change was made.
- Runtime testing exposed two lazy-loading failures: stage-update response
  mapping after the service transaction and Offer-send ownership checking
  outside a transaction. Both were fixed in the Job Service and covered by
  regressions before the targeted rebuild.

## Phase 4 isolated Candidate and Offer E2E — 2026-12-23 (latest)

This latest result supersedes the earlier Phase 4 note above that said no
isolated runtime fixture was available.

- `mvn -f backend/pom.xml -pl job-recruitment-service test`: **181 passed**,
  0 failures, 0 errors, 0 skipped. Flyway V13 was validated on the dedicated
  `tvn_job_db_test`.
- `docker compose -p tvn-phase4-qa ... config --quiet`: PASS. Built the Job
  container with the separate `tvn-phase4-qa/job-recruitment-service:local`
  tag and started only the isolated Auth, CV, Job, Subscription, Mailpit and
  existing frontend proxy services. AI was not started; the frontend image was
  reused without build or source changes. The QA Job database applied V13.
- `docker/seed-qa-phase36.mjs --apply --isolated`: PASS and rerun PASS on the
  isolated project. Coverage included Candidate public job/company discovery,
  profile, saved jobs, application history/ownership/privacy, duplicate apply,
  Recruiter ownership, verification flows, close/hide and apply blocking,
  Offer withdrawal race/replacement/HIRED and Admin/Recruiter dashboard
  aggregates. The fixture has no cleanup; QA data/volume were retained.
- Concurrent Offer withdrawal returned one success and one `409 JOB_409_STATE`;
  unauthorized and accepted/HIRED Offer withdrawal were rejected. Offer
  Summary = 4 (one DRAFT, two ACCEPTED, one WITHDRAWN); Recruiter Dashboard and
  ATS each showed exactly two hired QA applications. Candidate legacy status
  remained `OFFERED`; the withdrawn Offer, metadata/history and notes remained.
- QA Mailpit recorded 15 messages total, including exactly 3 Offer messages.
  No external email or Gemini request was sent. No data was written to the
  shared/demo database.
- Read-only aggregate of shared `tvn_job_db` showed one DRAFT Offer at
  `INTERVIEWING`, one ACCEPTED Offer at `HIRED`/legacy `OFFERED`, and no
  `WITHDRAWN` Offer row. Shared Flyway remains V12; no migration or backfill
  was applied there.
- Interview scheduling/reschedule concurrency passed. A premature completion
  attempt on the future synthetic interview correctly returned
  `409 JOB_409_STATE`; interview completion/feedback happy path is not claimed
  as runtime-verified.
- Integration gap: frontend rewrite for
  `/api/candidates/me/applications/{id}/history` is missing. The endpoint was
  validated directly against the isolated Job API; Antigravity needs to add
  the rewrite. No frontend code was changed.
- The QA Compose services were stopped after verification without deleting the
  isolated volume. Notification/RabbitMQ and Gemini remain untouched.

## Phase 4.1 — V13 shared deployment and frontend readiness

- Shared development Compose Job Service was rebuilt and recreated only.
  Database backup: `C:\tim-viec-nhanh-backups\2026-12-23-v13\...` outside the
  repository, SHA-256 recorded in deployment logs. No credential is documented
  in repository or reports.
- Pre-migration counts: 40 applications, 2 Offers, 97 jobs, 18 companies,
  0 WITHDRAWN Offers. Flyway V12 moved to V13 by applying the additive metadata
  migration. Post-migration counts were unchanged. The local checksum was
  recorded; Flyway persisted success and checksum V13.
- Job health became `UP` and all eight shared containers remained healthy.
  Public job and company APIs passed through the frontend origin.
- Direct Compose-network bearer smoke passed for Candidate profile, CV,
  application and saved APIs, plus Recruiter Dashboard, Offer and Interview
  APIs. Protected routes through the Next.js origin returned `401` for valid
  access JWTs; frontend proxy/rewrite forwarding remains the Antigravity blocker.
- Public pagination: 37 published jobs in one 50-size page and 13 public
  companies in one 50-size page. 20-call local averages: Job search 112.55 ms,
  Company directory 51.85 ms. These are single-instance smoke measurements,
  not load or index benchmarks.
- Subscription checkout duplicate-PENDING fix: 78 Subscription tests pass.
  QA runtime checkout repeated with the same Candidate/plan/payment method
  returned the same PENDING order. Sandbox simulate and payment history passed.
- Full reactor: **354 tests**, 0 failures, 0 errors, 0 skipped. Auth 8,
  CV 34, AI 53, Job 181, Subscription 78.
- QA double-submit application race passed. No Gemini/AI call, no frontend
  source change, no Notification/RabbitMQ change, no commit/push, and no volume
  deletion. QA project remains ready for Antigravity.

## Phase 4.2 — public status, restore verification and workspace readiness

- V13 backup checksum re-verified as 64-character hexadecimal:
  `B36674FF1D47898D25AC019BA368F6937DF655B2C24306397C7017A605E038F6`.
- Independent restore database `tvn_job_db_restore_v13` was restored from the
  pre-V13 dump. Flyway validated 13 migrations; restore Flyway history had
  13 successes and rank 13. Core counts remained 40 applications, 2 Offers,
  97 jobs and 18 companies. All three V13 withdrawal metadata columns existed.
- Shared and QA protected routes now passed with access JWT for Candidate,
  Recruiter and Admin. The earlier 401 snapshot was superseded by current
  Next.js image/source and could not be reproduced.
- Public status implementation deployed to shared and QA Job images. Runtime:
  QA Candidate PENDING → `APPLIED`, HIRED application → `HIRED`,
  accepted Offer → `OFFER_ACCEPTED`; Offer withdrawal + replacement timeline
  returned withdrawal and acceptance events without reason/actor.
- Candidate history privacy runtime: no reason/internal metadata or recruiter
  stage was returned.
- Interview complete/feedback happy-path coverage passed at unit level for an
  already elapsed interview and feedback; no runtime OS clock change or shared
  data mutation.
- Candidate profile, CV, saved/My Jobs audit and CV V2 architecture documents
  were prepared. No CV migration or privacy-default change was executed.
- Final full reactor: **357 tests**, 0 failures, 0 errors, 0 skipped.
  Auth 8, CV 34, AI 53, Job 184, Subscription 78.

## Phase 4.3 — CV Builder V2 Foundation

- CV Service: **37 tests PASS**. Added duplicate-CV, presentation allowlist,
  unsafe HTML rejection and application snapshot unit/integration coverage.
- Job Recruitment: **184 tests PASS**. V14 snapshot migration passed the
  dedicated MySQL test DB; the test DB checksum was repaired after a test-only
  change from `CHAR(64)` to `VARCHAR(64)`.
- Full reactor: **360 tests PASS**. Auth 8, CV 37, AI 53, Job 184,
  Subscription 78.
- Runtime QA duplicate: 200, independent version 1.
- Runtime QA presentation update: 200, version 2.
- Runtime application snapshot: Recruiter JSON/PDF returned CV version 1 after
  live CV changed to version 2 and was deleted.
- QA Job DB applied V14 and contains one snapshot in the runtime fixture.
- Shared Job DB remains V13 and does not contain V14 snapshot table.
- Shared CV Service was deployed with foundation code. Shared Job V14 remains
  blocked pending a shared backup/report/rollback deployment approval.
- AI source and contracts were unchanged; CV structured content remains
  additive to existing AI extraction and no Gemini/provider call was made.

## Phase 4.3.1 — Snapshot consistency and hidden-section privacy

- CV Service: **43 tests PASS**.
- Job Recruitment: **186 tests PASS**.
- Full reactor: **366 tests PASS**. Auth 11, CV 39, AI 53, Job 185,
  Subscription 78.
- Hidden sections and `visible=false` sections are removed from PDF and
  application snapshot content; section order is applied.
- Recruiter Detail Summary uses immutable snapshot when available. Live CV
  fallback remains only for legacy applications without a snapshot.
- QA runtime version A/B passed: PDF text/hash differed by version, hidden
  marker was absent, candidate edits did not change prior snapshots and
  cross-company detail access returned 403.
- Shared CV image was deployed; shared Job remains V13. QA CV/Job images were
  deployed and QA Job DB applied V14.
- AI source/contracts were unchanged; no Gemini/provider call was made.

## Phase 4.3.2 — V14 stabilization and Profile V2

- CV 46 tests PASS; Job 186 tests PASS; Auth 12 tests PASS.
- Final full reactor: **375 tests PASS**. Auth 12, CV 46, AI 53, Job 186,
  Subscription 78.
- Canonical visibility is `sections[].visible`; legacy `enabled` is accepted.
  Any false flag or `hiddenSections` hides the section.
- Custom nested item visibility is filtered.
- PDF completeness test covers personal, summary, experience, education,
  skills, projects, awards, certifications, languages, activities,
  references and custom nested items.
- Apply with stale `expectedVersion` returns 409 and creates no application.
- CV snapshot content and PDF are captured in one CV Service transaction.
- QA runtime A/B, stale version and cross-company isolation passed.
- Shared V14 deployment:
  - V13 backup timestamp `20261223T214239-nocreatedb`.
  - SHA-256 `3D05C86EEF8FB4B07A69607F76F422FC72D561D469D2532ECB1DB024C9130E5A`.
  - Isolated restore confirmed Flyway V13 and no snapshot table.
  - Shared schema after deployment: Flyway V14, snapshot table present.
  - Counts unchanged: 40 applications, 97 jobs, 18 companies.
- Shared Candidate API 200, Recruiter legacy detail/download 200.
- Shared Recruiter detail source was `LIVE_CV_FALLBACK` for a legacy row.
- Profile V2 added additive `skills` field and V2 migration. No frontend/AI
  changes.

## Backend Phase 4.4 — QA safety and stabilization

- QA full fixture rerun passed with Compose project/database guards.
- QA database safety:
  - Old `tvn_job_db` was overwritten by the earlier `mysqldump --databases`
    restore attempt. It now contains shared-shaped V13 data and V14 migration,
    not the original QA fixture.
  - Exact original QA row-level recovery is not possible because no
    pre-restore QA backup exists.
  - New isolated `tvn_job_db_phase432_20261223T2151` is the active QA Job DB;
    Flyway V14 and snapshot table exist.
  - Guarded backup/restore tool was exercised; restore target was a separate
    `tvn_job_restore_test_<timestamp>` database.
  - No QA or shared database/volume was deleted.
- Candidate history now exposes `publicStatus=INTERVIEWING` after Offer
  withdrawal without raw `OFFER_WITHDRAWN` action.
- QA interview completion and feedback runtime passed.
- Concurrent snapshot/update synchronization passed: snapshot returns version
  A or 409, never a silent version B.
- PDFBox correction tests passed for personal-first ordering, hidden personal,
  hidden skill names and custom nested privacy.
- QA Auth V2 migration applied through V2; login/JWT, profile, skills and
  completion API passed.
- Shared Auth V2 remains un-deployed pending approval.
- Shared CV and Job current images were redeployed after PDF correction and
  Candidate history privacy changes. Shared Job schema remains V14.
- Demo project `tvn-demo` started on port 3050 with separate volume, Mailpit
  and no AI service. Demo seed passed.

## Backend Phase 4.5 — profile reliability and data integrity

- URL validation was reproduced and fixed using `java.net.URI`: HTTP/HTTPS,
  host required, optional fields accepted, unsafe schemes and malformed values
  rejected.
- QA POST/PUT/DELETE pass for project, certification, work, education and
  language records.
- Optimistic locking uses JPA `@Version` for Profile and each Profile V2
  record. `PUT /api/candidates/me`, consent PATCH and record PUT accept
  optional `expectedVersion`; stale writes return HTTP 409.
- Concurrent profile/consent QA produced one 409 and one 200, preserving both
  independent consent and profile behavior.
- `consentCvAnalysis`, `consentRecruiterDiscovery` and `openToWork` remain
  independent fields. Recruiter Discovery listing still requires
  `consentRecruiterDiscovery=true`.
- Profile V2 runtime restored records across reload; project/certification
  PUT URLs and delete flows passed.
- Application error contract verified: `JOB_409_CV_VERSION`,
  `JOB_409_DUPLICATE_APPLY`, `JOB_422_JOB_CLOSED`, `JOB_404_JOB`,
  `JOB_404_CV`, and ownership `403`.
- Shared Auth V1→V3 restore test passed on isolated QA MySQL:
  34 profiles and 53 users remained, skills/version columns and Profile V2
  tables existed.
- QA Auth V3 migration passed and QA Next.js proxy returned
  `/api/candidates/me/profile-v2` 200.
- Demo Next.js proxy returned `/api/candidates/me/profile-v2` 200 on port 3050.
  Demo AI container was stopped and is excluded from the Demo runtime.
- Full Maven: 384 tests PASS. Frontend: 89 tests PASS.
- QA Compose and Demo Compose config validation PASS.
- Shared Auth V3 migration was not applied. Shared Auth deployment and migration
  remain waiting for explicit approval.
- Shared Auth backup SHA-256:
  `3C921F0695271876FB7AD5B579D346FA63538E80C7A7648FDBA3439128FC497E`.
- Guarded restore test preserved 34 profiles and 53 users in an isolated
  `tvn_auth_restore_test_<timestamp>` database and confirmed V1/V2/V3 columns.
- Hibernate `ddl-auto` was changed to `validate`; schema changes must come from
  Flyway V1/V2/V3, not automatic Hibernate schema mutation.
