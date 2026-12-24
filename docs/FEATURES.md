# Tổng hợp Toàn bộ Chức năng Hệ thống (Features Catalog)

Kiểm kê trực tiếp từ mã nguồn thực tế (`frontend/app/*`, `backend/*`), 67 production routes và kết quả kiểm thử 4 vai trò (Public, Candidate, Recruiter, Admin).

**Quy ước trạng thái:** `IMPLEMENTED_VERIFIED` (đã xác minh live/test) · `IMPLEMENTED_PARTIAL` (đã có nhưng còn giới hạn rõ ràng) · `NOT_TESTED`.

---

## 1. Public (Khách vãng lai)
| Chức năng | Mô tả | Route Frontend | Service Backend | Trạng thái |
|---|---|---|---|---|
| Trang chủ & Hero AI | Tìm kiếm nhanh, chip ngành nghề, việc làm mới nhất, doanh nghiệp, công cụ AI, linh vật Robot 3D | `/` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Tìm kiếm & lọc việc làm | Tìm từ khóa, địa điểm, hình thức, cấp bậc, lương, ngày đăng, sắp xếp, phân trang; drawer lọc trên Mobile/Tablet | `/jobs` | `job-recruitment` (`GET /api/jobs`) | `IMPLEMENTED_VERIFIED` |
| Chi tiết tin & Cảnh báo rủi ro | Mô tả JD, kỹ năng, sticky CTA ứng tuyển desktop/mobile, bảng `JobSafetyPanel` phân tích rủi ro | `/jobs/[slug]` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Danh bạ & Chi tiết doanh nghiệp | Danh sách doanh nghiệp công khai, trạng thái xác minh, tin đang tuyển | `/companies`, `/companies/[id]` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Thư viện 12 mẫu CV | Xem trước 12 mẫu CV, đổi bảng màu (hỗ trợ bàn phím `Tab`/`Enter`), dùng thử CV Builder | `/cv-templates`, `/cv-templates/builder` | `cv-service` | `IMPLEMENTED_VERIFIED` |
| Đăng nhập, Đăng ký, Quên mật khẩu | JWT auth + single-flight 401 refresh, kiểm tra độ mạnh mật khẩu, OTP email qua Mailpit/SMTP | `/login`, `/register`, `/forgot-password`, `/reset-password` | `auth-user` | `IMPLEMENTED_VERIFIED` |
| Giới thiệu NTD, Bảng giá, Trợ giúp | Trang giới thiệu nhà tuyển dụng, gói dịch vụ, trung tâm trợ giúp | `/employers`, `/pricing`, `/help`, `/career`, `/tools` | `subscription` | `IMPLEMENTED_VERIFIED` |

---

## 2. Candidate (Ứng viên)
| Chức năng | Mô tả | Route Frontend | Service Backend | Trạng thái |
|---|---|---|---|---|
| Hồ sơ ứng viên V2 | Quản lý học vấn, kinh nghiệm, dự án, chứng chỉ, ngoại ngữ, kỹ năng, quyền riêng tư (optimistic locking `expectedVersion`) | `/profile` | `auth-user` | `IMPLEMENTED_VERIFIED` |
| CV Builder V2 & Photo Studio | Chỉnh sửa trực tiếp 12 mẫu, kéo thả section, ẩn/hiện section, cắt/xoay ảnh chân dung lưu bền vững, lịch sử phiên bản & khôi phục | `/cv-templates/builder` | `cv-service` | `IMPLEMENTED_VERIFIED` |
| Xuất PDF Thiết kế & PDF ATS | In/xuất PDF thiết kế A4 từ trình duyệt (12 mẫu) và tải PDF ATS một cột từ Backend PDFBox | `/cv-templates/builder`, `/my-jobs` | `cv-service` (`GET /api/cvs/{id}/pdf`) | `IMPLEMENTED_PARTIAL` *(12 mẫu Design PDF chưa xuất lại hàng loạt ở 5.9B)* |
| CV Quality Engine & Cải thiện an toàn | Đánh giá chất lượng CV (<1ms), đọc ATS, gợi ý sửa an toàn không bịa số liệu, cảnh báo placeholder trước khi xuất/nộp | `/cv-templates/builder`, `/ai-studio` | Frontend + `ai-service` | `IMPLEMENTED_VERIFIED` |
| AI Career Studio (Shared Context Bar) | Thanh ngữ cảnh dùng chung (CV + Job + Quota pill) cho Phân tích CV, So khớp V2 và Luyện phỏng vấn | `/ai-studio` | `ai-service` | `IMPLEMENTED_VERIFIED` |
| Explainable Matching V2 | So khớp CV–JD có giải thích, chuẩn hóa alias, kỹ năng bắt buộc/ưu tiên/liên quan, phân tích kinh nghiệm, phân biệt thiếu dữ liệu | `/ai-studio` | `ai-service` | `IMPLEMENTED_VERIFIED` |
| AI Interview Coach (3 chế độ) | `TEXT`, `LOCAL_VOICE` (Faster-Whisper + Piper offline turn-based có duyệt transcript), `GEMINI_LIVE` | `/ai-studio` | `ai-service` + `frontend/api/interview-*` | `IMPLEMENTED_VERIFIED` *(Human Validation `NOT_TESTED`)* |
| Ứng tuyển & PDF Preview | Chọn CV theo `expectedVersion`, xem trước PDF, gửi đơn tạo Application Snapshot bất biến | `/jobs/[slug]/apply` | `job-recruitment`, `cv-service` | `IMPLEMENTED_PARTIAL` *(`P1-04` sửa ở 5.9B chờ deploy Gate)* |
| Không gian việc của tôi | Tổng quan ứng tuyển (`publicStatus`), lịch phỏng vấn, phản hồi Offer, việc đã lưu, thông báo | `/my-jobs/*`, `/saved`, `/notifications` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |

---

## 3. Recruiter (Nhà tuyển dụng)
| Chức năng | Mô tả | Route Frontend | Service Backend | Trạng thái |
|---|---|---|---|---|
| Employer Dashboard V2 | KPI tuyển dụng, phễu ứng viên, Action Center, tự thu gọn sidebar ở `1024–1280px` | `/recruiter/dashboard` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Hồ sơ & Xác minh doanh nghiệp | Cập nhật pháp nhân, tải tài liệu xác minh riêng tư, theo dõi lịch sử duyệt & trust signals | `/recruiter/company` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Quản lý tin tuyển dụng V2 | Tạo/sửa/nhân bản/gia hạn/mở lại/đóng tin, gửi duyệt, trợ lý viết JD, cột thao tác dính | `/recruiter/jobs/*` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Recruitment ATS, Phỏng vấn & Offer | Sàng lọc, đánh giá, ghi chú nội bộ, xem CV Snapshot bất biến, đặt lịch phỏng vấn, gửi/thu hồi Offer | `/recruiter/applications`, `/interviews`, `/offers` | `job-recruitment` | `IMPLEMENTED_VERIFIED` *(`P2-05` drawer chờ verify live có dữ liệu)* |
| Tìm kiếm ứng viên & Lời mời | Khám phá hồ sơ ứng viên công khai (yêu cầu DN `VERIFIED` + tin `PUBLISHED`) và gửi lời mời ứng tuyển | `/recruiter/discovery`, `/invitations` | `job-recruitment`, `auth-user` | `IMPLEMENTED_PARTIAL` *(bộ lọc `skillId` tạm ẩn do backend trả 422)* |
| Gói dịch vụ & Hạn mức | Xem gói hiện tại, hạn mức đăng tin/khám phá, nâng cấp qua sandbox payment | `/recruiter/subscription` | `subscription` | `IMPLEMENTED_VERIFIED` |

---

## 4. Admin (Quản trị viên)
| Chức năng | Mô tả | Route Frontend | Service Backend | Trạng thái |
|---|---|---|---|---|
| Admin Dashboard | Tổng quan doanh nghiệp, tin tuyển dụng, đơn ứng tuyển, báo cáo vi phạm | `/admin/dashboard` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Xác minh doanh nghiệp | Duyệt, yêu cầu bổ sung tài liệu, từ chối, thu hồi xác minh, phân biệt hàng đợi kiểm duyệt & `UNVERIFIED` | `/admin/companies` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Kiểm duyệt tin & Job Risk Review | Lọc theo trạng thái (`Bản nháp`, `Chờ duyệt`, `Đang hiển thị`...) và mức rủi ro (`LOW`, `NEEDS_VERIFICATION`, `HIGH_CAUTION`), duyệt/ẩn tin kèm lý do | `/admin/jobs` | `job-recruitment` | `IMPLEMENTED_VERIFIED` |
| Quản lý người dùng, Kỹ năng, Gói, Thanh toán, Báo cáo | Phân trang đầy đủ, cột thao tác dính, khóa/mở khóa tài khoản, cấu hình gói, xử lý báo cáo vi phạm | `/admin/users`, `/skills`, `/plans`, `/payments`, `/reports`, `/ai-usage` | `auth-user`, `job-recruitment`, `subscription`, `ai-service` | `IMPLEMENTED_VERIFIED` |
