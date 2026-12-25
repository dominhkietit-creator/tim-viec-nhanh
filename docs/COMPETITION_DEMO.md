# Kịch bản Trình diễn Cuộc thi & Hướng dẫn Kiểm thử Người thật (Competition Demo)

- **Nguyên tắc trình bày:** Sử dụng dữ liệu tổng hợp (synthetic), không dùng thông tin cá nhân thật, không phóng đại (không tuyên bố AI chính xác tuyệt đối, không gọi Matching Score là xác suất trúng tuyển, không gọi Job Risk là kết luận lừa đảo, không gọi Local Voice là realtime).

---

## 1. Kịch bản Demo 10 Phút (6 Phân đoạn)

| Thời lượng | Phân đoạn | Màn hình chính | Điểm nhấn kỹ thuật & Giá trị thực tế |
|---|---|---|---|
| **0:00–1:30** | **1. Bài toán & Trang chủ** | `/` → `/jobs` → `/jobs/[slug]` | Trình bày khó khăn của sinh viên khi ứng tuyển; demo tìm kiếm, bộ lọc pill 1 dòng, sticky CTA ứng tuyển & bảng cảnh báo rủi ro `JobSafetyPanel`. |
| **1:30–3:30** | **2. Intelligent CV Studio** | `/cv-templates` → `/cv-templates/builder` | 12 mẫu CV khổ A4, kéo thả section, Photo Studio, CV Quality Engine (`< 1 ms`) + gợi ý cải thiện không bịa thành tích + xuất PDF thiết kế (phân biệt rõ với PDF ATS 1 cột). |
| **3:30–5:30** | **3. Explainable Matching V2** | `/ai-studio` (`So khớp & Kỹ năng`) | Shared Context Bar, Matching V2 (`RULES_EXPLAINABLE_V2`, alias Việt/Anh, tách kỹ năng bắt buộc/ưu tiên/liên quan, kinh nghiệm có ngữ cảnh, phân biệt thiếu dữ liệu vs điểm thấp). |
| **5:30–7:30** | **4. AI Interview Coach (3 chế độ)** | `/ai-studio` (`Luyện phỏng vấn`) | Trình diễn `TEXT`, `LOCAL_VOICE` (Faster-Whisper + Piper chạy 100% offline trong Docker, turn-based có duyệt transcript) và `GEMINI_LIVE`. |
| **7:30–9:00** | **5. Recruiter ATS & Admin** | `/recruiter/dashboard` → `/recruiter/jobs` → `/admin/companies` → `/admin/jobs` | Vòng đời ứng tuyển bất biến (Application Snapshot), quản lý tin & cột thao tác dính, lọc Job Risk & xác minh doanh nghiệp minh bạch. |
| **9:00–10:30** | **6. Kiến trúc, Bảo mật & Số liệu** | Slide kiến trúc | 5 Spring Boot microservices + Next.js 16 + MySQL 8.4 (`~2.53 GiB` RAM idle), `SEC-01..05` (`0` npm CVEs, streaming `413`, ZIP bomb `422`), `89.8 RPS` (`c=10`, `0%` lỗi; không quy đổi sang CCU), **`691/691` tests PASS** (`458` BE + `233` FE). |

---

## 2. Phương án Dự phòng (Offline / Gemini Unavailable Fallback)
- **Mất Internet / hết quota Gemini:** Toàn bộ Job Search, CV Builder 12 mẫu, CV Quality Engine, Matching V2, Job Risk, Interview `TEXT` và `LOCAL_VOICE` (Faster-Whisper + Piper) chạy cục bộ mà **không phụ thuộc Gemini API**. *(Lưu ý: cần diễn tập ngắt hoàn toàn Wi-Fi end-to-end trước ngày thi trước khi khẳng định chạy 100% offline).*
- **Phòng thi ồn:** Chuyển ngay sang chế độ `TEXT` ngay trong phòng luyện phỏng vấn mà không mất phiên.

---

## 3. Giao thức Kiểm thử Người dùng thật & Giọng nói (Human Validation Protocol — Trạng thái: `NOT TESTED`)
- **Mục tiêu mẫu (Target Sample — chưa thực hiện):** `10–15` sinh viên / fresher + `2` HR / người có kinh nghiệm tuyển dụng. **Không tự điền kết quả, không đánh dấu PASS khi chưa có người thật thực hiện.**
- **Phiếu đồng ý dữ liệu (Consent):** Người tham gia chỉ dùng tên/email giả lập, không ghi nhận PII nhạy cảm, chỉ bật micro khi tự đồng ý trực tiếp; bản ghi âm không lưu vĩnh viễn.
- **Chỉ số cần thu thập cho mỗi người thử:** Tỷ lệ hoàn thành tác vụ (Task Completion Rate), thời gian hoàn thành (giây), số lỗi/lần cần hỗ trợ, điểm Dễ sử dụng (1–5), Độ tin tưởng (1–5), Tính hữu ích của AI (1–5), Phản hồi tích cực/tiêu cực, Ý định sử dụng lại, Mức sẵn lòng chi trả.
- **14 Tác vụ kiểm thử chuẩn:**
  1. Hiểu sản phẩm trong 5 giây đầu. 2. Tìm việc phù hợp. 3. Tạo hoặc nhập CV. 4. Hiểu CV Quality Review. 5. Hiểu kết quả Matching V2. 6. Xác định kỹ năng còn thiếu. 7. Luyện phỏng vấn. 8. Kiểm tra cảnh báo tuyển dụng. 9. Xuất PDF A4. 10. Ứng tuyển. 11. Recruiter xem CV Snapshot. 12. Recruiter sàng lọc ứng viên. 13. Đánh giá mức độ hữu ích. 14. Đánh giá ý định sử dụng lại.
- **Kịch bản Human Voice Validation (Chủ dự án & thành viên tự thử trực tiếp):**
  - Đọc 5 câu tiếng Việt tự nhiên + 5 câu tiếng Việt pha thuật ngữ IT (`Spring Boot`, `Next.js`, `PostgreSQL`, `Docker`, `CI/CD`), cả câu ngắn (`5s`) và câu dài (`20–30s`) trong môi trường có tiếng ồn nhẹ.
  - Ghi nhận: độ trễ STT từng lượt, độ chính xác transcript trước/sau khi sửa, chất lượng giọng đọc Piper TTS, và khả năng chuyển mượt sang `TEXT` khi lỗi/chậm. *(Chưa tuyên bố offline end-to-end cho tới khi diễn tập tắt Wi-Fi thực tế).*

---

## 4. Triển khai Demo Cô lập (`tvn-demo`) & Chạy Native Không Cần Docker

### A. Demo Stack Cô lập (`tvn-demo`, cổng `3050` — Chạy trên máy thành viên hoặc VPS riêng)
> Không chạy song song `tvn-demo` (8 container) cùng lúc với Shared stack trên máy `16 GB RAM` khi RAM trống `< 4 GB`.
1. Tạo `.env.demo` từ `.env.demo.example` (dùng mật khẩu riêng, **không dùng chung mật khẩu/volume với Shared**).
2. Khởi chạy stack demo cô lập: `.\start-demo.cmd` (chạy trên Docker project `tvn-demo`, cổng `3050`).
3. Kiểm tra dry-run trước khi ghi: `node docker/seed-demo-showcase.mjs --dry-run` (`writesPerformed: 0`, `sharedDbTouched: false`).
4. Nạp dữ liệu demo đa dạng (`4 VERIFIED, 2 PENDING, 1 UNVERIFIED, 1 REJECTED` + 2 báo cáo vi phạm mẫu):
   `node docker/seed-demo-showcase.mjs --apply --project=tvn-demo`
   *(Script tự chặn nếu `NODE_ENV=production`, không có `--project=tvn-demo`, cổng khác `3050`, hoặc không tìm thấy container MySQL thuộc `com.docker.compose.project=tvn-demo`.)*
5. Dọn sạch riêng môi trường demo sau khi diễn tập: `docker compose -p tvn-demo down -v` (**tuyệt đối không chạy trên Shared**).

### B. Chạy Phát triển Native Không Cần Docker (Dành cho thành viên không dùng Docker Desktop)
- **Kiểm tra môi trường:** `.\check-environment.cmd` (kiểm tra JDK 21+, Maven, Node 20+, npm, MySQL `127.0.0.1:3306`, Python tùy chọn, xung đột cổng `3000, 8081–8085`, RAM & ổ đĩa).
- **Khởi chạy Full Native Stack (tách DB riêng `tvn_local_*_db`):**
  1. Bật MySQL cục bộ (`127.0.0.1:3306`, không dùng chung DB Shared).
  2. Chạy thử kiểm tra: `.\start-local.cmd -DryRun`
  3. Khởi chạy thật (theo thứ tự `8081 → 8085 → 8082 → 8083 → 8084 → 3000`, bind `127.0.0.1`, tự sinh `JWT_SECRET` vào `.env.local-native` gitignored): `.\start-local.cmd`
  4. Dừng an toàn đúng tiến trình do script tạo: `.\stop-local.cmd` (xác minh PID + tên tiến trình + thời điểm khởi tạo, không kill tiến trình lạ).
- **Chế độ Frontend-Only (kết nối Backend test dùng chung được cấp quyền):**
  `.\start-frontend.cmd -Port 3001 -BackendUrl http://localhost:3000` *(hoặc truyền từng biến `AUTH_USER_SERVICE_URL`..`SUBSCRIPTION_SERVICE_URL`)*.
