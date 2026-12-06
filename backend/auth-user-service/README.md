
# Auth User Service

## 1. Giới thiệu
Service quản lý tài khoản người dùng, xác thực và phân quyền trong hệ thống Tìm Việc Nhanh.

## 2. Công nghệ
- Java 17
- Spring Boot 3.x
- Spring Security
- Spring Data JPA
- MySQL

## 3. Cấu hình
- Port: `8081`
- Database: `tvn_user_db`

## 4. Chức năng chính
- Đăng ký, đăng nhập và đăng xuất.
- Xác thực người dùng bằng JWT.
- Quản lý thông tin tài khoản.
- Quản lý hồ sơ sinh viên.
- Phân quyền Student, Recruiter và Admin.
- Quản lý quyền đồng ý phân tích CV và chia sẻ CV cho nhà tuyển dụng.

## 5. Các bảng dữ liệu dự kiến
- `users`
- `candidate_profiles`

## 6. Chạy dự án
```bash
.\mvnw.cmd spring-boot:run
```
