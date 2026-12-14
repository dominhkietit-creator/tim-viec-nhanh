# Báo cáo Bước B11: Candidate Discovery, Chống crawl, Hạn mức B2B & Audit Logs (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Module `discovery` triển khai UC-04 cho phép Nhà tuyển dụng đã xác minh tìm kiếm ứng viên ẩn danh, xem tóm tắt CV kèm 4 lớp bảo vệ (xác minh doanh nghiệp, tin `PUBLISHED`, chống crawl, hạn mức B2B) và Admin tra cứu nhật ký kiểm toán `candidate_access_logs`.

## 1. Các thành phần đã triển khai

1. **DTO phản hồi:**
   - `CandidateDiscoveryResponse`: trả danh sách ứng viên ẩn danh (`DiscoverableCandidateDTO` — không chứa PII) cùng thông tin `planCode`, `monthlyQuotaLimit`, `distinctCandidatesViewedThisMonth`, `remainingViewsThisMonth`.
   - `CandidateAccessLogResponse`: chi tiết bản ghi kiểm toán cho Admin.
2. **Tầng Service (`CandidateDiscoveryService` / `CandidateDiscoveryServiceImpl`):**
   - **Lớp 1 — Xác minh doanh nghiệp:** bắt buộc doanh nghiệp ở trạng thái `VERIFIED` (chưa xác minh -> `403 JOB_403_COMPANY_UNVERIFIED`).
   - **Lớp 2 — Điều kiện tin công khai:** doanh nghiệp phải có ít nhất 1 tin đang `PUBLISHED` (`403 JOB_403`).
   - **Lớp 3 — Chống crawl hàng loạt (UC-04 E1):** đếm số lượt truy cập trong `app.discovery.rate-limit-window-minutes` (mặc định 10 phút) từ `candidate_access_logs`; vượt ngưỡng `30` lượt -> `429 JOB_429_RATE_LIMIT`.
   - **Lớp 4 — Hạn mức B2B theo tháng UTC:** gọi `ExternalServiceGateway.getRecruiterQuota` lấy `maxCandidateDiscoveryViews`, so sánh với `COUNT(DISTINCT candidate_id)` từ đầu tháng UTC; ứng viên đã xem trong tháng không bị trừ thêm quota, ứng viên mới được cắt sát hạn mức còn lại để không bao giờ vượt quota trong 1 lần gọi.
   - **Nhật ký kiểm toán:** ghi `VIEW_SUMMARY` / `VIEW_CV` kèm địa chỉ IP chuẩn hóa (ưu tiên IP đầu tiên trong `X-Forwarded-For`, giới hạn 45 ký tự IPv6).
3. **Tầng Controller:**
   - `RecruiterDiscoveryController` (`@PreAuthorize("hasRole('RECRUITER')")`): `GET /api/recruiter/discovery`, `GET /api/recruiter/discovery/candidates/{candidateId}/cv/{cvId}`.
   - `AdminAccessLogController` (`@PreAuthorize("hasRole('ADMIN')")`): `GET /api/admin/access-logs`.

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"`:

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `CandidateDiscoveryServiceImplTest` | 5 | PASS | Chặn công ty chưa `VERIFIED` (`403`), chặn công ty chưa có tin `PUBLISHED` (`403`), chặn vượt tốc độ chống crawl (`429`), chặn hết quota B2B (`403`), tìm kiếm thành công tái sử dụng ứng viên đã xem và lưu audit log kèm IP. |
| `DiscoveryWebMvcTest` | 2 | PASS | Phân quyền chặt `RECRUITER` cho `/api/recruiter/discovery` và `ADMIN` cho `/api/admin/access-logs`. |
| Toàn bộ test hiện có (B1–B11) | **74** | **74/74 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với các mục đã ghi nhận tại `docs/THAY_DOI_SO_VOI_TAI_LIEU.md` (Mục 04 & Mục 07).
- Đã cập nhật hợp đồng API tại `docs/API_CONTRACT.md` (Mục 2.7).
