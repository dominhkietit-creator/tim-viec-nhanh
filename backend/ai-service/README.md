
# AI Service

## 1. Giới thiệu
Service cung cấp các chức năng trí tuệ nhân tạo nhằm hỗ trợ ứng viên phân tích CV, tìm việc và luyện phỏng vấn.

## 2. Công nghệ
- Java 17
- Spring Boot 3.x
- Spring Data JPA
- MySQL
- AI API

## 3. Cấu hình
- Port: `8084`
- Database: `tvn_ai_db`

## 4. Chức năng chính
- Phân tích và trích xuất thông tin CV.
- So sánh CV với mô tả công việc (JD).
- Tính điểm phù hợp CV - JD.
- Giải thích kỹ năng phù hợp và kỹ năng còn thiếu.
- Hỗ trợ AI Mock Interview.
- Theo dõi lịch sử sử dụng AI và chi phí API.
- Lưu trữ kết quả Matching theo phiên bản CV và JD.

## 5. Các bảng dữ liệu dự kiến
- `cv_job_matches`
- `interview_sessions`
- `interview_messages`
- `ai_usage_logs`

## 6. Chạy dự án
```bash
.\mvnw.cmd spring-boot:run
```

## 7. Lưu ý
Không đưa API Key của mô hình AI trực tiếp lên GitHub.
Sử dụng biến môi trường để quản lý thông tin bí mật.
