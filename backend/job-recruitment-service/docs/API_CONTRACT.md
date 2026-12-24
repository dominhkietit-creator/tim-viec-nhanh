# Hợp đồng API — `job-recruitment-service` (Port `8083`)

Tài liệu này mô tả các API Public (qua API Gateway `/api/**`), Internal cung cấp cho service khác (`/internal/**`) và các Internal API mà `job-recruitment-service` cần gọi sang service lân cận.

## 1. Quy ước chung

- **Xác thực qua Gateway:** Các API yêu cầu đăng nhập đọc header `X-User-Id` (số nguyên dương) và `X-User-Role` (`CANDIDATE` | `RECRUITER` | `ADMIN`).
- **Xác thực nội bộ:** Toàn bộ endpoint `/internal/**` yêu cầu header `X-Internal-Token` khớp cấu hình `INTERNAL_API_TOKEN`.
- **Định dạng phản hồi chuẩn (`ApiResponse<T>`):** đồng bộ 100% với `subscription-service` (`{ success, code, message, data, timestamp }`).
- **Swagger UI (profile `dev`):** `http://localhost:8083/swagger-ui.html`
- **Health Check:** `GET /actuator/health` (Public)

## 2. Public & Authenticated API

### 2.1. Từ điển Kỹ năng chuẩn hóa (Bước B3)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/skills?keyword=...&category=TECHNICAL\|SOFT_SKILL\|LANGUAGE\|TOOL\|DOMAIN` | Public | Tìm kiếm / gợi ý kỹ năng theo tên chuẩn, slug hoặc từ đồng nghĩa (`aliases`). |
| `GET` | `/api/skills/{id}` | Public | Xem chi tiết một kỹ năng theo ID. |
| `POST` | `/api/admin/skills` | `ADMIN` | Thêm kỹ năng mới (`201 Created`, tự sinh `normalizedName`, chống trùng `409 JOB_409`). |
| `PUT` | `/api/admin/skills/{id}` | `ADMIN` | Cập nhật tên, nhóm và danh sách `aliases` của kỹ năng. |
| `DELETE` | `/api/admin/skills/{id}` | `ADMIN` | Xóa kỹ năng (chặn `409` nếu đang được JD tham chiếu). |

### 2.2. Doanh nghiệp & Xác minh pháp nhân (Bước B4)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/companies` | `RECRUITER` | Khai báo hồ sơ doanh nghiệp mới (`201 Created`, khởi tạo `UNVERIFIED`, chống trùng chủ sở hữu & trùng MST). |
| `GET` | `/api/companies/me` | `RECRUITER` | Xem hồ sơ doanh nghiệp của chính mình. |
| `PUT` | `/api/companies/me` | `RECRUITER` | Cập nhật hồ sơ doanh nghiệp (nếu đã `VERIFIED` mà đổi tên pháp nhân hoặc MST sẽ tự hạ về `PENDING` để duyệt lại). |
| `POST` | `/api/companies/me/verification` | `RECRUITER` | Nộp hồ sơ yêu cầu Admin xác minh pháp nhân (bắt buộc đã có `taxCode` và `address`). |
| `GET` | `/api/admin/companies?status=PENDING&page=0&size=20` | `ADMIN` | Xem danh sách doanh nghiệp (lọc theo trạng thái xác minh, phân trang). |
| `PATCH` | `/api/admin/companies/{id}/verification` | `ADMIN` | Duyệt xác minh doanh nghiệp (`{ "status": "VERIFIED" \| "REJECTED" }`). |

### 2.3. Quản lý Tin tuyển dụng — Recruiter & Admin (Bước B5)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/jobs` | `RECRUITER` | Tạo tin tuyển dụng mới kèm danh sách `skills` (`201 Created`, khởi tạo `DRAFT`, tự sinh slug SEO `<slug>-<id>`). |
| `PUT` | `/api/jobs/{id}` | `RECRUITER` (chủ tin) | Cập nhật tin tuyển dụng; tự động tăng `version` (+1) khi sửa nội dung ảnh hưởng AI Matching. |
| `PATCH` | `/api/jobs/{id}/submit` | `RECRUITER` (chủ tin) | Gửi tin nháp sang hàng đợi kiểm duyệt (`DRAFT -> PENDING_REVIEW`). |
| `PATCH` | `/api/jobs/{id}/close` | `RECRUITER` (chủ tin) | Đóng tin đang công khai (`PUBLISHED -> CLOSED`). |
| `GET` | `/api/recruiter/jobs?page=0&size=20` | `RECRUITER` | Xem danh sách tin tuyển dụng của chính mình. |
| `GET` | `/api/admin/jobs?status=PENDING_REVIEW&keyword=...&riskLevel=HIGH_CAUTION&page=0&size=20` | `ADMIN` | Lọc tin tuyển dụng theo trạng thái, tiêu đề/tên công ty và mức rủi ro; các filter được áp dụng trong truy vấn DB trước phân trang. |
| `PATCH` | `/api/admin/jobs/{id}/moderation` | `ADMIN` | Duyệt đăng (`PUBLISHED`) hoặc ẩn (`HIDDEN`) tin tuyển dụng. |

### 2.4. Tìm kiếm & Xem chi tiết JD công khai (Bước B7)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/jobs?keyword=...&level=...&workType=...&location=...&riskLevel=...&salaryMin=...&skillId=...&sortBy=latest\|salary_desc\|salary_asc&page=0&size=20` | Public | Tìm kiếm & lọc đa tiêu chí các tin tuyển dụng đang `PUBLISHED` và chưa hết hạn (`expiresAt IS NULL OR expiresAt > NOW()`). Hỗ trợ MySQL FULLTEXT cho từ khóa >= 3 ký tự và fallback `LIKE` tham số hóa cho từ khóa ngắn (như `"Go"`, `"IT"`). |
| `GET` | `/api/jobs/{slug}` | Public | Xem chi tiết tin tuyển dụng theo slug SEO; trả `404 JOB_404` nếu tin không ở trạng thái `PUBLISHED` hoặc đã hết hạn. |

### 2.5. Báo cáo tin tuyển dụng đáng ngờ & Hậu kiểm (Bước B8)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/jobs/{id}/reports` | `CANDIDATE` | Gửi báo cáo tin đang `PUBLISHED` (`201 Created`). Chống spam 1 báo cáo `OPEN`/ứng viên/tin (`409 JOB_409_DUPLICATE_REPORT`), tự động tính lại `riskLevel` & `riskSignals`. |
| `GET` | `/api/admin/reports?status=OPEN&page=0&size=20` | `ADMIN` | Danh sách báo cáo tin tuyển dụng (lọc theo `status`, phân trang). |
| `PATCH` | `/api/admin/reports/{id}` | `ADMIN` | Cập nhật trạng thái báo cáo (`OPEN -> REVIEWED -> RESOLVED\|DISMISSED`), hỗ trợ cờ `hideJob=true` để ẩn tin (`HIDDEN`) và tự động tính lại rủi ro cho tin. |

### 2.5.1. Job risk warning (5.1A)

Risk assessment is rule-based support information, not a fraud verdict. It does
not reject applications, hide jobs, lock companies, or expose report contents.
No new endpoint is introduced; the values are part of existing job responses:

| Endpoint | Access | Risk fields |
|---|---|---|
| `GET /api/jobs` and `GET /api/jobs/{slug}` | Public, including candidates | `riskLevel`, `riskSignals` on each `PublicJobResponse` |
| `GET /api/recruiter/jobs`, `GET /api/recruiter/jobs/{id}/detail` | Authenticated recruiter, owner-scoped | `riskLevel`, `riskSignals` through existing recruiter job DTOs |
| `GET /api/admin/jobs` | `ADMIN` | `riskLevel`, `riskSignals` through `JobResponse` |

Admin list supports optional `status`, `keyword`, and `riskLevel` filters in the
same server-side query. `riskLevel` is matched against the persisted enum before
`page`/`size` are applied; it is not a post-pagination or in-memory list filter.
The existing DB column is sufficient; no migration or materialized view is
required.

`riskLevel` is nullable in the Java response type; persisted jobs normally get
`LOW` on creation. The stable enum values are `LOW`, `NEEDS_VERIFICATION`, and
`HIGH_CAUTION`. `riskSignals` is a nullable Java list, normalized by the mapper
to `[]` in job responses. Each entry is a short Vietnamese explanation; no
structured `riskDetails` property is serialized by the current public DTO.

```json
{
  "riskLevel": "HIGH_CAUTION",
  "riskSignals": [
    "Mô tả đề cập đến khoản phí, đặt cọc hoặc yêu cầu nạp/mua tài sản trước làm việc."
  ]
}
```

Current internal rule codes (not separate API fields) are `COMPANY_UNVERIFIED`,
`MISSING_TAX_CODE`, `MISSING_VERIFICATION_LINK`, `FINANCIAL_REQUEST`,
`SENSITIVE_INFORMATION_REQUEST`, `PERSONAL_EMAIL_CONTACT`,
`UNREALISTIC_COMPENSATION`, `MULTIPLE_OPEN_REPORTS`,
`SUSPICIOUS_TASK_SCHEME`, `RECRUITMENT_CHAIN`, and
`JOB_DESCRIPTION_QUALITY`. The public explanation only conveys a caution and
candidate recommendation. Recruiters can use the same text to identify JD
details needing clarification; Admin responses do not include reporter identity,
private report text, or admin notes. Missing company/JD context is treated
conservatively and does not itself prove misconduct. Email providers such as
Gmail, Zalo/Telegram usage, absent logos, and missing websites are not standalone
fraud findings.

Thresholds remain `0-1` LOW, `2-3` NEEDS_VERIFICATION, and `4+` HIGH_CAUTION.
The service never labels a job as a scam based solely on this evaluation.
Public list and detail return the same persisted assessment snapshot. The
snapshot is refreshed on JD create/update, report create/moderation, relevant
company verification updates, admin moderation, and recruiter reopen. No
runtime risk query is performed per public job detail.

### 2.6. Ứng tuyển & Quản lý hồ sơ ứng tuyển (Bước B9)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/jobs/{id}/apply` | `CANDIDATE` | Nộp hồ sơ ứng tuyển (`{ cvId, coverLetter }`, `201 Created`). Chỉ chấp nhận tin `PUBLISHED` chưa hết hạn (`422 JOB_422_JOB_CLOSED`), chống nộp trùng 2 lớp (`409 JOB_409_DUPLICATE_APPLY`). |
| `GET` | `/api/candidates/me/applications?page=0&size=20` | `CANDIDATE` | Xem lịch sử đơn ứng tuyển của chính mình (mới nhất trước). |
| `PATCH` | `/api/applications/{id}/withdraw` | `CANDIDATE` (chủ đơn) | Rút đơn ứng tuyển của chính mình; chỉ cho phép khi đơn còn ở `PENDING` hoặc `REVIEWED` (`409 JOB_409_STATE` nếu đã vào phỏng vấn/kết thúc). |
| `GET` | `/api/recruiter/jobs/{id}/applications?page=0&size=20` | `RECRUITER` (chủ tin) | Xem danh sách hồ sơ ứng tuyển vào tin do mình đăng (chống IDOR `403`). |
| `PATCH` | `/api/applications/{id}/status` | `RECRUITER` (chủ tin) | Cập nhật trạng thái đơn theo máy trạng thái Mục 4.3 (`PENDING -> REVIEWED -> INTERVIEWING -> OFFERED\|REJECTED`); chặn đặt `WITHDRAWN`. |

### 2.7. Candidate Discovery & Nhật ký kiểm toán (Bước B11 — UC-04)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/recruiter/discovery?position=&location=&workType=&skill=&page=0&size=20` | `RECRUITER` | Tìm ứng viên ẩn danh (không trả PII). Bắt buộc doanh nghiệp `VERIFIED` (`403 JOB_403_COMPANY_UNVERIFIED`), có >= 1 tin `PUBLISHED`, kiểm tra chống crawl (tối đa 30 lượt/10 phút -> `429 JOB_429_RATE_LIMIT`), hạn mức B2B theo tháng (`403 JOB_403_DISCOVERY_QUOTA`), và ghi `VIEW_SUMMARY` vào `candidate_access_logs`. |
| `GET` | `/api/recruiter/discovery/candidates/{candidateId}/cv/{cvId}` | `RECRUITER` | Xem tóm tắt CV của ứng viên ẩn danh qua `cv-service` kèm đầy đủ kiểm tra xác minh/chống crawl/quota và ghi log `VIEW_CV`. |
| `GET` | `/api/admin/access-logs?recruiterId=&page=0&size=20` | `ADMIN` | Tra cứu nhật ký truy cập hồ sơ ứng viên (`candidate_access_logs`) để kiểm toán và phát hiện hành vi cào dữ liệu. |

### 2.8. Lời mời kết nối & Mở khóa liên hệ (Bước B12 — UC-04)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/invitations` | `RECRUITER` | Gửi lời mời ứng tuyển (`{ jobId, candidateId, message }`, `201 Created`). Bắt buộc doanh nghiệp `VERIFIED`, tin `PUBLISHED` còn hạn thuộc chính mình, chống gửi trùng (`409 JOB_409_DUPLICATE_INVITE`), ghi audit log `SEND_INVITATION`. |
| `GET` | `/api/recruiter/invitations?page=0&size=20` | `RECRUITER` | Danh sách lời mời nhà tuyển dụng đã gửi. |
| `GET` | `/api/candidates/me/invitations?page=0&size=20` | `CANDIDATE` | Danh sách lời mời ứng viên nhận được. |
| `PATCH` | `/api/invitations/{id}/respond` | `CANDIDATE` (người nhận) | Phản hồi lời mời (`ACCEPTED` hoặc `DECLINED`). Khi `ACCEPTED` tự động ghi `contactSharedAt`. |
| `GET` | `/api/invitations/{id}/contact` | `RECRUITER` (người gửi) | Mở khóa thông tin liên hệ (`CandidateContactDTO`) từ `auth-user-service` **CHỈ KHI** `status == ACCEPTED` (ngược lại trả `403 JOB_403_CONTACT_LOCKED`). |

## 3. Internal API cung cấp cho service khác (Bắt buộc `X-Internal-Token`)

- `GET /internal/skills?ids=1,2&names=React.js,Spring` — cho `cv-service` tra cứu theo ID hoặc ánh xạ tên thô (khớp cả `aliases`) về bộ kỹ năng chuẩn *(đã hoàn thiện ở bước B3)*.
- `GET /internal/jobs/published-summary` — cho `ai-service` lấy danh sách rút gọn (`JobSnapshotDTO`) các tin đang `PUBLISHED` & còn hạn (gồm `id`, `version`, `level`, `workType`, `location`, `minEducation`, `minExpMonths`, `requiredSkillIds`, `preferredSkillIds`, `riskLevel`) phục vụ đối sánh CV–JD và Cache Version Snapshot *(đã hoàn thiện ở bước B7)*.

## 4. Internal API mà `job-recruitment-service` cần gọi sang service khác (Đã hoàn thiện OpenFeign + `dev-stub` ở Bước B10)

Mọi lời gọi đều tự động gắn header `X-Internal-Token` qua `FeignInternalTokenConfig`, timeout kết nối `3s` / đọc `5s`, và quy đổi lỗi dịch vụ lân cận về `503 JOB_503_UPSTREAM` (hoặc `404 JOB_404` nếu service đích trả 404). Khi chạy độc lập chưa có 3 service kia, bật profile `--spring.profiles.active=dev,dev-stub`.

| Service đích | Endpoint | DTO phản hồi (`ApiResponse<T>`) | Mục đích |
|---|---|---|---|
| `subscription-service` (`8085`) | `GET /internal/subs/{userId}/quota?role=RECRUITER` | `SubscriptionQuotaDTO` (khớp 1-1 `QuotaDTO`) | Kiểm tra hạn mức `maxCandidateDiscoveryViews` của gói B2B *(đã xong ở Giai đoạn A)*. |
| `auth-user-service` (`8081`) | `GET /internal/candidates/discoverable?position=&location=&workType=&skill=&page=0&size=20` | `List<DiscoverableCandidateDTO>` *(không chứa PII)* | Lấy danh sách sinh viên ẩn danh đã bật đồng ý cho Candidate Discovery (UC-04). |
| `auth-user-service` (`8081`) | `GET /internal/candidates/{userId}/contact` | `CandidateContactDTO` (`fullName`, `email`, `phone`, `university`, `major`) | Mở khóa thông tin liên hệ chỉ sau khi ứng viên `ACCEPTED` lời mời (UC-04). |
| `cv-service` (`8082`) | `GET /internal/cvs/{cvId}/summary` | `CvSummaryDTO` | Lấy tóm tắt CV của ứng viên *(đề xuất bổ sung theo Mục 1.3)*. |
