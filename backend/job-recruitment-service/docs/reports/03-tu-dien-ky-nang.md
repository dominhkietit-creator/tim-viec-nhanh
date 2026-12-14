# [03] Từ điển Kỹ năng chuẩn hóa (Public, Admin & Internal) — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-14
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** Bảng 06 (`skills`), FR-04 (chuẩn hóa kỹ năng cho CV), Mục 1.3 (`cv-service` tra cứu `skills`), Mục 2.1 (A4 Admin quản trị từ điển kỹ năng).

## 1. Mục tiêu
Xây dựng bộ API tra cứu & gợi ý kỹ năng theo tên và danh sách từ đồng nghĩa Anh–Việt (`aliases`), bộ API CRUD cho `ADMIN`, và API nội bộ `GET /internal/skills` để `cv-service` ánh xạ kỹ năng trích xuất từ CV về bảng `skills` chuẩn.

## 2. File đã tạo / sửa
- [SkillResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/dto/response/SkillResponse.java), [CreateSkillRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/dto/request/CreateSkillRequest.java), [UpdateSkillRequest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/dto/request/UpdateSkillRequest.java)
- [SkillMapper.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/mapper/SkillMapper.java)
- [SkillService.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/service/SkillService.java) & [SkillServiceImpl.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/service/impl/SkillServiceImpl.java)
- [SkillController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/controller/SkillController.java), [AdminSkillController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/skill/controller/AdminSkillController.java), [InternalSkillController.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/internal/controller/InternalSkillController.java)
- [SkillServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/skill/SkillServiceImplTest.java) & [SkillControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/skill/SkillControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/API_CONTRACT.md).

## 3. API
- `GET /api/skills?keyword=...&category=...` (Public) — Gợi ý kỹ năng khớp tên chuẩn, slug hoặc `aliases`.
- `GET /api/skills/{id}` (Public) — Chi tiết kỹ năng.
- `POST /api/admin/skills`, `PUT /api/admin/skills/{id}`, `DELETE /api/admin/skills/{id}` (`ADMIN`) — Quản trị từ điển.
- `GET /internal/skills?ids=...&names=...` (`X-Internal-Token`) — Tra cứu theo ID hoặc ánh xạ tên thô về kỹ năng chuẩn cho `cv-service`.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- Tự động chuẩn hóa `normalizedName` bằng `SlugUtil.toSlug(...)`, chống trùng `409 JOB_409`, lọc trùng `aliases`.
- Ánh xạ chính xác các biến thể viết khác nhau (`React`, `React.js`, `ReactJS` → cùng 1 skill).
- Chặn xóa kỹ năng đang được `job_skills` tham chiếu (`409 JOB_409`).
- Phân quyền `ADMIN` cho `/api/admin/skills/**` và `X-Internal-Token` cho `/internal/skills`.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test -Dtest=!JobSchemaAndRepositoryMysqlTest` (MySQL Laragon hiện đang tắt).
- **Kết quả:** **20/20 PASS** (+8 test mới: 5 `SkillServiceImplTest` + 3 `SkillControllerWebMvcTest`).

## 6. Khác biệt so với tài liệu
Endpoint `GET /internal/skills` đã được ghi nhận từ bước B1 trong [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) (Mục 08).

## 7. Việc tiếp theo
Bước **B4**: Module `companies` — Nhà tuyển dụng tạo/cập nhật hồ sơ doanh nghiệp, gửi yêu cầu xác minh pháp nhân (`UNVERIFIED/REJECTED -> PENDING`), và Admin duyệt xác minh (`VERIFIED` / `REJECTED`).
