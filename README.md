# Tìm Việc Nhanh

Thành viên mới xem [hướng dẫn bàn giao và chạy Docker](docs/github-private.md)
để clone repo và nạp dữ liệu demo. Mỗi thành viên [tự tạo và cấu hình khóa Gemini](docs/gemini-api-key.md).

## Chạy bằng Docker Desktop

1. **Lần đầu trên mỗi máy Windows:** Cài Docker Desktop với Linux containers,
   rồi chạy `start-docker.cmd` trong thư mục dự án. Script tạo `.env` nếu
   chưa có, bổ sung biến bắt buộc còn thiếu mà không thay secret hợp lệ,
   kiểm tra Docker Engine/Compose, rồi build và đợi các dịch vụ sẵn sàng.
   Secret local được sinh ngẫu nhiên và chỉ lưu trong `.env` đã bị Git ignore.
   Lần đầu cần Internet để tải image và dependency.
2. **Những lần sau:** Mở Docker Desktop và đợi Docker Engine khởi động.
   Các container đã tạo sẽ tự chạy lại. Truy cập
   [http://localhost:3000](http://localhost:3000) hoặc dùng cổng
   `FRONTEND_PORT` trong `.env` nếu đã đổi.

Frontend dùng API backend cho đăng nhập, hồ sơ, tuyển dụng và Trợ lý AI.
Ứng viên có thể mở tin tuyển dụng, đăng nhập hoặc đăng ký, tạo CV hoặc tải
PDF, nộp hồ sơ và luyện phỏng vấn theo tin đã chọn. AI cần quyền phân tích
CV do ứng viên cấp. Khi công khai ứng dụng, đặt `SITE_URL` trong `.env`
thành địa chỉ website để canonical và sitemap dùng đúng tên miền.

Việc đã lưu nằm trong MySQL theo tài khoản đăng nhập. Quản trị viên có thể
tra cứu giao dịch tại `/admin/payments`, theo mã đơn, mã giao dịch của cổng,
mã tài khoản, trạng thái hoặc phương thức thanh toán.

- `GET /api/saved-jobs` trả danh sách phân trang. Dùng
  `GET`, `PUT` hoặc `DELETE /api/saved-jobs/{jobId}` để kiểm tra,
  lưu hoặc bỏ lưu một tin trong tài khoản hiện tại.
- `GET /api/admin/payments` là API đọc dành cho quản trị viên. Tham số tùy
  chọn gồm `orderCode`, `gatewayTransactionId`, `userId`, `status`,
  `method`, `page` và `size`. Phân trang bắt đầu từ 0. API trả mã tham
  chiếu và thời điểm giao dịch, không trả nội dung Webhook.

### Kiểm thử thanh toán Sandbox

Đăng nhập tài khoản ứng viên hoặc nhà tuyển dụng, mở `/pricing`, tạo đơn
cho gói phù hợp rồi chọn kết quả trên trang trạng thái. Sandbox không thu tiền.
Đơn thành công chuyển sang `PAID` và kích hoạt gói. Đơn thất bại chuyển sang
`FAILED` và giữ nguyên gói hiện dùng. Tài khoản quản trị có thể tra cứu mã
đơn tại `/admin/payments`.

Docker cục bộ dùng profile `sandbox` cho subscription-service. Đặt
`SUBSCRIPTION_PROFILES=prod` khi triển khai sản xuất để tắt callback thử nghiệm.

### Hồ sơ và mã xác nhận mật khẩu

Mở `/profile` để cập nhật thông tin hoặc đổi mật khẩu. Tại trang đăng nhập,
chọn Quên mật khẩu để đặt lại bằng email. Mã OTP gồm 6 số, có hiệu lực 10 phút,
dùng một lần và có tối đa 5 lượt nhập sai. Đổi hoặc đặt lại mật khẩu thành công
thu hồi các phiên đã cấp trước đó.

Docker mặc định gửi thư qua SMTP nội bộ vào [Mailpit](http://localhost:8025)
để kiểm thử. Để gửi đến hộp thư thật, đặt `MAIL_HOST`, `MAIL_PORT`,
`MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_SMTP_AUTH=true` và
`MAIL_STARTTLS=true` trong `.env`, rồi chạy
`docker compose up -d --no-deps auth-user-service`. Dùng địa chỉ gửi đã được
nhà cung cấp SMTP xác thực.

- Chạy lại `start-docker.cmd` sau khi đổi mã nguồn hoặc cấu hình, hoặc nếu
  đã dùng `docker compose down` để gỡ container.
- Dùng `stop-docker.cmd` để tạm dừng dự án. Container sẽ tự chạy lại khi
  Docker Engine khởi động lần sau. Dữ liệu MySQL nằm trong volume `mysql-data`.
- Trong terminal tại thư mục dự án, dùng `docker compose ps` để xem trạng thái
  và `docker compose logs --tail=100` để xem nhật ký.
- Nếu volume MySQL đã tồn tại nhưng thiếu mật khẩu trong `.env`, script sẽ
  dừng thay vì tạo mật khẩu mới làm mất kết nối tới database. Hãy khôi phục
  đúng credential cũ trước khi chạy lại. Không chia sẻ `.env`.

### Chạy AI với Gemini

Thêm khóa Google AI Studio vào `.env` và đặt `AI_MODE=GEMINI`. Backend dùng
`gemini-4-hydrogen` để góp ý CV và phản hồi phỏng vấn. Cuộc gọi dùng
`gemini-4-live` với cùng khóa. Để áp dụng thay đổi khi Docker đang chạy,
dùng `docker compose up -d --no-deps --wait ai-service`.
Sau khi đổi chế độ, hãy tạo phiên mới để tiếp tục luyện tập.

### Nạp dữ liệu thử nghiệm

Khi ứng dụng Docker đã sẵn sàng, chạy `node docker/seed-demo.mjs` tại thư mục
dự án bằng Node.js 22 trở lên, chỉ trên database local dành riêng cho demo.
Lệnh tạo tài khoản và hồ sơ giả lập qua API backend; có thể chạy lại để bổ sung
phần còn thiếu. Quy trình xác minh dùng tệp PDF ghi nhận dữ liệu thử nghiệm và
tự động duyệt các doanh nghiệp demo, không phải giấy tờ pháp lý. Không chạy
script này trên database production hoặc database chứa dữ liệu thật. Dữ liệu
nằm trong volume MySQL đang dùng.

Đăng nhập bằng `candidate01@tvn.example.test` để thử CV và AI, hoặc
`recruiter01@tvn.example.test` để xem tin và đơn ứng tuyển. Mật khẩu của
các tài khoản mẫu nằm ở biến `DEMO_SEED_PASSWORD` trong `.env`.

## Chạy frontend

Yêu cầu Node.js tương thích với phiên bản Next.js trong `frontend/package.json`.

```powershell
cd frontend
npm ci
npm run dev
```

Frontend cần các dịch vụ backend đang chạy. Có thể đặt địa chỉ dịch vụ trong
`frontend/.env.local`:

```dotenv
JOB_SERVICE_URL=http://localhost:8083
SUBSCRIPTION_SERVICE_URL=http://localhost:8085
AUTH_USER_SERVICE_URL=http://localhost:8081
CV_SERVICE_URL=http://localhost:8082
AI_SERVICE_URL=http://localhost:8084
```

## Kiểm tra frontend

```powershell
cd frontend
npm run lint
npm test
npm run build
```

Font hệ thống được dùng để build không cần tải font từ Google.

## Backend

Yêu cầu Java 17 trở lên, Maven và MySQL. Maven cha quản lý ba dịch vụ:
`auth-user-service`, `cv-service`, `ai-service`, `job-recruitment-service`, `subscription-service`.
`cv-service` chạy ở cổng `8082`; xem `backend/cv-service/README.md` để cấu hình
và gọi API. `ai-service` chạy ở cổng `8084`; xem `backend/ai-service/README.md`
để chạy chế độ RULES miễn phí hoặc kết nối Gemini.
Xem README của từng dịch vụ để cấu hình database và cổng.

Đặt biến môi trường `INTERNAL_API_TOKEN` giống nhau cho các dịch vụ khi
gọi API nội bộ. Dịch vụ tài khoản từ chối các yêu cầu `/internal/**`
thiếu token hoặc khi chưa cấu hình token.

```powershell
cd backend
mvn test
```

Bộ kiểm thử persistence cần MySQL và database kiểm thử riêng, được cấu hình
bằng `TEST_DB_URL`, `TEST_DB_USERNAME`, `TEST_DB_PASSWORD`.
Để chỉ chạy các bài kiểm thử không cần MySQL của hai dịch vụ đã có bộ test:

```powershell
mvn -pl job-recruitment-service,subscription-service "-Dtest=*,!JobSchemaAndRepositoryMysqlTest,!SubscriptionSchemaAndRepositoryMysqlTest" test
```

Các kiểm thử hợp đồng ứng viên và token nội bộ của dịch vụ tài khoản nằm
trong `backend/auth-user-service/src/test/java` và chạy cùng `mvn test`.
