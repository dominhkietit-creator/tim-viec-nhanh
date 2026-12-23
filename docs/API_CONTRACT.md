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

## Dynamic subscription quota

- `GET /api/subscriptions/me` bổ sung `maxActiveJobs`.
- `GET /internal/subs/{userId}/quota` bổ sung `maxActiveJobs`.
- Job submit/reopen nhận hạn mức từ Subscription Service.
- Khi Subscription Service lỗi: trả `503`, không cấp quyền mở rộng không giới hạn.

## HTTP status
- `401`: thiếu/ sai/ hết hạn access token.
- `403`: role không phù hợp hoặc truy cập tài nguyên của công ty khác.
- `409`: xung đột trạng thái hoặc dữ liệu trùng.
- `422`: yêu cầu không hợp lệ theo state machine.
- `429`: vượt giới hạn.
- `503`: dịch vụ phụ AI/subscription/CV không khả dụng.

## AUTH_INTEGRATION_HANDOFF

### Auth API và token contract

Auth Service chạy tại `AUTH_USER_SERVICE_URL` (mặc định `http://localhost:8081`).
Các response dưới đây là JSON trực tiếp của Auth Service, không bọc trong `ApiResponse`
và không dùng cookie:

- `POST /api/auth/login` — body `{"email":"recruiter@example.test","password":"<password>"}`;
  trả `200` và `{"accessToken":"<access-jwt>","refreshToken":"<refresh-jwt>","user":{"id":42,"email":"recruiter@example.test","fullName":"Recruiter","role":"RECRUITER"}}`.
  Sai thông tin đăng nhập trả `401`; tài khoản không ACTIVE trả `403`.
- `GET /api/auth/session` — yêu cầu `Authorization: Bearer <access-jwt>`;
  trả `200` với `{"id":42,"email":"recruiter@example.test","fullName":"Recruiter","role":"RECRUITER"}`.
  Thiếu/sai token, user không ACTIVE hoặc credentials version không khớp trả `401`.
- `POST /api/auth/refresh` — body `{"refreshToken":"<refresh-jwt>"}`;
  trả cùng cấu trúc `AuthResponse` như login. Refresh token sai, hết hạn, bị thu hồi,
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
