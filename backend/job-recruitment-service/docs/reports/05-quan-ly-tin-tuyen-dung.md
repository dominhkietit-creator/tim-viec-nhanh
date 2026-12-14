# [05] Quản lý Tin tuyển dụng (Jobs CRUD, Kỹ năng, Vòng đời & Version) — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-14
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-05, Mục 4.3 (Sơ đồ trạng thái `jobs`), Mục 6.1 STT 9 (`POST /api/jobs`), Mục 6.3.2 (Cache Invalidation bằng Version Snapshot).

## 1. Mục tiêu
Xây dựng trọn vẹn nghiệp vụ tạo/cập nhật tin tuyển dụng kèm danh sách kỹ năng (`job_skills`), tự sinh đường dẫn SEO `<slug>-<id>`, kiểm soát vòng đời trạng thái (`DRAFT -> PENDING_REVIEW -> PUBLISHED -> CLOSED / HIDDEN`), tự tăng `version` khi sửa nội dung ảnh hưởng Matching, và luồng kiểm duyệt của Admin.

## 2. File đã tạo / sửa
- [JobSkillItemRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/dto/request/JobSkillItemRequest.java), [UpsertJobRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/dto/request/UpsertJobRequest.java), [AdminModerateJobRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/dto/request/AdminModerateJobRequest.java)
- [JobSkillResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/dto/response/JobSkillResponse.java), [JobResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/dto/response/JobResponse.java)
- [JobMapper.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/mapper/JobMapper.java)
- [JobService.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/service/JobService.java) & [JobServiceImpl.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/service/impl/JobServiceImpl.java)
- [RecruiterJobController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/controller/RecruiterJobController.java) & [AdminJobController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/controller/AdminJobController.java)
- [JobServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/job/JobServiceImplTest.java) & [JobControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/job/JobControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/API_CONTRACT.md).

## 3. API
- `POST /api/jobs`, `PUT /api/jobs/{id}`, `PATCH /api/jobs/{id}/submit`, `PATCH /api/jobs/{id}/close`, `GET /api/recruiter/jobs` (`RECRUITER`).
- `GET /api/admin/jobs`, `PATCH /api/admin/jobs/{id}/moderation` (`ADMIN`).

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Chống IDOR:** Mọi thao tác sửa, gửi duyệt, đóng tin đều kiểm tra `job.postedBy == currentUser.userId()`.
- **Cache Invalidation (Mục 6.3.2):** `updateJob` kiểm tra thay đổi các trường ảnh hưởng Matching (tiêu đề, mô tả, yêu cầu, cấp bậc, hình thức, địa điểm, lương, học vấn, kinh nghiệm, `job_skills`) và tự động tăng `version (+1)`.
- **Vòng đời nghiêm ngặt (Mục 4.3):** Mọi chuyển đổi trạng thái đều đi qua `Job.transitionTo(...)`; chặn sửa tin đã `CLOSED` hoặc `HIDDEN`.
- **Validate nghiệp vụ:** `salaryMin <= salaryMax`, `expiresAt` phải ở tương lai, loại trùng `skillId`, xác minh mọi `skillId` tồn tại trong `skills`.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test -Dtest=!JobSchemaAndRepositoryMysqlTest`
- **Kết quả:** **35/35 PASS** (+7 test mới: 5 `JobServiceImplTest` + 2 `JobControllerWebMvcTest`).

## 6. Việc tiếp theo
Bước **B6**: Bộ máy **Chỉ báo rủi ro minh bạch (FR-05)** dạng danh sách Rule độc lập, tự tính `risk_level` & `risk_signals` khi tạo/sửa JD và khi công ty đổi trạng thái xác minh.
