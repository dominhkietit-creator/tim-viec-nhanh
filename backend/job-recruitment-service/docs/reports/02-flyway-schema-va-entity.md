# [02] Flyway Schema (8 bảng), Seed Skills & Tầng Entity/Repository — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-11
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** Chương 5 Mục 5.3 (Tài liệu v2.0), Bảng 03, 07–10, 17–19 & Mục 4.2 (Tài liệu CSDL v1.0), Sơ đồ trạng thái Mục 4.3 (`jobs`, `applications`, `job_invitations`).

## 1. Mục tiêu
Khởi tạo đầy đủ 8 bảng của `tvn_job_db` kèm FULLTEXT index (`ft_jobs_search`), các khóa `UNIQUE` chống nộp trùng/mời trùng và seed 7 kỹ năng mẫu bằng Flyway; xây dựng toàn bộ 12 Enum (kèm 3 máy trạng thái tập trung), 8 JPA Entity và 8 Spring Data JPA Repository.

## 2. File đã tạo
- **Flyway SQL:**
  - [V1__init_schema.sql](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/resources/db/migration/V1__init_schema.sql) — 8 bảng (`skills`, `companies`, `jobs`, `job_skills`, `job_reports`, `applications`, `job_invitations`, `candidate_access_logs`), InnoDB `utf8mb4_unicode_ci`, FULLTEXT index, composite search index `idx_jobs_search`, audit index `idx_access_audit`.
  - [V2__seed_skills.sql](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/resources/db/migration/V2__seed_skills.sql) — 7 kỹ năng mẫu kèm mảng JSON `aliases`.
- **Enums & Máy trạng thái (12 file):** `SkillCategory`, `VerificationStatus`, `JobLevel`, `WorkType`, `EducationLevel`, `RiskLevel`, `JobStatus` (state machine), `ReportReasonCode`, `ReportStatus`, `ApplicationStatus` (state machine), `InvitationStatus` (state machine), `AccessActionType`.
- **Entities (8 file):** [Skill.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/entity/Skill.java), [Company.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/entity/Company.java), [Job.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/entity/Job.java), [JobSkill.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/entity/JobSkill.java), [JobReport.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/report/entity/JobReport.java), [Application.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/application/entity/Application.java), [JobInvitation.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/invitation/entity/JobInvitation.java), [CandidateAccessLog.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/discovery/entity/CandidateAccessLog.java).
- **Repositories (8 file):** `SkillRepository`, `CompanyRepository`, `JobRepository` (có `JpaSpecificationExecutor` & truy vấn FULLTEXT), `JobSkillRepository`, `JobReportRepository`, `ApplicationRepository`, `JobInvitationRepository`, `CandidateAccessLogRepository`.
- **Tests:** [DomainStateMachinesTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/common/DomainStateMachinesTest.java) & [JobSchemaAndRepositoryMysqlTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/persistence/JobSchemaAndRepositoryMysqlTest.java).

## 3. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Database-per-Service:** FK chỉ tồn tại giữa các bảng nội bộ `tvn_job_db`; các cột tham chiếu service khác (`owner_user_id`, `posted_by`, `candidate_id`, `cv_id`, `recruiter_id`, `reporter_user_id`) chỉ lưu `BIGINT UNSIGNED` + Index.
- **3 Máy trạng thái tập trung (Mục 4.3):** `Job.transitionTo(...)`, `Application.transitionTo(...)`, `JobInvitation.transitionTo(...)` (tự ghi `contactSharedAt` khi `ACCEPTED`).
- **Hỗ trợ Cache Matching (Mục 6.3.2):** `Job.incrementVersion()` tăng `version` để `ai-service` phát hiện JD thay đổi.
- **Chống nộp trùng & mời trùng (FR-06):** Ràng buộc `UNIQUE(job_id, candidate_id)` ở cả `applications` và `job_invitations`.

## 4. Kiểm thử
- **Unit & WebMvc (`.\mvnw.cmd test -Dtest=!JobSchemaAndRepositoryMysqlTest`):** **12/12 PASS** (0 Failures, 0 Errors):
  - `CommonUtilsUnitTest`: 3 PASS
  - `DomainStateMachinesTest`: 3 PASS (`JobStatus`, `ApplicationStatus`, `InvitationStatus`)
  - `SecurityAndExceptionWebMvcTest`: 6 PASS
- **Kiểm thử MySQL thật (`JobSchemaAndRepositoryMysqlTest` — 3 test):** Đã viết và biên dịch thành công, **chưa chạy được do MySQL (Laragon) đang tắt trên cổng 3306**. Sẽ chạy xác minh `ddl-auto=validate` ngay khi bật Laragon MySQL.

## 5. Khác biệt so với tài liệu
Toàn bộ đã được ghi chi tiết trong [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 6. Việc tiếp theo
Bước **B3**: Module `skills` — API công khai tìm/gợi ý kỹ năng theo tên & alias (`GET /api/skills`), Admin CRUD từ điển kỹ năng (`/api/admin/skills/**`) và Internal API cho `cv-service` (`GET /internal/skills`).
