# INTEGRATION ISSUES & API HANDOVER TRACKER (FRONTEND ↔ COPILOT BACKEND)

Cập nhật: 2026-12-23 | Phase 1: Portal Audit & UI Foundation.

> Phase 3.5 update: các endpoint ATS, interview calendar, offer summary/withdrawal
> và Admin Job Service summary trong phần handoff dưới đây đã được triển khai.
> `API_CONTRACT.md` là contract chuẩn mới nhất; bảng đề xuất cũ bên dưới chỉ còn
> áp dụng cho những mục được đánh dấu NOT IMPLEMENTED.

## 1. Vấn đề nghiêm trọng cần phối hợp xử lý (Authentication / Shared Routes)

1. **[P0 – Visual Defect trên `/login` ở desktop 1440px]:**
   - Phát hiện khi kiểm thử trình duyệt trực tiếp: `<main class="career-auth">` không bố trí `.career-auth-main` và `.career-auth-image` song song; `.career-auth-image` có `height: 0` và thiếu `position: relative`, khiến `<Image fill>` (`position: absolute; inset: 0`) phủ kín toàn màn hình và che khuất form đăng nhập.
   - **Lý do chưa sửa trong Phase 1:** `/login` là trang Authentication dùng chung với Candidate, nằm ngoài phạm vi Phase 1 khi Copilot đang xử lý Phase 1 Backend Security & Stability. Cần duyệt phạm vi để sửa CSS/layout của `CareerAuthLayout.jsx`.
2. **[P1 – Unmatched subpath 404 trong `/admin/*` và `/recruiter/*`]:**
   - Next.js App Router chỉ kích hoạt `app/admin/not-found.js` khi gọi `notFound()`; đường dẫn không khớp như `/admin/non-existent-route-check` rơi về trang 404 tiếng Anh mặc định. Đề xuất bổ sung catch-all `[...slug]` trong `/admin` và `/recruiter` hoặc root `app/not-found.js` tiếng Việt sau khi thống nhất.

## 2. Danh sách API đã tích hợp ổn định
- `GET /api/recruiter/dashboard` (Dashboard V2)
- `GET/POST/PUT /api/companies/me`, `POST /api/companies/me/verification`, `/api/companies/me/assets`
- `GET /api/recruiter/jobs`, `GET /api/recruiter/jobs/{id}/detail`, `POST/PUT /api/jobs`, `POST /api/jobs/{id}/duplicate`, `PATCH /api/jobs/{id}/{submit|reopen|extend|close}`, `PATCH /api/recruiter/jobs/bulk-close`
- `GET /api/recruiter/jobs/{id}/applications`, `GET /api/recruiter/applications/{id}/detail`, `GET /api/recruiter/applications/{id}/cv/download`, `PATCH /api/applications/{id}/status`, `PATCH /api/applications/{id}/ats`, `PATCH /api/recruiter/applications/bulk-status`
- `GET /api/recruiter/applications/{id}/history`, `PATCH /api/recruiter/applications/{id}/stage`, recruiter notes/evaluations, interview scheduling/calendar/reschedule/feedback, offer list/summary/withdrawal and hire confirmation (see `API_CONTRACT.md`)
- `GET /api/admin/jobs/summary`, `GET /api/admin/dashboard/summary` (Job Service metrics only; response is marked `PARTIAL`)
- `POST /api/ai/recruiter/jd/analyze`, `POST /api/ai/recruiter/interview/questions`
- `GET /api/recruiter/discovery`, `GET /api/recruiter/invitations`, `POST /api/invitations`
- `GET/POST/PUT/PATCH /api/admin/plans`, `GET /api/admin/payments`, `GET /api/admin/ai/usage`, `GET /api/admin/ai/usage/stats`, `GET/PATCH /api/admin/users`, `GET/PATCH /api/admin/companies`, `GET/PATCH /api/admin/jobs`, `GET/PATCH /api/admin/reports`, `GET/POST/DELETE /api/admin/skills`, `GET/PUT /api/admin/cv-templates`, `GET /api/admin/access-logs`.

## 3. API còn thiếu cần Copilot triển khai cho các Phase tiếp theo

| Hạng mục | Endpoint đề xuất | Request / Query | Response đề xuất |
|---|---|---|---|
| **Company Verification History** | `GET /api/companies/me/verification-history`<br>`GET /api/admin/companies/{id}/verification-history` | — | IMPLEMENTED; recruiter response omits Admin-only internal notes |
| **ATS Historical Pipeline** | `GET /api/recruiter/applications/pipeline-history` | `?jobId=&from=&to=` | NOT IMPLEMENTED. Current dashboard funnel is present-state only; do not infer historical conversions from missing events |
| **Interview Calendar** | `GET /api/recruiter/interviews`<br>`POST /api/recruiter/applications/{id}/interviews`<br>`PATCH /api/recruiter/interviews/{interviewId}/reschedule`<br>`PATCH .../{id}/complete|cancel` | ISO Instants, `jobId`, `status`, `page`, `size`; reschedule requires `expectedUpdatedAt` | IMPLEMENTED; full shapes and validation in `API_CONTRACT.md` |
| **Recruiter AI Matching & Candidate Ranking** | `GET /api/recruiter/jobs/{id}/ranked-candidates` | `?page=&size=&minScore=` | NOT IMPLEMENTED. Do not reuse Candidate-owned CV matching as recruiter scoring |
| **Risk Control Center** | `GET /api/admin/risk/summary`<br>`GET /api/admin/risk/events` | `?days=30&severity=&page=&size=` | NOT IMPLEMENTED |
| **Admin Dashboard Summary** | `GET /api/admin/dashboard/summary` | No query parameters | IMPLEMENTED as `PARTIAL`; job/company/application/report counts only. Accounts, AI usage and revenue are explicitly unavailable. Next.js rewrite is present; authenticated runtime request returned 200 |
| **Admin Revenue** | `GET /api/admin/payments/analytics` | `?from=&to=&groupBy=day\|month` | NOT IMPLEMENTED |
| **System Settings** | `GET/PUT /api/admin/settings` | `{ requireJobModeration, defaultFreeJobLimit, defaultPaidJobLimit, aiDailyLimit }` | NOT IMPLEMENTED |
| **Dynamic Job Quota** | `GET /internal/subs/{userId}/quota` & `GET /api/subscriptions/me` | *(Giữ nguyên)* | IMPLEMENTED; `maxActiveJobs` is served from Subscription Service |

## 4. API có response / khả năng lọc cần hoàn thiện thêm
- `GET /api/admin/companies`, `GET /api/admin/jobs`, `GET /api/admin/reports`, `GET /api/admin/access-logs`: cần hỗ trợ thêm `keyword` và `sort` để frontend chuyển từ client-side filter (qua `listApiPages`) sang true server-side pagination như `/admin/payments` và `/recruiter/jobs`.
- `GET /api/recruiter/jobs/{id}/applications`: cần bổ sung lọc server-side (`status`, `shortlisted`, `minRating`, `keyword`, `sort`) và tự động gắn `aiMatchScore` nếu có kết quả đối sánh thực tế từ `ai-service`.

## 5. Trust boundary mới
- Antigravity không được gửi `X-User-Id` hoặc `X-User-Role`; Next.js/BFF phải tiếp tục gửi `Authorization: Bearer <accessToken>`.
- Backend production mặc định không tin identity header.
- Chỉ test profile được phép bật `app.security.trust-gateway-headers=true`.
- Không gọi internal service bằng identity header người dùng; dùng `X-Internal-Token`.


---

## 5. Audit Tích hợp Backend Phase 1 (Bearer JWT, Proxy & 401/403) — CẦN PHỐI HỢP COPILOT

> **Trạng thái:** Đã kiểm toán mã nguồn frontend hiện tại; **chưa tự ý sửa** `proxy.js`, `apiClient.js` hoặc `store.js` để chờ thống nhất với Copilot (không làm gián đoạn luồng Candidate AI).

### P0 – Mismatch nghiêm trọng tại `frontend/proxy.js` (dòng 19–22)
- **Hiện trạng:** Khi request đi qua `/api/:path*`, `frontend/proxy.js` gọi `/api/auth/session`, gắn `x-user-id` và `x-user-role`, rồi **xóa header `authorization`** (`headers.delete("authorization")`).
- **Tác động với Backend Phase 1:** Vì `job-recruitment-service`, `cv-service`, `ai-service` và `subscription-service` đã chuyển sang xác thực **Bearer JWT** và **không còn tin `X-User-Id` / `X-User-Role` ở production**, mọi request có xác thực đi qua `proxy.js` sẽ bị backend từ chối `401 Unauthorized`.
- **Ràng buộc cần phối hợp:** Ba route handler Candidate AI (`app/api/ai-chat/route.js`, `app/api/interview-transcript/route.js`, `app/api/interview-voice/route.js`) hiện vẫn đang đọc `x-user-id` / `x-user-role` do `proxy.js` gắn vào.
- **Đề xuất phối hợp:**
  1. `proxy.js` **giữ nguyên header `Authorization: Bearer <token>`** khi chuyển tiếp tới các backend microservices (`/api/**`).
  2. Không gắn `x-user-id` / `x-user-role` cho backend microservices (chỉ giữ tương thích tạm nếu route handler nội bộ Next.js của Candidate vẫn cần cho tới khi Copilot/Frontend đồng bộ riêng).

### P1 – Fallback header cũ & xử lý 401 reactive refresh
- **`frontend/lib/apiClient.js` (dòng 21–24) & `frontend/lib/store.js` (dòng 542–545):** Còn nhánh fallback gửi `X-User-Id` / `X-User-Role` khi không có `session.accessToken` → cần gỡ bỏ khi chốt chuyển hoàn toàn sang Bearer JWT.
- **Xử lý 401 & single-flight refresh (`frontend/lib/apiClient.js` + `store.js`):**
  - Hiện `store.js` có `scheduleRenewal()` làm mới token trước `exp` 60s và `restoreRealSession()` làm mới khi F5, nhưng **`apiRequest()` chưa có cơ chế reactive 401 retry**.
  - Cần bổ sung 1 promise dùng chung (`refreshInFlight`) để: (a) tránh nhiều request refresh chạy đồng thời, (b) retry tối đa 1 lần sau khi refresh thành công để tránh vòng lặp vô hạn, (c) đăng xuất sạch và điều hướng `/login` nếu refresh trả `401`.

### Các hạng mục bảo mật Frontend đã đạt (PASS)
- Trình duyệt **không** gọi trực tiếp service nội bộ (`localhost:808x` hay `/internal/**`); `next.config.mjs` chỉ rewrite các prefix `/api/**` công khai.
- **Không** có `console.log` in JWT và **không** đưa JWT vào URL.
- **403 Forbidden:** `PortalShell` chuyển hướng sạch sang `/forbidden?required=...` (`PortalForbidden`); lỗi API `403` hiển thị thông báo rõ ràng mà không làm hỏng dữ liệu.


---

## 6. Trạng thái xử lý sau Phase 1.6 (RESOLVED)

- **RESOLVED — `frontend/proxy.js`:** Đã chuyển sang forward `Authorization: Bearer <accessToken>`, xóa mọi `x-user-id`, `x-user-role`, `x-internal-token` từ client, từ chối refresh JWT gửi như access token (`401`), và chặn `/api/internal/**` (`403`).
- **RESOLVED — 3 Candidate AI Route Handlers (`ai-chat`, `interview-transcript`, `interview-voice`):** Đã chuyển sang xác thực Bearer JWT phía server qua `frontend/lib/server-auth.js` (`requireCandidateSession`), không tin `x-user-id`/`x-user-role` và forward `Authorization: Bearer` sang `ai-service`.
- **RESOLVED — `apiClient.js`, `store.js`, `company-assets.js`:** Đã gỡ hoàn toàn fallback `X-User-Id`/`X-User-Role`, triển khai single-flight 401 refresh (`refreshSessionSingleFlight`) có chống race condition, giới hạn retry tối đa 1 lần, không retry `403`/non-idempotent write/FormData/stream, và hủy kết quả refresh cũ khi logout.
- **RESOLVED — Lỗi P0 `/login` Desktop:** Đã sửa bằng CSS module độc lập `CareerAuthLayout.module.css`, kiểm chứng trực quan bằng trình duyệt trên `1440×900`, `1920×1080`, `768×1024`, `375×812`.

---

## Phase 4 Candidate API handoff — 2026-12-23

> Đây là trạng thái mới hơn cho phạm vi Candidate API readiness; không sửa
> frontend trong Phase 4. Contract chi tiết và các trường nullable nằm trong
> [CANDIDATE_API_CONTRACT.md](./CANDIDATE_API_CONTRACT.md).

### Có thể tích hợp từ backend source hiện tại

- Public job discovery/detail: `GET /api/jobs`, `GET /api/jobs/{slug}`.
  Query hỗ trợ keyword, industry, location, salary/experience bounds, level,
  work type (REMOTE/HYBRID), skill ID, posted-within, safe sort và pagination.
  Chỉ trả job PUBLISHED chưa hết hạn; public response không có poster ID,
  `sourceUrl`, moderation data hoặc entity version.
- Company directory/detail: `GET /api/companies/public`,
  `GET /api/companies/public/{companyId}`. Chỉ companies có job active public;
  DTO không trả tax code, verification document, Admin note hoặc private contact.
- Saved jobs: `GET/PUT/DELETE /api/saved-jobs` và
  `GET /api/saved-jobs/{jobId}`. Ownership theo JWT; 204 save/remove; hidden,
  closed và expired listings không xuất hiện/không được save mới.
- Candidate application: `GET /api/candidates/me/applications`,
  `GET /api/candidates/me/applications/{id}/history`,
  `POST /api/jobs/{id}/apply`, `PATCH /api/applications/{id}/withdraw`.
  Legacy status giữ nguyên; không dùng recruiter `recruitmentStage`.
- Candidate profile/CV/plans: các endpoint nêu trong
  [CANDIDATE_API_CONTRACT.md](./CANDIDATE_API_CONTRACT.md).

### Chưa có hoặc chưa xác minh runtime

- Không có endpoint Candidate-specific cho featured jobs, homepage statistics,
  industry/location facets, related-job ranking hay profile-completion.
- Không có Notification entity/API hoặc RabbitMQ configuration; Notification
  and broker work remain deferred. Không nối UI notification mock như dữ liệu thật.
- Candidate profile, CV ownership, saved-job and application-history flows
  passed authenticated smoke/E2E checks on isolated QA Compose. Plans and
  payment were not included in this runtime pass.
- `docker/seed-qa-phase36.mjs` đã chạy và chạy lại thành công trên Compose
  project `tvn-phase4-qa`, không chạy trên seeded shared database. Fixture vẫn
  không có cleanup; dừng service bằng `docker compose stop` và giữ nguyên QA
  volume.
- Test result: Job Recruitment Service 181/181 pass; Flyway V13 verified trên
  `tvn_job_db_test` và database riêng QA. Shared `tvn_job_db` vẫn ở V12; không
  migration/backfill được thực hiện trên dữ liệu shared.

### Antigravity action items

1. Replace Home/Jobs mock listings with `GET /api/jobs`; do not request an
   unimplemented featured/facet endpoint.
2. Replace company mock data with the public company directory and detail APIs.
3. Replace Saved and My Jobs mock data with their current-user APIs; preserve
   legacy status display and hide ATS-private fields.
4. Connect Profile to Auth User/CV endpoints only after mapping the actual DTOs;
   do not assume completion percentage or avatar endpoint.
5. Keep notifications explicitly unavailable pending backend/product approval.
6. Handle service-specific envelopes/errors, 401/403/404/409 and nullable fields;
   do not substitute local mock results on API failure.
7. Add a Next.js rewrite for
   `GET /api/candidates/me/applications/{id}/history` to Job Service. The current
   rewrite handles only the exact applications list path; the history subpath
   currently returns 404 through the frontend proxy. The backend endpoint is
   implemented and passed Candidate ownership/history checks when called
   directly on the isolated Job API. Copilot did not edit frontend files.
8. **Phase 4.2 frontend bearer result — RESOLVED in current shared/QA images:
   Candidate, Recruiter and Admin protected routes returned `200` through
   both Next.js origins tested (`3000` shared and `3036` QA). Direct backend
   calls also returned `200`. The earlier 401 snapshot was not reproducible
   with the current image/source and should be attributed to stale runtime
   state, mismatched JWT issuer or pre-FE4.2 proxy code. Any recurrence must
   capture endpoint, method, role, origin, JWT issuer and rewrite destination
   without logging secrets. Authorization forwarding remains required.

### Offer withdrawal API adjustment

Approved option A is implemented in source and documented in
[API_CONTRACT.md](./API_CONTRACT.md): withdrawal returns recruiter stage to
`INTERVIEWING`, preserves Candidate legacy status as `OFFERED`, retains old
Offer/history and allows a replacement Offer. The new V13 metadata migration
is deployed on shared `tvn_job_db` V13 and isolated QA V13. Live QA E2E passed.
A read-only aggregate of shared `tvn_job_db` found no legacy `WITHDRAWN` Offer
rows at the pre-cleanup snapshot, so no legacy record was batch-repaired.
