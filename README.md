# Tìm Việc Nhanh — Nền tảng Tuyển dụng & Trợ lý Nghề nghiệp AI

**Tìm Việc Nhanh** là nền tảng tuyển dụng hai chiều kết hợp trợ lý nghề nghiệp AI dành cho sinh viên, người tìm việc và doanh nghiệp tại Việt Nam. Hệ thống được xây dựng theo kiến trúc Microservices (**5 Spring Boot services + Next.js 16 + MySQL 8.4**), tối ưu để chạy gọn nhẹ bằng Docker Desktop và sẵn sàng trình diễn hoặc triển khai VPS.

---

## 1. Vấn đề thực tế & Đối tượng sử dụng
- **Sinh viên & Ứng viên:** Thường gặp khó khăn khi trình bày CV chuẩn ATS, không biết CV còn thiếu kỹ năng gì so với JD, thiếu môi trường luyện phỏng vấn thực tế và khó nhận diện tin tuyển dụng có dấu hiệu rủi ro.
- **Nhà tuyển dụng (Recruiter):** Cần quy trình quản lý tin đăng, sàng lọc hồ sơ (ATS), lưu trữ bản chụp CV bất biến tại thời điểm ứng tuyển (Application Snapshot), đặt lịch phỏng vấn và gửi Offer minh bạch.
- **Quản trị viên (Admin):** Cần công cụ xác minh pháp nhân doanh nghiệp, kiểm duyệt tin tuyển dụng gắn cảnh báo rủi ro, quản lý gói dịch vụ, thanh toán và báo cáo vi phạm.

---

## 2. Bốn công nghệ AI & Phân tích chủ lực
1. **Intelligent CV Studio:** 12 mẫu CV thiết kế khổ A4, trình chỉnh sửa trực tiếp kéo thả section, Photo Studio chỉnh ảnh chân dung, **CV Quality Engine** đánh giá cấu trúc & gợi ý cải thiện an toàn không bịa thành tích (`p50 < 0.1 ms`), xuất PDF thiết kế và PDF ATS một cột.
2. **Explainable CV–Job Matching V2:** Engine so khớp có giải thích (`RULES_EXPLAINABLE_V2`) hỗ trợ chuẩn hóa alias tiếng Việt/Anh, tách kỹ năng bắt buộc / ưu tiên / liên quan, phân tích kinh nghiệm có ngữ cảnh và phân biệt rõ **thiếu dữ liệu** với **điểm thấp** (`p50 < 0.25 ms`, bảo toàn song song V1).
3. **Recruitment Safety (Job Risk Engine):** Hệ thống cảnh báo rủi ro tin tuyển dụng gồm 12 quy tắc phân tích ngữ cảnh tiếng Việt, giải thích tín hiệu cụ thể và tách biệt rõ trạng thái xác minh doanh nghiệp với rủi ro nội dung tuyển dụng.
4. **AI Interview Coach (3 chế độ):**
   - `TEXT`: Luyện trả lời theo JD và nhận phản hồi coaching.
   - `LOCAL_VOICE`: Phỏng vấn giọng nói **100% offline** trong Docker dùng **Faster-Whisper** (`small-int8`) và **Piper Vietnamese** (`vi_VN-vais1000-medium`) theo chế độ turn-based có duyệt transcript trước khi nộp.
   - `GEMINI_LIVE`: Đối thoại trực tiếp khi cấu hình `GEMINI_API_KEY` (tự động fallback an toàn sang `RULES` khi không có key).

---

## 3. Giao diện tiêu biểu

| Trang chủ & Trợ lý AI | Khám phá việc làm & Bộ lọc | AI Career Studio (Matching V2) |
|---|---|---|
| ![Trang chủ](docs/assets/01-homepage-hero.png) | ![Tìm việc làm](docs/assets/02-jobs-discovery.png) | ![AI Studio](docs/assets/03-ai-studio-matching.png) |

---

## 4. Kiến trúc tổng quan

```mermaid
flowchart LR
  User["Trình duyệt (Public / Candidate / Recruiter / Admin)"] --> FE["Frontend (Next.js 16 · :3000)\nProxy + Local Voice (Whisper/Piper)"]
  FE --> AUTH["auth-user-service (:8081)"]
  FE --> CV["cv-service (:8082)\nPDFBox ATS Export"]
  FE --> JOB["job-recruitment-service (:8083)\nATS · Risk · Notifications"]
  FE --> AI["ai-service (:8084)\nMatching V1/V2 · Interview · Review"]
  FE --> SUB["subscription-service (:8085)\nPlans · Quota · Payments"]
  AUTH & CV & JOB & AI & SUB --> DB[("MySQL 8.4 (:3306)\n5 Logical Databases")]
  AUTH & JOB --> MAIL["Mailpit (:8025, Local Dev)"]
```

---

## 5. Tech Stack
- **Frontend:** Next.js `16.5.0` (App Router, Turbopack), React `19`, Tailwind CSS `4`, Lucide Icons, Node.js `24`.
- **Backend:** Java `21`, Spring Boot `3.5`, Spring Security (JWT + `X-Internal-Token`), Spring Data JPA, OpenFeign, Flyway (`V1`–`V17`), Apache PDFBox.
- **Local Voice Runtime:** Python 3, Faster-Whisper `1.2.1` (`ctranslate2`), Piper TTS `1.9.2` (`vi_VN-vais1000-medium`).
- **Database & Infra:** MySQL `8.4`, Docker Compose, Mailpit (local email sandbox).

---

## 6. Quick Start (Windows PowerShell + Docker Desktop)

> Xem hướng dẫn chi tiết từng bước tại **[docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)**.

```powershell
# 1. Clone dự án và chuyển đúng nhánh làm việc
git clone https://github.com/dominhkietit-creator/tim-viec-nhanh.git
cd tim-viec-nhanh

# 2. Khởi động toàn bộ 8 container (tự tạo .env cục bộ nếu chưa có)
.\start-docker.cmd

# 3. Kiểm tra trạng thái container (8/8 healthy)
docker compose ps
```

- **Website:** `http://localhost:3000`
- **Mailpit (hộp thư local dev):** `http://localhost:8025`
- **Dừng hệ thống:** `.\stop-docker.cmd`

### Chạy Native không cần Docker (Windows PowerShell)
```powershell
# 1. Kiểm tra JDK 21+, Maven, Node 20+, MySQL cục bộ & cổng
.\check-environment.cmd

# 2. Khởi động Full Native Stack (DB riêng tvn_local_*_db, tách biệt Docker Shared)
.\start-local.cmd -DryRun
.\start-local.cmd

# 3. Dừng an toàn đúng tiến trình do script tạo
.\stop-local.cmd

# 4. Hoặc chỉ chạy Frontend kết nối Backend test dùng chung được cấp quyền
.\start-frontend.cmd -Port 3001 -BackendUrl http://localhost:3000
```

---

## 7. Kiểm thử nhanh

```powershell
# Backend (toàn bộ 6 modules — 458 tests)
cd backend
mvn test

# Frontend (ESLint + 229 unit/security/behavior tests + 67-route production build)
cd ..\frontend
npm run lint
npm test
npm run build
```

---

## 8. Tài liệu chính thức
- [Hướng dẫn cài đặt & chạy dự án (GETTING_STARTED.md)](docs/GETTING_STARTED.md)
- [Tổng hợp toàn bộ chức năng (FEATURES.md)](docs/FEATURES.md)
- [Luồng nghiệp vụ chính (BUSINESS_FLOWS.md)](docs/BUSINESS_FLOWS.md)
- [Kiến trúc hệ thống (SYSTEM_ARCHITECTURE.md)](docs/SYSTEM_ARCHITECTURE.md)
- [Hệ thống AI & Benchmarks (AI_SYSTEM.md)](docs/AI_SYSTEM.md)
- [API Contract (API_CONTRACT.md)](docs/API_CONTRACT.md)
- [Bảo mật hệ thống (SECURITY.md)](docs/SECURITY.md)
- [Hướng dẫn kiểm thử (TESTING_GUIDE.md)](docs/TESTING_GUIDE.md)
- [Quy ước phát triển nhóm (DEVELOPMENT_GUIDE.md)](docs/DEVELOPMENT_GUIDE.md)
- [Kế hoạch triển khai VPS (DEPLOYMENT.md)](docs/DEPLOYMENT.md)
- [Kịch bản trình diễn cuộc thi (COMPETITION_DEMO.md)](docs/COMPETITION_DEMO.md)
- [Các giới hạn hiện tại (KNOWN_LIMITATIONS.md)](docs/KNOWN_LIMITATIONS.md)
- [Báo cáo tinh gọn Repository (REPOSITORY_CLEANUP_REPORT.md)](docs/REPOSITORY_CLEANUP_REPORT.md)

---

## 9. Giới hạn minh bạch (Known Limitations)
- **Human Validation:** `NOT TESTED` (chưa có phiên đánh giá mù bởi chuyên gia tuyển dụng thật).
- **Job Risk Calibration:** `PARTIAL` (đạt 4/6 mục tiêu trên holdout v2, chỉ mang tính cảnh báo hỗ trợ kiểm duyệt, không kết luận lừa đảo tuyệt đối).
- **Local Voice (Faster-Whisper + Piper):** Chế độ **turn-based** (không phải realtime; `p50 ~7.6s` STT trên 2 vCPU CPU-only).
- Chi tiết đầy đủ tại [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).
