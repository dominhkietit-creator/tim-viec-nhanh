# Báo cáo Tổng kết Bàn giao Backend (`subscription-service` & `job-recruitment-service`) + Kết nối Frontend

- **Người phụ trách:** Lê Thanh Hoàng (nhánh `lethanhhoang`)
- **Ngày hoàn thành:** 14/12/2026
- **Công nghệ:** Java 17 (tương thích JDK 21), Spring Boot `3.5.16`, Spring Cloud `2025.0.3`, MySQL `8.4.3`, Flyway, Spring Security, OpenFeign, Springdoc OpenAPI 3.

---

## 1. Tổng hợp kết quả triển khai & kiểm thử

| Hạng mục | Port | CSDL (Flyway + `ddl-auto: validate`) | Kiểm thử tự động | Trạng thái đóng gói |
|---|---:|---|---:|---|
| `backend/subscription-service` | `8085` | `tvn_sub_db` (3 bảng + 3 gói seed) | **70/70 PASS** | `clean package` PASS (JAR sẵn sàng) |
| `backend/job-recruitment-service` | `8083` | `tvn_job_db` (8 bảng + FULLTEXT + 7 kỹ năng seed) | **88/88 PASS** | `clean package` PASS (JAR sẵn sàng) |
| **Tổng cộng** | — | **11 bảng chuẩn ERD 20 bảng** | **158/158 PASS** | **0 lỗi biên dịch / 0 test fail** |

---

## 2. Danh sách chức năng đã hoàn thiện

### A. `subscription-service` (`backend/subscription-service/docs/reports/01..07`)
- Quản lý danh mục gói dịch vụ (`GET /api/plans`, `GET /api/plans/{code}`, `/api/admin/plans/**`).
- Tra cứu gói hiện tại (`GET /api/subscriptions/me` có fallback Free động) và Internal API cho các service khác (`GET /internal/subs/{userId}/quota`, `GET /internal/subs/{userId}/cv-access`, `POST /internal/subs/{userId}/credits/consume` atomic SQL).
- Thanh toán & Webhook bảo mật: `POST /api/payments/checkout`, `GET /api/payments/me`, `POST /api/payments/webhook` (xác minh chữ ký HMAC-SHA256 constant-time, khóa bi quan `PESSIMISTIC_WRITE`, chống xử lý trùng Idempotent), `POST /api/payments/sandbox/simulate` (`dev`/`test`), và `SubscriptionExpirationScheduler` quét hết hạn định kỳ.

### B. `job-recruitment-service` (`backend/job-recruitment-service/docs/reports/01..12`)
- **Từ điển kỹ năng:** CRUD Admin, tìm kiếm theo tên/slug/aliases, Internal API `/internal/skills` cho `cv-service`.
- **Doanh nghiệp & Xác minh pháp nhân:** Khai báo, cập nhật (tự hạ `VERIFIED -> PENDING` khi sửa tên pháp nhân/MST), nộp xác minh, Admin duyệt `VERIFIED`/`REJECTED`.
- **Tin tuyển dụng & Bộ máy chỉ báo rủi ro (FR-05):** CRUD, `job_skills`, tự tăng `version` khi sửa nội dung liên quan AI Matching, vòng đời `DRAFT -> PENDING_REVIEW -> PUBLISHED -> CLOSED/HIDDEN`, 7 `JobRiskRule` độc lập tính `LOW` / `NEEDS_VERIFICATION` / `HIGH_CAUTION` (tuyệt đối không kết luận "lừa đảo").
- **Tìm kiếm công khai & Internal AI Snapshot:** MySQL FULLTEXT + fallback `LIKE` tham số hóa cho từ khóa ngắn (`"Go"`, `"IT"`), lọc đa tiêu chí, `/internal/jobs/published-summary` cho `ai-service`.
- **Báo cáo tin đáng ngờ (`job_reports`):** Chống spam 1 báo cáo `OPEN`/user/tin, tự động tính lại rủi ro khi có báo cáo mới hoặc Admin xử lý (`hideJob=true`).
- **Ứng tuyển (`applications`):** Chống nộp trùng 2 lớp (kể cả race-condition), chống IDOR, máy trạng thái Mục 4.3, ứng viên chỉ rút đơn khi `PENDING`/`REVIEWED`.
- **Candidate Discovery, Lời mời & Mở khóa liên hệ (UC-04):** 4 lớp bảo vệ (công ty `VERIFIED`, có tin `PUBLISHED`, chống crawl 30 lượt/10 phút -> `429`, hạn mức B2B theo tháng UTC -> `403`), nhật ký kiểm toán `candidate_access_logs`, chỉ mở khóa Email/SĐT khi ứng viên `ACCEPTED`, Scheduler tự động chuyển `EXPIRED` sau 14 ngày.
- **OpenFeign + `dev-stub`:** Gọi thật sang `subscription-service`, `auth-user-service`, `cv-service` kèm fallback `503 JOB_503_UPSTREAM`, và profile `dev-stub` để chạy demo độc lập.

---

## 3. Kết nối Frontend (`frontend/`)

Đã cấu hình cầu nối **an toàn, không đụng phần mock của các thành viên khác** và **không dính lỗi CORS**:
- `frontend/next.config.mjs`: thêm `rewrites()` chuyển tiếp `/api/**` sang `localhost:8085` (`subscription-service`) và `localhost:8083` (`job-recruitment-service`).
- `frontend/lib/apiClient.js`: bộ gọi HTTP chuẩn `ApiResponse<T>`, tự động đính kèm `X-User-Id` & `X-User-Role` từ phiên đăng nhập hiện tại và ánh xạ DTO về đúng cấu trúc Store.
- `frontend/lib/store.js`, `frontend/components/subscription-view.jsx`, `frontend/components/JobsExplorer.jsx`, `frontend/components/ApplyModal.jsx`, `frontend/app/recruiter/discovery/page-client.jsx`: nối đầy đủ các luồng thuộc 2 service khi đặt `NEXT_PUBLIC_API_MODE=real` trong `frontend/.env.local` (đổi về `mock` là quay lại 100% dữ liệu tĩnh ban đầu).
- **Kết quả kiểm thử E2E trên trình duyệt (`http://localhost:3000`, ngày 18/12/2026):**
  - Nhà tuyển dụng (`Phạm Thu Hà`): `/recruiter/jobs`, `/recruiter/applications`, `/recruiter/discovery` (3 ứng viên stub + quota B2B), `/recruiter/subscription` (`POST /api/payments/checkout` -> `201`, `POST /api/payments/sandbox/simulate` -> `200`, giao dịch chuyển `PAID` và tự động gia hạn gói tới `16/02/2027` trong MySQL) đều hoạt động ổn định.
  - Quản trị viên (`/admin/companies`, `/admin/jobs`, `/admin/reports`, `/admin/skills`, `/admin/plans`): hiển thị chính xác toàn bộ dữ liệu thật từ `tvn_job_db` và `tvn_sub_db`, không có lỗi JS console.

### Hướng dẫn chạy full 3 phần cùng lúc trên máy local
1. **Bật MySQL** trong Laragon (port `3306`).
2. **Terminal 1 — `subscription-service` (`8085`):**
   ```powershell
   cd d:\tim-viec-nhanh\backend\subscription-service
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```
3. **Terminal 2 — `job-recruitment-service` (`8083`):**
   ```powershell
   cd d:\tim-viec-nhanh\backend\job-recruitment-service
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev,dev-stub"
   ```
4. **Terminal 3 — `frontend` (`3000`):**
   ```powershell
   cd d:\tim-viec-nhanh\frontend
   npm install
   npm run dev
   ```
   Mở trình duyệt tại `http://localhost:3000`.

---

## 4. Các điểm cần đồng bộ với thành viên khác trong nhóm

1. **API Gateway (`8080`):** Forward header `X-User-Id` và `X-User-Role` sau khi xác thực JWT; chặn mọi request ngoài đi vào `/internal/**`.
2. **`auth-user-service` (`8081`):** Cung cấp `GET /internal/candidates/discoverable` (không trả PII) và `GET /internal/candidates/{userId}/contact` (bắt buộc header `X-Internal-Token`).
3. **`cv-service` (`8082`):** Cung cấp `GET /internal/cvs/{cvId}/summary` và gọi `GET /internal/skills` của `job-recruitment-service` để chuẩn hóa kỹ năng.
4. **`ai-service` (`8084`):** Gọi `GET /internal/jobs/published-summary` (`8083`) và `GET /internal/subs/{userId}/quota`, `POST /internal/subs/{userId}/credits/consume` (`8085`).
5. **Danh sách thay đổi/bổ sung so với tài liệu gốc:** Đã ghi nhận đầy đủ lý do & đối chiếu trong:
   - `backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md`
   - `backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md`
