# Nhật ký các điểm khác biệt / bổ sung so với tài liệu thiết kế — `subscription-service`

File này ghi nhận **mọi điểm khác hoặc bổ sung** so với tài liệu Phân tích & Thiết kế Hệ thống v2.0 và Thiết kế CSDL v1.0 để báo lại nhóm trước khi hợp nhất.

| Ngày | Nội dung thay đổi / bổ sung | Lý do | Ảnh hưởng tới ai | Trạng thái duyệt |
|---|---|---|---|---|
| 2026-12-08 | Tải khung project từ Spring Initializr bằng Spring Boot 4.0.10 (lấy Maven Wrapper), sau đó chỉnh `pom.xml` kế thừa `<parent>` từ `backend/pom.xml` (Spring Boot 3.5.16, Java 17, Spring Cloud 2025.0.3). | Spring Initializr không còn phục vụ trực tiếp bản 3.5.16; kế thừa `backend/pom.xml` giúp đồng bộ version toàn đội mà không sửa parent pom. | Toàn nhóm backend | Chờ duyệt |
| 2026-12-08 | Bổ sung header `X-Internal-Token` cho toàn bộ endpoint `/internal/**` (so sánh constant-time). | Bảo vệ API nội bộ tránh gọi trái phép khi chạy phân tán; tài liệu 6.2 chưa quy định cơ chế xác thực cho `/internal/**`. | `ai-service`, `cv-service`, `job-recruitment-service` (cần gửi header `X-Internal-Token`) | Chờ duyệt |
| 2026-12-08 | Thống nhất định dạng phản hồi `ApiResponse<T> { success, code, message, data, timestamp }` và `PageResponse<T>` (lưu múi giờ UTC ISO-8601). | Tài liệu chưa đặc tả cấu trúc JSON wrapper chung; chuẩn hóa để Frontend xử lý lỗi và phân trang đồng nhất. | Frontend + các service backend khác | Chờ duyệt |
| 2026-12-08 | Mặc định tắt Eureka Client (`EUREKA_ENABLED=false`) trong cấu hình cục bộ. | Repo chưa có `discovery-server`; tắt mặc định giúp chạy và kiểm thử độc lập, khi tích hợp chỉ cần bật `EUREKA_ENABLED=true`. | Hạ tầng / DevOps | Chờ duyệt |
