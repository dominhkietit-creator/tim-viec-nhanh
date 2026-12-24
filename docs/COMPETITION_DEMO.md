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
| **9:00–10:30** | **6. Kiến trúc, Bảo mật & Số liệu** | Slide kiến trúc | 5 Spring Boot microservices + Next.js 16 + MySQL 8.4 (`~2.53 GiB` RAM idle), `SEC-01..05` (`0` npm CVEs, streaming `413`, ZIP bomb `422`), `89.8 RPS` (`c=10`, `0%` lỗi), **`687/687` tests PASS**. |

---

## 2. Phương án Dự phòng (Offline / Gemini Unavailable Fallback)
- **Mất Internet / hết quota Gemini:** Toàn bộ Job Search, CV Builder 12 mẫu, CV Quality Engine, Matching V2, Job Risk, Interview `TEXT` và `LOCAL_VOICE` (Faster-Whisper + Piper) chạy **100% cục bộ trên Docker localhost**.
- **Phòng thi ồn:** Chuyển ngay sang chế độ `TEXT` ngay trong phòng luyện phỏng vấn mà không mất phiên.

---

## 3. Danh sách 14 Hạng mục Kiểm thử Người thật (Human Validation — Trạng thái: `NOT TESTED`)
1. Tạo & chỉnh sửa CV từ đầu.
2. CV Quality Review.
3. Matching V2 trên CV & JD thật.
4. Đọc và đánh giá cảnh báo Recruitment Safety.
5. Interview `TEXT`.
6. Interview `LOCAL_VOICE`.
7. Thu âm tiếng Việt tự nhiên *(chỉ bật micro khi người dùng đồng ý trực tiếp)*.
8. Đọc thuật ngữ kỹ thuật tiếng Anh.
9. Nghe giọng đọc Piper TTS.
10. Duyệt & sửa transcript trước khi nộp.
11. Xuất PDF thiết kế A4 từ trình duyệt.
12. Vòng đời Candidate end-to-end.
13. Vòng đời Recruiter ATS end-to-end.
14. Vòng đời Admin moderation end-to-end.
