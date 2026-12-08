# Subscription Service

## 1. Giới thiệu

Service quản lý các gói dịch vụ và quyền sử dụng tính năng của người dùng trên nền tảng Tìm Việc Nhanh.

## 2. Công nghệ

- Java 17
- Spring Boot 3.x
- Spring Data JPA
- MySQL

## 3. Cấu hình

- Port: `8085`
- Database: `tvn_sub_db`

## 4. Chức năng chính

- Quản lý các gói Free, Pro và B2B.
- Quản lý đăng ký và gia hạn gói dịch vụ.
- Quản lý lịch sử thanh toán.
- Kiểm tra trạng thái gói đăng ký.
- Kiểm soát giới hạn sử dụng Matching và Candidate Discovery.
- Theo dõi số lượt sử dụng còn lại.
- Xử lý kết quả webhook thanh toán.

## 5. Các bảng dữ liệu dự kiến

- `subscription_plans`
- `user_subscriptions`
- `payment_transactions`

## 6. Chạy dự án

```bash
.\mvnw.cmd spring-boot:run
```

## 7. Cấu hình & Tài liệu kỹ thuật (Bổ sung khi triển khai)

- **Biến môi trường mẫu:** xem file [.env.example](.env.example) (không commit `.env` lên Git).
- **Chạy chế độ phát triển (`dev`):**
  ```powershell
  .\mvnw.cmd spring-boot:run -D"spring-boot.run.profiles=dev"
  ```
- **Chạy kiểm thử tự động (70 test, gồm MySQL Flyway/JPA):**
  ```powershell
  .\mvnw.cmd clean test
  ```
- **Swagger UI (chỉ bật ở profile `dev`):** `http://localhost:8085/swagger-ui.html`
- **Lưu ý bảo mật:** Service áp dụng *Gateway-Offloaded Authentication* (đọc `X-User-Id`, `X-User-Role` từ API Gateway) và phải được triển khai trong mạng nội bộ phía sau API Gateway. Các endpoint `/internal/**` bắt buộc kèm header `X-Internal-Token`.
- **Tài liệu đi kèm:**
  - Hợp đồng API cho Frontend & các service khác: [docs/API_CONTRACT.md](docs/API_CONTRACT.md)
  - Nhật ký thay đổi / bổ sung so với tài liệu thiết kế: [docs/THAY_DOI_SO_VOI_TAI_LIEU.md](docs/THAY_DOI_SO_VOI_TAI_LIEU.md)
  - Báo cáo chi tiết từng chức năng (A1–A7): thư mục `docs/reports/`
