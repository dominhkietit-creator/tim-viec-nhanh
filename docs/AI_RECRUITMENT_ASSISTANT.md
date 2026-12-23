# AI Recruitment Assistant

## Đã tích hợp
- Phân tích nội dung JD bằng rule-based và Gemini nếu AI Service đang ở chế độ GEMINI.
- Trích xuất kỹ năng bằng tên/alias từ từ điển kỹ năng job-recruitment-service.
- Gợi ý bổ sung mô tả, yêu cầu, phúc lợi và địa điểm làm việc.
- Cảnh báo từ khóa rủi ro theo quy tắc nội bộ.
- Gợi ý câu hỏi phỏng vấn theo kỹ năng và mức độ cấp bậc.
- Giao diện tích hợp trong màn hình tạo/chỉnh sửa tin tuyển dụng.
- Trạng thái loading, success, error và giới hạn engine hiển thị rõ.

## API
- `POST /api/ai/recruiter/jd/analyze`
- `POST /api/ai/recruiter/interview/questions`

Hai endpoint yêu cầu role `RECRUITER`. Candidate không được truy cập.

## Nguồn dữ liệu và giới hạn
- JD analysis dùng dữ liệu người dùng nhập trực tiếp và từ điển kỹ năng.
- Gemini là adapter tùy chọn; khi không cấu hình hoặc lỗi provider, response fallback về rule-based.
- Không thay model, weights, tokenizer hoặc cấu hình inference.
- Interview questions dùng template RULES-v1.
- Matching CV–JD hiện có chỉ dành cho Candidate và yêu cầu sở hữu CV/consent.

## Chưa có
- Recruiter chưa được cấp API an toàn để lấy CV ứng viên và chạy Matching/Skill Gap.
- Chưa có ApplicationStatusHistory hoặc lịch phỏng vấn theo ngày giờ.
- Không hiển thị điểm/ranking Recruiter cho đến khi Agent 05/07 cung cấp API scoped theo doanh nghiệp.

## Hành vi thất bại
- 503: dịch vụ phụ hoặc Gemini không khả dụng.
- 429: vượt hạn mức xử lý AI.
- 403: sai role hoặc thiếu quyền.
