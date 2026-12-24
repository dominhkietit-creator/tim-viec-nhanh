# Các Giới hạn Hiện tại (Known Limitations)

Tài liệu ghi nhận trung thực toàn bộ các giới hạn kỹ thuật và hạng mục chưa kiểm chứng ở thời điểm hiện tại để đội ngũ phát triển và ban giám khảo đánh giá chính xác.

1. **Human Validation (`NOT TESTED`):** Toàn bộ benchmark Matching V2, CV Quality Engine, Job Risk và Local Voice hiện được đo trên bộ dữ liệu tổng hợp / holdout trong phòng lab; chưa thực hiện phiên kiểm thử người thật với chuyên gia tuyển dụng và sinh viên (xem checklist 14 hạng mục trong `docs/COMPETITION_DEMO.md`).
2. **Job Risk Calibration (`PARTIAL`):** Engine 5.4C đạt `4/6` calibration targets (Accuracy `0.875`, Macro-F1 `0.868` trên 96 holdout cases). Chỉ mang tính cảnh báo hỗ trợ kiểm duyệt, **không** khẳng định tuyệt đối một tin tuyển dụng là lừa đảo.
3. **Local Voice Latency (Turn-based, không phải Realtime):** Faster-Whisper (`small-int8`) đạt `p50 = 7.64 s` và Piper TTS `p50 = 4.08 s` trên CPU-only (`2 vCPU / 2 GiB`). Đã thiết kế luồng turn-based có duyệt transcript và giới hạn đồng thời (`STT=1`, `TTS=2`) để chống OOM.
4. **PDF Preview (`P1-04`) & 12 Design PDFs (`PARTIAL`):**
   - Bản sửa `P1-04` (`window` `Escape` listener + `isolate` iframe layer trong `JobApplication.jsx`) đã PASS unit test (`229/229`) nhưng đang chờ qua Deployment Gate 5.9B để nghiệm thu lại trực tiếp trên trình duyệt Candidate.
   - Luồng xuất 12 mẫu Design PDF (trình duyệt) và PDF ATS 1 cột (PDFBox) có bố cục khác nhau theo thiết kế; 12 mẫu Design PDF chưa chạy xuất lại hàng loạt file mới trong đợt 5.9B.
5. **Live Chaos Fault Injection & High-CCU Load Test (`PARTIAL` / `NOT TESTED`):**
   - Đã xác minh chịu tải nhẹ read-only `c = 1, 5, 10` (`89.8 RPS`, `p95 = 136.21 ms`, `0%` lỗi). Chưa chạy soak/stress test `c = 50–100+` hay tắt container chaos trên môi trường staging riêng do giới hạn RAM host (`7.46 GiB` Docker pool).
6. **Browser Core Web Vitals (`LCP/CLS/INP`) & Maven/Docker Trivy Scan (`NOT TESTED`):**
   - `webview_browser` sandbox không hỗ trợ `page.evaluate()` đọc `PerformanceObserver`; đã đo wall-clock `load` (`829–1,269 ms`) và bundle size (`2,535.6 KB` tổng 90 JS chunks).
   - `npm audit` xác nhận **`0` CVEs** phía Frontend; quét CVE tự động Maven/Docker bằng OWASP/Trivy cần tích hợp ở bước CI/CD.
7. **Hai service thay đổi ở Phase 5.9B chờ Deploy lên Shared:** `job-recruitment-service` (N+1 `O(1)` + `unverified` count) và `frontend` (`P1-04`) đã PASS toàn bộ `687/687` tests ở mã nguồn, đang dừng tại Gate chờ phê duyệt rebuild lên `localhost:3000`.
