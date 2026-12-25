# Bảo mật Hệ thống (Security Guide)

Tài liệu tổng hợp toàn bộ cơ chế bảo mật đã triển khai và kiểm chứng bằng **10/10 security regression tests** (`frontend/tests/fe58a-security-hardening.test.mjs`) và `458/458` Backend tests.

---

## 1. Xác thực, Phân quyền & Ranh giới Nội bộ
- **JWT Authentication:** Mọi API yêu cầu xác thực sử dụng `Authorization: Bearer <accessToken>` (HMAC-SHA256 ký bằng `JWT_SECRET` từ `.env`). Tuyệt đối không tin cậy header giả danh `X-User-Id` hay `X-User-Role` từ client.
- **RBAC & Ownership:** Kiểm tra vai trò (`CANDIDATE`, `RECRUITER`, `ADMIN`) và quyền sở hữu tài nguyên (CV cá nhân, ảnh chân dung, tài liệu pháp nhân doanh nghiệp, đơn ứng tuyển) ở tầng Backend.
- **Internal Service Auth (`SEC-05`):** Giao tiếp nội bộ `/internal/*` giữa microservices bắt buộc gửi `X-Internal-Token` từ biến môi trường `INTERNAL_API_TOKEN` (đã loại bỏ hoàn toàn fallback secret hardcode trong `application.yml`).
- **Proxy Restrictions (`SEC-01`):** `frontend/proxy.js` chặn mọi đường dẫn nội bộ kể cả URL-encoded hoặc path traversal (`/api/%69nternal/*` → `HTTP 403`, `Cache-Control: no-store`).

---

## 2. Bảo mật Upload, Streaming & Privacy (`SEC-02`, `SEC-03`, `SEC-04`)
- **Security Headers (`SEC-02` — `frontend/next.config.mjs`):**
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), geolocation=(), payment=(), usb=(), microphone=(self)`
- **CV Extract Hardening (`SEC-03` — `frontend/app/api/cv-extract/route.js`):**
  - **Streaming Body Limit:** `readBoundedRequestBody(request, 8.25 MB)` đọc stream theo chunk và ngắt sớm trả **`HTTP 413`** + `Cache-Control: no-store` ngay cả khi request dùng `Transfer-Encoding: chunked` (không có `Content-Length`).
  - **Request Cancellation:** Kiểm tra `request.signal?.aborted` và truyền `signal` vào tiến trình `python` để dọn tiến trình con ngay khi hủy.
  - **Magic Bytes & Malformed Multipart:** Kiểm tra chữ ký `%PDF-` và `PK\x03\x04`; malformed multipart trả **`HTTP 400`** + `no-store`.
  - **DOCX Decompression Bomb Guard:** Tách biệt giới hạn nén (`8 MB`) với giới hạn giải nén (`MAX_DOCX_ENTRY_BYTES = 10 MB`, `MAX_DOCX_INFLATE_BYTES = 10 MB`, `MAX_ZIP_ENTRIES = 200`); xác minh thực tế bằng **DEFLATE ZIP bomb** nén `11 MB → 11 KB` ngắt ngay giữa `inflateRawSync` trả **`HTTP 422`**.
  - **Concurrency:** `MAX_CONCURRENT_EXTRACTS = 2` (vượt ngưỡng trả `429`).
- **Safe External URLs (`SEC-04`):** `toSafeExternalUrl()` chỉ cho phép `http:` / `https:`, chặn `javascript:`, `data:`, protocol-relative URLs.
- **CV & Voice Privacy:** `hiddenSections` của CV bị lọc bỏ trước khi gửi nhà tuyển dụng; mọi phản hồi private gắn `Cache-Control: no-store`; Local Voice không lưu audio vào `localStorage` và không gửi CV/audio tới dịch vụ ngoài.

---

## 3. Quét Dependency & Quản lý Secrets
- **Frontend `npm audit --json`:** **`0` lỗ hổng** (`critical: 0, high: 0, moderate: 0, low: 0`).
- **Backend Maven / Docker CVE scan (OWASP / Trivy):** `NOT TESTED` (cần chạy trong CI/CD trước Go-Live).
- **Secrets:** `.env`, `.env.demo`, `.local/` nằm trong `.gitignore`; tuyệt đối không commit secret hoặc thông tin cá nhân thật lên Git.
