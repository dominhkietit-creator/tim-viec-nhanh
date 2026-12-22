# Bàn giao Tìm Việc Nhanh qua GitHub Private

## Chủ repo

1. Tạo repository **Private** trên GitHub và mời thành viên cần quyền truy cập. Kiểm tra đích bằng `git remote -v` trước khi push. Nếu dự án đã có `origin` trỏ tới repo khác, thêm remote mới bằng tên riêng như `team-private`.
2. Đưa mã nguồn, lockfile, `compose.yaml`, hai Dockerfile, thư mục `docker/`, script khởi động, `README.md`, `.gitignore` và `.env.example` vào cùng đợt bàn giao. `.env.example` chỉ liệt kê biến và giá trị mẫu. Các file `.env`, `.env.local` và dữ liệu MySQL thật được giữ trên từng máy.
3. Gửi cho thành viên [hướng dẫn tự tạo và cấu hình khóa Gemini](gemini-api-key.md).

Kiểm tra ở thư mục gốc trước khi commit:

```powershell
git check-ignore .env .env.local frontend/.env.local
git ls-files -- .env .env.local frontend/.env.local
git diff --cached --name-only
```

Lệnh thứ hai phải không trả về tên file. Kiểm tra danh sách staged trước khi commit. Nếu một khóa từng lọt vào lịch sử Git, việc thêm file vào `.gitignore` không xóa bản cũ. Thu hồi khóa trước khi chia sẻ repo.

Với repo Private mới và trống, sau khi đã chọn và stage các file bàn giao, chạy:

```powershell
git commit -m "Prepare private team handoff"
git remote add team-private https://github.com/TO-CHUC/TEN-REPO.git
git push -u team-private HEAD:main
```

Thay URL bằng địa chỉ repo của bạn. Nếu repo đích đã có lịch sử, đưa thay đổi lên nhánh riêng và mở pull request để xem lại trước khi gộp.

## Thành viên clone và khởi động

Cần Git, Docker Compose V2 và Docker Engine. Trên Windows, mở Docker Desktop ở chế độ Linux containers. Cài thêm Node.js 22 trở lên nếu cần nạp dữ liệu demo.

```powershell
git clone https://github.com/TO-CHUC/TEN-REPO.git
cd TEN-REPO
.\start-docker.cmd
```

Trên macOS hoặc Linux, dùng `sh ./start-docker.sh` thay cho `start-docker.cmd`. Lần chạy đầu tự tạo `.env` với bí mật cục bộ và dựng các container. Không cần chép `.env` từ máy người khác. Mở [ứng dụng](http://localhost:3000) sau khi Docker báo sẵn sàng.

## Bật Gemini bằng khóa cá nhân

Lấy khóa theo [hướng dẫn Gemini API key](gemini-api-key.md). Mở `.env` ở **thư mục gốc**, cập nhật mỗi biến một dòng và thay giá trị minh họa bằng khóa của bạn.

```dotenv
AI_MODE=GEMINI
GEMINI_API_KEY=thay_bang_khoa_cua_ban
```

Nếu dự án đang chạy, áp dụng cấu hình bằng cách tạo lại riêng dịch vụ AI:

```powershell
docker compose up -d --no-deps --wait ai-service
```

Compose truyền khóa vào `ai-service` lúc chạy. Cả tính năng góp ý CV và Gemini Live dùng khóa này. Trình duyệt nhận token ngắn hạn cho cuộc gọi, còn khóa dài hạn nằm trên máy dev. Khi chia sẻ thông tin chẩn đoán, dùng `docker compose ps` hoặc log đã lọc và tránh gửi kết quả `docker compose config` hay `docker inspect` chứa giá trị biến môi trường.

Hạn mức Google tính theo dự án Google AI Studio của từng thành viên. Lượt Free hoặc trả phí hiển thị trong ứng dụng tính theo tài khoản website và dữ liệu trên từng máy.

## Thử bằng dữ liệu mẫu

```powershell
node docker/seed-demo.mjs
```

1. Đăng nhập ứng viên `candidate01@tvn.example.test` bằng mật khẩu `DEMO_SEED_PASSWORD` trong file `.env` cục bộ.
2. Mở [Trợ lý AI](http://localhost:3000/ai-studio) và bật **Cho phép AI phân tích CV** trong mục **Góp ý CV**.
3. Mở **Luyện phỏng vấn**, chọn CV và tin tuyển dụng, bấm **Bắt đầu với tin đã chọn** và cấp quyền micro. Dùng dữ liệu giả lập khi thử với khóa của nhóm.

Nếu báo hết lượt trên website, xem mục **Hạn mức AI của bạn**. Nếu báo chạm hạn mức Google, xem [Usage trong Google AI Studio](https://aistudio.google.com/usage) của dự án cá nhân. Khi gặp lỗi kết nối, kiểm tra `docker compose ps` và dùng `docker compose logs --tail=80 ai-service` để xem trạng thái phục vụ.
