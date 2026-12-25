# Job Management V2 – Kiến trúc & Đặc tả kỹ thuật

**Module:** Quản lý tin tuyển dụng (Employer + phần kiểm duyệt Admin)  
**Trạng thái:** DONE (Backend compile & unit test PASS, Frontend test/lint/build PASS; E2E & MySQL live migration NOT TESTED)

## 1. Phạm vi và nguyên tắc bảo vệ
- Chỉ phát triển trong `job-recruitment-service` (nhóm `job`) và frontend `/recruiter/jobs/**`, `/admin/jobs`, `components/recruiter-job-form.jsx`, `lib/job-quality.js`, `lib/job-templates.js`.
- Không chỉnh sửa giao diện/luồng tìm kiếm & ứng tuyển của Candidate, không sửa `PublicJobController`, không chỉnh sửa model/inference của `ai-service`, không làm ảnh hưởng Employer Dashboard V2.

## 2. Quy tắc nghiệp vụ cốt lõi V2

### 2.1. Kiểm soát chỉnh sửa tin đã duyệt (`PUBLISHED`)
- **Quyết định nghiệp vụ:** Khi Nhà tuyển dụng sửa nội dung quan trọng trên tin `PUBLISHED` (tiêu đề, ngành nghề, số lượng, mức lương/khung lương/thỏa thuận, địa điểm, mô tả, yêu cầu, quyền lợi, nguồn kiểm chứng, kỹ năng, cấp bậc, hình thức, học vấn, kinh nghiệm), hệ thống:
  1. Giữ nguyên `jobId` và toàn bộ hồ sơ ứng tuyển/lịch sử hiện có.
  2. Tăng `version` (+1) khi có thay đổi ảnh hưởng Matching.
  3. Tự động chuyển trạng thái `PUBLISHED -> PENDING_REVIEW` để Quản trị viên kiểm duyệt lại.
  4. Ghi sự kiện `JOB_UPDATED` vào `job_audit_logs`.
- **Chống ghi đè phiên cũ:** `UpsertJobRequest` hỗ trợ `expectedVersion` (cùng `@Version lock_version` trên entity `Job`). Nếu phiên bản không khớp → trả `409 CONFLICT`.

### 2.2. Kiểm tra hạn mức gói dịch vụ
- **Hạn mức hiện tại:** Gói miễn phí / hết hạn = 3 tin hoạt động đồng thời; gói trả phí còn hạn (`activePaidPlan == true && (endDate == null || endDate > now)`) = 20 tin hoạt động đồng thời.
- **Định nghĩa tin chiếm hạn mức:** `PENDING_REVIEW` hoặc (`PUBLISHED` và chưa hết hạn `expiresAt IS NULL OR expiresAt > now`). Tin `DRAFT`, `CLOSED`, `HIDDEN` và tin `PUBLISHED` đã hết hạn **không** chiếm hạn mức.
- **Điểm kiểm tra:** `submitJobForReview`, `reopenJob`, và `extendJob` khi gia hạn tin `PUBLISHED` đã hết hạn.
- **Chống race condition:** Dùng `PESSIMISTIC_WRITE` trên bản ghi `Company` (`CompanyRepository.findForQuotaLockByOwnerUserId`) trong cùng `@Transactional`.
- **An toàn khi Subscription Service lỗi/timeout:** Trả `503 UPSTREAM_SERVICE_UNAVAILABLE`, tuyệt đối không tự cấp hạn mức trả phí và không báo sai hết hạn mức.

### 2.3. Phân biệt tin bị từ chối và tin bị ẩn
- Giữ nguyên enum `JobStatus` (không phá Candidate).
- Lưu thêm metadata trên `jobs`: `moderation_action` (`APPROVED`, `REJECTED`, `HIDDEN`), `moderated_at`, `moderated_by`, `published_at`.
- `PENDING_REVIEW -> HIDDEN` ghi `moderation_action = REJECTED` và audit `JOB_REJECTED`.
- `PUBLISHED -> HIDDEN` ghi `moderation_action = HIDDEN` và audit `JOB_HIDDEN`.
- Khi gửi duyệt lại (`reopenJob`), `rejection_reason` hiện tại được xóa nhưng lý do từ chối lịch sử được bảo toàn vĩnh viễn trong `job_audit_logs`.

## 3. API Contract V2
| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| `POST` | `/api/jobs` | RECRUITER | Tạo bản nháp (`DRAFT`) kèm `industry`, `headcount`, `salaryTiers`, `skills` |
| `PUT` | `/api/jobs/{id}` | RECRUITER | Cập nhật tin (hỗ trợ `expectedVersion`, tự chuyển `PENDING_REVIEW` nếu sửa tin `PUBLISHED`) |
| `POST` | `/api/jobs/{id}/duplicate` | RECRUITER | Sao chép tin + kỹ năng + khung lương thành bản nháp mới (`DRAFT`, `v1`, không mang ứng viên) |
| `PATCH` | `/api/jobs/{id}/submit` | RECRUITER | Gửi duyệt `DRAFT -> PENDING_REVIEW` (kiểm tra hạn & hạn mức có khóa) |
| `PATCH` | `/api/jobs/{id}/reopen` | RECRUITER | Mở lại/gửi duyệt lại `CLOSED/HIDDEN -> PENDING_REVIEW` (nhận `ExtendJobRequest` tùy chọn) |
| `PATCH` | `/api/jobs/{id}/extend` | RECRUITER | Gia hạn `expiresAt` tương lai (kiểm tra hạn mức nếu tin đang hết hạn) |
| `PATCH` | `/api/jobs/{id}/close` | RECRUITER | Đóng tin `PUBLISHED -> CLOSED` |
| `PATCH` | `/api/recruiter/jobs/bulk-close` | RECRUITER | Đóng hàng loạt tối đa 50 tin, kiểm tra quyền & trạng thái từng tin |
| `GET` | `/api/recruiter/jobs/{id}/detail` | RECRUITER | Job Detail Workspace: `job`, `applicationStats` (không gộp `OFFERED` thành `HIRED`), `auditLogs`, `expired` |
| `GET` | `/api/recruiter/jobs` | RECRUITER | Danh sách phân trang backend (`status`, `expired`, `keyword`, `sort`, `page`, `size`) |
| `PATCH` | `/api/admin/jobs/{id}/moderation` | ADMIN | Duyệt (`PUBLISHED`) hoặc từ chối/ẩn (`HIDDEN` + `rejectionReason`) |

## 4. Database Migrations
- `V6__add_job_lifecycle_fields.sql`: thêm `industry`, `headcount`, `rejection_reason` vào `jobs`.
- `V8__add_job_audit_and_moderation_meta.sql`: thêm `published_at`, `moderation_action`, `moderated_at`, `moderated_by`, `lock_version` vào `jobs` và tạo bảng `job_audit_logs` (index `(job_id, created_at)`).
