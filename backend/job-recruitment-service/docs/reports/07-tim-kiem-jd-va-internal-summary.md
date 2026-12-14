# Báo cáo Bước B7: Tìm kiếm JD công khai & Internal Published Summary (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Public Search & Detail API cho ứng viên/khách (`GET /api/jobs`, `GET /api/jobs/{slug}`) và Internal API cung cấp danh sách tin đang mở cho `ai-service` (`GET /internal/jobs/published-summary`).

## 1. Các thành phần đã triển khai

1. **DTO tìm kiếm & Snapshot AI:**
   - `job/dto/request/JobSearchCriteria.java`: đóng gói toàn bộ bộ lọc (`keyword`, `level`, `workType`, `location`, `riskLevel`, `salaryMin`, `skillId`, `sortBy`, `page`, `size`).
   - `job/dto/response/JobSnapshotDTO.java`: cấu trúc rút gọn gửi cho `ai-service`, tách sẵn `requiredSkillIds` và `preferredSkillIds` cùng `version`, `level`, `workType`, `location`, `minEducation`, `minExpMonths`, `riskLevel` phục vụ đối sánh 5 tiêu chí & kiểm tra Cache Version Snapshot.
2. **Tầng Service (`JobQueryService` / `JobQueryServiceImpl`):**
   - `searchPublishedJobs(JobSearchCriteria)`:
     - Luôn ép điều kiện `status = PUBLISHED` và `(expiresAt IS NULL OR expiresAt > NOW())`.
     - Khi `keyword` có độ dài `>= 3` ký tự: dùng MySQL FULLTEXT (`MATCH(title, description, requirements) AGAINST (... IN BOOLEAN MODE)` thông qua native query trên `ft_jobs_search`), đồng thời làm sạch ký tự điều khiển boolean để chống lỗi cú pháp/injection.
     - Khi `keyword` ngắn (`< 3` ký tự, ví dụ `"Go"`, `"IT"`, `"C#"`): tự động fallback sang `LIKE` tham số hóa (tránh giới hạn `innodb_ft_min_token_size = 3` của MySQL).
     - Kết hợp lọc đa tiêu chí bằng JPA Criteria / Specification (`level`, `workType`, `location`, `riskLevel`, `salaryMin`, `skillId`).
     - Whitelist sắp xếp an toàn: `latest` (mặc định `createdAt DESC`), `salary_desc`, `salary_asc`; chặn kích thước trang tối đa 50.
   - `getPublishedJobBySlug(String slug)`: chỉ trả tin đang `PUBLISHED` & chưa hết hạn; tin `DRAFT`/`PENDING_REVIEW`/`CLOSED`/`HIDDEN` hoặc quá hạn trả `404 JOB_404`.
   - `getPublishedSnapshotsForAi()`: tải các tin `PUBLISHED` còn hạn cùng danh sách kỹ năng, tách rõ kỹ năng bắt buộc (`isRequired = true`) và kỹ năng ưu tiên (`isRequired = false`).
3. **Tầng Controller:**
   - `job/controller/PublicJobController.java`: `GET /api/jobs` và `GET /api/jobs/{slug}` (Public).
   - `internal/controller/InternalJobController.java`: `GET /internal/jobs/published-summary` (bắt buộc header `X-Internal-Token`).

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"` (MySQL local đang tắt, các test tích hợp MySQL sẽ được chạy gộp ở bước kiểm thử tổng thể):

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `JobQueryServiceImplTest` | 3 | PASS | Tìm kiếm theo bộ lọc & fallback keyword ngắn, ẩn tin không `PUBLISHED` theo slug, tách `requiredSkillIds`/`preferredSkillIds` trong `JobSnapshotDTO`. |
| `PublicAndInternalJobWebMvcTest` | 2 | PASS | `GET /api/jobs` công khai không cần auth; `GET /internal/jobs/published-summary` chặn `401` khi thiếu/sai `X-Internal-Token` và trả `200` khi đúng token. |
| Toàn bộ test hiện có (B1–B7) | **45** | **45/45 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với những điểm đã chốt và ghi nhận trong `docs/THAY_DOI_SO_VOI_TAI_LIEU.md`.
- Đã cập nhật hợp đồng API tại `docs/API_CONTRACT.md` (Mục 2.4 và Mục 3).
