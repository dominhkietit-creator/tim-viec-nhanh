# Hướng dẫn Phát triển Nhóm (Development Guide)

## 1. Cấu trúc Repository
```text
tim-viec-nhanh/
├── backend/
│   ├── image-storage/            # Xử lý & lưu trữ ảnh an toàn
│   ├── auth-user-service/        # JWT, Users, Candidate Profile V2
│   ├── cv-service/               # CV Builder V2, Revisions, PDFBox ATS
│   ├── job-recruitment-service/  # Jobs, Companies, ATS, Job Risk, Notifications
│   ├── ai-service/               # Matching V1/V2, CV Review, Interview Engine
│   └── subscription-service/     # Plans, Quota, Payments
├── frontend/                     # Next.js 16 App Router (67 routes) + Local Voice
├── docker/                       # Startup guard, MySQL init, Demo/QA seed tools
├── docs/                         # Tài liệu chính thức & ảnh minh họa (docs/assets/)
├── compose.yaml                  # Cấu hình Docker Compose chuẩn (8 services)
├── start-docker.cmd / .sh        # Script khởi động & rebuild an toàn
└── .env.example                  # Mẫu biến môi trường (không chứa secret thật)
```

---

## 2. Quy ước Phát triển & Bảo vệ Tài sản
1. **Branch & Commit Convention:**
   - Dùng Conventional Commits (`feat(backend): ...`, `fix(security): ...`, `perf(backend): ...`, `docs: ...`, `chore(docker): ...`).
   - Không dùng `git add .` mù quáng; stage từng nhóm file cụ thể và kiểm tra `git diff --cached` trước khi commit.
2. **Database Migration Policy (Flyway):**
   - **Tuyệt đối không sửa** các file migration đã áp dụng (`V1`–`V17`). Mọi thay đổi schema mới phải tạo file `V18+` mới, kiểm thử trên DB cô lập và có kế hoạch rollback.
3. **Protected AI Assets Policy:**
   - Không sửa model weights, tokenizers, production prompts, `MatchingEngine` V1/V2 scoring, `JobRiskEvaluator` 5.4C, Faster-Whisper hoặc Piper artifacts khi chưa có sự đồng thuận và benchmark đối chiếu.
   - `Start-SharedEnvironment.ps1` mặc định chặn rebuild vô tình `ai-service`.
4. **API Backward Compatibility:**
   - Khi bổ sung trường mới vào DTO (ví dụ trường `unverified` ở `CompanyVerificationStatsResponse`), luôn giữ nguyên toàn bộ trường cũ và constructor tương thích ngược để không phá vỡ client hiện tại.
5. **Checklist trước khi mở Pull Request:**
   - `mvn test` PASS (`458/458`), `npm run lint` (`0` lỗi), `npm test` PASS (`229/229`), `npm run build` PASS (`67/67` routes).
   - Không có secret, không có file tạm trong `git status`.
