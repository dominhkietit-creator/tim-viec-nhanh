# Tích hợp mẫu CV và cảnh báo tin tuyển dụng

## Chọn mẫu và tạo CV

1. Gọi `GET /api/cv-templates`. Dùng ID trong phản hồi, không gán cố định ID theo thứ tự.
2. Hiển thị màu, phông và bố cục từ `layoutConfig.accent`, `font`, `layout`. Bốn mẫu miễn phí mới có `layoutConfig.sampleContent` theo cấu trúc của trình soạn CV. Các mẫu cũ có thể thiếu trường này.
3. Dùng nội dung mẫu để xem trước. Chỉ sao chép sang bản nháp khi người dùng chủ động chọn. Không ghi đè CV đang sửa. Nhắc người dùng thay ví dụ bằng thông tin có thật.
4. Lưu qua `POST /api/cvs`. Gửi `templateId`, `title`, `structuredContent`, `skills`, `totalExperienceMonths` và `projectCount`. Kỹ năng ở cấp ngoài là dữ liệu được lưu. Không gửi kỹ năng minh họa khi chưa được xác nhận.

| Slug | Mẫu | Bố cục xem trước |
|---|---|---|
| ky-thuat-phan-mem | Kỹ thuật phần mềm | Hai cột |
| phan-tich-du-lieu | Phân tích dữ liệu | Một cột |
| truyen-thong-sang-tao | Truyền thông sáng tạo | Tiêu đề nền màu |
| ke-toan-doanh-nghiep | Kế toán doanh nghiệp | Một cột, chữ có chân |

Trình xuất PDF hiện dùng màu chủ đạo của mẫu. Bố cục và phông xem trước chưa được tái tạo đầy đủ trên PDF.

## Kiểm tra trước khi phân tích AI

Gọi `GET /api/cvs/{id}/check` bằng phiên ứng viên sở hữu CV. Đọc `data.cvId`, `version`, `sourceType`, `suggestions`. Chỉ hiển thị kết quả đúng phiên bản. Khi sửa và lưu, gọi lại để làm mới. Đề xuất chỉ để tham khảo, không chặn ứng tuyển.

Với CV nhập trực tiếp, hệ thống kiểm tra vị trí, thông tin liên hệ, kỹ năng, mô tả kinh nghiệm và số dự án. Với tệp tải lên, hệ thống hướng dẫn kiểm tra khả năng chọn văn bản. API này không đọc nội dung PDF, không gọi mô hình và không tiêu hao lượt AI.

## Cảnh báo tại trang chi tiết việc làm

Đọc `data.riskLevel` và `data.riskSignals` từ `GET /api/jobs/{slug}`. Dùng kết quả chi tiết mới nhất thay cho dữ liệu đã lưu ở danh sách. Hiển thị các lý do ở gần nút ứng tuyển. Không kết luận tin lừa đảo hoặc bảo đảm an toàn từ điểm quy tắc.

Thử trên môi trường demo với hai tin giống nhau, cùng doanh nghiệp đã xác minh. Tin chứa “Gửi mã OTP để xác nhận hồ sơ” phải có tín hiệu cảnh báo. Câu “Không bao giờ chia sẻ mã OTP” không được kích hoạt riêng quy tắc này. Các quy tắc khác vẫn hoạt động độc lập.

## Triển khai

CV Service cần kết nối được với `GET /internal/skills?ids=1,2` của Job Recruitment Service bằng token nội bộ. Kiểm tra Flyway V4 trên cơ sở dữ liệu thử nghiệm trước khi cập nhật môi trường chung. Không sửa các migration V1 đến V3 đã áp dụng.
