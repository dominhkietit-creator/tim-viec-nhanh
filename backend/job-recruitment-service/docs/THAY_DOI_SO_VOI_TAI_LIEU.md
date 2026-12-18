# Nhật ký các điểm khác biệt / bổ sung so với tài liệu thiết kế — `job-recruitment-service`

File này ghi nhận **toàn bộ các điểm mâu thuẫn đã được chuẩn hóa, quyết định thiết kế và phần bổ sung** so với:
- *Tài liệu Phân tích & Thiết kế Hệ thống v2.0*
- *Tài liệu Đặc tả Thiết kế CSDL v1.0*
- *Thuyết minh dự án AI Career Platform*

---

## Tóm tắt nhanh (9 mục)

| STT | Ngày | Hạng mục | Ảnh hưởng tới ai | Trạng thái |
|---|---|---|---|---|
| 01 | 2026-12-11 | Chuẩn hóa khung nền Spring Boot 3.5.16, `ApiResponse`, `X-Internal-Token` | Toàn nhóm Backend & Frontend | Đồng bộ từ A1 |
| 02 | 2026-12-11 | Cột `candidate_id` lưu `users.id` thay vì `candidate_profiles.id` | `auth-user-service`, `cv-service` | Cần báo nhóm |
| 03 | 2026-12-11 | Trạng thái khởi tạo `jobs.status` là `DRAFT` | Frontend (trang NTD) | Cần báo nhóm |
| 04 | 2026-12-11 | Công ty chưa `VERIFIED` vẫn đăng JD (gắn chỉ báo rủi ro) | Frontend, Admin | Cần báo nhóm |
| 05 | 2026-12-11 | Bộ rule & ngưỡng chấm điểm chỉ báo rủi ro JD (FR-05) | Frontend (hiển thị badge/signals) | Cần báo nhóm |
| 06 | 2026-12-11 | Cách tính quota Discovery B2B & ngưỡng chống crawl (UC-04) | Frontend, Admin | Cần báo nhóm |
| 07 | 2026-12-11 | Tự động hết hạn lời mời `EXPIRED` sau 14 ngày (UC-04 A4) | Frontend | Cần báo nhóm |
| 08 | 2026-12-11 | Bổ sung hợp đồng Internal API với `cv-service` & `auth-user-service` | `cv-service`, `auth-user-service` | Cần báo nhóm |
| 09 | 2026-12-14 | Kết nối Frontend qua Next.js `rewrites` proxy (`8083`/`8085`) & cờ `NEXT_PUBLIC_API_MODE=real` | Frontend & API Gateway | Đã nối & kiểm thử E2E |
| 10 | 2026-12-18 | Bổ sung `DevJobSeedRunner` (`@Profile("dev")`) khởi tạo dữ liệu mẫu khớp tài khoản demo Frontend | Toàn đội khi chạy demo `dev` | Cần báo nhóm |

---

## Chi tiết từng mục (Đối chiếu tài liệu & Lý do)

### 01. Chuẩn hóa khung nền Spring Boot 3.5.16, `ApiResponse` và `X-Internal-Token`
- **Tài liệu gốc:** `backend/pom.xml` dùng Spring Boot `3.5.16` / Java `17` / Spring Cloud `2025.0.3`; tài liệu v2.0 Mục 6.2 chưa quy định cơ chế xác thực riêng cho `/internal/**` và chưa đặc tả JSON wrapper chung.
- **Quyết định chọn:** Kế thừa `backend/pom.xml` (không sửa parent pom); mặc định tắt Eureka (`EUREKA_ENABLED=false`) để chạy độc lập; thống nhất `ApiResponse<T>` / `PageResponse<T>` (múi giờ UTC) và bắt buộc header `X-Internal-Token` (so sánh constant-time) trên `/internal/**`.
- **Lý do:** Đồng bộ 100% với `subscription-service`, giúp Frontend xử lý response/lỗi đồng nhất và ngăn gọi trái phép vào API nội bộ.
- **Cần báo ai:** Toàn nhóm Backend & Frontend.

### 02. Cột `candidate_id` lưu `users.id` thay vì `candidate_profiles.id`
- **Tài liệu gốc:** Thiết kế CSDL v1.0 (Bảng 17, 18, 19) ghi `candidate_id` tham chiếu `candidate_profiles.id`; nhưng Tài liệu v2.0 Mục 6.3.4 (Gateway-Offloaded Authentication) chỉ truyền `X-User-Id` (`users.id`) từ API Gateway xuống các service.
- **Quyết định chọn:** Cột `candidate_id` trong `applications`, `job_invitations`, `candidate_access_logs` lưu trực tiếp `users.id` (từ `X-User-Id`).
- **Lý do:** `users` và `candidate_profiles` có quan hệ 1–1 trong `tvn_user_db`. Nếu lưu `candidate_profiles.id`, mọi API của ứng viên trong `job-recruitment-service` đều phải gọi thêm 1 HTTP request sang `auth-user-service` chỉ để đổi `userId -> profileId`, gây chậm và tăng lỗi phụ thuộc. Lưu `users.id` đồng bộ luôn với `user_id` của `subscription-service` và `ai-service`.
- **Cần báo ai:** Bạn làm **`auth-user-service`** (để `/internal/candidates/discoverable` và `/internal/candidates/{id}/contact` dùng chung `userId`) và **`cv-service`**.

### 03. Trạng thái khởi tạo của tin tuyển dụng (`jobs.status`) là `DRAFT`
- **Tài liệu gốc (mâu thuẫn nội bộ):** Tài liệu v2.0 Mục 4.3 (Sơ đồ trạng thái `jobs`) ghi trạng thái khởi tạo là **`DRAFT`** (`DRAFT -> PENDING_REVIEW -> PUBLISHED -> CLOSED / HIDDEN`); nhưng Mục 5.3 (Bảng 08 `jobs`) ghi default là **`PENDING_REVIEW`**.
- **Quyết định chọn:** Khởi tạo tin mới ở trạng thái **`DRAFT`**; nhà tuyển dụng hoàn thiện rồi bấm gửi duyệt (`PATCH /api/jobs/{id}/submit`) → `PENDING_REVIEW` → Admin duyệt `PUBLISHED`.
- **Lý do:** Khớp hoàn toàn với Sơ đồ trạng thái Mục 4.3 và thực tế nghiệp vụ (NTD cần soạn nháp và gắn đủ kỹ năng `job_skills` trước khi đưa vào hàng đợi kiểm duyệt).
- **Cần báo ai:** Frontend (trang đăng tin nhà tuyển dụng).

### 04. Công ty chưa `VERIFIED` vẫn được đăng JD (tự gắn chỉ báo rủi ro)
- **Tài liệu gốc:** Bảng phân quyền RBAC Mục 2.4 ghi cột là *"Recruiter (Verified)"*, nhưng Mục 2.2 (FR-05) và Thiết kế CSDL Bảng 08 lại có tín hiệu rủi ro *"Doanh nghiệp chưa xác minh / Chưa có mã số thuế"* trên tin tuyển dụng.
- **Quyết định chọn:** Cho phép công ty ở trạng thái `UNVERIFIED` hoặc `PENDING` tạo và gửi duyệt JD, nhưng hệ thống tự động gắn tín hiệu rủi ro (`NEEDS_VERIFICATION` — *"Doanh nghiệp chưa được xác minh pháp nhân"*). Riêng **Candidate Discovery** bắt buộc `companies.verification_status = VERIFIED`.
- **Lý do:** Nếu cấm hẳn công ty chưa xác minh đăng tin thì tính năng chỉ báo rủi ro FR-05 sẽ mất đi dấu hiệu quan trọng nhất khi demo; đồng thời vẫn giữ nguyên chốt chặn bảo mật `VERIFIED` cho Candidate Discovery đúng theo FR-06 và UC-04.
- **Cần báo ai:** Frontend (hiển thị badge cảnh báo rủi ro trên JobCard) & Admin.

### 05. Bộ rule & ngưỡng chấm chỉ báo rủi ro JD (FR-05)
- **Tài liệu gốc:** FR-05 (Tài liệu v2.0) và Mục 3.5 (Thuyết minh) liệt kê các nhóm dấu hiệu cần cảnh báo (*thông tin doanh nghiệp chưa xác minh, thiếu website/liên hệ, yêu cầu đóng phí, mức lương bất thường, bị report*) và nhấn mạnh **không kết luận tin là lừa đảo**, nhưng chưa định lượng ngưỡng điểm cụ thể.
- **Quyết định chọn:** Thiết kế dạng danh sách Rule độc lập (dễ thêm/sửa) theo thang điểm thận trọng:
  - Công ty chưa `VERIFIED`: **+2 điểm**
  - Công ty chưa có mã số thuế (`tax_code`): **+1 điểm**
  - Thiếu cả `website` công ty lẫn `source_url` kiểm chứng: **+1 điểm**
  - Nội dung mô tả/yêu cầu chứa từ khóa đòi phí/đặt cọc (*"đặt cọc", "đóng phí", "thu phí", "tiền đồng phục", "nộp tiền"...*): **+4 điểm**
  - Có email cá nhân (`@gmail.com`, `@yahoo.com`, `@hotmail.com`) trong mô tả/yêu cầu: **+1 điểm**
  - Mức lương bất thường so với cấp bậc `INTERN` (`salary_max > 15.000.000 VNĐ`): **+1 điểm**
  - Tin đang có `>= 2` báo cáo ở trạng thái `OPEN`: **+2 điểm**
  - **Phân loại:** `0–1 điểm` → `LOW` | `2–3 điểm` → `NEEDS_VERIFICATION` | `>= 4 điểm` → `HIGH_CAUTION`.
- **Lý do:** Minh bạch, giải thích được từng lý do trong mảng JSON `risk_signals`, không dùng từ "lừa đảo" đúng yêu cầu pháp lý/đạo đức của dự án.
- **Cần báo ai:** Frontend (hiển thị danh sách `risk_signals` và màu cảnh báo `risk_level`).

### 06. Cách tính quota Candidate Discovery B2B & ngưỡng chống crawl (UC-04)
- **Tài liệu gốc:** UC-04 yêu cầu kiểm tra số lượt xem hồ sơ theo gói B2B (`max_candidate_discovery_views = 50`) và chặn hành vi truy cập bất thường hàng loạt (UC-04 E1), nhưng chưa nêu công thức đếm và ngưỡng số lượt/phút.
- **Quyết định chọn:**
  - **Quota tháng:** Đếm số **ứng viên khác nhau** (`COUNT(DISTINCT candidate_id)`) trong tháng hiện tại (UTC) từ bảng `candidate_access_logs`, đối chiếu với `maxCandidateDiscoveryViews` lấy qua OpenFeign từ `subscription-service`.
  - **Chống crawl (rate-limit):** Tối đa **30 lượt xem / 10 phút / recruiter** (cấu hình qua `DISCOVERY_RATE_LIMIT_MAX_VIEWS` và `DISCOVERY_RATE_LIMIT_WINDOW_MINUTES`), vượt ngưỡng trả `429 JOB_429_RATE_LIMIT` và ghi log cảnh báo.
- **Lý do:** Đếm theo ứng viên khác nhau công bằng cho doanh nghiệp (xem lại cùng 1 ứng viên không bị trừ 2 lần), trong khi giới hạn ngắn hạn ngăn hiệu quả hành vi cào dữ liệu hàng loạt.
- **Cần báo ai:** Frontend (hiển thị tiến độ lượt đã dùng/tổng lượt) & Admin.

### 07. Tự động hết hạn lời mời `EXPIRED` sau 14 ngày (UC-04 A4)
- **Tài liệu gốc:** UC-04 Trường hợp A4 nêu *"nếu ứng viên không phản hồi trong thời hạn quy định, lời mời chuyển sang trạng thái `EXPIRED`"* nhưng chưa chốt số ngày cụ thể.
- **Quyết định chọn:** Tự động chuyển các lời mời ở trạng thái `SENT` quá **14 ngày** kể từ `created_at` sang `EXPIRED` bằng Scheduler chạy mỗi giờ (cấu hình qua `INVITATION_EXPIRE_AFTER_DAYS`).
- **Lý do:** Thời hạn 14 ngày phù hợp chu kỳ tuyển dụng thực tập/fresher, tránh để lời mời treo vô hạn.
- **Cần báo ai:** Frontend (hiển thị hạn phản hồi lời mời cho ứng viên).

### 08. Bổ sung hợp đồng Internal API với `cv-service` & `auth-user-service`
- **Tài liệu gốc:** Mục 1.3 ghi `cv-service` gọi `job-recruitment-service` tra cứu kỹ năng chuẩn `skills`, và `job-recruitment-service` gọi `cv-service` lấy bản tóm tắt CV ẩn danh; nhưng Bảng 6.2 chưa liệt kê 2 endpoint này.
- **Quyết định chọn:**
  1. `job-recruitment-service` cung cấp thêm `GET /internal/skills` (cho `cv-service` tra cứu/chuẩn hóa kỹ năng theo tên hoặc danh sách ID).
  2. `job-recruitment-service` khai báo Feign client gọi `GET /internal/cvs/{cvId}/summary` của `cv-service` (xác minh CV thuộc ứng viên khi nộp đơn & hiển thị tóm tắt CV ẩn danh ở Discovery).
  3. Cung cấp profile `dev-stub` giả lập phản hồi của `auth-user-service` và `cv-service` để `job-recruitment-service` chạy & kiểm thử độc lập khi 2 service kia chưa hoàn thiện.
- **Lý do:** Hoàn thiện đúng luồng giao tiếp Mục 1.3 và đảm bảo không bị tắc tiến độ nhóm khi phát triển song song.
- **Cần báo ai:** Bạn làm **`cv-service`** và **`auth-user-service`**.

### 09. Kết nối Frontend bằng Next.js `rewrites` proxy & cờ `NEXT_PUBLIC_API_MODE=real`
- **Tài liệu gốc:** Kiến trúc mục tiêu đi qua `api-gateway` (port `8080`), nhưng hiện tại repo nhóm chưa có module `api-gateway` và Frontend đang chạy Mock Store (`lib/store.js`, `lib/mockData.js`).
- **Quyết định chọn:**
  1. Bổ sung `rewrites()` trong `frontend/next.config.mjs` chuyển tiếp trực tiếp các endpoint `/api/**` sang `job-recruitment-service` (`8083`) và `subscription-service` (`8085`) ngay trên `localhost:3000` (tránh lỗi CORS; sau này có `api-gateway` chỉ cần đổi 2 biến môi trường `JOB_SERVICE_URL` và `SUBSCRIPTION_SERVICE_URL` sang `http://localhost:8080`).
  2. Tạo `frontend/lib/apiClient.js` tự gắn header `X-User-Id` & `X-User-Role` từ phiên đăng nhập demo và ánh xạ các khác biệt nhỏ về tên/kiểu trường (`Plan.active <-> isActive`, `ReportStatus.REVIEWED <-> REVIEWING`, `Job.requirements`/`benefits` dạng chuỗi <-> mảng dòng).
  3. Chỉ nối các action thuộc 2 service trong `frontend/lib/store.js`, `frontend/components/subscription-view.jsx`, `frontend/components/JobsExplorer.jsx`, `frontend/components/ApplyModal.jsx` và `frontend/app/recruiter/discovery/page-client.jsx` khi bật `NEXT_PUBLIC_API_MODE=real` (nếu đổi về `mock` sẽ quay lại 100% dữ liệu tĩnh như cũ, không ảnh hưởng phần `auth`, `cv`, `matching`, `interview AI` của các thành viên khác).
- **Lý do:** Giúp nhóm chạy demo thực tế Frontend ↔ Backend ↔ MySQL ngay lập tức mà không chờ `api-gateway` và không phá vỡ giao diện mock của các phần chưa nối.
- **Cần báo ai:** Bạn làm **Frontend** và người dựng **API Gateway**.

### 10. Bổ sung `DevJobSeedRunner` (`@Profile("dev")`) khởi tạo dữ liệu mẫu khớp Frontend
- **Tài liệu gốc:** Flyway `V2__seed_skills.sql` mới seed 7 kỹ năng chuẩn, chưa có dữ liệu mẫu công ty/tin tuyển dụng/đơn ứng tuyển/báo cáo nên khi nối với Frontend ban đầu `/api/jobs` bị rỗng.
- **Quyết định chọn:** Thêm `DevJobSeedRunner` (chỉ chạy ở profile `dev` khi bảng `companies` & `jobs` đang trống) để tạo sẵn 3 doanh nghiệp (`2005` Sao Việt `VERIFIED`, `2006` QuickEarn `UNVERIFIED`, `2007` Nam Á `PENDING`), 4 tin tuyển dụng (gồm 1 tin `HIGH_CAUTION` bị báo cáo đòi cọc), 1 đơn ứng tuyển (`502`) và 1 báo cáo mở (`503`). Tuyệt đối không chạy ở profile `test` hoặc `prod`.
- **Lý do:** Đảm bảo người chấm và cả nhóm chỉ cần bật `dev,dev-stub` là thấy đầy đủ luồng thật trên UI ngay lập tức.
- **Cần báo ai:** Toàn nhóm khi chạy demo môi trường `dev`.
