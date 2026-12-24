# Luồng Nghiệp vụ Chính (Business Flows)

Mô tả các luồng nghiệp vụ thực tế đang vận hành trong hệ thống **Tìm Việc Nhanh** (không vẽ thêm thành phần chưa tồn tại như Kafka hay Redis).

---

## 1. Xác thực JWT & Single-Flight 401 Refresh
- **Actor:** Candidate / Recruiter / Admin.
- **Flow:** Đăng nhập (`POST /api/auth/login`) → nhận `accessToken` + `refreshToken`. Mọi request kế tiếp gửi `Authorization: Bearer <token>` (tuyệt đối không gửi header giả danh `X-User-Id`). Khi gặp `HTTP 401`, `apiClient` gom đồng thời thành **1 lần refresh duy nhất** (`POST /api/auth/refresh`, giới hạn retry = 1); `HTTP 403` không bao giờ tự refresh; các `POST` không idempotent và `FormData` upload không bao giờ tự replay.

---

## 2. Tạo CV, Chỉnh sửa, Phiên bản & Hai luồng PDF
```mermaid
flowchart LR
  Edit["Chỉnh sửa CV Builder V2\n(12 mẫu + Photo Studio)"] --> Save["PUT /api/cvs/{id}\n(expectedVersion optimistic lock)"]
  Save --> Rev["Lưu Revision History\n(Hỗ trợ khôi phục)"]
  Save --> DesignPDF["Xuất PDF Thiết kế\n(Browser Print A4 · 12 mẫu)"]
  Save --> AtsPDF["Tải PDF ATS 1 cột\n(Backend PDFBox · /api/cvs/{id}/pdf)"]
```
- **Quy tắc nghiệp vụ:** Mọi chỉnh sửa CV dùng `expectedVersion` để tránh ghi đè song song (HTTP `409`). Trước khi xuất PDF hoặc nộp hồ sơ, **Placeholder Guard** cảnh báo nếu còn đoạn giữ chỗ từ gợi ý cải thiện chưa điền dữ liệu thật. Ảnh chân dung CV lưu tách biệt với avatar tài khoản (`POST /api/cvs/{id}/portrait`).

---

## 3. Ứng tuyển & Application Snapshot bất biến
```mermaid
sequenceDiagram
  actor C as Candidate
  participant FE as Frontend (/jobs/[slug]/apply)
  participant JOB as job-recruitment-service
  participant CV as cv-service

  C->>FE: Chọn CV (ghi nhận expectedVersion) & nhập Cover Letter
  FE->>JOB: POST /api/applications (jobId, cvId, expectedVersion)
  JOB->>CV: GET /internal/cvs/{cvId} (X-Internal-Token)
  CV-->>JOB: Kiểm tra ownership + version + ẩn hiddenSections
  alt Version thay đổi (409)
    JOB-->>FE: HTTP 409 CV_VERSION_CONFLICT (không tự retry, giữ nguyên Cover Letter)
  else Hợp lệ
    JOB->>JOB: Lưu Application + CV Snapshot bất biến
    JOB-->>FE: HTTP 201 Created
  end
```

---

## 4. AI Career Studio (CV Review → Matching V2 → Interview Coach)
- **Shared Context Bar:** Chọn CV & Tin tuyển dụng mục tiêu 1 lần, tự động giữ nguyên khi chuyển giữa 3 tab **Phân tích CV**, **So khớp V2**, và **Luyện phỏng vấn** (không tự động gọi AI hay trừ quota khi đổi lựa chọn).
- **Explainable Matching V2:** Gửi `POST /api/ai/match-v2` (khi `AI_MATCHING_V2_ENABLED=true`, ngược lại dùng V1) → trả điểm tổng, kỹ năng bắt buộc khớp/thiếu, kỹ năng ưu tiên, kỹ năng liên quan, phân tích kinh nghiệm và độ đầy đủ dữ liệu (`INSUFFICIENT` giữ `null`, không biến thành `0%`).
- **AI Interview Coach (3 chế độ):**
  - `TEXT`: Trả lời văn bản → nhận điểm & coaching từng câu.
  - `LOCAL_VOICE`: Ghi âm → `POST /api/interview-transcript` (Faster-Whisper STT, `sttMaxConcurrent=1`) → **Bắt buộc ứng viên duyệt/sửa transcript** → gửi chấm điểm → `POST /api/interview-voice` (Piper TTS, `ttsMaxConcurrent=2`).
  - `GEMINI_LIVE`: Chỉ bật khi có capability hợp lệ; fallback an toàn sang `TEXT` khi lỗi.

---

## 5. Vòng đời Tuyển dụng phía Nhà tuyển dụng & Quản trị viên
1. **Xác minh doanh nghiệp:** Recruiter cập nhật pháp nhân + tải tài liệu riêng tư → gửi xác minh (`PENDING`) → Admin kiểm tra trên `/admin/companies` → `VERIFIED` / `NEEDS_ADDITIONAL_DOCUMENTS` / `REJECTED` (hoặc `REVOKED` sau này). Doanh nghiệp mới tạo chưa nộp ở trạng thái `UNVERIFIED`.
2. **Đăng tin & Kiểm duyệt Job Risk:** Recruiter tạo tin (`DRAFT`) → gửi duyệt (`PENDING_REVIEW`) → `JobRiskEvaluator` chấm 12 quy tắc ngữ cảnh tiếng Việt → Admin lọc theo trạng thái & mức rủi ro trên `/admin/jobs` → `PUBLISHED` hoặc `HIDDEN` (bắt buộc nhập `rejectionReason`).
3. **ATS → Phỏng vấn → Offer → Tuyển dụng:** Recruiter xem đơn & **CV Snapshot** → sàng lọc (`REVIEWED` / `SHORTLISTED`) → đặt lịch phỏng vấn (`INTERVIEWING`) → gửi Offer (`OFFERED`, hỗ trợ thu hồi & gửi Offer thay thế) → Ứng viên chấp nhận (`HIRED`). Toàn bộ biến động đẩy thông báo In-app (`GET /api/notifications/me`).
4. **Subscription & Quota:** Gói dịch vụ quản lý hạn mức đăng tin, khám phá ứng viên và lượt AI (`subscription-service`); khi trừ quota đều kiểm tra atomic và trả lỗi rõ ràng khi hết hạn mức.
