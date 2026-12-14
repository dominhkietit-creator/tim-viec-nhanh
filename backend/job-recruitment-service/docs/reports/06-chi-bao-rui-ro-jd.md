# [06] Bộ máy Chỉ báo Rủi ro Minh bạch cho Tin tuyển dụng (FR-05) — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-14
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-05 (Chỉ báo rủi ro `LOW` / `NEEDS_VERIFICATION` / `HIGH_CAUTION` kèm `risk_signals`, không kết luận lừa đảo), Thuyết minh Mục 3.5 (Transparency & Risk Analysis), Mục 05 của `THAY_DOI_SO_VOI_TAI_LIEU.md`.

## 1. Mục tiêu
Xây dựng bộ máy đánh giá chỉ báo rủi ro theo kiến trúc **Rule-based độc lập** (`JobRiskEvaluator` + 7 Spring Bean `JobRiskRule` dễ mở rộng), tự động tính `risk_level` & `risk_signals` mỗi khi tạo/sửa JD và tự động tính lại cho toàn bộ tin của công ty khi Admin duyệt/từ chối xác minh hoặc công ty thay đổi thông tin pháp nhân.

## 2. File đã tạo / sửa
- [JobRiskContext.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/risk/JobRiskContext.java), [RiskFinding.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/risk/RiskFinding.java), [JobRiskAssessment.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/risk/JobRiskAssessment.java), [JobRiskRule.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/risk/JobRiskRule.java), [JobRiskEvaluator.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/risk/JobRiskEvaluator.java)
- **7 Quy tắc độc lập (`job/risk/rules/`):**
  1. `UnverifiedCompanyRiskRule` (+2 điểm)
  2. `MissingTaxCodeRiskRule` (+1 điểm)
  3. `MissingVerificationLinkRiskRule` (+1 điểm)
  4. `FeeRequestKeywordRiskRule` (+4 điểm)
  5. `PersonalEmailContactRiskRule` (+1 điểm)
  6. `UnusualInternSalaryRiskRule` (+1 điểm)
  7. `MultipleOpenReportsRiskRule` (+2 điểm)
- Tích hợp vào [JobServiceImpl.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/job/service/impl/JobServiceImpl.java) và [CompanyServiceImpl.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/service/impl/CompanyServiceImpl.java).
- Tests: [JobRiskEvaluatorTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/job/JobRiskEvaluatorTest.java) (+ cập nhật `JobServiceImplTest`, `CompanyServiceImplTest`).

## 3. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Minh bạch, không quy kết:** Mọi thông điệp trong `risk_signals` đều diễn đạt trung tính (*"cần kiểm chứng"*, *"thận trọng"*), tuyệt đối không chứa từ *"lừa đảo"* đúng yêu cầu pháp lý FR-05.
- **Tự động đồng bộ:** Khi Admin duyệt `VERIFIED` cho công ty, `recalculateForCompany` lập tức cập nhật lại `risk_level` của các JD thuộc công ty đó.
- **Dễ nâng cấp (Open-Closed):** Muốn thêm rule mới chỉ cần tạo thêm 1 class `@Component implements JobRiskRule`, Spring tự động tiêm vào `JobRiskEvaluator`.

## 4. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test -Dtest=!JobSchemaAndRepositoryMysqlTest`
- **Kết quả:** **40/40 PASS** (+5 test mới trong `JobRiskEvaluatorTest` kiểm tra cả 3 ngưỡng `LOW` / `NEEDS_VERIFICATION` / `HIGH_CAUTION`, xác minh không chứa từ "lừa đảo" và kiểm thử `recalculateForCompany`).

## 5. Việc tiếp theo
Bước **B7**: Tìm kiếm & lọc tin tuyển dụng công khai (`GET /api/jobs` hỗ trợ FULLTEXT + lọc dự phòng từ khóa ngắn + lọc đa tiêu chí level/workType/location/riskLevel/lương/skill + phân trang, `GET /api/jobs/{slug}`) và API nội bộ `GET /internal/jobs/published-summary` cho `ai-service`.
