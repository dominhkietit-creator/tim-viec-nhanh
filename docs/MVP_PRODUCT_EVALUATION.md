# Independent MVP Product Evaluation — Tìm Việc Nhanh (Phase 6.0A)

- **Vai trò đánh giá:** Đánh giá độc lập từ con số `0` trên góc nhìn Khách hàng khó tính, Sinh viên, Ứng viên có kinh nghiệm, HR SME, Admin, UX/UI, PM, Chuyên gia AI, Kiến trúc sư, Bảo mật, Nhà đầu tư và Ban giám khảo cuộc thi đổi mới sáng tạo.
- **Chế độ kiểm chứng:** `LIVE_BROWSER_VERIFIED` (`http://localhost:3000`, `1920x1080`, `1440x900`, `768x1024`, `390x844`, `375x844`, read-only, `0` console error, `0` HTTP `>= 400`) + `CODE_VERIFIED` + `COMPETITOR_RESEARCH` (8 sản phẩm công khai, host-verified). Không kế thừa hay ép đạt điểm 8.7/10 từ các phase trước.

---

## 1. First Impression Test (5 giây / 30 giây / 3 phút trên `/`)
- **Sau 5 giây (`LIVE_BROWSER_VERIFIED` — `fe60a/01-home-1920.png`):** Hiểu ngay đây là nền tảng tìm việc làm tích hợp trợ lý AI cho sinh viên/người tìm việc Việt Nam. Hero sạch, thanh tìm kiếm rõ, linh vật Robot 3D thân thiện, bố cục gọn trên cả `1920px`, `1440px` và `390px`.
- **Sau 30 giây (ĐIỂM MẤT NIỀM TIN NGAY LẬP TỨC):**
  1. **6/6 tin việc làm nổi bật trên trang chủ đều gắn nhãn `"DN chưa xác minh"`** ngay dưới tiêu đề `"CƠ HỘI VIỆC LÀM THỰC TẾ"`. Khách hàng mới lập tức nghi ngờ tính xác thực của sàn.
  2. **Dữ liệu có mùi "đồ án sinh viên / sinh tự động":** Cả 6 tin chỉ thuộc 2 công ty (`Nam Việt Software Studio` + `Phương Đông Mobile Tech`) nhưng tiêu đề lại ghép tên phụ mâu thuẫn (`· Gió Biển Studio`, `· Sen Lam`); mọi logo công ty đều là ô chữ 2 ký tự (`NV`, `PĐ`, `BM`); nút `"Tạm dừng"` dưới linh vật trông như nút trình phát video lạc lõng.
- **Sau 3 phút (`/jobs`, `/jobs/[slug]`, `/companies`, `/pricing`):**
  - Mở tin tuyển dụng thấy dòng đầu tiên ghi thẳng **`"Hồ sơ mẫu Tìm Việc Nhanh."`** và cả 12 tin trang đầu đều chung 1 hạn nộp **`21/06/2027`**.
  - Mở `/pricing` (`fe60a/04-pricing-1440.png`): **không có nút CTA** nào trên 2 gói trả phí (`Pro Sinh viên 39.000đ` và `Doanh nghiệp Cơ bản 500.000đ`), gói doanh nghiệp chỉ có đúng **1 dòng quyền lợi** (`50 lượt xem hồ sơ ứng viên`), và **khi đang đăng nhập Admin vẫn hiện `"Gói đang dùng"` màu xanh trên gói Ứng viên Miễn phí**!
  - Mở `/companies` (`fe60a/03-companies-1440.png`): mô tả công ty lặp cùng 1 khuôn mẫu (`"Doanh nghiệp hoạt động trong lĩnh vực..."`), thiếu số việc đang mở và trạng thái xác minh ngay trên thẻ.

---

## 2. Đánh giá 4 Persona Thực tế

| Persona | Đánh giá thẳng thắn | Điểm mạnh thực sự | Điểm khiến người dùng bỏ cuộc |
|---|---|---|---|
| **1. Sinh viên mới ra trường** | **Hữu ích nhất trong 4 vai trò**, nhưng bị kéo tụt bởi dữ liệu demo chưa chân thực. | CV Builder 12 mẫu A4 + Photo Studio + CV Quality Engine (<1ms) + Matching V2 giải thích kỹ năng thiếu (không phạt oan fresher khi thiếu kinh nghiệm nếu dữ liệu đủ minh bạch) + Interview Coach 3 chế độ. | Thấy 100% tin `"DN chưa xác minh"`, thẻ `/jobs` không hiện tag kỹ năng (`Java`, `React`), chưa có onboarding cá nhân hóa "Lộ trình 7 ngày cho sinh viên năm cuối", `P1-04` PDF Preview chưa verify lại live sau bản vá. |
| **2. Ứng viên 3–5 năm kinh nghiệm** | **Chưa đủ thuyết phục để bỏ TopCV / ITviec / LinkedIn.** | Quyền riêng tư CV (`hiddenSections`), `expectedVersion` chống ghi đè, Application Snapshot bất biến. | Quá ít tin thật (`36` tin mẫu), thiếu bộ lọc kỹ năng chuyên sâu/chuyên ngành/khoảng lương trượt, không có đánh giá văn hóa/review doanh nghiệp thực tế, nhãn `"cho sinh viên"` ở title dễ làm ứng viên senior nghĩ không phải sản phẩm dành cho mình. |
| **3. Nhà tuyển dụng (HR SME)** | **Công cụ ATS & quản lý tin khá bài bản, nhưng chưa đủ lý do để trả 500.000đ/tháng.** | Dashboard V2, Job Management V2, ATS Kanban/Drawer, Application Snapshot, lịch phỏng vấn, Offer & thu hồi Offer. | **Chưa có nguồn ứng viên thật** (bài toán gà-và-trứng marketplace hai phía), `/pricing` chỉ ghi 1 dòng quyền lợi cho gói `500.000đ`, lọc `skillId` trong Candidate Discovery đang tạm ẩn (HTTP 422), chưa có xuất báo cáo tuyển dụng hay tích hợp email/calendar thật (đang dùng Mailpit). |
| **4. Quản trị viên (Admin)** | **Khung kiểm duyệt tốt ở Companies/Jobs/Users, nhưng yếu ở Reports/Payments/AI-Usage.** | Lọc Job Risk server-side (`LOW / NEEDS_VERIFICATION / HIGH_CAUTION`), xác minh doanh nghiệp phân biệt rõ hàng đợi vs `UNVERIFIED` (`Chưa nộp = 1`, `Tất cả = 18`), cột thao tác dính. | `/admin/reports` trống trơn (`0` báo cáo mẫu); `/admin/payments` thiếu KPI tổng doanh thu & chỉ hiện raw `#14`; `/admin/ai-usage` hiện thẳng câu debug **`"Backend chưa tính chi phí thực theo từng model"`** ngay trên thẻ KPI chính (`fe60a/07-admin-ai-usage-1440.png`). |

---

## 3. Đánh giá 4 Trụ cột AI (Không tô hồng)
1. **Intelligent CV Studio (`LIVE_BROWSER_VERIFIED` / `CODE_VERIFIED`):** Điểm sáng thương mại rõ nhất. 12 mẫu đẹp, CV Quality Engine sub-millisecond (`p50 = 0.039 ms`), không bịa số liệu, có Placeholder Guard. *Giới hạn:* 12 mẫu Design PDF (Browser Print) và PDF ATS 1 cột (PDFBox) khác bố cục; chưa chạy lại xuất hàng loạt 12 file Design PDF mới ở 5.9B.
2. **Explainable Matching V2 (`LIVE_BROWSER_VERIFIED` UI + `CODE_VERIFIED` Engine):** Giải thích minh bạch (kỹ năng bắt buộc/ưu tiên/liên quan, kinh nghiệm có ngữ cảnh, phân biệt `INSUFFICIENT` vs điểm thấp), `p50 < 0.25 ms`, `1.000` pairwise accuracy trên 24-family synthetic benchmark. *Giới hạn:* Thuần rule-based (không hiểu ngữ nghĩa sâu kiểu embedding/LLM khi JD diễn đạt khác hẳn), **chưa có kiểm chứng trên CV/JD thật của người dùng (`Human Validation = NOT TESTED`)**.
3. **Recruitment Safety (`LIVE_BROWSER_VERIFIED` UI + `CODE_VERIFIED` 12 rules):** Ý tưởng rất đúng nỗi đau thị trường Việt Nam. *Giới hạn:* **Calibration vẫn `PARTIAL`** (4/6 targets, Accuracy `0.875`, Macro-F1 `0.868` trên 96 holdout cases); nguy cơ false positive gây oan cho doanh nghiệp nhỏ viết JD sơ sài nếu không có quy trình khiếu nại/giải trình rõ.
4. **AI Interview Coach (`LIVE_BROWSER_VERIFIED` Lobby + `ISOLATED_RUNTIME_VERIFIED` Whisper/Piper):** Chạy được Local Voice 100% offline (`Faster-Whisper small-int8` + `Piper vi_VN`) là điểm cộng kỹ thuật mạnh khi mất mạng/hết quota Gemini. *Giới hạn:* **Không phải realtime** (`STT p50 = 7.64 s`, `TTS p50 = 4.08 s` trên 2 vCPU, turn-based); `STT=1` concurrent → chỉ phù hợp demo/pilot nhỏ; **chưa có Human Validation giọng Việt thật**.

---

## 4. Nghiên cứu Đối thủ Thực tế (8 Sản phẩm Công khai — Host-Verified)

| Đối thủ | URL & Thời điểm (UTC) | Điểm đối thủ mạnh hơn hẳn | Khoảng trống thị trường còn mở |
|---|---|---|---|
| **TopCV** | `topcv.vn` (`2026-12-24T17:27Z`) | Nguồn việc làm & NTD khổng lồ, công cụ Gross–Net/MBTI, badge phản hồi NTD. | Thiếu giải thích minh bạch skill-gap AI theo từng kỹ năng bắt buộc/liên quan & luyện phỏng vấn giọng nói offline. |
| **ITviec** | `itviec.com` (`2026-12-24T17:28Z`) | Review công ty thật, báo cáo lương IT, thẻ việc có sẵn tag kỹ năng sắc nét. | Chỉ tập trung mảng IT, không tích hợp CV Quality + AI Interview Coach khép kín. |
| **VietnamWorks** | `vietnamworks.com` (`2026-12-24T18:44Z`) | Thương hiệu lâu năm (`Navigos Group`), cảnh báo chống mạo danh rõ ràng, doanh nghiệp lớn. | WowCV & gợi ý việc chưa có explainable matching/interview simulator cho sinh viên. |
| **CareerViet** | `careerviet.vn` (`2026-12-24T18:44Z`) | `14,680+` tin đăng, quy chế sàn/giải quyết tranh chấp pháp lý đầy đủ, bộ công cụ thuế/BHXH. | UX thiên về danh bạ B2B truyền thống, chưa có trợ lý AI đồng hành chuẩn bị ứng tuyển. |
| **Teal** | `tealhq.com` (`2026-12-24T18:44Z`) | Giao diện Resume–JD Match Scorecard cực sắc (Structure / Metrics / Keywords), Chrome Extension gom việc từ 40+ sàn. | Tiếng Anh thuần, giá `$13/tuần` quá đắt với sinh viên Việt Nam, không có kiểm duyệt rủi ro NTD Việt. |
| **Enhancv** | `enhancv.com` (`2026-12-24T17:28Z`) | Trải nghiệm chỉnh CV & inline AI diff (`Approve/Restore`), chấm điểm A–F rất thuyết phục. | Không phải sàn tuyển dụng 2 chiều tại Việt Nam. |
| **Google Interview Warmup** | `grow.google/.../interview-tips/` (`2026-12-24T18:45Z`) | Phương pháp STAR chuẩn mực, gắn Gemini Live miễn phí. | Tách rời hoàn toàn khỏi CV, JD cụ thể và quy trình nộp hồ sơ tại Việt Nam. |
| **Linear** | `linear.app` (`2026-12-24T17:28Z`) | Độ tinh tế SaaS, phân cấp thông tin và khoảng trắng vượt trội. | Không phải nền tảng tuyển dụng (chỉ tham khảo UX workspace). |

---

## 5. Định vị Sản phẩm & Đánh giá Mô hình Kinh doanh (Góc nhìn Nhà đầu tư)
- **Định vị khả thi nhất:** **"Trợ lý Chuẩn bị Ứng tuyển & Tuyển dụng Minh bạch cho Sinh viên / Fresher Việt Nam"** *(không đối đầu trực diện về số lượng tin đăng với TopCV/VietnamWorks)*.
- **Điểm yếu chí mạng về Business Model hiện tại:**
  1. **Bài toán Marketplace hai phía (Cold-Start):** Chưa có chiến lược thu hút NTD thật; nếu chỉ bán gói `500.000đ/tháng` khi sàn chưa có lưu lượng ứng viên, HR sẽ **không trả tiền**.
  2. **Rủi ro doanh thu B2C (`Pro Sinh viên 39.000đ`):** Sinh viên nhạy cảm về giá và `/pricing` hiện thậm chí chưa có nút mua/nâng cấp.
  3. **Hướng đi thực tế nên đề xuất trước giám khảo:** Đi theo chiến lược **B2B2C qua Trường Đại học / Trung tâm Hướng nghiệp (Career Center)** + **B2C Freemium** (miễn phí CV Builder & Matching cơ bản, thu phí nhỏ gói luyện phỏng vấn chuyên sâu) + **B2B SME Verified Recruitment** sau khi đạt mật độ sinh viên ở một vài trường đại học thí điểm.

---

## 6. Chấm điểm Độc lập từ Con số 0 (Thang 100)

| # | Tiêu chí | Điểm | Tối đa | Lý do trừ điểm (Bằng chứng thực tế) | Độ tin cậy |
|---:|---|---:|---:|---|---|
| 1 | Problem & Customer Need | **8.0** | 10 | Bài toán sinh viên làm CV, thiếu kỹ năng, sợ phỏng vấn & sợ tin lừa đảo tại VN rất thật; trừ 2đ vì chưa có khảo sát định lượng người dùng thật. | Cao |
| 2 | Product Differentiation | **9.5** | 15 | Kết hợp 4 trụ cột (CV Studio + Explainable Matching V2 + Job Risk + Local Voice offline) trong 1 luồng tiếng Việt là khác biệt tốt; trừ 5.5đ vì từng phần riêng lẻ đã có đối thủ (TopCV, Teal, Enhancv) và chưa chứng minh khác biệt bằng kết quả người thật. | Cao |
| 3 | Product Functionality | **8.0** | 10 | Đủ vòng đời 4 vai trò (67 routes, Application Snapshot, ATS, Interview, Offer); trừ 2đ vì `/pricing` thiếu CTA, `/admin/reports` trống, `P1-04` chưa re-verify live, Discovery `skillId` chưa mở. | Cao |
| 4 | UX / UI | **6.8** | 10 | Khung giao diện sạch, 0 overflow; **trừ nặng 3.2đ** vì 6/6 tin trang chủ `"DN chưa xác minh"`, copy `"Hồ sơ mẫu Tìm Việc Nhanh."`, thẻ `/jobs` thiếu skill tags, `/pricing` lỗi role leak & thiếu CTA, `/admin/ai-usage` lộ thông báo kỹ thuật. | Cao |
| 5 | AI Effectiveness & Originality | **9.5** | 15 | Minh bạch kỹ thuật (Matching V2 explainable, CV Quality <1ms, Local Voice offline Whisper+Piper); trừ 5.5đ vì không có model tự train, Job Risk Calibration `PARTIAL` (4/6), Local Voice chậm (`p50 ~7.6s` turn-based), chưa đo hiệu quả trên người thật. | Cao |
| 6 | Technical Architecture | **8.0** | 10 | 5 Spring Boot microservices + Next.js 16 + MySQL 8.4 chạy gọn (`2.53 GiB` idle), clean clone worktree PASS, `687/687` tests PASS; trừ 2đ vì Microservices có phần nặng so với MVP giai đoạn đầu và chưa có live chaos / high-CCU staging load test. | Cao |
| 7 | Security & Trust | **8.0** | 10 | JWT, RBAC, `X-Internal-Token`, `SEC-01..05` (`413` streaming, `422` ZIP bomb, `403` encoded internal, `0` npm CVEs, `0` secrets trong 11 commits); trừ 2đ vì chưa có Maven/Trivy CVE scan và chưa deploy HTTPS/TLS production. | Cao |
| 8 | Business Viability | **5.0** | 10 | Có sẵn `subscription-service` & sandbox payment; **trừ 5đ** vì chưa giải bài toán cold-start 2 phía, `/pricing` yếu (1 bullet cho gói 500k), chưa có đơn hàng/khách hàng thử nghiệm thật, chưa có pháp lý sàn TMĐT/tuyển dụng. | Trung bình |
| 9 | Demo Quality | **3.5** | 5 | Luồng demo 10 phút liền mạch và có fallback 100% offline không sợ mất mạng; trừ 1.5đ vì dữ liệu demo trên Shared còn lộ mùi synthetic (`DN chưa xác minh`, `21/06/2027`, `Hồ sơ mẫu...`). | Cao |
| 10 | Real-World Validation | **1.0** | 5 | Mới chỉ có synthetic benchmarks & automated tests; **Human Validation = `NOT TESTED`**, 0 người dùng/doanh nghiệp thật pilot. | Cao |
| | **TỔNG ĐIỂM MVP ĐỘC LẬP** | **67.3** | **100** | **Đạt ngưỡng MVP kỹ thuật tốt, ĐỦ ĐIỀU KIỆN DEMO nếu làm sạch dữ liệu demo & sửa `/pricing`, nhưng CHƯA ĐỦ SỨC THẮNG GIẢI CAO nếu thiếu Human Validation & bài toán Go-To-Market.** | |

### Điểm tách riêng theo từng góc nhìn (thang 10)
- **Customer (Sinh viên):** `7.2 / 10` · **Customer (3–5 năm KN):** `5.4 / 10` · **Recruiter (HR SME):** `6.3 / 10` · **Admin:** `7.1 / 10`
- **Technical Jury:** `8.1 / 10` · **Product Jury:** `6.7 / 10` · **Investor:** `5.2 / 10` · **Competition MVP Overall:** **`6.7 / 10` (`67.3 / 100`)**
