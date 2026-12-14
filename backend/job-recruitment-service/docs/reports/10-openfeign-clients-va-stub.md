# Báo cáo Bước B10: OpenFeign Clients, Fallback 503 & Chế độ `dev-stub` (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Lớp giao tiếp liên dịch vụ (`client/`) gọi sang `subscription-service`, `auth-user-service` và `cv-service` kèm cơ chế chuẩn hóa lỗi fallback (`503 JOB_503_UPSTREAM` / `404 JOB_404`) và chế độ chạy độc lập `dev-stub`.

## 1. Các thành phần đã triển khai

1. **DTO hợp đồng nội bộ (`client/dto/`):**
   - `SubscriptionQuotaDTO`: khớp 1-1 với `QuotaDTO` của `subscription-service`.
   - `DiscoverableCandidateDTO`: hồ sơ sinh viên ẩn danh từ `auth-user-service`, tuyệt đối **không** chứa `fullName`, `email`, `phone`.
   - `CandidateContactDTO`: thông tin liên hệ thực (PII) chỉ dùng khi mở khóa sau khi ứng viên `ACCEPTED` lời mời.
   - `CvSummaryDTO`: tóm tắt CV từ `cv-service`.
2. **OpenFeign Clients (`client/feign/`):**
   - `SubscriptionFeignClient` (`GET /internal/subs/{userId}/quota?role=RECRUITER`)
   - `AuthUserFeignClient` (`GET /internal/candidates/discoverable`, `GET /internal/candidates/{userId}/contact`)
   - `CvFeignClient` (`GET /internal/cvs/{cvId}/summary`)
   - Cả 3 client đều dùng `FeignInternalTokenConfig` (tự động gắn header `X-Internal-Token`) và timeout `connectTimeout=3000ms`, `readTimeout=5000ms` (đã cấu hình trong `application.yml`).
3. **Cổng trừu tượng `ExternalServiceGateway` & 2 cài đặt:**
   - `FeignExternalServiceGateway` (`@Profile("!dev-stub")`): gọi HTTP thật qua OpenFeign, kiểm tra envelope `ApiResponse.success`, tự động dịch `FeignException.NotFound` -> `404 JOB_404` và mọi lỗi timeout/5xx/mất kết nối -> `503 JOB_503_UPSTREAM` mà không lộ token hay stacktrace.
   - `StubExternalServiceGateway` (`@Profile("dev-stub")`): trả gói B2B `RECRUITER_BASIC` (30 lượt/tháng), 3 hồ sơ sinh viên ẩn danh mẫu có hỗ trợ lọc `position`/`location`/`workType`/`skill`, thông tin liên hệ mẫu và tóm tắt CV mẫu để `job-recruitment-service` có thể chạy và demo độc lập.

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"`:

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `ExternalServiceGatewayTest` | 4 | PASS | Feign gọi `subscription-service` thành công, lỗi 503 dịch vụ ngoài quy về `JOB_503_UPSTREAM`, lỗi 404 quy về `JOB_404`, `StubExternalServiceGateway` trả dữ liệu & lọc chính xác. |
| Toàn bộ test hiện có (B1–B10) | **67** | **67/67 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với các điểm đã ghi nhận trong `docs/THAY_DOI_SO_VOI_TAI_LIEU.md`.
- Đã cập nhật bảng hợp đồng gọi dịch vụ ngoài tại `docs/API_CONTRACT.md` (Mục 4).
