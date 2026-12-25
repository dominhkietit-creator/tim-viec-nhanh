# Bảng chuyển trạng thái vòng đời tin tuyển dụng (Job Lifecycle State Machine)

Tất cả quy tắc chuyển trạng thái được tập trung tại `JobStatus.java` và `JobServiceImpl.java`. Không chấp nhận chuyển trạng thái tùy ý qua payload.

| Trạng thái hiện tại | Thao tác | Trạng thái sau | Vai trò | Điều kiện nghiệp vụ | Mã lỗi nếu không hợp lệ |
|---|---|---|---|---|---|
| *(Mới)* | Tạo tin (`POST /api/jobs`) | `DRAFT` | RECRUITER | Đã có hồ sơ doanh nghiệp; `salaryMin <= salaryMax`; `headcount 1..1000`; `expiresAt` tương lai (nếu có) | `JOB_404_COMPANY` / `JOB_400_VALIDATION` |
| `DRAFT` | Chỉnh sửa (`PUT /api/jobs/{id}`) | `DRAFT` | RECRUITER | Thuộc doanh nghiệp; `expectedVersion` khớp (nếu gửi) | `JOB_403` / `JOB_409` / `JOB_400_VALIDATION` |
| `DRAFT` | Gửi kiểm duyệt (`PATCH /api/jobs/{id}/submit`) | `PENDING_REVIEW` | RECRUITER | Thuộc doanh nghiệp; chưa quá hạn `expiresAt`; còn hạn mức gói (khóa `Company`) | `JOB_403` / `JOB_400_VALIDATION` / `JOB_403_POSTING_QUOTA` / `JOB_503_UPSTREAM` |
| `PENDING_REVIEW` | Admin phê duyệt (`PATCH /api/admin/jobs/{id}/moderation` = `PUBLISHED`) | `PUBLISHED` | ADMIN | Chưa quá hạn `expiresAt`; ghi `publishedAt`, `moderationAction=APPROVED`, audit `JOB_APPROVED` | `JOB_403` / `JOB_400_VALIDATION` |
| `PENDING_REVIEW` | Admin từ chối (`PATCH /api/admin/jobs/{id}/moderation` = `HIDDEN`) | `HIDDEN` | ADMIN | Lưu `rejectionReason`, `moderationAction=REJECTED`, audit `JOB_REJECTED` | `JOB_403` |
| `PUBLISHED` | Sửa nội dung quan trọng (`PUT /api/jobs/{id}`) | `PENDING_REVIEW` | RECRUITER | Giữ `jobId` và toàn bộ hồ sơ ứng tuyển; tăng `version`; ghi audit `JOB_UPDATED` | `JOB_403` / `JOB_409` / `JOB_400_VALIDATION` |
| `PUBLISHED` | Admin ẩn tin (`PATCH /api/admin/jobs/{id}/moderation` = `HIDDEN`) | `HIDDEN` | ADMIN | Lưu `rejectionReason`, `moderationAction=HIDDEN`, audit `JOB_HIDDEN` | `JOB_403` |
| `PUBLISHED` | Đóng tin (`PATCH /api/jobs/{id}/close` hoặc `bulk-close`) | `CLOSED` | RECRUITER | Thuộc doanh nghiệp; giải phóng hạn mức hoạt động; ghi audit `JOB_CLOSED` | `JOB_403` / `JOB_409_STATE` |
| `DRAFT` / `PENDING_REVIEW` / `PUBLISHED` | Gia hạn (`PATCH /api/jobs/{id}/extend`) | *(Giữ nguyên)* | RECRUITER | `expiresAt` mới ở tương lai; nếu tin `PUBLISHED` đã hết hạn thì kiểm tra hạn mức gói | `JOB_403` / `JOB_400_VALIDATION` / `JOB_403_POSTING_QUOTA` |
| `CLOSED` / `HIDDEN` | Mở lại / Gửi duyệt lại (`PATCH /api/jobs/{id}/reopen`) | `PENDING_REVIEW` | RECRUITER | Thuộc doanh nghiệp; `expiresAt` tương lai; còn hạn mức gói; không cho nhảy thẳng sang `PUBLISHED` | `JOB_403` / `JOB_409_STATE` / `JOB_403_POSTING_QUOTA` |
| *(Bất kỳ trạng thái sở hữu)* | Sao chép (`POST /api/jobs/{id}/duplicate`) | `DRAFT` (tin mới) | RECRUITER | Thuộc doanh nghiệp; sao chép kỹ năng & khung lương; `version=1`; không mang hồ sơ ứng viên | `JOB_403` |

## Các chuyển trạng thái bị cấm tuyệt đối
- `DRAFT -> PUBLISHED` (bỏ qua kiểm duyệt) → `JOB_409_STATE`
- `HIDDEN -> PUBLISHED` trực tiếp bởi Nhà tuyển dụng → `JOB_409_STATE`
- `CLOSED -> PUBLISHED` trực tiếp bởi Nhà tuyển dụng → `JOB_409_STATE`
- Mọi thao tác trên tin của doanh nghiệp khác → `JOB_403`
