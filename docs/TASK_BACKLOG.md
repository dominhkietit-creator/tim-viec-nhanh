# Backend Phase 1 Task Backlog

## P0
- DONE: Bearer JWT verification cho user API.
- DONE: Production không tin X-User-Id/X-User-Role.
- DONE: Test-only gateway header mode.
- DONE: Dashboard repository period filtering.
- DONE: Migration V9 dashboard indexes.
- DONE: Startup guard JWT_SECRET/INTERNAL_API_TOKEN.
- DONE: Cross-company integration test.
- DONE: Docker runtime và E2E.

## P1
- DONE: Company verification history và state workflow.
- DONE: Profile completeness và rule-based trust signals.
- DONE: Dynamic maxActiveJobs.
- DONE: Verification history.
- DONE: HIRED và interview scheduling.
- DONE: ApplicationStatusHistory table.
- DEFERRED: Candidate/Recruiter/Admin Notification API design and implementation;
  RabbitMQ/message broker remains out of scope until separate approval.
- Recruiter CV ranking.

## P2
- Multi-HR membership.
- Central API Gateway nếu kiến trúc triển khai.
- Message broker.
- Cache chỉ sau benchmark thực tế.

## Phase 3.6 runtime handoff
- DONE: QA-only Business Verification workflows; demo companies unchanged.
- DONE: ATS stage/history, private notes/evaluation authorization, duplicate
  application and cross-company denial.
- DONE: Interview scheduling and stale concurrent reschedule check.
- DONE: Offer draft/update, Mailpit delivery, acceptance and HIRED lifecycle.
- DONE: Recruiter dashboard and authenticated Admin summary smoke tests.
- PARTIAL: Historical funnel/time-to-hire; prior history contains no stage
  transitions, so no historical metric is claimed.
- NOT TESTED: Live interview feedback, which requires a completed interview.
- DONE (approved Offer withdrawal option A): withdraw an eligible sent Offer,
  return recruiter stage to `INTERVIEWING`, preserve Candidate legacy status as
  `OFFERED`, retain history, and allow a replacement Offer. Flyway V13 adds
  withdrawal metadata; no legacy rows are bulk-updated.

## Phase 4 Candidate API readiness handoff
- DONE: Public job search criteria, candidate-safe job response, public
  company directory/detail, and Candidate-owned application status history;
  tests are recorded in `BACKEND_TEST_REPORT.md`.
- DONE: Offer withdrawal unit coverage and dedicated MySQL V13 schema/query
  validation.
- DONE: Isolated Compose QA fixture and authenticated cross-role E2E; QA
  Flyway V13 applied only to the project-specific database. Fixture is
  rerunnable and services are stopped without deleting its volume.
- DONE: Local Mailpit Offer delivery, Candidate API/JWT ownership/privacy,
  concurrent Offer withdrawal, replacement/HIRED, Admin hide, Recruiter close,
  ATS and dashboard aggregate checks.
- PARTIAL: Interview schedule/reschedule runtime PASS; completion correctly
  rejects a future interview with `409 JOB_409_STATE`. Completion/feedback
  happy path still needs a completed-time QA fixture.
- NEEDS COORDINATED DEPLOYMENT: Shared `tvn_job_db` remains V12. Read-only
  aggregate found no existing `WITHDRAWN` Offer rows; no backfill or shared DB
  mutation was performed.
- DEFERRED: Notification/RabbitMQ; no service, broker, migration, or Compose
  changes are authorized for this item.

## Phase 4.1 deployment and frontend readiness — 2026-12-23
- DONE: Shared Job DB backup created outside repository.
  Flyway V12 → V13 deployed to the shared development Compose project.
  Core counts remained unchanged: 40 applications, 2 Offers, 97 jobs,
  18 companies. V13 checksum/success recorded and all three metadata columns
  verified.
- DONE: Job 181-test suite PASS and full backend reactor PASS.
- DONE: Subscription checkout duplicate-PENDING fix. Repeated same
  user/plan/payment-method checkout reuses the same order; unit suite increased
  to 78 PASS.
- DONE: Sandbox QA checkout/simulate/history PASS. Two repeated checkout calls
  returned the same PENDING order.
- DONE: Candidate public pagination tested (37 shared published jobs, size 50).
  Company pagination tested 13 public companies. Direct backend Candidate CV,
  application and saved counts were verified; Recruiter Dashboard/Offers/Interview
  routes returned 200 on internal Compose network.
- DONE: QA double-submit application race PASS: one 201 and one
  `JOB_409_DUPLICATE_APPLY`.
- PARTIAL/BLOCKED: Browser protected routes via `localhost:3000` return 401.
  Backend bearer authentication was verified directly on the Compose network.
  Frontend proxy/rewrite forwarding requires Antigravity; no frontend source
  was changed.
- BLOCKED: Interview completion/feedback happy path requires a completed-time
  synthetic interview. Current fixture schedules a future interview and the
  runtime correctly rejects premature completion.
- DEFERRED: Notification/RabbitMQ, Gemini/AI changes and production/payment.

## Phase 4.2 stabilization — 2026-12-23
- DONE: 401 reproduced against current shared/QA origins and resolved:
  protected Candidate/Recruiter/Admin routes returned 200 on shared `3000`
  and QA `3036`; no JWT/password/secret values were logged.
- DONE: V13 backup checksum re-verified in 64-character hexadecimal format.
  Independent restore database reached Flyway 13 and preserved core counts.
- DONE: Public application status additive DTO/history deployed.
- DONE: Interview complete/feedback unit happy path pass.
- DONE: Candidate Profile, My Jobs/Saved Jobs, CV readiness and data integrity
  audits documented.
- BLOCKED — shared QA cleanup: awaiting explicit approval.
- BLOCKED — interview runtime complete: QA fixture currently has future or
  elapsed-test gap; unit validation passes, no production clock bypass.
- PREPARED — CV Builder V2 architecture/API proposals; no migration or
  application snapshot implementation.

## Phase 4.3 CV Builder V2 Foundation — 2026-12-23
- DONE: CV duplicate runtime and unit/integration coverage.
- DONE: Structured presentation allowlist, section schema validation and unsafe
  HTML/script rejection.
- DONE: Application snapshot V14 migration in dedicated Job test DB.
- DONE: CV application snapshot internal API and Job snapshot/PDF storage.
- DONE: Recruiter snapshot JSON/PDF runtime; live CV edit/delete does not alter
  the submitted snapshot.
- DONE: CV Service 37 tests, Job Service 184 tests, full reactor 360 tests.
- BLOCKED: Shared Job V14 deployment; shared Job remains V13. QA Job is V14.
- PENDING DECISION: shared deployment timing, snapshot retention, PDF storage
  limits and legacy snapshot backfill strategy.
- DEFERRED: Notification/RabbitMQ and AI changes.

## Phase 4.1 QA public-data audit — awaiting approval
- CONFIRMED: shared `tvn_job_db` contains the fixture job and company and
  public API exposes it, raising active PUBLISHED jobs from 36 demo jobs to 37.
- CONFIRMED: 6 QA companies, 1 QA job, 4 QA applications, 4 QA CV records,
  1 QA interview, 2 QA Offers, 26 QA application-history rows, 6 QA assets,
  12 verification-history rows and 10 QA accounts exist in shared databases.
- CONFIRMED: source fixture is `docker/seed-qa-phase36.mjs`; current QA Compose
  project is separate and no new shared fixture run was performed in this audit.
- BLOCKED — cleanup not executed: no DELETE, drop, volume operation or
  reseed occurred. Awaiting approval for fresh four-database backup,
  restore verification and relationship-based targeted cleanup.
