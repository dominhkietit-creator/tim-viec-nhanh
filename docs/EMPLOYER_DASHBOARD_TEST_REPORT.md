# Employer Dashboard V2 - Test Report

## Trạng thái tổng hợp
- Frontend lint: DONE
- Frontend unit test: DONE
- Frontend build: DONE
- Backend compile: DONE
- Backend unit test Dashboard: DONE
- E2E: NOT TESTED

## Kiểm thử frontend
- `npm run lint`
- `npm test`
- `npm run build`

Kết quả frontend test: 26 test pass.
Kết quả build: thành công và tạo route `/recruiter/dashboard`.

## Kiểm thử backend
Đã bổ sung test cho:
- Dashboard không có tin/hồ sơ.
- OFFERED không bị tính thành HIRED.
- jobId doanh nghiệp khác.
- khoảng thời gian đảo ngược.
- hồ sơ phát sinh cuối ngày.

Test còn phụ thuộc môi trường MySQL/Maven; chạy:

```powershell
cd D:\tim-viec-nhanh\backend\job-recruitment-service
.\mvnw.cmd "-Dtest=RecruiterDashboardServiceImplTest" test
```

## Kiểm thử P0
- Current Pipeline: không có đếm trùng.
- OFFERED: hiển thị “Đã gửi Offer”, không hiển thị HIRED.
- jobId: xác thực thuộc công ty từ authentication.
- Phạm vi ngày: cận trên loại trừ.
- Khoảng tối đa: 365 ngày.

## Chưa test
- E2E trình duyệt bằng Docker.
- Dữ liệu subscription/gói nếu Subscription Service không chạy.
- Lịch phỏng vấn thực tế vì module chưa có dữ liệu.
