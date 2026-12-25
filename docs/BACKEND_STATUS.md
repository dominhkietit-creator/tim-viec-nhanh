# Backend Status

| Module | Trạng thái | Ghi chú |
|---|---|---|
| JWT trust boundary | DONE | Job/CV/AI/Subscription xác thực access JWT |
| Identity header production | DONE | Không tin X-User-Id/X-User-Role mặc định |
| Internal API | DONE | Tách token nội bộ khỏi identity người dùng |
| Dashboard V2 | DONE | Authenticated employer analytics, period/job filters, trend, funnel hiện tại, job effectiveness, upcoming interviews, activities và alerts |
| Company Profile | DONE | Dữ liệu profile và asset cơ bản |
| Business Verification | DONE | History, approve/reject/request documents/resubmit/revoke |
| Profile Completeness | DONE | Completion/rule-based fields |
| Employer Trust Signals | PARTIAL | Verification/report/job signals rule-based; chưa AI/Risk Center |
| Job Management | DONE | Lifecycle, audit, bulk close |
| ATS/Application | DONE | State machine, history, notes/evaluations, interview calendar/reschedule/feedback, offer lifecycle và HIRED; synthetic runtime E2E passed, legacy Candidate status được giữ tương thích |
| Recruitment historical analytics | PARTIAL | Dashboard funnel là trạng thái hiện tại; chưa có lịch sử chuyển giai đoạn đầy đủ trước V11 nên chưa công bố conversion/time-to-hire lịch sử |
| AI Recruiter | PARTIAL | JD/rule/Gemini adapter; chưa ranking recruiter |
| Subscription | DONE | Plans/payment/quota cơ bản; maxActiveJobs backend |
| Admin dashboard summary | PARTIAL | Job Service aggregate theo trạng thái; account-role, AI usage và revenue được đánh dấu unavailable, không trả số 0 giả |
| Docker runtime | DONE | 8 containers healthy after Job-only rebuild; QA Verification/ATS E2E and authenticated Admin summary passed; Flyway schema remains V12 |
