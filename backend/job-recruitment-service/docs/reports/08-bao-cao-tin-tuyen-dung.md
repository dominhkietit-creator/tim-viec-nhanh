# Báo cáo Bước B8: Báo cáo tin tuyển dụng đáng ngờ & Admin hậu kiểm (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Module `report` cho phép Ứng viên báo cáo tin đáng ngờ (`POST /api/jobs/{id}/reports`) và Admin xem/xử lý báo cáo (`GET /api/admin/reports`, `PATCH /api/admin/reports/{id}`), tích hợp trực tiếp với `JobRiskEvaluator` (FR-05).

## 1. Các thành phần đã triển khai

1. **Máy trạng thái xử lý báo cáo (`ReportStatus`):**
   - `OPEN -> REVIEWED | RESOLVED | DISMISSED`
   - `REVIEWED -> RESOLVED | DISMISSED`
   - `RESOLVED`, `DISMISSED`: trạng thái kết thúc, chặn chuyển tiếp trái quy tắc (`409 JOB_409_STATE`).
2. **DTO & Repository:**
   - `CreateJobReportRequest`, `ResolveJobReportRequest` (có cờ tùy chọn `hideJob`), `JobReportResponse`.
   - Bổ sung `@EntityGraph(attributePaths = {"job", "job.company"}) findWithJobAndCompanyById(Long id)` trên `JobReportRepository` để tải đầy đủ ngữ cảnh tính rủi ro trong 1 truy vấn.
3. **Tầng Service (`JobReportService` / `JobReportServiceImpl`):**
   - `createReport(...)`: chỉ cho phép báo cáo tin đang `PUBLISHED` (tin khác trả `404` để tránh lộ tồn tại tin nháp/ẩn); chống spam mỗi ứng viên chỉ có tối đa 1 báo cáo `OPEN`/tin (`409 JOB_409_DUPLICATE_REPORT`); gọi `saveAndFlush` rồi kích hoạt `jobRiskEvaluator.applyRiskAssessment(job)` và lưu lại `Job`.
   - `listReportsForAdmin(...)`: lọc theo `ReportStatus` (tùy chọn), phân trang tối đa 50 bản ghi/trang.
   - `resolveReport(...)`: kiểm tra chuyển trạng thái hợp lệ, cập nhật và `saveAndFlush`, nếu `hideJob = true` tự động chuyển tin sang `HIDDEN` qua `job.transitionTo(JobStatus.HIDDEN)`, sau đó tính lại chỉ báo rủi ro cho tin.
4. **Tầng Controller:**
   - `JobReportController`: `POST /api/jobs/{id}/reports` (`@PreAuthorize("hasRole('CANDIDATE')")`, trả `201 Created`).
   - `AdminJobReportController`: `GET /api/admin/reports`, `PATCH /api/admin/reports/{id}` (`@PreAuthorize("hasRole('ADMIN')")`).

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"`:

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `JobReportServiceImplTest` | 5 | PASS | Tạo báo cáo thành công + tính lại rủi ro, chặn báo cáo trùng `OPEN` (`409`), chặn báo cáo tin `DRAFT` (`404`), Admin xử lý + `hideJob=true` (`HIDDEN`), chặn chuyển từ `RESOLVED` (`409`). |
| `JobReportWebMvcTest` | 3 | PASS | `CANDIDATE` gửi báo cáo `201`, `RECRUITER` bị chặn `403`, `/api/admin/reports/**` ép quyền `ADMIN`. |
| Toàn bộ test hiện có (B1–B8) | **53** | **53/53 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với những điểm đã ghi nhận trong `docs/THAY_DOI_SO_VOI_TAI_LIEU.md`.
- Đã cập nhật hợp đồng API tại `docs/API_CONTRACT.md` (Mục 2.5).
