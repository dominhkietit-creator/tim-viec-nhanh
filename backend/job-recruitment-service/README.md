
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
