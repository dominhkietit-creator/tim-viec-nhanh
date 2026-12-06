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
