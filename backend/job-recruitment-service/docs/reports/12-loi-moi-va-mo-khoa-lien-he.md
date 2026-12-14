# Báo cáo Bước B12: Lời mời kết nối, Mở khóa liên hệ & Tự động hết hạn (`job-recruitment-service`)

- **Thời gian:** 14/12/2026
- **Nhánh Git:** `lethanhhoang`
- **Phạm vi:** Module `invitation` hoàn thiện toàn bộ luồng UC-04: Nhà tuyển dụng đã xác minh gửi lời mời, Ứng viên chấp nhận/từ chối, mở khóa SĐT/Email có điều kiện (`ACCEPTED`), và Scheduler tự động hết hạn lời mời sau 14 ngày.

## 1. Các thành phần đã triển khai

1. **DTO & Repository:**
   - `CreateInvitationRequest`, `RespondInvitationRequest`, `InvitationResponse`.
   - Bổ sung `@EntityGraph(attributePaths = {"job", "job.company"})` cho `findAllByRecruiterIdOrderByCreatedAtDesc` trong `JobInvitationRepository`.
2. **Tầng Service (`JobInvitationService` / `JobInvitationServiceImpl`):**
   - `sendInvitation(...)`: bắt buộc công ty `VERIFIED` (`403 JOB_403_COMPANY_UNVERIFIED`), tin tuyển dụng phải thuộc chính Recruiter (`403`) và đang `PUBLISHED` còn hạn (`422`), chống gửi trùng 2 lớp (`existsByJobIdAndCandidateId` + `DataIntegrityViolationException` từ `UNIQUE(job_id, candidate_id)` -> `409 JOB_409_DUPLICATE_INVITE`), đồng thời ghi log `SEND_INVITATION` vào `candidate_access_logs`.
   - `listSentInvitations(...)` & `listReceivedInvitations(...)`: phân trang tối đa 50 bản ghi/trang.
   - `respondToInvitation(...)`: chống IDOR (chỉ đúng ứng viên nhận mới được phản hồi), chỉ chấp nhận `ACCEPTED` hoặc `DECLINED`, chuyển trạng thái qua `JobInvitation.transitionTo(...)` (tự động gán `contactSharedAt` khi `ACCEPTED`).
   - `getUnlockedCandidateContact(...)`: chống IDOR (chỉ đúng nhà tuyển dụng gửi lời mời), chỉ gọi `ExternalServiceGateway.getCandidateContact(...)` khi `status == ACCEPTED`, ngược lại trả `403 JOB_403_CONTACT_LOCKED` (tuyệt đối không lộ PII ra log hay khi chưa được đồng ý).
   - `expireOverdueInvitations()`: cập nhật hàng loạt `SENT -> EXPIRED` cho các lời mời quá `app.invitation.expire-after-days` (mặc định 14 ngày).
3. **Scheduler & Controllers:**
   - `InvitationExpirationScheduler`: chạy định kỳ theo cron `app.invitation.expiration-cron` (`0 0 * * * *`, UTC).
   - `RecruiterInvitationController` (`@PreAuthorize("hasRole('RECRUITER')")`): `POST /api/invitations` (`201`), `GET /api/recruiter/invitations`, `GET /api/invitations/{id}/contact`.
   - `CandidateInvitationController` (`@PreAuthorize("hasRole('CANDIDATE')")`): `GET /api/candidates/me/invitations`, `PATCH /api/invitations/{id}/respond`.

## 2. Kết quả kiểm thử

Chạy lệnh `.\mvnw.cmd test "-Dtest=!JobSchemaAndRepositoryMysqlTest"`:

| Lớp kiểm thử | Số test | Kết quả | Nội dung kiểm chứng |
|---|---:|---|---|
| `JobInvitationServiceImplTest` | 8 | PASS | Gửi lời mời thành công + ghi audit `SEND_INVITATION`, chặn công ty chưa `VERIFIED`, chặn gửi trùng (`409`), ứng viên `ACCEPTED` gán `contactSharedAt`, chống IDOR (`403`), chặn mở khóa liên hệ khi chưa `ACCEPTED` (`403 JOB_403_CONTACT_LOCKED`), mở khóa thành công khi `ACCEPTED`, quét hết hạn 14 ngày. |
| `InvitationWebMvcTest` | 3 | PASS | Phân quyền chặt `RECRUITER` (`201`/`200`) và `CANDIDATE` (`200`/`403`). |
| Toàn bộ test hiện có (B1–B12) | **85** | **85/85 PASS** | 0 failure, 0 error (`BUILD SUCCESS`). |

## 3. Thay đổi so với tài liệu gốc

- Không phát sinh thay đổi kiến trúc mới so với các mục đã chốt tại `docs/THAY_DOI_SO_VOI_TAI_LIEU.md` (Mục 08).
- Đã cập nhật hợp đồng API tại `docs/API_CONTRACT.md` (Mục 2.8).
