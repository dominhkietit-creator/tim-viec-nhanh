
# CV Service

## 1. Giới thiệu
Service quản lý CV của ứng viên trên nền tảng Tìm Việc Nhanh.

## 2. Công nghệ
- Java 17
- Spring Boot 3.x
- Spring Data JPA
- MySQL

## 3. Cấu hình
- Port: `8082`
- Database: `tvn_cv_db`

## 4. Chức năng chính
- Tạo và chỉnh sửa CV trực tuyến.
- Upload và xuất CV dưới dạng PDF.
- Quản lý các phiên bản CV.
- Quản lý mẫu CV.
- Quản lý danh sách kỹ năng trong CV.
- Cung cấp thông tin CV cho AI Service khi được phép.

## 5. Các bảng dữ liệu dự kiến
- `cv_templates`
- `cvs`
- `cv_skills`

## 6. Chạy dự án
```bash
.\mvnw.cmd spring-boot:run
```
