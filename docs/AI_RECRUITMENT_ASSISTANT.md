# AI Recruitment Assistant

## Đã tích hợp
- Phân tích nội dung JD bằng rule-based và Gemini nếu AI Service đang ở chế độ GEMINI.
- Trích xuất kỹ năng bằng tên/alias từ từ điển kỹ năng job-recruitment-service.
- Gợi ý bổ sung mô tả, yêu cầu, phúc lợi và địa điểm làm việc.
- Cảnh báo từ khóa rủi ro theo quy tắc nội bộ.
- Gợi ý câu hỏi phỏng vấn theo kỹ năng và mức độ cấp bậc.
- Giao diện tích hợp trong màn hình tạo/chỉnh sửa tin tuyển dụng.
- Trạng thái loading, success, error và giới hạn engine hiển thị rõ.
- Interview scheduling, interview feedback và offer lifecycle hiện đã thuộc ATS backend; các API này không phụ thuộc AI.

## API
- `POST /api/ai/recruiter/jd/analyze`
- `POST /api/ai/recruiter/interview/questions`

Hai endpoint yêu cầu role `RECRUITER`. Candidate không được truy cập.

## Nguồn dữ liệu và giới hạn
- JD analysis dùng dữ liệu người dùng nhập trực tiếp và từ điển kỹ năng.
- Gemini là adapter tùy chọn; khi không cấu hình hoặc lỗi provider, response fallback về rule-based.
- Không thay model, weights, tokenizer hoặc cấu hình inference.
- Interview questions dùng template RULES-v1.
- Matching CV–JD, Smart Score và skill gap đang dùng MatchingEngine/SmartScoring và dữ liệu CV/JD; đây không phải model matching đã được xác nhận.
- Matching hiện có chỉ dành cho Candidate và yêu cầu sở hữu CV/consent; Recruiter chưa có API phân tích CV ứng viên hoặc ranking candidates theo company.

## Chưa có
- Recruiter chưa được cấp API an toàn để lấy CV ứng viên và chạy Matching/Skill Gap.
- Chưa có model artifact do nhóm huấn luyện trong repository/runtime đã kiểm tra; xem `AI_INTEGRATION_READINESS.md`.
- Không hiển thị điểm/ranking Recruiter cho đến khi có API và quyền truy cập CV được giới hạn theo doanh nghiệp, consent và mục đích sử dụng.

## Hành vi thất bại
- 503: dịch vụ phụ hoặc Gemini không khả dụng.
- 429: vượt hạn mức xử lý AI.
- 403: sai role hoặc thiếu quyền.

## Trạng thái runtime gần nhất

Compose AI runtime đang cấu hình `AI_MODE=GEMINI` và model `gemini-4-hydrogen`;
biến `GEMINI_API_KEY` được cấu hình nhưng giá trị không được ghi lại. Chưa gọi
API Gemini trong lần rà soát này, vì vậy chưa xác nhận được inference trực tiếp
thành công. Các kết quả có `RULES-v1` vẫn phải được trình bày là kết quả theo
quy tắc, không phải kết quả model.
