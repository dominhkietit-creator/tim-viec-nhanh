# Backend Status

| Module | Trạng thái | Ghi chú |
|---|---|---|
| JWT trust boundary | DONE | Job/CV/AI/Subscription xác thực access JWT |
| Identity header production | DONE | Không tin X-User-Id/X-User-Role mặc định |
| Internal API | DONE | Tách token nội bộ khỏi identity người dùng |
| Dashboard V2 | PARTIAL | Repository period filter đã giảm dataset; stream/P0 counts còn có thể tối ưu tiếp |
| Company Profile | DONE | Dữ liệu profile và asset cơ bản |
| Business Verification | DONE | History, approve/reject/request documents/resubmit/revoke |
| Profile Completeness | DONE | Completion/rule-based fields |
| Employer Trust Signals | PARTIAL | Verification/report/job signals rule-based; chưa AI/Risk Center |
| Job Management | DONE | Lifecycle, audit, bulk close |
| ATS/Application | PARTIAL | Thiếu hired, interview schedule, history table |
| AI Recruiter | PARTIAL | JD/rule/Gemini adapter; chưa ranking recruiter |
| Subscription | DONE | Plans/payment/quota cơ bản; maxActiveJobs backend |
| Docker runtime | BLOCKED | Docker CLI không có trong shell kiểm tra |
