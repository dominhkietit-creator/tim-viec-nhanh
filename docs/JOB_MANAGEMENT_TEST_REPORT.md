# Job Management V2 – Test Report

## Trạng thái tổng hợp
- Backend compile (`mvnw.cmd` Java 21 / release 17): **DONE**
- Backend unit & WebMvc test (`job-recruitment-service`): **DONE** (132/132 PASS, 0 Fail, 0 Skip)
- Frontend unit test (`npm test`): **DONE** (40/40 PASS, 0 Fail)
- Frontend lint (các file Job Management V2): **DONE** (0 lỗi, 0 cảnh báo)
- Frontend production build (`npm run build`): **DONE** (56/56 routes)
- MySQL Flyway migration thực tế (`JobSchemaAndRepositoryMysqlTest`): **NOT TESTED** (chưa bật MySQL/Docker cục bộ)
- E2E trình duyệt & chụp ảnh responsive (375px–1920px): **NOT TESTED** (chưa chạy stack Docker + backend live)

## 1. Kết quả Backend (`job-recruitment-service`)
Lệnh đã chạy:
```powershell
cd d:\tim-viec-nhanh\backend\job-recruitment-service
.\mvnw.cmd "-Dtest=*,!JobSchemaAndRepositoryMysqlTest" test
```
Kết quả: **Tests run: 132, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS**.

Các test case mới trong `JobManagementV2Test`:
- Chỉnh sửa nội dung quan trọng trên tin `PUBLISHED` → tự chuyển `PENDING_REVIEW`, tăng `version`, giữ `jobId`, ghi audit log.
- Chặn ghi đè phiên cũ (`expectedVersion` không khớp → `409 CONFLICT`).
- Sao chép tin (`duplicateJob`) giữ đủ kỹ năng và khung lương, tạo `DRAFT` `v1`.
- Kiểm tra hạn mức gói (còn hạn mức PASS, hết hạn mức → `403 JOB_POSTING_QUOTA_EXCEEDED`).
- Subscription Service timeout → trả `503 UPSTREAM_SERVICE_UNAVAILABLE` an toàn.
- Gửi duyệt đồng thời (2 thread cùng tranh 1 suất cuối bằng `ExecutorService` + `CountDownLatch`) → chỉ 1 request thành công.
- Admin từ chối (`PENDING_REVIEW -> HIDDEN`) lưu `moderationAction=REJECTED` & audit `JOB_REJECTED`; gửi duyệt lại xóa `rejectionReason` hiện tại nhưng bảo toàn lịch sử.
- Gia hạn ngày quá khứ (`400 VALIDATION_ERROR`) và chống IDOR (`403 FORBIDDEN`).
- Job Detail Workspace trả `applicationStats` chuẩn (không tính `OFFERED` là `HIRED`), trả `auditLogs` và chặn IDOR.
- Đóng tin hàng loạt kiểm tra quyền & trạng thái từng tin.
- Phân trang, sắp xếp và lọc tin hết hạn ở backend.

## 2. Kết quả Frontend
Lệnh đã chạy:
```powershell
cd d:\tim-viec-nhanh\frontend
npx eslint app/recruiter/jobs/page-client.jsx app/recruiter/jobs/detail/page-client.jsx app/recruiter/jobs/edit/page-client.jsx components/recruiter-job-form.jsx lib/job-quality.js lib/job-templates.js lib/store.js lib/apiClient.js
npm test
npm run build
```
- `eslint` trên 8 file thuộc nhiệm vụ: **0 errors, 0 warnings**.
- `npm test`: **40/40 PASS** (gồm 5 test mới trong `tests/job-management-v2.test.mjs`: Job Quality Assistant 10 tiêu chí, CSV formula injection neutralization, 8 mẫu tin soạn sẵn không bịa lương, `loadRecruiterJobsPage`, `loadRecruiterJobDetail` & `bulkCloseJobs`).
- `npm run build`: **PASS** (Next.js 16.5.0 Turbopack, 56/56 routes bao gồm `/recruiter/jobs/detail`, `/recruiter/jobs/edit`, `/recruiter/jobs/new`, `/recruiter/jobs`).

## 3. Ghi nhận lỗi ngoài phạm vi
- Khi chạy `npm run lint` toàn dự án, file `frontend/app/recruiter/company/page-client.jsx` (thuộc Agent hồ sơ doanh nghiệp) còn 1 lỗi `react-hooks/set-state-in-effect` tại dòng 45. Đã giữ nguyên không can thiệp theo quy định phạm vi.
