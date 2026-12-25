# Backend Security Architecture

## Trust boundary
- Next.js proxy gửi access token bằng header `Authorization: Bearer <access-token>`.
- Auth Service phát hành JWT HMAC bằng `JWT_SECRET`.
- Job, CV, AI và Subscription Service xác thực access token trực tiếp bằng cùng secret.
- `X-User-Id` và `X-User-Role` không còn là nguồn danh tính ở production.
- `X-Internal-Token` chỉ dùng cho endpoint `/internal/**`.

## Access token
- Claim `subject`: user ID.
- Claim `role`: CANDIDATE, RECRUITER hoặc ADMIN.
- Claim `type`: `access`.
- Access token hết hạn theo cấu hình auth; refresh token được quản lý riêng.
- Refresh token và access token không được ghi vào log.

## Internal service
- Internal filter tách biệt khỏi user authentication.
- Internal token không được dùng để tạo identity người dùng.
- Secret được truyền qua environment biến `INTERNAL_API_TOKEN` và `JWT_SECRET`.

## Test mode
- `app.security.trust-gateway-headers=true` chỉ dành cho test profile.
- Production default là `false`.
- Test profile không được bật trong Docker Compose production.
- Production service fail-fast nếu `JWT_SECRET` rỗng.

## AUTH_INTEGRATION_HANDOFF

### User identity

- Auth Service trả access và refresh JWT trực tiếp trong body login/register; không có
  cookie/session cookie. Access TTL là 15 phút, refresh TTL là 7 ngày.
- JWT dùng HMAC qua `JWT_SECRET`. Với secret 32 byte do `start-docker.cmd` sinh,
  JJWT ký HS256. Claims hiện tại gồm `sub`, `role`, `type`, `credentialsVersion`,
  `jti`, `iat`, `exp`; không đặt `iss`/`aud`.
- Chỉ access JWT được chuyển tiếp bằng `Authorization: Bearer`. Refresh JWT chỉ gửi
  trong body `POST /api/auth/refresh` hoặc `POST /api/auth/logout`.
- `X-User-Id` và `X-User-Role` không đáng tin ở production. Gateway có trách nhiệm
  xóa các giá trị do client cung cấp; resource services kiểm tra chữ ký, expiry,
  token type và role claims.
- 401: thiếu/sai/hết hạn JWT hoặc sai token type. 403: JWT hợp lệ nhưng role không
  được phép. Client không refresh khi gặp 403, và chỉ được refresh/retry tối đa một lần
  khi gặp 401.

### Refresh and account lifecycle limits

- Refresh endpoint phát token pair mới nhưng không rotate/revoke refresh token cũ.
- Refresh token revocation hiện là in-memory, single-instance; restart hoặc chạy nhiều
  Auth Service instance có thể làm mất trạng thái revoke.
- Logout chỉ thu hồi refresh token được gửi; access token còn hiệu lực đến expiry.
- Auth `/session` và `/refresh` từ chối user không ACTIVE và kiểm tra
  `credentialsVersion`. Các resource services không gọi introspection và không kiểm tra
  status/role hiện tại trong Auth DB. Khóa tài khoản/đổi role vì vậy có thể còn hiệu lực
  với access JWT cũ tối đa 15 phút. Cần thiết kế persistent token/session revocation nếu
  yêu cầu thu hồi tức thì hoặc scale nhiều Auth Service instance.

### Service-to-service boundary

- Job → Subscription/Auth/CV dùng `X-Internal-Token` trên `/internal/**`.
- CV → Auth/Subscription/Job dùng `X-Internal-Token` cho consent, quota và skill lookup.
- AI → Auth/CV/Job/Subscription dùng `X-Internal-Token` cho các thao tác nội bộ.
  AI nhận và xác thực user Bearer trước; `userId` truyền vào internal AI-context/ownership
  được lấy từ principal đã xác thực, không lấy từ request body/header của browser.
- Internal token chỉ tạo authority `ROLE_INTERNAL`; không tạo principal Candidate,
  Recruiter hoặc Admin. Không dùng nó thay cho user Bearer trên `/api/**`. Internal
  endpoints không được expose qua frontend gateway.
- Compose hiện dùng chung một `INTERNAL_API_TOKEN` cho các service. Đây là secret
  tin cậy giữa backend; cần network isolation, quản lý secret và luân phiên khi lộ.
  Token hiện không có audience/caller scope nên một service bị compromise có thể gọi
  các internal endpoint khác trong mạng backend.
- `GET /internal/candidates/{userId}/ai-context` trả đúng các trường hồ sơ tối thiểu
  cần cho matching khi `consentCvAnalysis=true`; CV Service cung cấp endpoint ownership
  nội bộ riêng. Các endpoint này dùng service authentication, không khẳng định internal
  token là user identity.

### Candidate AI regression contract

- Next.js route handler phải xác nhận Bearer bằng Auth `/api/auth/session` và yêu cầu
  role `CANDIDATE`; không tin `X-User-Id`/`X-User-Role`.
- AI Chat chuyển Bearer access token đến AI Service `/api/ai/chat`; AI Service tự kiểm
  tra JWT. Transcript/Voice xác thực Candidate session server-side trước khi xử lý.
- Recruiter/Admin APIs tiếp tục kiểm tra role tại backend; ownership và company scoping
  vẫn được áp dụng trong service/repository, không dựa vào việc ẩn UI.
- Không thay model, weights, tokenizer, dataset, embedding, inference, prompt nghiệp vụ
  hoặc response AI trong thay đổi authentication này.


---

## Cập nhật Phase 5.8A (2026-12-24 — Security Hardening, Pre-Deploy Gate)
- **Next.js Proxy (`frontend/proxy.js`):** Chặn cả đường dẫn nội bộ mã hóa phần trăm / traversal (`/api/%69nternal`, `/../internal`) và gắn `Cache-Control: no-store` cho mọi phản hồi `/api/*` có `Authorization`.
- **Browser Security Headers (`frontend/next.config.mjs`):** Bổ sung `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), payment=(), usb=(), microphone=(self)`.
- **CV Extract Hardening (`frontend/app/api/cv-extract/route.js`):** Kiểm tra magic bytes (`%PDF-`, `PK\x03\x04`), giới hạn `maxOutputLength = 10 MB` cho `inflateRawSync` chống ZIP bomb, giới hạn `MAX_CONCURRENT_EXTRACTS = 2` và trả `Cache-Control: no-store`.
- **Internal Token Fail-Closed (`SEC-05`):** Gỡ bỏ giá trị mặc định `dev-internal-secret-change-me` khỏi `job-recruitment-service` và `subscription-service` `application.yml` (chuyển sang `${INTERNAL_API_TOKEN:}`).
- **External Link Sanitization (`SEC-04`):** Chuẩn hóa `toSafeExternalUrl` (`http:`/`https:`) cho liên kết `meetingUrl` tại `ats-candidate-drawer.jsx`.
