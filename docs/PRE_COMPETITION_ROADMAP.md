# Pre-Competition Findings, Gap Analysis & Prioritized Roadmap — Phase 6.0A

- **Nguyên tắc:** Không thêm tính năng mới cồng kềnh. Tập trung 100% vào việc **loại bỏ "mùi đồ án"**, **sửa lỗi làm mất điểm giám khảo**, và **bổ sung bằng chứng người dùng thật (Human Validation)**.

---

## 1. Danh sách Findings Độc lập (Phân loại P0–P4)

| ID | Mức độ | Persona / Màn hình | Hành vi thực tế (`LIVE_BROWSER_VERIFIED`) | Tác động & Giải pháp đề xuất | Effort |
|---|---|---|---|---|---|
| **EVAL-01** | **P1** | Public / Candidate (`/`, `/jobs`, `/jobs/[slug]`) | 6/6 tin trang chủ ghi `"DN chưa xác minh"`, chỉ thuộc 2 công ty với tên phụ mâu thuẫn (`· Gió Biển Studio`), JD mở đầu bằng `"Hồ sơ mẫu Tìm Việc Nhanh."`, 12 tin chung hạn `21/06/2027`. | **Tác động cực lớn tới niềm tin & demo.** Tạo script seed demo sạch riêng (isolated/demo stack) với 6–8 công ty đa dạng (4+ `VERIFIED`), JD viết tự nhiên, hạn nộp khác nhau, không để chữ `"Hồ sơ mẫu..."`. | 0.5 ngày |
| **EVAL-02** | **P1** | Public / Investor (`/pricing`) | 2 gói trả phí (`39.000đ`, `500.000đ`) **không có nút CTA**, gói DN chỉ có 1 bullet, và đăng nhập Admin vẫn hiện `"Gói đang dùng"` trên gói Sinh viên Miễn phí (`fe60a/04-pricing-1440.png`). | **Mất điểm Business Model ngay lập tức.** Gắn CTA rõ ràng theo vai trò, bổ sung 4–5 quyền lợi thật cho gói DN, và chỉ hiển thị `"Gói đang dùng"` khi khớp đúng role. | 2 giờ |
| **EVAL-03** | **P1** | All Roles (Human Validation) | `Human Validation = NOT TESTED` (0 người dùng thật ngoài nhóm thử sản phẩm, chưa thử giọng Việt thật qua Whisper/Piper). | **Điểm yếu lớn nhất trước giám khảo (`1/5` điểm).** Tổ chức test thực tế 10–15 sinh viên + 2 HR theo checklist 14 bước (`docs/COMPETITION_DEMO.md`), ghi nhận số liệu & feedback thật (cả điểm khen lẫn điểm chê). | 1–2 ngày |
| **EVAL-04** | **P1** | Candidate (`/jobs/[slug]/apply`) | `P1-04` PDF Preview đã sửa ở 5.9B (`window` `Escape` + `isolate` iframe) và deploy lên `dc4d6febf4f4`, nhưng chưa đăng nhập Candidate để nghiệm thu live lần cuối. | Xác minh live 5 phút trên tài khoản Candidate; nếu Chromium PDF plugin vẫn che nền tối, chuyển mặc định sang thẻ xem tóm tắt + nút `Mở PDF tab mới` / `Tải PDF`. | 1 giờ |
| **EVAL-05** | **P2** | Candidate (`/jobs`) | Thẻ việc làm trên `/jobs` không hiển thị tag kỹ năng (`Java`, `ReactJS`, `SQL`) khiến ứng viên phải click vào từng tin để biết yêu cầu kỹ thuật. | Hiển thị tối đa 3–4 skill chips gọn gàng ngay trên Job Card (dùng dữ liệu `skills` sẵn có nếu API list trả về, hoặc giữ gọn). | 3 giờ |
| **EVAL-06** | **P2** | Public (`/companies`) | Mô tả công ty rập khuôn (`"Doanh nghiệp hoạt động trong lĩnh vực..."`), thiếu số việc đang mở & huy hiệu xác minh trên thẻ, card #3 hơi mờ lúc stagger mount (`fe60a/03-companies-1440.png`). | Viết lại bio demo tự nhiên, hiện số việc đang tuyển + badge xác minh trên thẻ, bỏ opacity stagger chậm. | 2 giờ |
| **EVAL-07** | **P2** | Admin (`/admin/ai-usage`, `/admin/payments`, `/admin/reports`) | `/admin/ai-usage` hiện câu debug `"Backend chưa tính chi phí..."` trên KPI chính + raw `#14/#15`; `/admin/payments` thiếu KPI doanh thu; `/admin/reports` trống `0` dòng. | Đổi nhãn KPI AI Usage sang `"Chế độ tiết kiệm (RULES)"` hoặc ẩn thẻ chưa có số liệu; thêm KPI tổng hợp trên Payments; seed 2 báo cáo mẫu trong demo stack. | 0.5 ngày |
| **EVAL-08** | **P3** | Public (`/`, `/login`) | Nút `"Tạm dừng"` dưới Robot Hero hơi lạc tông; card đăng nhập nhanh local bị xuống 2 dòng chữ `Nhà tuyển dụng` / cắt email bằng `...`. | Thu gọn nút `"Tạm dừng"` thành icon tinh tế có tooltip; căn lại lưới quick-login local trên `/login`. | 1 giờ |
| **EVAL-09** | **P4** | Experienced / Growth | Thiếu review văn hóa công ty, bộ lọc `skillId` trong Candidate Discovery (HTTP 422), embedding semantic matching, tách GPU Voice Worker, CI/CD Trivy scan. | **Không làm trước cuộc thi** — đưa vào lộ trình sau cuộc thi. | Sau thi |

---

## 2. Feature Gap Analysis (Giữ / Nâng cấp / Ẩn khỏi Demo / Không làm)
- **Đủ tốt để làm điểm nhấn Demo:** Intelligent CV Studio (12 mẫu + Photo Studio + CV Quality Engine), AI Career Studio (Shared Context Bar + Explainable Matching V2), Interview Coach 3 chế độ (`TEXT` + `LOCAL_VOICE` offline), Job Safety Panel, Recruiter ATS + Application Snapshot, Admin Company Verification & Job Risk Filter.
- **Có nhưng đang làm mất điểm (Phải sửa hoặc ẩn khỏi demo):** `/pricing` (thiếu CTA + lỗi role leak), dữ liệu demo 6/6 `"DN chưa xác minh"`, `/admin/reports` trống `0`, `/admin/ai-usage` lộ thông báo kỹ thuật.
- **Không nên đầu tư thêm trước cuộc thi:** Không thêm microservice mới, không tự train model mới, không xây mạng xã hội/chat realtime mới, không làm app mobile native.

---

## 3. Lộ trình Ưu tiên theo Quỹ thời gian còn lại

### Nếu chỉ còn 1 NGÀY (Sinh tồn trước Demo)
1. Sửa `/pricing` (`EVAL-02`: thêm CTA + sửa lỗi `"Gói đang dùng"` cho Admin/Recruiter) — `2h`.
2. Chuẩn bị 1 bộ dữ liệu demo sạch (isolated demo stack hoặc cập nhật seed demo) có doanh nghiệp `VERIFIED`, JD tự nhiên, hạn nộp đa dạng và 2 báo cáo mẫu (`EVAL-01`) — `3h`.
3. Xác minh live `P1-04` PDF Preview trên tài khoản Candidate (`EVAL-04`) + chạy diễn tập demo 10 phút **có thử ngắt Wi-Fi** — `2h`.

### Nếu còn 3 NGÀY (Đủ sức cạnh tranh giải cao)
- Toàn bộ lộ trình **1 ngày** +
4. Thực hiện **Human Validation thực tế** với 10–15 sinh viên & 2 HR (thu âm giọng Việt thật qua Whisper/Piper, xuất thử PDF, thu thập 1 trang phản hồi định lượng `EVAL-03`) — `1.5 ngày`.
5. Sửa `/admin/ai-usage` (bỏ câu debug), thêm skill chips lên `/jobs` cards (`EVAL-05`, `EVAL-07`) — `0.5 ngày`.

### Nếu còn 7 NGÀY
- Toàn bộ lộ trình **3 ngày** +
6. Polish `/companies` (`EVAL-06`) & `/login` (`EVAL-08`).
7. Kiểm tra xuất hàng loạt 12 mẫu Design PDF (Browser Print) bằng synthetic CV tiếng Việt dài.
8. Chạy thử clean clone hoàn chỉnh trên **1 máy laptop khác** của thành viên nhóm theo đúng `docs/GETTING_STARTED.md`.
9. Chạy OWASP Dependency-Check / Trivy cho Backend & Docker images.

### Nếu còn 14 NGÀY
- Toàn bộ lộ trình **7 ngày** +
10. Triển khai bản Pilot thật lên **1 VPS 8 GB** (Nginx HTTPS TLS, bỏ Mailpit, SMTP thật) theo `docs/DEPLOYMENT.md`.
11. Mời 1–2 CLB sinh viên & 2–3 SME thật dùng thử 1 tuần để có số liệu thật đưa vào slide cuộc thi.

### Sau cuộc thi (Post-Competition)
- Mở lại bộ lọc `skillId` trong Candidate Discovery; bổ sung semantic embedding cho Matching V3; nâng Job Risk Calibration đạt 6/6 targets; tách Voice Worker GPU; chạy soak/load test 100+ CCU & đăng ký tuân thủ pháp lý sàn tuyển dụng.

---

## 3B. Proposal Chi tiết cho Phase 6.0C — Product Differentiation (Chờ phê duyệt, CHƯA tự triển khai)

### Proposal 1: Personalized Career Journey Lite
- **Vấn đề người dùng:** Sinh viên mới vào website thấy nhiều tính năng rời rạc (Profile, CV Builder, Jobs, AI Studio, My Jobs) nhưng không biết bước tiếp theo nào mang lại giá trị cao nhất.
- **User Flow & Mô tả UI:** Một dải thẻ dẫn hướng gọn (`4 bước: Hoàn thiện Hồ sơ/CV → Chọn việc mục tiêu → Xem Matching V2 & kỹ năng thiếu → Luyện phỏng vấn & Ứng tuyển`) đặt trên `/my-jobs/overview` (không dùng `%` tiến độ giả, chỉ hiển thị trạng thái thực tế từ dữ liệu đã có: *Đã có CV / Chưa có CV*, *Đã lưu việc / Chưa lưu*, *Số đơn đã nộp*).
- **API / Data hiện có:** `useStore` (`cvs`, `savedJobIds`, `applications`, `profile`) — **0 migration, 0 bảng DB mới, 0 microservice mới**.
- **File dự kiến thay đổi:** `frontend/components/CandidateOverview.jsx` + 1 file test mới.
- **Effort & Rủi ro:** `0.5 ngày`, rủi ro rất thấp (thuần hiển thị điều hướng từ state thật).
- **Acceptance Criteria:** Không bịa `%` tiến độ, không tự gọi AI, mọi CTA dẫn đến route thật, 0 overflow trên `375/768/1440px`.

### Proposal 2: Skill Gap & Career Action Plan (Từ kết quả Matching V2)
- **Vấn đề người dùng:** Sau khi xem điểm Matching V2 trên `/ai-studio`, ứng viên thấy danh sách kỹ năng thiếu nhưng chưa có thứ tự hành động rõ ràng (nên làm gì trước, làm gì sau).
- **User Flow & Mô tả UI:** Ngay dưới kết quả Matching V2 hiện có trong `BackendAiStudio.jsx`, bổ sung khối **"Kế hoạch hành động đề xuất"** chia 3 nhóm hành động có thứ tự ưu tiên từ dữ liệu thật của V2:
  1. *Ưu tiên 1 (Kỹ năng bắt buộc còn thiếu — `missingRequiredSkills`):* Gợi ý ôn tập/bổ sung dự án thực tế (chỉ ghi nếu ứng viên thực sự có kinh nghiệm, tuyệt đối không bịa).
  2. *Ưu tiên 2 (Kỹ năng liên quan đã có — `relatedSkills` & `experienceMatch`):* Nút mở thẳng CV Builder để làm rõ kinh nghiệm liên quan đang có trong CV.
  3. *Ưu tiên 3 (Chuẩn bị phỏng vấn):* Nút chuyển sang tab `Luyện phỏng vấn` giữ nguyên `cvId` & `jobId` đang chọn (không tự tạo phiên hay trừ quota).
- **API / Data hiện có:** `adaptMatchingResult()` từ `POST /api/ai/match-v2` (`missingRequiredSkills`, `missingPreferredSkills`, `relatedSkills`, `experienceMatch`) — **0 gọi Gemini, 0 đổi scoring**.
- **File dự kiến thay đổi:** `frontend/components/BackendAiStudio.jsx`, `frontend/lib/ai-studio-helpers.js`, `frontend/tests/fe55b-matching-v2-ux.test.mjs`.
- **Effort & Rủi ro:** `0.5–1 ngày`, rủi ro rất thấp.
- **Acceptance Criteria:** Chỉ hiển thị khi đã có kết quả Matching V2 thật; không tự chạy Matching; không bịa kỹ năng/kinh nghiệm; không gọi điểm là xác suất trúng tuyển.

### Proposal 3: Recruitment Trust Center (`/trust` hoặc khu vực hướng dẫn trong `/help`)
- **Vấn đề người dùng:** Ứng viên chưa hiểu rõ khác biệt giữa *"DN chưa xác minh"* với *"Tin có dấu hiệu cần thận trọng"*, còn doanh nghiệp nhỏ lo ngại bị hiểu nhầm là lừa đảo.
- **User Flow & Mô tả UI:** Bổ sung mục **"Trung tâm An toàn Tuyển dụng"** trong `/help` (tái sử dụng `HelpCenterClient.jsx`, không cần tạo nhiều route mới) giải thích rõ 5 phần:
  1. Ý nghĩa 4 trạng thái xác minh doanh nghiệp (`VERIFIED`, `PENDING`, `UNVERIFIED`, `REJECTED`).
  2. Các dấu hiệu cần thận trọng (thu phí, đặt cọc, thu nhập phi thực tế...) và lưu ý **giới hạn Job Risk Engine** (chỉ là tín hiệu hỗ trợ kiểm duyệt, không kết luận lừa đảo tuyệt đối).
  3. Cách ứng viên gửi báo cáo tin tuyển dụng đáng ngờ.
  4. Quy trình Admin kiểm duyệt thủ công.
  5. Ghi rõ hiện tại hệ thống **chưa** có cổng khiếu nại tự động cho doanh nghiệp (doanh nghiệp liên hệ kênh hỗ trợ/Admin để bổ sung hồ sơ xác minh).
- **API / Data hiện có:** Nội dung hướng dẫn tĩnh minh bạch, liên kết tới `/jobs`, `/recruiter/company`.
- **File dự kiến thay đổi:** `frontend/components/HelpCenterClient.jsx`, liên kết từ `JobSafetyPanel.jsx`.
- **Effort & Rủi ro:** `0.5 ngày`, rủi ro cực thấp.
- **Acceptance Criteria:** Không tuyên bố quy trình khiếu nại tự động đã tồn tại; ngôn ngữ trung thực, dễ hiểu; 0 overflow mobile/desktop.

---

## 4. Top 10 Việc Đáng Đầu tư Nhất (Xếp theo ROI)
1. **Human Validation thật (10–15 sinh viên + 2 HR)** — lấp lỗ hổng lớn nhất (`1/5` → `4/5`).
2. **Làm sạch bộ dữ liệu Demo** (DN `VERIFIED`, JD tự nhiên, không còn `"Hồ sơ mẫu..."` và `6/6 DN chưa xác minh`).
3. **Sửa `/pricing`** (thêm CTA + quyền lợi gói DN + chặn lỗi Admin thấy `"Gói đang dùng"`).
4. **Nghiệm thu live `P1-04` PDF Preview** trên tài khoản Candidate.
5. **Diễn tập Demo 10 phút + 40 câu phản biện giám khảo** (kể cả kịch bản mất Internet).
6. **Bỏ thông báo debug kỹ thuật trên `/admin/ai-usage`** & bổ sung KPI cho `/admin/payments`.
7. **Hiển thị skill tags trên thẻ `/jobs`** để ứng viên quét nhanh như ITviec.
8. **Hoàn thiện thẻ `/companies`** (bio tự nhiên + số việc đang mở + huy hiệu xác minh).
9. **Chạy thử clean clone thực tế trên máy thứ 2 của nhóm** xác minh `GETTING_STARTED.md`.
10. **Xuất & kiểm tra lại đủ 12 file Design PDF** trước ngày thuyết trình.
