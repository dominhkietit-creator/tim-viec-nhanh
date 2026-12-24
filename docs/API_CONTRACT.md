# API Contract Handover

Tài liệu này dành cho Antigravity. API mới/đổi P0:

## Authentication
Tất cả API recruiter/admin không công khai:

```http
Authorization: Bearer <accessToken>
Accept: application/json
```

Không gửi `X-User-Id` hoặc `X-User-Role` từ trình duyệt.

## Employer Dashboard
- `GET /api/recruiter/dashboard`
- Query: `from=YYYY-MM-DD`, `to=YYYY-MM-DD`, `jobId=<optional>`
- Response: `JobSummary`, `ApplicationSummary`, `applicationTrend`, `funnel`, `jobEffectiveness`, `interviewCandidates`, `recentActivities`, `alerts`, `insights`, `comparison`, `pipelineMode`, `from`, `to`.
- `OFFERED` nghĩa là đã gửi Offer, không phải đã tuyển.
- `pipelineMode=CURRENT_PIPELINE`, không biểu diễn là Historical Funnel.

## Company
- `POST /api/companies`
- `GET /api/companies/me`
- `PUT /api/companies/me`
- `POST /api/companies/me/verification`
- `POST /api/companies/me/assets?kind=LOGO|COVER|GALLERY|VERIFICATION_DOCUMENT`
- `GET /api/companies/me/assets`
- `GET /api/companies/me/assets/{assetId}/content`

Trạng thái xác minh: `UNVERIFIED`, `PENDING`, `VERIFIED`, `REJECTED`.

## Job Management
- `POST /api/jobs`
- `PUT /api/jobs/{id}`
- `PATCH /api/jobs/{id}/submit`
- `PATCH /api/jobs/{id}/close`
- `PATCH /api/jobs/{id}/reopen`
- `PATCH /api/jobs/{id}/extend`
- `POST /api/jobs/{id}/duplicate`
- `PATCH /api/recruiter/jobs/bulk-close`

## ATS
- `GET /api/recruiter/jobs/{id}/applications`
- `GET /api/recruiter/applications/{id}/detail`
- `GET /api/recruiter/applications/{id}/cv/download`
- `PATCH /api/applications/{id}/status`
- `PATCH /api/applications/{id}/ats`
- `PATCH /api/recruiter/applications/bulk-status`

Recruiter application-list responses include `candidateName` only when the
immutable application snapshot has a visible `personal.fullName`. The field is
omitted when unavailable or hidden. It never supplies email or phone; the batch
metadata query excludes snapshot PDF bytes. Candidate-facing responses omit
`candidateName`. When the personal section is hidden, snapshot JSON and generated
PDFs also omit legacy top-level personal aliases such as `fullName`, `email`,
`phone`, and `avatarUrl`.

For legacy applications without an immutable snapshot, `candidateName` may come
from one batch Auth lookup for the page. The lookup is performed once per ATS
page, never once per application. Deleted accounts or Auth-service errors result
in `candidateName=null` and do not make the ATS list fail. Internal lookup is
protected by `X-Internal-Token`; public API responses expose no email or phone.

## Recruiter Application Workflow — Phase 3

All routes in this section require `Authorization: Bearer <accessToken>` and
role `RECRUITER`. The authenticated recruiter must own the application through
the job's `postedBy` user ID; cross-company and non-owner access is denied.
The existing Candidate application routes and legacy `ApplicationStatus`
contract are unchanged.

### Stages and history

Recruiter stages: `APPLIED`, `SCREENING`, `SHORTLISTED`, `INTERVIEWING`,
`OFFERED`, `OFFER_ACCEPTED`, `OFFER_DECLINED`, `OFFER_EXPIRED`, `HIRED`,
`REJECTED`, `WITHDRAWN`.

| Method and endpoint | Request / query | Success |
|---|---|---|
| `PATCH /api/recruiter/applications/{id}/stage` | `{"stage":"SCREENING","reason":"Đáp ứng tiêu chí cơ bản"}` | `200`, recruiter `ApplicationResponse` |
| `GET /api/recruiter/applications/{id}/history?page=0&size=20` | Page is 0-based; size defaults to 20 and is capped at 50 | `200`, paginated `ApplicationHistoryResponse` |

`GET /api/recruiter/applications` provides the company-wide ATS aggregate.
Optional filters are `jobId`, `status`, `keyword`, `page`, and `size`.
`status` uses the legacy `ApplicationStatus` enum; `keyword` matches job title
and is capped at 200 characters. Results are scoped to the authenticated
recruiter's company, sorted by `appliedAt DESC, id DESC`, and include the
nullable `candidateName` field without email/phone/avatar.

Transitions are validated by the server. `OFFERED`, offer responses, expiry,
and `HIRED` cannot be set through the stage endpoint; use the Offer lifecycle.
Withdrawn applications cannot be changed by recruiter workflow APIs. Historical
events backfilled from legacy JSON retain unknown actor/role as `null`; new
events include actor and recruiter/system role where known.

### Notes and evaluations

| Method and endpoint | Request | Success |
|---|---|---|
| `GET /api/recruiter/applications/{id}/notes?page=0&size=20` | Pagination as above | `200`, paginated internal notes |
| `POST /api/recruiter/applications/{id}/notes` | `{"body":"Trao đổi nội bộ về tiêu chí kinh nghiệm."}`; nonblank, max 5,000 chars | `201`, created note |
| `GET /api/recruiter/applications/{id}/evaluations?page=0&size=20` | Pagination as above | `200`, paginated evaluations |
| `POST /api/recruiter/applications/{id}/evaluations` | `{"rating":4,"recommendation":"YES","strengths":"Có kinh nghiệm phù hợp","concerns":"Cần xác minh thời gian nhận việc","notes":"Đánh giá vòng hồ sơ"}` | `201`, created evaluation |

Evaluation `rating` must be 1–5; `recommendation` is `STRONG_YES`, `YES`,
`MIXED`, `NO`, or `STRONG_NO`. Evaluation text fields are optional and limited
to 5,000 characters. Notes and evaluations are recruiter-private.

### Invitations

| Method and endpoint | Request / query | Success |
|---|---|---|
| `POST /api/invitations` | `{ "jobId": 97, "candidateId": 54, "message": "Lời mời kiểm thử" }` | `201`, invitation |
| `GET /api/recruiter/invitations?page=0&size=20` | Recruiter pagination | Sent invitations |
| `GET /api/candidates/me/invitations?page=0&size=20` | Candidate pagination | Received invitations |
| `PATCH /api/invitations/{id}/respond` | `{ "status": "ACCEPTED" }` or `DECLINED` | Candidate response |
| `PATCH /api/invitations/{id}/cancel` | No body | Recruiter cancels only a `SENT` invitation |
| `GET /api/invitations/{id}/contact` | No body | Recruiter contact only after `ACCEPTED` |

Invitation statuses are `SENT`, `ACCEPTED`, `DECLINED`, `EXPIRED`, and
`CANCELLED`. Cancel preserves the invitation row and history; it is prohibited
after accept/decline/expiry. The `CANCELLED` status requires Flyway V15 in the
Job Recruitment database.

### Interviews and feedback

| Method and endpoint | Request / query | Success |
|---|---|---|
| `GET /api/recruiter/applications/{id}/interviews?page=0&size=20` | Pagination as above | `200`, paginated interviews |
| `POST /api/recruiter/applications/{id}/interviews` | Example below | `201`, scheduled interview |
| `GET /api/candidates/me/interviews` | `status`, `applicationId`, `from`, `to`, `page`, `size` | Candidate-owned interview page |
| `GET /api/candidates/me/interviews/{id}` | Interview ID | Candidate-owned interview detail |
| `PATCH /api/candidates/me/interviews/{id}/confirm` | Optional `{"reason":"..."}` | Candidate response `CONFIRMED` |
| `PATCH /api/candidates/me/interviews/{id}/decline` | Optional `{"reason":"..."}` | Candidate response `DECLINED` |
| `PATCH /api/recruiter/interviews/{interviewId}/complete` | `{"reason":"Đã hoàn tất buổi phỏng vấn."}` | `200`, updated interview |
| `PATCH /api/recruiter/interviews/{interviewId}/cancel` | `{"reason":"Ứng viên đề nghị đổi lịch."}` | `200`, updated interview |
| `GET /api/recruiter/interviews/{interviewId}/feedback` | No query parameters | `200`, feedback list |
| `POST /api/recruiter/interviews/{interviewId}/feedback` | Evaluation fields as above | `201`, created feedback |

Candidate interview responses are persisted by additive Flyway V16 columns
`candidate_response`, `candidate_response_reason`, and `candidate_response_at`.
No recruiter interview enum or interview status value is changed.

Candidate interview detail/list also include `applicationStatus` so clients can
block responses after `WITHDRAWN` without inferring it from recruiter fields.

```json
{
  "roundName": "Phỏng vấn kỹ thuật",
  "scheduledAt": "2030-04-15T02:00:00Z",
  "timeZone": "Asia/Ho_Chi_Minh",
  "durationMinutes": 60,
  "meetingUrl": "https://meet.example.test/room/123",
  "location": null,
  "internalNotes": "Chuẩn bị câu hỏi về hệ thống phân tán."
}
```

Provide either an HTTPS `meetingUrl` or `location`; `scheduledAt` must be in the
future and duration must be 15–480 minutes. Interview completion is allowed
only after its scheduled end time. Feedback requires a completed interview;
each recruiter may submit feedback once per interview.

### Offers and confirmed hires

| Method and endpoint | Request / query | Success |
|---|---|---|
| `GET /api/recruiter/applications/{id}/offers?page=0&size=20` | Pagination as above | `200`, paginated offers |
| `POST /api/recruiter/applications/{id}/offers` | Offer fields below | `201`, draft offer |
| `GET /api/candidates/me/offers` | `status`, `applicationId`, `page`, `size` | Candidate-owned sent offer page; DRAFT/SENDING excluded |
| `GET /api/candidates/me/offers/{id}` | Offer ID | Candidate-owned sent offer detail |
| `PATCH /api/candidates/me/offers/{id}/accept` | Optional `{"reason":"..."}` | Offer `ACCEPTED` |
| `PATCH /api/candidates/me/offers/{id}/decline` | Optional `{"reason":"..."}` | Offer `DECLINED` |
| `PUT /api/recruiter/applications/{id}/offers/{offerId}` | Same fields; draft only | `200`, updated draft |
| `POST /api/recruiter/applications/{id}/offers/{offerId}/send` | No body | `200`, sent offer |
| `POST /api/recruiter/applications/{id}/offers/{offerId}/response` | Response fields below | `200`, recorded response |
| `POST /api/recruiter/applications/{id}/offers/{offerId}/confirm-hire` | Confirmation fields below | `200`, confirmed hire |

```json
{
  "salaryAmount": 35000000,
  "currency": "VND",
  "employmentType": "FULL_TIME",
  "employmentStartDate": "2030-05-01",
  "expiresAt": "2030-04-25T16:59:59Z",
  "terms": "Thử việc theo quy định hiện hành."
}
```

```json
{
  "response": "ACCEPTED",
  "source": "EMAIL",
  "evidenceReference": "email-thread-123",
  "confirmationNote": "Đã đối chiếu thư xác nhận của ứng viên."
}
```

```json
{
  "employmentStartDate": "2030-05-01",
  "confirmationSource": "EMAIL",
  "evidenceReference": "email-thread-123",
  "confirmationNote": "Đã đối chiếu xác nhận nhận việc."
}
```

Offer creation is allowed only at `INTERVIEWING`; only one active offer is
allowed per application. `response` must be `ACCEPTED` or `DECLINED`; accepted
offers require an explicit recruiter-recorded confirmation before hire can be
confirmed. These endpoints record the recruiter-verified response, not a
candidate self-service action. `source`/`confirmationSource` is `EMAIL`,
`PHONE`, `IN_PERSON`, or `OTHER`; the confirmation note is required. Offer
expiry is processed by the service scheduler.

**Email delivery is development-only:** sending is restricted to the Compose
Mailpit host and port (`mailpit:1025`); it is not production email delivery.
After a successful SMTP send, the offer becomes `SENT`. A delivery/database
failure may leave `SENDING` for reconciliation; automatic resend is intentionally
not performed to avoid duplicate email.

Successful JSON responses use the existing `ApiResponse` envelope. List
endpoints use `PageResponse` with `content`, `page`, `size`, `totalElements`,
`totalPages`, and `last`. Validation errors return the standard API error
envelope; invalid state transitions/conflicts are rejected and do not silently
advance a stage.

### Compatibility and migration

Migration V11 adds the recruiter stage, audit history, notes, evaluations,
interviews/feedback, and offers. It backfills auditable status events from
existing application JSON history without inventing events from `appliedAt`.
Legacy `ApplicationStatus` stays unchanged: after an offer is accepted or hire
is confirmed, recruiter APIs report the detailed `recruitmentStage`, while the
legacy status remains `OFFERED`. Candidate-facing responses do not include
recruiter-only stage, notes, evaluations, interviews, or offers. Candidate
clients that only display legacy status will therefore continue to see
`OFFERED` for accepted/hired outcomes; frontend recruiter clients should use
`recruitmentStage`.

### Workflow errors and frontend integration

These routes return the standard `ApiResponse` success/error envelope. A
validation failure returns `400 JOB_400_VALIDATION`; an invalid transition or
workflow conflict returns `409 JOB_409_STATE` (or `409 JOB_409` for a general
conflict); a missing application returns `404 JOB_404_APPLICATION`; a missing,
expired, or wrong-role JWT returns `401`; and a role/ownership failure returns
`403 JOB_403`. A frontend should use the HTTP status and `code` from the error
envelope, preserve the current stage after a rejected transition, and refresh
the application detail/history after a successful mutation. There is no
separate `422` state-transition contract for these endpoints.

## AI Recruiter
- `POST /api/ai/recruiter/jd/analyze`
- `POST /api/ai/recruiter/interview/questions`

Hai endpoint yêu cầu role `RECRUITER` và access JWT hợp lệ.

## Business Verification Phase 2

- `GET /api/companies/me/verification-history?page=&size=`
- `POST /api/companies/me/verification/resubmit`
- `GET /api/companies/me/profile-completeness`
- `GET /api/companies/me/trust-signals`
- `GET /api/admin/companies/{id}/verification-history?page=&size=`
- `GET /api/admin/companies/verification-stats`
- `POST /api/admin/companies/{id}/approve`
- `POST /api/admin/companies/{id}/reject`
- `POST /api/admin/companies/{id}/request-documents`
- `POST /api/admin/companies/{id}/revoke`

Verification status:

- `UNVERIFIED`
- `PENDING`
- `VERIFIED`
- `REJECTED`
- `NEEDS_ADDITIONAL_DOCUMENTS`

Verification history actions:

- `SUBMITTED`
- `APPROVED`
- `REJECTED`
- `ADDITIONAL_DOCUMENTS_REQUESTED`
- `RESUBMITTED`
- `REVOKED`

Reject/request-documents/revoke request:

```json
{
  "reason": "Cần bổ sung giấy phép đăng ký kinh doanh.",
  "note": "Ghi chú nội bộ không nhạy cảm."
}
```

Profile completeness:

```json
{
  "completionPercent": 75,
  "completedFields": ["Tên doanh nghiệp"],
  "missingFields": ["Ảnh bìa"],
  "requiredMissingFields": ["Tài liệu xác minh"],
  "suggestedActions": ["Hoàn thiện tài liệu xác minh"]
}
```

## Payment checkout idempotency

- `POST /api/payments/checkout` accepts only `planCode` and optional
  `paymentMethod`; amount is read from the active plan by the backend.
- Repeated checkout for the same JWT user, plan and payment method while a
  PENDING transaction exists returns that existing order instead of creating
  another order. QA confirmed that repeated requests returned the same
  `orderCode`.
- `POST /api/payments/sandbox/simulate` is available only in
  `dev|test|sandbox` profiles, never in production. It accepts
  `SUCCESS|FAILED` and invokes the signed sandbox callback path.
- `GET /api/payments/me` and `GET /api/payments/me/{orderCode}` remain
  ownership-scoped. No real gateway or external payment service was called.

## Dynamic subscription quota

- `GET /api/subscriptions/me` bổ sung `maxActiveJobs`.
- `GET /internal/subs/{userId}/quota` bổ sung `maxActiveJobs`.
- Job submit/reopen nhận hạn mức từ Subscription Service.
- Khi Subscription Service lỗi: trả `503`, không cấp quyền mở rộng không giới hạn.

## Public Candidate application status

Candidate application list and history now expose additive public fields:

- `publicStatus`: `APPLIED`, `SCREENING`, `INTERVIEWING`, `OFFERED`,
  `OFFER_ACCEPTED`, `HIRED`, `REJECTED`, `WITHDRAWN`
- `publicStatusLabel`
- `publicStatusUpdatedAt`
- `publicOfferStatus`: `NONE`, `SENT`, `WITHDRAWN`, `ACCEPTED`, `DECLINED`,
  `EXPIRED`

Candidate legacy `status` remains unchanged. Recruiter `recruitmentStage`,
internal notes, rating, evaluations, internal rejection reason and withdrawal
audit metadata are not returned.

History endpoint:
`GET /api/candidates/me/applications/{id}/history?page=0&size=20`
adds public actions and labels. It excludes reason/actor/resource metadata.

## Candidate Discovery quota errors

Recruiter routes require a valid access JWT and `RECRUITER` role. The verified
company and at least one currently published/open job are prerequisites. The
subscription entitlement is checked before candidate search; the backend does
not grant or infer quota.

| HTTP | Error code | Meaning |
|---|---|---|
| 403 | `JOB_403_DISCOVERY_FEATURE` | Current plan does not include Candidate Discovery (`maxCandidateDiscoveryViews <= 0`) |
| 403 | `JOB_403_DISCOVERY_QUOTA` | Included monthly quota has been exhausted |
| 403 | `JOB_403_SUBSCRIPTION_EXPIRED` | Subscription service identified the most recent subscription as expired |
| 403 | `JOB_403_DISCOVERY_ACCESS` | Company has no eligible published/open job |
| 403 | Existing company-verification error | Company is not verified |
| 429 | `JOB_429_RATE_LIMIT` | Discovery rate limit reached |
| 503 | `JOB_503_SUBSCRIPTION` | Subscription service is unavailable; request fails closed |

`GET /api/recruiter/discovery?size=20` accepts optional `position`, `location`,
`workType`, `skill`, `page` (0-based, default 0), and `size` (default 20,
clamped to the service maximum). Success returns the existing `ApiResponse`
envelope containing `planCode`, `monthlyQuotaLimit`,
`distinctCandidatesViewedThisMonth`, `remainingViewsThisMonth`, `candidates`,
`page`, `size`, `totalElements`, and `totalPages`. The list is filtered in
Auth User Service before pagination; `totalElements` and `totalPages` describe
the eligible consented/active/open-to-work dataset.

4.7A-compatible discovery filters are `keyword`, `position`, `location`,
`workType`, `education`, `openToWork`, `skillId`, and `sort`. `keyword`,
`position`, and `location` are trimmed and capped at 200 characters.
`skillId` is not an alias for profile skills text. It is not currently
supported as a successful Discovery filter because the existing profile service
cannot provide an authoritative consented CV-skill mapping. A supplied
`skillId` returns `422 JOB_422_DISCOVERY_SKILL`; it does not return an empty
success page. Supported `sort` values are
`updatedAt`, `candidateId`, and `name`; invalid education/work type values
return an empty page rather than broadening the result.
`GET /api/recruiter/discovery/candidates/{candidateId}/cv/{cvId}`
returns the primary CV summary only after validating candidate/CV ownership.
Repeatedly viewing a candidate already counted in the current month does not
consume another distinct-candidate quota unit.

The internal quota response adds optional `subscriptionExpired` alongside
existing quota fields; older consumers can ignore this additive field. Failure
precedence is company eligibility/rate limit, subscription expiration, feature
entitlement, then exhausted quota. This keeps the no-entitlement case distinct
from an included entitlement that has been consumed.

## Admin jobs summary

`GET /api/admin/jobs/summary` requires a valid access JWT and role `ADMIN`.
This is an aggregate query over all jobs, not a count of the current list page
or the public jobs API. It returns the existing `ApiResponse` envelope:

```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "Thành công",
  "data": {
    "totalJobs": 96,
    "draftJobs": 0,
    "pendingReviewJobs": 0,
    "publishedJobs": 36,
    "activePublishedJobs": 36,
    "expiredJobs": 0,
    "hiddenJobs": 0,
    "rejectedJobs": 0,
    "closedJobs": 60,
    "asOf": "2030-04-15T12:00:00Z"
  }
}
```

## Admin list pagination

The five Admin list APIs already paginate and return `totalElements` and
`totalPages`. All require an access JWT with role `ADMIN`; `page` is zero-based,
defaults to `0`, and `size` defaults to `20`. No client-provided sort field is
accepted: order is fixed to a whitelisted timestamp descending, then `id`
descending for stable page boundaries.

`GET /api/admin/users` returns the page object directly. The companies, jobs,
reports, and access-logs endpoints wrap it as `ApiResponse.data`. Page fields
are `content`, `page`, `size`, `totalElements`, and `totalPages`; the job-service
page object also includes `last`.

| Endpoint | Filters | Maximum page size | Fixed order |
|---|---|---:|---|
| `GET /api/admin/users` | `keyword`, `role`, `status` | 100 | `createdAt DESC, id DESC` |
| `GET /api/admin/companies` | `status` | 50 | `createdAt DESC, id DESC` |
| `GET /api/admin/jobs` | `status` | 50 | `createdAt DESC, id DESC` |
| `GET /api/admin/reports` | `status` | 50 | `createdAt DESC, id DESC` |
| `GET /api/admin/access-logs` | `recruiterId` | 50 | `accessedAt DESC, id DESC` |

Admin Jobs and Companies additionally support optional server-side `keyword`
search:

- `GET /api/admin/jobs?status=...&keyword=...&page=0&size=20`
  - trims and caps keyword at 200 characters;
  - matches job title or company name, case-insensitively;
  - combines with `status` before database pagination/count;
  - fixed sort remains `createdAt DESC, id DESC`.
- `GET /api/admin/companies?status=...&keyword=...&page=0&size=20`
  - trims and caps keyword at 200 characters;
  - matches company name or tax code, case-insensitively;
  - combines with verification `status` before database pagination/count;
  - fixed sort remains `createdAt DESC, id DESC`.

Blank keywords mean no keyword filter. Keyword searches return zero results
cleanly rather than loading and filtering the full table in Java.

The list `content` is only the requested page. Admin KPIs must use aggregate
endpoints, not the current page length. `GET /api/admin/dashboard/summary` may
return `status=PARTIAL` with `unavailableMetrics`; missing account-role, AI
usage, or revenue values must not be presented as zero. Use the dedicated
company verification, job summary, and AI usage endpoints where applicable.

The numbers above are illustrative only. `publishedJobs` counts all jobs with
status `PUBLISHED`; `activePublishedJobs` and `expiredJobs` are subdivisions of
that set, using the expiry timestamp at `asOf`. `rejectedJobs` are hidden jobs
whose moderation action is `REJECTED`; they are included in `hiddenJobs`, not
added again to `totalJobs`. The older Dashboard KPI value of 36 reflects
published jobs, whereas Admin Job Management's 96 reflected all jobs. The
summary endpoint now exposes these meanings separately; no existing list or
Candidate API is changed.

### Phase 2 verification handoff

Source and live read-only API checks were completed against the existing seeded
development database without reseeding or changing company state:

| Area | Result | Evidence |
|---|---|---|
| Admin verification workspace | PASS | Company list, verification stats, and company history returned successfully |
| Recruiter verification history | PASS | Owner history returned only for the authenticated recruiter's company |
| Profile completeness and trust signals | PASS | Both owner endpoints returned successfully |
| Private verification documents | PASS | Owner could list documents; a different recruiter received `404` for document content |
| Dynamic job quota | PASS | Subscription response included the current plan's `maxActiveJobs` |
| Additional-document/resubmission/revocation transitions | NOT replayed in the Phase 3.5 snapshot | Phase 3.6 later exercised these workflows on synthetic QA companies; see runtime handoff below |

Phase 2 contract remains additive: status/action enums and routes above are
implemented in Job Recruitment Service; private asset content is company-scoped.
The table above is a Phase 3.5 snapshot. Its verification-mutation limitation
was superseded by the synthetic Phase 3.6 runtime test documented below; demo
companies were not used for those transitions.

### Phase 2 verification workflow test fixture

The focused `CompanyVerificationWorkflowIntegrationTest` creates its own
company and synthetic document fixture in the dedicated `tvn_job_db_test`
database, exercises submit/additional-documents/resubmit/approve/reject/revoke
and document ownership, and rolls the transaction back. It also checks that
the recruiter-facing history omits the Admin-only internal note. This test
does not modify the 12 demo companies. Live state-changing verification calls
were not part of that isolated test; Phase 3.6 later used separate QA companies.

## Phase 3 handoff status by group

All six groups use the previously documented routes and contracts above.
Recruiter-owned resources are authorized by the job owner's authenticated user
ID; cross-company access is denied. Admin-only summaries require `ADMIN`.

| Group | Contract surface | Test status | Docker runtime |
|---|---|---|---|
| A. Application Status History and ATS | Existing ATS endpoints plus `PATCH .../stage` and paginated `GET .../history` | Phase 3.6 synthetic ATS E2E passed: stage changes, history, duplicate application and cross-company denial | Healthy; V11/V12 current |
| B. Internal Notes and Evaluation | Paginated notes/evaluations GET/POST endpoints | Synthetic note/evaluation created; Candidate response checked for leakage and passed | Healthy |
| C. Interview Scheduling | Per-application scheduling plus recruiter calendar, reschedule, complete, cancel | Synthetic schedule and optimistic-concurrency reschedule passed; complete/cancel not exercised | Healthy |
| D. Interview Feedback | Feedback GET/POST endpoints; completed interview required | Automated coverage passed; live feedback not tested because the QA interview remains scheduled in the future | Healthy |
| E. Offer Management and HIRED | Draft/update/send/response/withdraw/confirm-hire plus recruiter list/summary | Synthetic draft/update/send via Mailpit/accept/confirm-hire passed; withdrawal live mutation not tested | Healthy; Mailpit is development-only |
| F. Recruitment Analytics | `GET /api/recruiter/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD&jobId={id}` | Authenticated dashboard returned 200 and included the synthetic confirmed hire; `pipelineMode=CURRENT_PIPELINE` | Healthy |

#### Phase 3.6 runtime E2E

- Business Verification ran on separate QA-only companies: submit, request
  additional documents, resubmit, approve, reject, revoke and history. Cross-company
  private document access returned 404; Admin-only notes were absent from the
  recruiter history. Demo companies were not modified.
- Admin dashboard proxy and Admin job summary both returned 200 with matching
  aggregate counts. During the QA run, counts were 97 total and 37 published:
  the pre-existing 96/36 baseline plus one synthetic published QA job.
- `ApplicationInterviewResponse.updatedAt` is the concurrency token clients
  should return as `expectedUpdatedAt`; stale writes return `409 JOB_409`.
- Historical analytics remain partial: the 36 pre-Phase-3.6 history rows contain
  no `from_stage` or `to_stage`, so they cannot support historical funnel or
  time-to-hire calculations.

Discovery error classification and Admin job summary query/controller are also
covered by the Job regression; Subscription expiry/quota behavior is covered by
the Subscription regression (77 tests). Both services are healthy after the
targeted rebuild. Runtime authentication guards for Admin summary, recruiter
dashboard, Discovery, and subscription self-service returned 401 without a JWT
in the earlier Phase 2 pass. Phase 3.5 subsequently performed the authenticated
read-only KPI checks listed below. No live Discovery quota request was made;
see `BACKEND_TEST_REPORT.md` for the precise validation boundary.

### Phase 3.5 additive APIs

All endpoints below are protected by access JWT and role authorization. Recruiter
queries are constrained by `job.company.ownerUserId` from the authenticated
principal; caller-supplied identity headers are not used to select a tenant.
Examples are illustrative, not copied from live personal data.

#### Interview calendar and rescheduling

| Method and endpoint | Query/body | Response and rules |
|---|---|---|
| `GET /api/recruiter/interviews` | Optional `from`, `to` (ISO-8601 Instant), `jobId`, `status`; `page=0`, `size=20` by default | `ApiResponse<PageResponse<ApplicationInterviewResponse>>`; default range is now−7 days to from+37 days; range must increase and be at most 366 days. `status`: `SCHEDULED`, `COMPLETED`, `CANCELLED`. |
| `PATCH /api/recruiter/interviews/{interviewId}/reschedule` | `{ "scheduledAt": "2027-01-15T03:00:00Z", "timeZone": "Asia/Ho_Chi_Minh", "durationMinutes": 60, "meetingUrl": "https://meet.example.test/room", "location": null, "expectedUpdatedAt": "2026-12-23T09:00:00Z", "reason": "Nhà tuyển dụng yêu cầu đổi lịch" }` | `ApiResponse<ApplicationInterviewResponse>`; only `SCHEDULED` interviews may be rescheduled, new time must be future, a valid IANA zone and HTTPS URL or location are required. `expectedUpdatedAt` detects stale edits. |

`ApplicationInterviewResponse` contains `id`, `applicationId`, `candidateId`,
`candidateName`, `jobId`, `jobTitle`, `positionTitle`, `roundName`, `scheduledAt`, `timeZone`,
`durationMinutes`, `meetingUrl`, `location`, `status`, `internalNotes`,
`createdByUserId`, `createdAt`, and `updatedAt`. Clients must use the returned
`updatedAt` as `expectedUpdatedAt` for rescheduling; stale timestamps return
`409`. Do not expose `internalNotes` to Candidate routes.
Interview scheduling is valid only for `SCREENING`, `SHORTLISTED`, or
`INTERVIEWING` applications and moves eligible applications to `INTERVIEWING`.
Only `SCHEDULED` interviews may be rescheduled, completed, or cancelled;
completion is allowed after the scheduled duration has elapsed.

#### Recruiter offers list, summary, and withdrawal

| Method and endpoint | Query/body | Response and rules |
|---|---|---|
| `GET /api/recruiter/offers` | Optional `status`, `jobId`, `from`, `to` (ISO-8601 Instant), `keyword` (max 100 chars), `sortBy` (`createdAt`, `updatedAt`, `sentAt`, `expiresAt`, `responseAt`), `direction` (`ASC`/`DESC`), `page`, `size` | `ApiResponse<PageResponse<RecruiterOfferListItem>>`; default sort `createdAt DESC`; only offers for the authenticated recruiter's companies are returned. |
| `GET /api/recruiter/offers/summary` | Optional `jobId`, `from`, `to` | `ApiResponse<RecruiterOfferSummaryResponse>` with `total`, `countsByStatus`, `from`, `to`; counts include all offer statuses (zeroes are explicit). |
| `PATCH /api/recruiter/applications/{id}/offers/{offerId}/withdraw` | `{ "reason": "Điều chỉnh kế hoạch tuyển dụng" }`; nonblank, max 2,000 chars | `ApiResponse<ApplicationOfferResponse>`; only the current, unexpired `SENT` offer can be withdrawn by its owning recruiter. |

Offer statuses are `DRAFT`, `SENDING`, `SENT`, `ACCEPTED`, `DECLINED`,
`FAILED`, `EXPIRED`, and `WITHDRAWN`. Withdrawal changes the selected offer to
`WITHDRAWN` and records its reason, recruiter user ID, and timestamp. In the
same transaction, the recruiter's `recruitmentStage` returns from `OFFERED` to
`INTERVIEWING`, and an `ApplicationStatusHistory` event is appended. The legacy
Candidate `ApplicationStatus` intentionally remains `OFFERED`. Accepted offers
and applications already at `HIRED` cannot be withdrawn. The old offer and its
audit history are retained; interviews, feedback, evaluations, and internal
notes are not changed. A new draft offer may then be created and sent from the
`INTERVIEWING` stage. At most one active/reconciliation-required offer is
allowed per application; a `WITHDRAWN` offer is not active.

Flyway V13 adds nullable withdrawal metadata columns; V11/V12 are unchanged and
there is no bulk rewrite of legacy records. Existing `WITHDRAWN` rows are not
automatically moved from `OFFERED` to `INTERVIEWING`. No such rows were found
in the checked local Job DB snapshot; production or other databases must be
audited before any targeted remediation. The V13 migration is verified on the
dedicated `tvn_job_db_test`, not yet applied to the running Compose Job DB.

`RecruiterOfferListItem` fields are `id`, `applicationId`, `candidateId`,
`candidateName`, `jobId`, `jobTitle`, `positionTitle`, `salaryAmount`, `currency`, `employmentType`,
`employmentStartDate`, `proposedStartDate`, `letterContent`, `offerLetter`, `expiresAt`, `status`, `sentAt`, `responseAt`,
`hireConfirmedAt`, `createdAt`, and `updatedAt`. `RecruiterOfferSummaryResponse`
contains `total`, `countsByStatus` (enum-keyed map), `from`, and `to`. Offer
date filters are inclusive at `from` and exclusive at `to`, based on
`createdAt`; `keyword` matches job title.

An offer may be drafted only for an `INTERVIEWING` application. Employer
response recording requires a sent, unexpired offer and records `ACCEPTED` or
`DECLINED` with evidence source/note; hire confirmation requires the accepted
state and moves the recruiter stage to `HIRED`. The legacy application status
remains `OFFERED` for Candidate API compatibility.

#### Common error and pagination contract

- `401`: missing, expired, wrong-type or invalid access JWT.
- `403 JOB_403`: insufficient role or cross-company resource access.
- `404 JOB_404` / `JOB_404_APPLICATION`: missing resource/application.
- `400 JOB_400_VALIDATION`: request validation, invalid filter range/sort, or
  invalid scheduling input.
- `409 JOB_409_STATE`: illegal business transition; `409 JOB_409` for stale
  interview timestamp or duplicate action.
- Paged responses use the existing `PageResponse` fields
  `content`, `page`, `size`, `totalElements`, `totalPages`, `last`; page defaults
  to 0 and size to 20 and is sanitized by the existing pagination helper.

#### Admin dashboard aggregate

`GET /api/admin/dashboard/summary` requires `ADMIN` and is deliberately
unpaginated. It aggregates only Job Recruitment Service data and returns
`status: "PARTIAL"` because account-by-role, AI-usage, and revenue sources live
in other services and are not included. Missing metrics are listed in
`unavailableMetrics`, not represented as zero.

Illustrative response shape:

```json
{
  "success": true,
  "data": {
    "status": "PARTIAL",
    "asOf": "2026-12-23T09:00:00Z",
    "companies": {
      "total": 12,
      "verified": 9,
      "pending": 1,
      "needsAdditionalDocuments": 0,
      "rejected": 1,
      "unverified": 1
    },
    "jobs": {
      "totalJobs": 96,
      "draftJobs": 8,
      "pendingReviewJobs": 5,
      "publishedJobs": 36,
      "activePublishedJobs": 30,
      "expiredJobs": 6,
      "hiddenJobs": 2,
      "rejectedJobs": 3,
      "closedJobs": 42,
      "asOf": "2026-12-23T09:00:00Z"
    },
    "applications": 120,
    "openReports": 4,
    "unavailableMetrics": ["accountsByRole", "aiUsage", "revenue"]
  }
}
```

The numeric values above are illustrative only. Job counts are global status
aggregates, not counts from a public API page. The current service does not
provide date filters for this summary.

#### Phase 3.6 verification status and frontend handoff

- Runtime JWT read-only smoke tests: Recruiter calendar/offers/summary and Admin
  dashboard/job summary returned 200; recruiter→Admin and Admin→Recruiter calls
  returned 403; both test sessions were logged out afterward.
- MySQL repository test verifies calendar, offer list, and summary cannot cross
  company ownership and verifies `WITHDRAWN` persistence.
- The Admin dashboard summary route is explicitly rewritten through
  `frontend/next.config.mjs`; authenticated access through the Next.js origin
  returned 200. No frontend files were changed in this handoff.
- `ApplicationInterviewResponse.updatedAt` is available for optimistic
  rescheduling. The QA fixture checks simultaneous stale reschedule attempts;
  results are recorded in `BACKEND_TEST_REPORT.md`.

The analytics endpoint's date range defaults to the last 30 UTC calendar dates
when omitted and cannot exceed 365 days. Its response is the existing
`RecruiterDashboardResponse`, with job/application summaries, trend, current
pipeline funnel, per-job effectiveness, upcoming interviews, recent activities,
alerts, and insights. `OFFERED` is a current-pipeline stage, not a historical
conversion funnel. No admin analytics or recruiter analytics count is inferred
from a paginated list.

## HTTP status
- `401`: thiếu/ sai/ hết hạn access token.
- `403`: role không phù hợp hoặc truy cập tài nguyên của công ty khác.
- `400`: body/query không hợp lệ hoặc validation thất bại.
- `409`: xung đột trạng thái, state transition bị từ chối hoặc dữ liệu trùng.
- `429`: vượt giới hạn.
- `503`: dịch vụ phụ AI/subscription/CV không khả dụng.

## AUTH_INTEGRATION_HANDOFF

### Auth API và token contract

Auth Service chạy tại `AUTH_USER_SERVICE_URL` (mặc định `http://localhost:8081`).
Các response dưới đây là JSON trực tiếp của Auth Service, không bọc trong `ApiResponse`
và không dùng cookie:

- `POST /api/auth/login` — body `{"email":"recruiter@example.test","password":"<password>"}`;
  trả `200` và `{"accessToken":"<access-jwt>","refreshToken":"<refresh-jwt>","user":{"id":42,"email":"recruiter@example.test","fullName":"Recruiter","avatarUrl":null,"role":"RECRUITER"}}`.
  Sai thông tin đăng nhập trả `401`; tài khoản không ACTIVE trả `403`.
- `GET /api/auth/session` — yêu cầu `Authorization: Bearer <access-jwt>`;
  trả `200` với `{"id":42,"email":"recruiter@example.test","fullName":"Recruiter","avatarUrl":null,"role":"RECRUITER"}`.
  Thiếu/sai token, user không ACTIVE hoặc credentials version không khớp trả `401`.
- `POST /api/auth/refresh` — body `{"refreshToken":"<refresh-jwt>"}`;
  trả cùng cấu trúc `AuthResponse` như login, bao gồm `user.avatarUrl`. Refresh token sai, hết hạn, bị thu hồi,
  sai loại hoặc user không ACTIVE trả `401`; body thiếu/blank `refreshToken` trả `400`.
- `POST /api/auth/logout` — body tùy chọn `{"refreshToken":"<refresh-jwt>"}`;
  trả `204`. Logout hiện chỉ thu hồi refresh token nhận vào; access token hiện tại
  vẫn có thể dùng tới khi hết hạn.

Access/refresh đều là JWT ký HMAC bằng `JWT_SECRET`. Compose tạo secret ngẫu nhiên
32 byte, tương ứng HS256; không cấu hình `issuer` hoặc `audience`. Claims gồm
`sub` (user ID dạng chuỗi), `role`, `type` (`access` hoặc `refresh`),
`email`, `credentialsVersion`, `jti`, `iat`, `exp`; TTL hiện tại là 15 phút cho access
và 7 ngày cho refresh. Refresh JWT không phải access JWT và tuyệt đối không gửi
trong `Authorization`.

Auth Service không đặt token vào cookie. Frontend lấy cả hai token từ response
login/register và lưu theo cơ chế session hiện có; chỉ `accessToken` được gắn vào
API request. Khi không có access token hợp lệ, không thay bằng `X-User-Id`,
`X-User-Role` hoặc refresh token.

### Gateway, 401/403 và refresh

- Được phép chuyển tiếp tới API người dùng: `Authorization: Bearer <access-jwt>`,
  `Accept`, `Content-Type`, `Idempotency-Key` và các tham số nghiệp vụ cần thiết.
- Không tin hoặc không chuyển tiếp từ browser: `X-User-Id`, `X-User-Role`,
  `X-Internal-Token`. Microservice production xác thực Bearer trực tiếp.
- `401` nghĩa là thiếu/sai/hết hạn access token hoặc endpoint không chấp nhận loại token;
  chỉ thử refresh một lần khi có refresh token, sau đó tối đa một lần retry request an toàn.
  Không refresh khi nhận `403`; `403` là đã xác thực nhưng sai role/quyền.
- Refresh hiện không có rotation: refresh thành công phát token pair mới nhưng refresh
  token cũ vẫn dùng được đến expiry hoặc logout/revoke. Revocation lưu trong bộ nhớ
  một instance; restart/multi-instance không bảo đảm thu hồi toàn hệ thống.
- Auth `/session` và `/refresh` kiểm tra trạng thái ACTIVE và credentials version.
  Các resource service xác thực JWT stateless, không introspect tài khoản hiện thời;
  khóa tài khoản hoặc đổi role không vô hiệu hóa access JWT đã cấp ngay lập tức,
  tối đa tới expiry 15 phút.

### Candidate AI route handlers

- Browser gọi `POST /api/ai-chat`, `/api/interview-transcript` hoặc
  `/api/interview-voice` với Bearer access token. Next.js server handler gọi
  `/api/auth/session` để xác nhận phiên và role `CANDIDATE`; không đọc identity
  từ header do client gửi.
- AI Chat chuyển tiếp cùng access JWT tới `POST /api/ai/chat`. AI Service xác thực
  JWT và role Candidate. Transcript/Voice handler chạy xử lý server-side sau xác thực
  session; không chuyển tiếp user identity header cho microservice.
- AI Service gọi Auth/CV/Job/Subscription cho dữ liệu cần thiết qua endpoint nội bộ
  bằng `X-Internal-Token`. Internal token chỉ tạo quyền service `INTERNAL`, không phải
  danh tính Candidate. `/internal/candidates/{userId}/ai-context` chỉ trả các trường
  gợi ý matching tối thiểu khi ứng viên đã bật consent CV analysis; CV ownership
  được xác nhận trước khi đọc internal AI payload.

Ví dụ request (token đã thay bằng placeholder):

```http
GET /api/companies/me HTTP/1.1
Authorization: Bearer <access-jwt>
Accept: application/json
```

```http
POST /api/auth/refresh HTTP/1.1
Content-Type: application/json

{"refreshToken":"<refresh-jwt>"}
```

### Tích hợp frontend cần xác nhận

Trong worktree hiện tại `proxy.js`, `apiClient.js`, `store.js` và ba Candidate AI
route handler đã có thay đổi Bearer/refresh; không sửa các file frontend trong
nhiệm vụ backend này. Antigravity cần xác nhận bằng browser/API tests rằng:

1. Login response lưu access và refresh token; mọi protected API dùng access token.
2. Nhiều `401` đồng thời dùng một single-flight refresh; retry không quá một lần.
3. `403` không kích hoạt refresh; refresh `401` xóa session và yêu cầu đăng nhập lại.
4. Không có identity-header fallback; token không xuất hiện trong URL/log.
5. Candidate AI handlers chuyển cùng access token đến `/api/auth/session`; Chat
   chuyển tiếp Bearer đến AI Service; Candidate bị từ chối trên API Recruiter/Admin.
6. Bearer sai chữ ký/hết hạn/refresh-token bị từ chối; internal endpoint chỉ nhận
   internal token; Recruiter không truy cập Admin; thử cross-company ownership.

API internal mới cho tích hợp AI:

- `GET /internal/candidates/{userId}/ai-context`
- Quyền: `X-Internal-Token` hợp lệ; không nhận `X-User-Id`/`X-User-Role`.
- Response envelope minh họa: `{"success":true,"code":"SUCCESS","message":"Thành công","data":{"educationLevel":"COLLEGE","desiredPosition":"Java","desiredLocation":"HCM","desiredWorkType":"FULL_TIME"}}`.
- Trả `403` nếu ứng viên chưa đồng ý phân tích CV; `404` nếu không có hồ sơ active.
- API người dùng và API AI công khai không đổi; endpoint này chỉ bổ sung internal service contract.

## Candidate/Public API — Phase 4 handoff

These are source-verified contracts. Public endpoints need no JWT; private
Candidate endpoints require a valid Bearer access token and `CANDIDATE` role.
Job Service paginated results use `ApiResponse<PageResponse<T>>`; page is
0-based, defaults to 0, size defaults to 20 and is capped at 50.

### Public job discovery

| Method and endpoint | Authentication | Query / constraints | Success |
|---|---|---|---|
| `GET /api/jobs` | Public | `keyword`, `industry`, `location`, `salaryMin`, `salaryMax`, `experienceMinMonths`, `experienceMaxMonths`, `level`, `workType`, `riskLevel`, `skillId`, `postedWithinDays` (1–365), `sortBy` (`latest`, `salaryAsc`, `salaryDesc`, `expiringSoon`), `page`, `size` | `200 ApiResponse<PageResponse<PublicJobResponse>>`; only `PUBLISHED` jobs that have not expired |
| `GET /api/jobs/{slug}` | Public | Slug path parameter | `200 ApiResponse<PublicJobResponse>`; non-public/expired/missing slug returns the standard not-found error |

Salary and experience ranges reject negative or inverted bounds. Keyword max is
200 chars, location max 100, industry max 120. `REMOTE` and `HYBRID` are
available through `workType`. The public DTO does not expose poster user ID,
source URL, rejection reason, moderation action/time, or entity version.

Job risk warning fields remain additive and backward-compatible:

- `riskLevel`: `LOW`, `NEEDS_VERIFICATION`, or `HIGH_CAUTION`.
- `riskSignals`: human-readable Vietnamese warning strings.
- The internal evaluator also exposes machine-readable finding codes such as
  `FINANCIAL_REQUEST`, `SENSITIVE_INFORMATION_REQUEST`,
  `SUSPICIOUS_TASK_SCHEME`, `RECRUITMENT_CHAIN`,
  `UNREALISTIC_COMPENSATION`, `JOB_DESCRIPTION_QUALITY`,
  `COMPANY_UNVERIFIED`, `MISSING_TAX_CODE`,
  `MISSING_VERIFICATION_LINK`, `PERSONAL_EMAIL_CONTACT`,
  `MULTIPLE_OPEN_REPORTS`.

This is a rule-based support warning, not a fraud determination and not a reason
to reject/hide a job automatically. Candidate-facing `riskSignals` explain
what to verify; recruiter/admin views can use the same score and signals within
their existing permission boundaries.

```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "Thành công",
  "data": {
    "content": [{
      "id": 101,
      "companyId": 22,
      "companyName": "Công ty Ví dụ",
      "companyVerified": true,
      "companyVerificationStatus": "VERIFIED",
      "title": "Kỹ sư phần mềm",
      "slug": "ky-su-phan-mem",
      "workType": "HYBRID",
      "industry": "Công nghệ",
      "salaryMin": 20000000,
      "salaryMax": 30000000,
      "status": "PUBLISHED",
      "skills": []
    }],
    "page": 0,
    "size": 20,
    "totalElements": 1,
    "totalPages": 1,
    "last": true
  }
}
```

The sample is illustrative; it is not seeded/mock API data. There is no separate
“featured jobs”, related-job, homepage statistics, industry-facet, or
location-facet endpoint in this change.

### Public companies

| Method and endpoint | Authentication | Query / constraints | Success |
|---|---|---|---|
| `GET /api/companies/public` | Public | Optional `keyword` (max 200), `industry` (max 120), `page`, `size` | `200 ApiResponse<PageResponse<PublicCompanyResponse>>` |
| `GET /api/companies/public/{companyId}` | Public | `page`, `size` paginate active jobs | `200 ApiResponse<PublicCompanyDetailResponse>`; company without active public jobs returns not found |

Directory/detail include only companies with at least one `PUBLISHED`,
non-expired job. Public company fields include name, website, logo/cover,
industry, size, address/location, description, culture, benefits and a verified
boolean. Tax code, private verification documents, Admin notes, and private
contact information are not returned. Job results are filtered to the same
public/active rule.

### Candidate applications and saved jobs

| Method and endpoint | Authentication | Request / query | Success and constraints |
|---|---|---|---|
| `POST /api/jobs/{id}/apply` | Candidate | `ApplyJobRequest`: `cvId`, optional `expectedVersion`, optional `coverLetter` | `201`; snapshot is created atomically; stale CV, duplicate, ownership and job-state failures use the codes below |
| `GET /api/candidates/me/applications` | Candidate | `page`, `size` | `200 ApiResponse<PageResponse<ApplicationResponse>>`; scoped to the JWT user |
| `GET /api/recruiter/jobs/{id}/applications` | Owning recruiter | `page`, `size` | Paginated recruiter `ApplicationResponse`; visible snapshot metadata adds `candidateName` without contact details |
| `GET /api/candidates/me/applications/{id}/history` | Candidate | `page`, `size` | `200 ApiResponse<PageResponse<CandidateApplicationHistoryResponse>>`; ownership checked; only legacy status changes are exposed |
| `PATCH /api/applications/{id}/withdraw` | Candidate | No body | `200`; only the owner's currently withdrawable legacy statuses |
| `GET /api/saved-jobs` | Authenticated user | `page`, `size` | `200 ApiResponse<PageResponse<SavedJob>>`; scoped to JWT user and includes only currently public jobs |

Application error contract:

- `409 JOB_409_CV_VERSION`: CV changed since the previewed `expectedVersion`.
- `409 JOB_409_DUPLICATE_APPLY`: Candidate already applied to the Job.
- `404 JOB_404_CV`: CV is missing or unavailable.
- `403 JOB_403`: CV does not belong to Candidate or recruiter/candidate
  ownership check failed.
- `422 JOB_422_JOB_CLOSED`: Job is draft/closed/expired or no longer accepts
  applications.
- `404 JOB_404_JOB`: Job ID does not exist.
- `503 JOB_503_UPSTREAM`: CV Service or another required internal service is
  unavailable; no incomplete application is retained.
| `GET /api/saved-jobs/{jobId}` | Authenticated user | None | `200 ApiResponse<Boolean>`; false for jobs no longer public |
| `PUT /api/saved-jobs/{jobId}` | Authenticated user | No body | `204`; idempotent, only currently public jobs can be saved |
| `DELETE /api/saved-jobs/{jobId}` | Authenticated user | No body | `204`; removes only the JWT user's saved relation |

Candidate application status remains the legacy enum (`PENDING`, `REVIEWED`,
`INTERVIEWING`, `OFFERED`, `REJECTED`, `WITHDRAWN`). Candidate responses do not
populate `recruitmentStage`, shortlist/rating, internal notes, recruiter
evaluation, interview, Offer, or private audit fields. Candidate history is
intentionally limited to status and timestamp and omits actor, reason, and
recruiter-only stage events. There is no dedicated single-application detail
route in this controller; use the Candidate-owned application list.

Application withdrawal and Offer withdrawal are separate states. Application
`publicStatus` can be `WITHDRAWN`; Offer state is exposed separately as
`publicOfferStatus`, which can independently be `WITHDRAWN`. Recruiter
dashboards count only application `REJECTED` as rejected; withdrawn applications
are not mapped into that count.

Candidate application rows expose `cvTitle`, `cvVersion`, `snapshotAt`, and
`source=APPLICATION_CV_SNAPSHOT` only when an immutable snapshot exists;
otherwise `source=UNAVAILABLE`. For legacy applications without a snapshot,
recruiter detail currently exposes `source=LIVE_CV_FALLBACK` and
`GET /api/recruiter/applications/{id}/cv/download` serves the current live CV;
`GET /api/recruiter/applications/{id}/cv/snapshot` returns not found. This is
not the submitted historical document and must be labeled as a live fallback.
No snapshot is backfilled; changing or removing this compatibility behavior
requires separate approval.

### Candidate profile, CV, and plans

| Method and endpoint | Authentication | Purpose |
|---|---|---|
| `GET /api/candidates/me`, `PUT /api/candidates/me` | Candidate | Candidate profile and supported profile updates in Auth User Service |
| `PATCH /api/candidates/me/consents` | Candidate | Update explicit CV-analysis and Recruiter Discovery consent |
| `GET /api/candidates/me/profile-v2` | Candidate | Read work experience, education, projects, certifications, and languages |
| `GET /api/candidates/me/profile-v2/completion` | Candidate | Read profile completion percentage, completed/missing sections, and suggested actions |
| `POST/PUT/DELETE /api/candidates/me/profile-v2/{section}[/{id}]` | Candidate | Create, update, or delete an owned Profile V2 record; updates accept optional `expectedVersion` and return `409` when it is stale |
| `GET/POST /api/cvs`, `GET/PUT/DELETE /api/cvs/{id}` | Candidate | CV list/create/detail/update/delete, ownership checked |
| `POST /api/cvs/{id}/duplicate?title=...` | Candidate | `title` query required, max 200 chars; `200 ApiResponse<CvView>`, no `expectedVersion`; source ownership checked |
| `PUT /api/cvs/{id}/skills`, `PATCH /api/cvs/{id}/primary` | Candidate | CV skills and primary CV |
| `POST /api/cvs/upload`, `GET /api/cvs/{id}/pdf` | Candidate | CV upload and owner download |
| `POST/DELETE /api/cvs/{id}/portrait?expectedVersion=N` | Candidate | Upload/delete private portrait with optimistic version check |
| `GET /api/cvs/{id}/portrait/{assetKey}` | Candidate owner | Private asset read; other owners are denied; `Cache-Control: no-store` |
| `GET /api/plans?targetRole=CANDIDATE` | Public | Active Candidate plans; response includes configured price, duration and benefits |
| `GET /api/subscriptions/me` | Authenticated user | Current user's plan/benefits/limits |
| `GET /api/payments/me` | Authenticated user | Existing payment history API, when available for that account |

For Recruiter posting limits, read `planName`, `status`, and `maxActiveJobs` from
`GET /api/subscriptions/me`; use `data.jobs.active` from
`GET /api/recruiter/dashboard` for active jobs. Candidate-discovery limits are
separate: `maxCandidateDiscoveryViews` is the configured monthly limit, while
`remainingViewsThisMonth` comes from `GET /api/recruiter/discovery`. Never use a
discovery quota as the active-job posting quota or substitute zero when the
subscription service is unavailable.

The Profile V2 and completion endpoints above are Candidate-owned and scoped to
the authenticated user. Record versions are returned per item; updates with a
stale supplied `expectedVersion` return `409`. Do not infer price, entitlement,
or profile fields on the client.

`GET/PUT /api/candidates/me` returns `CandidateProfileResponse.version`;
`PUT` accepts optional `expectedVersion` and returns `409` when it is stale.
Consent updates use `PATCH /api/candidates/me/consents` with the exact JSON
fields `consentCvAnalysis`, `consentRecruiterDiscovery`, and optional
`expectedVersion`; the response returns both consent values and the new
`version`. Profile V2 item responses expose their own `version`, and item
updates accept optional `expectedVersion`.

Duplicating a builder CV remaps its portrait URL to the new CV ID and reuses the
same owner-scoped content-addressed asset; it does not copy the image file.
Hidden sections remain in the copied structured content. The duplicate starts
at version `1` with its own initial revision; prior source revision history is
not cloned. Portrait assets are retained while referenced by a CV or revision.

### Notifications

In-app notifications are implemented in Job Recruitment Service. No RabbitMQ,
Kafka or external push provider is used.

- `GET /api/notifications/me`
- `GET /api/notifications/me/unread-count`
- `PATCH /api/notifications/{id}/read`
- `PATCH /api/notifications/me/read-all`

List supports `read=true|false`, `type`, `page`, `size`; sort is
`createdAt DESC, id DESC`. `read` is owner-scoped and an idempotent mark-read
operation. Notification response fields are `id`, `type`, `title`, `message`,
`resourceType`, `resourceId`, `createdAt`, and `readAt`.

Notifications are transactional with Job Recruitment database actions and use
`eventKey` plus a unique `(recipient_user_id,event_key)` constraint for
idempotency. Notification data contains no JWT, password, CV content or private
meeting URL.

### Error handling and client guidance

Use the HTTP status and existing error `code`; do not assume every service
returns the same envelope (Auth User and CV endpoints retain their current
contracts). Typical public job/company not-found responses are 404, invalid
filter/range requests are 400, unauthenticated private requests are 401,
wrong-role/foreign-owner requests are 403, duplicate/conflicting operations
are 409, and downstream service failures remain explicit 5xx responses.


---

## Cập nhật Phase 5.4B — Admin Job Risk Filter (Verified Live 2026-12-24)
- **Endpoint:** `GET /api/admin/jobs` (RBAC: `ADMIN` — unauthenticated `401`, `CANDIDATE`/`RECRUITER` `403`).
- **Query Params:** `status` (`PENDING_REVIEW|PUBLISHED|HIDDEN|CLOSED`), `keyword` (max 200 chars), `riskLevel` (`LOW|NEEDS_VERIFICATION|HIGH_CAUTION`; invalid enum → `HTTP 400`), `page` (0-indexed), `size` (max 50).
- **Hành vi đã xác minh trên Shared `http://localhost:3000`:** Áp dụng lọc tại database (`JPA Specification`) trước phân trang; `LOW` (`1`) + `NEEDS_VERIFICATION` (`96`) + `HIGH_CAUTION` (`0`) = `97` tin tổng; phân trang nhiều trang không trùng bản ghi.


---

## Cập nhật Phase 5.4C — Explainable Job Risk Engine (Pre-Deploy, 2026-12-24)
- **Backward Compatibility:** Giữ nguyên toàn bộ contract `riskLevel` (`LOW|NEEDS_VERIFICATION|HIGH_CAUTION`) & `riskSignals` trên `JobResponse`; không thêm migration DB mới (`V1`–`V17` giữ nguyên).
- **Evaluator Version:** `JobRiskRuleRegistry.EVALUATOR_VERSION = "job-risk-rules-v2"` (12 `@Component` rules, thứ tự `riskDetails` xác định, `sanitizeEvidence` lọc HTML và ẩn dãy số ≥4 chữ số). Frontend hỗ trợ hiển thị `evaluatorVersion` và `riskFindings` cấu trúc khi backend cung cấp, fallback an toàn về `riskSignals`.

- **Post-Deploy 5.4C (Verified Live):** Runtime Shared sau deploy `job-recruitment-service` (`222b4b98687a`) xác nhận 100% tương thích ngược (RBAC `401`/`403`/`200`, `LOW=1`, `NEEDS_VERIFICATION=96`, `HIGH_CAUTION=0`, `INVALID_ENUM=400`, public list/detail khớp 100%).


---

## Cập nhật Phase 5.5B — Explainable CV–Job Matching V2 & Capabilities (Verified Live 2026-12-24)
- **`GET /api/ai/capabilities`** (JWT required, `Cache-Control: no-store`):
  - Unauthenticated → `401`.
  - Authenticated → `200` trả `{ matchingV2Enabled, matchingV2Version, taxonomyVersion }` (mặc định nguồn `false`; local Shared `.env` hiện bật `true`).
- **`POST /api/ai/v2/cvs/{cvId}/matches/{jobId}`** (RBAC: `CANDIDATE` only — unauthenticated `401`, non-candidate `403`):
  - Khi `AI_MATCHING_V2_ENABLED=false` → `503 Service Unavailable`, **0 quota** bị trừ, **0 external call**.
  - Khi `AI_MATCHING_V2_ENABLED=true` → `200 OK`, trừ đúng **1 quota** (reuses single-quota/entitlement/consent/ownership flow của `AiService`), trả `MatchV2Response` (`overallScore`, `scoreBreakdown`, `matchedRequiredSkills`, `missingRequiredSkills`, `matchedPreferredSkills`, `missingPreferredSkills`, `relatedSkills`, `experienceMatch`, `dataCompleteness`, `explanations[]`, `limitations[]`, `recommendations[]`, `engineType`, `engineVersion`, `taxonomyVersion`).
- **Backward Compatibility:** `POST /api/ai/cvs/{cvId}/matches/{jobId}` (V1) và `MatchingEngine.java` giữ nguyên 100%. Không có migration DB mới (`V1`–`V17`).


---

## Cập nhật Phase 5.6A — Local Voice Runtime & Capabilities (Pre-Deploy, Đang dừng tại Deployment Gate)
- **`GET /api/local-voice/capabilities`** (Next.js route, RBAC `CANDIDATE`, `Cache-Control: no-store`, không load model, không lộ đường dẫn nội bộ): trả `{ enabled, sttReady, ttsReady, ready, mode: "TURN_BASED", limits: { sttMaxBytes, sttMaxDurationSec, ttsMaxChars } }`.
- **`POST /api/interview-transcript`** (Faster-Whisper STT, `AI_LOCAL_VOICE_ENABLED=false` mặc định → `503`): bổ sung magic bytes validation (WebM/Ogg/WAV/MP4), process-local rate limit (`12 req/phút/user`), `maxConcurrent = 1` (`429` + `Retry-After`), `≤ 2 MB` / `≤ 92s`, `request.signal` abort kill, 0 file tạm trên đĩa.
- **`POST /api/interview-voice`** (Piper TTS, `AI_LOCAL_VOICE_ENABLED=false` mặc định → `503`): bổ sung Unicode NFC & control-char sanitization (`≤ 1,200` ký tự), bounded concurrency (`maxConcurrent = 2`, `maxQueue = 4`, `queueTimeout = 8s`), per-user rate limit (`24 req/phút/user`), `request.signal` abort kill + timeout `12s`, trả `audio/wav` (`22050 Hz` mono, `Cache-Control: no-store`).


---

## Cập nhật Phase 5.6B — Controlled Local Voice Deployment & 3-Mode AI Interview Coach (Verified Live 2026-12-24)
- **Live Runtime (`http://localhost:3000`, `frontend` `a766187f6ae9`, `MEM=2g`, `OOM=false`):**
  - `GET /api/local-voice/capabilities` → `200` `{ enabled: true, sttReady: true, ttsReady: true, ready: true, mode: "TURN_BASED" }` (unauth `401`, Admin `403`).
  - `POST /api/interview-voice` (Piper) & `POST /api/interview-transcript` (Faster-Whisper) bảo vệ bởi `globalVoiceInferenceGuard` (`maxConcurrent = 2`, `maxQueue = 4`, process-local) kết hợp `sttMaxConcurrent = 1`, `ttsMaxConcurrent = 2`, magic bytes validation (`422` cho file giả mạo).
  - Xác minh 3 lượt Piper + Faster-Whisper liên tiếp qua HTTP sống (`200`, 0 quota `ai-service` tiêu thụ); `GET /api/ai/capabilities` vẫn giữ `matchingV2Enabled: true`.


---

## Cập nhật Phase 5.7A — Explainable CV Quality Review & Actual PDF Verification (Pre-Deploy, Đang dừng tại Deployment Gate)
- **Không thay đổi Backend API Contract & không có migration DB mới (`V1`–`V17`).**
- **Actual PDF Export (`LIVE SHARED`, read-only):** `GET /api/cvs/31/pdf` → `200 OK`, `9,610 bytes`, `%PDF-` hợp lệ, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- **Client-Local Explainable CV Quality Engine (`cv-quality-rules-v1.0`):** Tách biệt 3 khái niệm (Chất lượng trình bày CV, Khả năng đọc ATS, Matching V2), 0 gọi API tự động, 0 PII trên URL chuyển tiếp (`cvId`-only).


---

## Cập nhật Phase 5.7B (2026-12-24 — 5.7A Deployed; 5.7B Stopped at Deployment Gate)
- **Triển khai có kiểm soát Phase 5.7A:** Rebuild riêng `frontend` (`1d209a4ad984`, `sha256:3f07d10ae365...`, `MEM=2g`, `OOM=false`, sao lưu `tim-viec-nhanh/frontend:pre-5.7a` → `7862c4db8000`). Tất cả 7 container khác giữ nguyên (`8/8 Up (healthy)`).
- **Không thay đổi Backend API Contract & không có migration DB mới (`V1`–`V17`).**
- **Xác minh liên Microservice (Cô lập):** Toàn bộ 6 module backend đạt **439/439 PASS** (`image-storage` 4/4, `auth-user-service` 24/24, `cv-service` 54/54, `ai-service` 66/66, `job-recruitment-service` 218/218, `subscription-service` 73/73).
- **Cảnh báo Placeholder chưa thay thế (5.7B Pre-Deploy):** Bổ sung `detectUnreplacedPlaceholders` ở `frontend/lib/cv-quality-engine.js` & banner cảnh báo không chặn lưu nháp trong `CvQualityReviewPanel.jsx` (`212/212 PASS`, đang dừng tại Deployment Gate 5.7B).
