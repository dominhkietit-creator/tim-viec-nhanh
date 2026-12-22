# Tự lấy khóa Gemini API để chạy Tìm Việc Nhanh

Mỗi thành viên dùng tài khoản Google, dự án Google AI Studio và API key riêng của mình.

## 1. Tạo khóa trên Google AI Studio

1. Mở [Google AI Studio → Get API key](https://aistudio.google.com/apikey) và đăng nhập bằng tài khoản Google của bạn.
2. Trong trang **API Keys**, chọn **Create API key**. Chọn dự án cá nhân đang có hoặc tạo một dự án riêng, ví dụ `tim-viec-nhanh-dev`.
3. Nếu chỉ dùng để test miễn phí, giữ dự án ở **Free Tier**. Làm theo yêu cầu xác minh của Google AI Studio nếu có.
4. Sao chép khóa mới. Xem [hướng dẫn chính thức của Google](https://ai.google.dev/gemini-api/docs/api-key) nếu nút tạo khóa chưa xuất hiện hoặc tài khoản thiếu quyền.

## 2. Cấu hình trên máy bạn

Nếu chưa có `.env`, chạy `.\start-docker.cmd` trên Windows hoặc `sh ./start-docker.sh` trên macOS/Linux để tạo cấu hình cục bộ. Xem [hướng dẫn clone và chạy Docker](github-private.md#thành-viên-clone-và-khởi-động).

Mở `.env` ở thư mục gốc của repo. Sửa hoặc thêm hai dòng sau, thay giá trị minh họa bằng khóa của bạn:

```dotenv
AI_MODE=GEMINI
GEMINI_API_KEY=thay_bang_khoa_cua_ban
```

Nếu Docker đã chạy, nạp lại cấu hình:

```powershell
docker compose up -d --no-deps --wait ai-service
```

Giữ khóa trong `.env` trên máy bạn. Repo đã bỏ qua file này. File `.env.example` là bản mẫu để commit với giá trị khóa để trống.

## 3. Thử cuộc gọi

Mở [Trợ lý AI](http://localhost:3000/ai-studio?tool=interview#interview) bằng tài khoản ứng viên. Bật quyền **Cho phép AI phân tích CV**, chọn CV và tin tuyển dụng, bấm **Bắt đầu với tin đã chọn**, rồi cấp quyền micro.

Nếu Google báo chạm hạn mức, xem [Usage trong Google AI Studio](https://aistudio.google.com/usage) của đúng dự án. Nếu ứng dụng báo hết lượt phỏng vấn, xem mục **Hạn mức AI của bạn** trên website.
