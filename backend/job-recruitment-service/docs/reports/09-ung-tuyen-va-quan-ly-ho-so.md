# Báo cáo Bước B9: Ứng tuyển & Quản lý hồ sơ ứng tuyển (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Module `application` (FR-06) cho phép Ứng viên nộp hồ sơ, theo dõi lịch sử, rút đơn và Nhà tuyển dụng xem danh sách hồ sơ, cập nhật tiến độ tuyển dụng theo máy trạng thái Mục 4.3.

## 1. Các thành phần đã triển khai

1. **DTO & Repository:**
   - `ApplyJobRequest` (`@NotNull @Positive cvId`, `@Size(max=5000) coverLetter`), `UpdateApplicationStatusRequest`, `ApplicationResponse`.
   - Bổ sung `@EntityGraph(attributePaths = {"job", "job.company"})` cho `findAllByCandidateIdOrderByAppliedAtDesc` và `findAllByJobIdOrderByAppliedAtDesc` trong `ApplicationRepository` để tránh N+1 query.
2. **Tầng Service (`ApplicationService` / `ApplicationServiceImpl`):**
   - `applyToJob(...)`: chỉ cho phép ứng tuyển tin `PUBLISHED` chưa quá hạn (`expiresAt == null || expiresAt > NOW()`, nếu không trả `422 JOB_422_JOB_CLOSED`); chống nộp trùng 2 lớp (kiểm tra `existsByJobIdAndCandidateId` + bắt `DataIntegrityViolationException` từ `UNIQUE(job_id, candidate_id)` khi có double-click đồng thời -> `409 JOB_409_DUPLICATE_APPLY`).
   - `listMyApplications(...)`: danh sách đơn ứng tuyển của chính ứng viên, phân trang tối đa 50.
   - `withdrawApplication(...)`: kiểm tra sở hữu chống IDOR (`candidateId == currentUserId`), chuyển trạng thái qua `application.transitionTo(WITHDRAWN)` (chỉ cho rút khi `PENDING` hoặc `REVIEWED`).
   - `listJobApplicationsForRecruiter(...)` & `updateApplicationStatusByRecruiter(...)`: kiểm tra sở hữu tin tuyển dụng chống IDOR (`job.postedBy == currentUserId`), chặn Recruiter đặt `WITHDRAWN`, chuyển trạng thái qua máy trạng thái tập trung `Application.transitionTo(...)`.
3. **Tầng Controller:**
   - `CandidateApplicationController` (`@PreAuthorize("hasRole('CANDIDATE')")`): `POST /api/jobs/{id}/apply` (`201 Created`), `GET /api/candidates/me/applications`, `PATCH /api/applications/{id}/withdraw`.
   - `RecruiterApplicationController` (`@PreAuthorize("hasRole('RECRUITER')")`): `GET /api/recruiter/jobs/{id}/applications`, `PATCH /api/applications/{id}/status`.

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"`:

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `ApplicationServiceImplTest` | 9 | PASS | Kiểm tra quyền sở hữu CV và ẩn dữ liệu đơn đã rút. Nộp hồ sơ thành công (`PENDING`), chặn tin hết hạn (`422`), chặn nộp trùng / race condition (`409`), rút đơn chủ sở hữu & chống IDOR (`403`), Recruiter cập nhật trạng thái hợp lệ, chặn đặt `WITHDRAWN` (`409`) & chống IDOR (`403`). |
| `ApplicationWebMvcTest` | 3 | PASS | `CANDIDATE` nộp đơn `201`, validate `cvId <= 0` trả `400`, phân quyền `RECRUITER`/`CANDIDATE` chặt chẽ (`403`). |
| Toàn bộ test hiện có (B1–B9) | **63** | **63/63 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với những điểm đã ghi nhận trong `docs/THAY_DOI_SO_VOI_TAI_LIEU.md`.
- Đã cập nhật hợp đồng API tại `docs/API_CONTRACT.md` (Mục 2.6).

## Kiểm tra khi tích hợp với CV Service

Triển khai phiên bản CV Service có API kiểm tra chủ sở hữu trước khi cập nhật Job Recruitment Service. Hai service cần dùng cùng cấu hình token nội bộ. Dùng tài khoản thử nghiệm và CV mẫu.

1. Ứng viên A gọi `POST /api/jobs/{id}/apply` với CV của B. Mong đợi HTTP 403 và không tạo đơn. CV không tồn tại cho cùng kết quả.
2. A nộp lại bằng CV phụ của A dù chưa bật chia sẻ hồ sơ. Backend gọi `GET /internal/cvs/{cvId}/owned-by/{userId}` với ID người dùng từ phiên đăng nhập. CV Service chỉ trả giá trị boolean trong trường `data`. Khi không xác minh được, hệ thống không lưu đơn.
3. A rút đơn đang ở trạng thái PENDING hoặc REVIEWED bằng `PATCH /api/applications/{id}/withdraw`. Kiểm tra danh sách của nhà tuyển dụng tại `GET /api/recruiter/jobs/{id}/applications`. Đơn WITHDRAWN không trả giá trị CV và thư ứng tuyển. A vẫn thấy dữ liệu của mình trong lịch sử.
4. Khi rút đơn và cập nhật trạng thái đồng thời, cả hai giao dịch dùng `findForUpdateById` với khóa ghi trên đơn. Giao dịch sau phải kiểm tra lại quy tắc chuyển trạng thái theo kết quả của giao dịch trước.

Với profile `dev-stub`, dùng các cặp ID người dùng và CV mẫu 1001/5001, 1002/5002 và 1003/5003. Chạy với CV Service thật để kiểm tra CV phụ.
