# [04] Hồ sơ Doanh nghiệp & Xác minh Pháp nhân — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-14
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** Bảng 07 (`companies`), FR-06 (xác minh doanh nghiệp trước Candidate Discovery), Mục 2.1 (A3 NTD & A4 Admin), Mục 2.4 (Ma trận RBAC).

## 1. Mục tiêu
Hoàn thiện luồng Nhà tuyển dụng khai báo/cập nhật hồ sơ doanh nghiệp, nộp yêu cầu xác minh pháp nhân (`UNVERIFIED/REJECTED -> PENDING`), và luồng Quản trị viên duyệt xác minh (`VERIFIED` + `verified_at` hoặc `REJECTED`).

## 2. File đã tạo / sửa
- [CompanyResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/dto/response/CompanyResponse.java), [UpsertCompanyRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/dto/request/UpsertCompanyRequest.java), [VerifyCompanyRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/dto/request/VerifyCompanyRequest.java)
- [CompanyMapper.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/mapper/CompanyMapper.java)
- [CompanyService.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/service/CompanyService.java) & [CompanyServiceImpl.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/service/impl/CompanyServiceImpl.java)
- [CompanyController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/controller/CompanyController.java) & [AdminCompanyController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/company/controller/AdminCompanyController.java)
- [CompanyServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/company/CompanyServiceImplTest.java) & [CompanyControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/company/CompanyControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/API_CONTRACT.md).

## 3. API
- `POST /api/companies` (`RECRUITER`) — Khai báo doanh nghiệp mới (`201 Created`).
- `GET /api/companies/me`, `PUT /api/companies/me` (`RECRUITER`) — Xem/sửa doanh nghiệp của chính mình.
- `POST /api/companies/me/verification` (`RECRUITER`) — Gửi yêu cầu xác minh pháp nhân.
- `GET /api/admin/companies?status=PENDING&page=0&size=20` (`ADMIN`) — Danh sách doanh nghiệp phân trang.
- `PATCH /api/admin/companies/{id}/verification` (`ADMIN`) — Duyệt `VERIFIED` hoặc `REJECTED`.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Chống IDOR:** Toàn bộ API `/api/companies/me/**` đọc `ownerUserId` trực tiếp từ `SecurityUtils.requireCurrentUser()`.
- **Chống mạo danh pháp nhân:** Nếu doanh nghiệp đã `VERIFIED` nhưng sửa đổi `name` hoặc `taxCode`, hệ thống tự động hạ về `PENDING` và xóa `verifiedAt` để Admin xác minh lại.
- **Điều kiện nộp xác minh:** Bắt buộc có đủ `taxCode` và `address`; chỉ nộp từ trạng thái `UNVERIFIED` hoặc `REJECTED`.
- **Ràng buộc dữ liệu:** Chống trùng `taxCode` (`409 JOB_409`), validate định dạng MST (10–20 ký tự số/gạch ngang) và URL (`http://` hoặc `https://`).

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test -Dtest=!JobSchemaAndRepositoryMysqlTest`
- **Kết quả:** **28/28 PASS** (+8 test mới: 5 `CompanyServiceImplTest` + 3 `CompanyControllerWebMvcTest`).

## 6. Khác biệt so với tài liệu
Không phát sinh thay đổi ngoài các điểm đã ghi tại [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md). *(Ở bước B6 sẽ gắn thêm cơ chế tự tính lại `risk_level` cho các JD của công ty khi Admin duyệt xác minh.)*

## 7. Việc tiếp theo
Bước **B5**: Module `jobs` — CRUD tin tuyển dụng kèm danh sách kỹ năng (`job_skills`), vòng đời trạng thái (`DRAFT -> PENDING_REVIEW -> PUBLISHED -> CLOSED/HIDDEN`), tự sinh slug SEO và tự động tăng `version` khi sửa nội dung ảnh hưởng Matching.
