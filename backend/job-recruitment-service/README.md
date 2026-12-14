
# Job Recruitment Service

## 1. Giới thiệu
Service quản lý doanh nghiệp, tin tuyển dụng và hoạt động kết nối giữa ứng viên với nhà tuyển dụng.

## 2. Công nghệ
- Java 17
- Spring Boot 3.x
- Spring Data JPA
- MySQL

## 3. Cấu hình
- Port: `8083`
- Database: `tvn_job_db`

## 4. Chức năng chính
- Quản lý từ điển kỹ năng.
- Quản lý và xác minh doanh nghiệp.
- Đăng, chỉnh sửa và quản lý tin tuyển dụng.
- Tìm kiếm và lọc việc làm.
- Quản lý báo cáo tin tuyển dụng.
- Quản lý hồ sơ ứng tuyển.
- Candidate Discovery: tìm kiếm ứng viên phù hợp.
- Quản lý lời mời ứng tuyển và ghi nhận lịch sử truy cập CV.

## 5. Các bảng dữ liệu dự kiến
- `skills`
- `companies`
- `jobs`
- `job_skills`
- `job_reports`
- `applications`
- `job_invitations`
- `candidate_access_logs`

## 6. Chạy dự án
```bash
.\mvnw.cmd spring-boot:run
```


## 7. Hướng dẫn chạy & kiểm thử chi tiết

### Chạy cùng `subscription-service` (port 8085) và Frontend (port 3000)
1. Bật MySQL (Laragon, port `3306`, user `root`, mật khẩu rỗng hoặc cấu hình trong `.env`). Flyway sẽ tự tạo DB `tvn_job_db` và seed 7 kỹ năng chuẩn.
2. Chạy độc lập (không cần bật `auth-user-service` và `cv-service`):
   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev,dev-stub"
   ```
3. Chạy chế độ tích hợp đầy đủ với các microservice khác:
   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```
4. Chạy toàn bộ kiểm thử (gồm 88 unit/WebMvc/MySQL test) & đóng gói JAR:
   ```powershell
   .\mvnw.cmd clean package
   ```
5. Swagger UI (profile `dev`): `http://localhost:8083/swagger-ui.html`
6. Tài liệu chi tiết:
   - Hợp đồng API: `docs/API_CONTRACT.md`
   - Đối chiếu thay đổi so với tài liệu gốc: `docs/THAY_DOI_SO_VOI_TAI_LIEU.md`
   - Báo cáo từng bước B1–B12 & Tổng kết: `docs/reports/00-TONG-KET.md`
