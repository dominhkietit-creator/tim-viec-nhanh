# Hệ thống AI, Phân tích & Benchmarks (AI System)

Tài liệu phân định trung thực giữa **thuật toán quy tắc có giải thích (rule-based)**, **mô hình pretrained offline**, và **nhà cung cấp AI tạo sinh bên ngoài (Gemini)**. Nhóm **không** tuyên bố mô hình pretrained là mô hình tự huấn luyện.

---

## 1. Bốn trụ cột công nghệ

### A. Intelligent CV Studio (`frontend/lib/cv-quality-engine.js` + `cv-service`)
- **Bản chất:** Deterministic rule-based engine (`CV Quality Engine`) kết hợp 12 mẫu thiết kế CV Builder V2 & Photo Studio.
- **Khả năng:** Kiểm tra cấu trúc, độ đọc ATS (`STRUCTURED_BUILDER` vs `SCANNED_PDF`), phát hiện nội dung thiếu định lượng và đề xuất cải thiện an toàn (**không bao giờ tự bịa số liệu hay kỹ năng không có trong CV**), kèm Placeholder Guard trước khi xuất PDF hoặc ứng tuyển.
- **Benchmark thực đo:** 24-CV frozen holdout: `Precision = 1.000`, `Recall = 1.000`; độ nhạy thuộc tính (tên, giới tính, tuổi, ảnh, tôn giáo): `100%` bất biến; tốc độ `p50 = 0.039 ms`, `p95 = 0.158 ms` (200 samples).

### B. Explainable CV–Job Matching V1 & V2 (`ai-service`)
- **Bản chất:** Deterministic rule-based engine (`MatchingEngine` V1 bảo toàn nguyên vẹn; `MatchingEngineV2` kích hoạt qua cờ `AI_MATCHING_V2_ENABLED=true`).
- **Nâng cấp V2:** `SkillNormalizer` (chuẩn hóa alias Việt/Anh như `JS`, `K8s`, `SpringBoot`, `CSKH`), tách kỹ năng bắt buộc / ưu tiên / liên quan, `ExperienceMatcher` (gộp khoảng thời gian trùng lặp), và phân biệt **thiếu dữ liệu (`INSUFFICIENT` → `null`)** với **điểm thấp**.
- **Benchmark thực đo (24-Family Multi-Industry, 144 cặp / 72 pairwise, SHA-256 frozen):**
  - Pairwise Accuracy (All & Unseen Holdout): **`1.000`**, Required Skill Precision/Recall: **`1.000`**, Critical False-Positive Alias: **`0`**, Alias Recovery Advantage: **`+13` họ kỹ năng** so với V1.
  - Historical 150-pair benchmark: V1 `0.923` → V2 **`1.000`**.
  - Độ trễ warm-up (Java 21, 3–30 skills): V1 `p50 = 6.3–8.2 µs`; V2 `p50 = 72.5–237.7 µs` (`p99 < 0.6 ms`).
- **Tuyên bố trung thực:** Matching Score phản ánh độ tương đồng kỹ năng/kinh nghiệm trên văn bản CV–JD, **không phải xác suất trúng tuyển**.

### C. Recruitment Safety — Job Risk Engine (`job-recruitment-service`, frozen từ 5.4C)
- **Bản chất:** Deterministic 12-rule evaluator phân tích ngữ cảnh tiếng Việt (thu phí, yêu cầu đặt cọc, liên hệ kênh ngoài bất thường, mức lương bất hợp lý...) và phân tách rõ **xác minh doanh nghiệp** với **rủi ro nội dung tin**.
- **Benchmark thực đo (Final Test Set v2 — 96 cases / 36 families):** Accuracy **`0.875`**, Macro-F1 **`0.868`**, đạt `4/6` calibration targets → Trạng thái calibration giữ trung thực là **`PARTIAL`**.
- **Tuyên bố trung thực:** Tín hiệu rủi ro chỉ mang tính cảnh báo hỗ trợ ứng viên và Admin kiểm duyệt, **không kết luận tin tuyển dụng là lừa đảo tuyệt đối**.

### D. AI Interview Coach (`ai-service` + `frontend/app/api/interview-*`)
- **3 chế độ độc lập:**
  1. `TEXT`: Luồng văn bản (chấm & coaching rule-based/hybrid).
  2. `LOCAL_VOICE` *(pretrained offline models trong container `frontend`, CPU-only)*:
     - **Faster-Whisper `small-int8`** (`1.2.1`, `ctranslate2 4.9.4`): Cold load `882.5 ms`; Warm 24 câu `p50 = 7.64 s`, `p95 = 11.03 s` (chế độ **turn-based**, không phải realtime; `sttMaxConcurrent = 1`, timeout `60s`).
     - **Piper `vi_VN-vais1000-medium`** (`1.9.2`, 22050 Hz): `p50 = 4.08 s`, `p95 = 10.10 s` (`ttsMaxConcurrent = 2`, timeout `12s`).
     - **Bắt buộc duyệt/chỉnh sửa transcript** trước khi gửi chấm điểm; không lưu audio vào `localStorage`; `AbortController` hủy tiến trình con khi client ngắt kết nối.
  3. `GEMINI_LIVE`: Đối thoại trực tiếp qua Gemini API khi có `GEMINI_API_KEY`; tự động fallback an toàn sang `TEXT` / `RULES` khi không có key hoặc hết quota.

---

## 2. Trạng thái Kiểm thử Người thật (Human Validation)
- **Human Validation:** **`NOT TESTED`** (toàn bộ benchmark trên là synthetic/holdout datasets trong phòng lab; cần thực hiện gói 14 hạng mục trong `docs/COMPETITION_DEMO.md` với người dùng thật trước khi tuyên bố PASS).
