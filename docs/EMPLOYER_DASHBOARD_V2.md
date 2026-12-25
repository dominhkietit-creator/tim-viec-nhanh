# Employer Dashboard V2

## Hiện trạng
V1 cung cấp KPI cơ bản và dữ liệu từ store. V2 bổ sung API thống kê, Action Center, so sánh kỳ trước, pipeline trạng thái hiện tại, lọc URL và xuất CSV.

## API
`GET /api/recruiter/dashboard`

Query:
- `from`: ngày bắt đầu `YYYY-MM-DD`.
- `to`: ngày kết thúc `YYYY-MM-DD`.
- `jobId`: tin thuộc doanh nghiệp của recruiter.

API xác định recruiter từ authentication và lấy công ty bằng `ownerUserId`. Không nhận companyId từ client để thống kê.

## Nguồn dữ liệu
- Tin: bảng `jobs`.
- Hồ sơ: bảng `applications`.
- Trạng thái hồ sơ hiện tại: `PENDING`, `REVIEWED`, `INTERVIEWING`, `OFFERED`, `REJECTED`, `WITHDRAWN`.
- Khoảng hồ sơ: `appliedAt`, cận trên loại trừ ngày tiếp theo.
- Pipeline: trạng thái hiện tại. Hệ thống chưa có `ApplicationStatusHistory`, nên không gọi đây là historical funnel.
- `OFFERED` nghĩa là đã gửi Offer. Hệ thống chưa có trạng thái HIRED/đã tuyển.
- Phỏng vấn: hiển thị “Đang ở vòng phỏng vấn” vì chưa có bảng lịch phỏng vấn.

## Action Center
Dashboard hiển thị:
- Hồ sơ mới hoặc tồn đọng.
- Tin chờ duyệt, hết hạn, sắp hết hạn hoặc bị ẩn/từ chối.
- Hợp lý hóa theo doanh nghiệp và gói dịch vụ phía client.

## Rule-based Insights
Insights mang nguồn `RULE_BASED` hoặc `SYSTEM`; không gọi là kết quả AI.

## Xuất CSV
- Xuất theo bộ lọc thời gian và phạm vi Dashboard.
- Escape bằng quote và chống CSV formula injection bằng prefix `'`.
- Không xuất CV hoặc thông tin cá nhân không cần thiết.

## Dependency Agent khác
- Agent 05: ApplicationStatusHistory và trạng thái HIRED nếu có.
- Agent 07: lịch phỏng vấn thực tế.
- Agent 08: cảnh báo gói dịch vụ và hạn mức nâng cao.
- Agent 12: lý do rủi ro/job risk chi tiết.
