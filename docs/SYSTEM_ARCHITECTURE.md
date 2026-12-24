# Kiến trúc Hệ thống (System Architecture)

## 1. Bối cảnh & Tô-pô Microservices
**Tìm Việc Nhanh** gồm **1 Frontend Next.js 16** (đóng vai trò BFF/Proxy + Local Voice host) và **5 Spring Boot 3.5 Microservices** giao tiếp nội bộ qua Docker DNS (`EUREKA_ENABLED=false` để tinh gọn RAM cho môi trường single-node VPS), sử dụng **1 cụm MySQL 8.4** chứa **5 cơ sở dữ liệu logic riêng biệt** (`tvn_user_db`, `tvn_cv_db`, `tvn_job_db`, `tvn_ai_db`, `tvn_sub_db`) — mỗi service chỉ truy cập schema của riêng mình.

```mermaid
flowchart TB
  subgraph Client["Trình duyệt người dùng"]
    Browser["Desktop / Tablet / Mobile"]
  end

  subgraph DockerNet["Docker Network: app (Internal Bridge)"]
    FE["frontend (Next.js 16 · :3000)\nProxy /api/* · SEC-01..05 · Whisper/Piper"]
    AUTH["auth-user-service (:8081)\nJWT · Users · Candidate Profile"]
    CV["cv-service (:8082)\nCV CRUD · Versions · PDFBox · Portraits"]
    JOB["job-recruitment-service (:8083)\nJobs · Companies · ATS · Risk · Notifications"]
    AI["ai-service (:8084)\nMatching V1/V2 · CV Review · Interview"]
    SUB["subscription-service (:8085)\nPlans · Quota · Payments"]
    MYSQL[("mysql:8.4 (:3306)\n5 Logical Schemas · Flyway V1–V17")]
  end

  subgraph MailNet["Docker Network: mail (Local Dev Only)"]
    MAIL["mailpit (:1025 / :8025)"]
  end

  Browser -->|"HTTPS/HTTP :3000"| FE
  FE --> AUTH & CV & JOB & AI & SUB
  JOB -->|"OpenFeign (3s/5s) + X-Internal-Token"| AUTH & CV & SUB
  AUTH & CV & JOB & AI & SUB --> MYSQL
  AUTH & JOB --> MAIL
```

---

## 2. Trách nhiệm từng Service & Giới hạn Tài nguyên

| Service | Port | Logical DB | RAM Limit | Idle RAM thực đo | Trách nhiệm chính |
|---|---:|---|---:|---:|---|
| `frontend` | `3000` | — | `2g` *(Voice ON)* | `~67 MiB` | App Router 67 routes, API proxy (`proxyTimeout: 150s`), CV Extract (`SEC-03`), Local Voice STT/TTS |
| `auth-user-service` | `8081` | `tvn_user_db` | `768m` | `~374 MiB` | Đăng ký/đăng nhập JWT, refresh token, OTP, hồ sơ ứng viên V2, avatar tài khoản |
| `cv-service` | `8082` | `tvn_cv_db` | `768m` | `~350 MiB` | CRUD CV, `expectedVersion`, revision history, ảnh chân dung CV, xuất PDFBox ATS |
| `job-recruitment-service` | `8083` | `tvn_job_db` | `768m` | `~456 MiB` | Doanh nghiệp, xác minh, tin tuyển dụng, Job Risk 5.4C, ATS, Application Snapshot, Interview/Offer, Notifications |
| `ai-service` | `8084` | `tvn_ai_db` | `768m` | `~309 MiB` | Matching V1/V2, CV Review, JD Analysis, Interview coaching, AI quota tracking, Gemini integration |
| `subscription-service` | `8085` | `tvn_sub_db` | `768m` | `~355 MiB` | Gói dịch vụ, tính hạn mức, thanh toán sandbox, lịch sử giao dịch |
| `mysql` | `3306` | All 5 | `1g` | `~593 MiB` | InnoDB buffer pool `256M`, `Hikari max=5` x 5 service = `25` kết nối (dư 126/151) |
| `mailpit` *(dev only)* | `8025` | — | *(bỏ trên VPS)* | `~30 MiB` | Hộp thư SMTP cục bộ cho dev/test |

**Tổng RAM Idle (8 containers):** `~2.53 GiB`.

---

## 3. Phân biệt Kiến trúc Local Dev vs Production VPS
- **Local Dev (`compose.yaml`):** Expose `127.0.0.1:3000` và `127.0.0.1:8025` (Mailpit), chạy sandbox payment.
- **Production VPS đề xuất (`docs/DEPLOYMENT.md`):** Đặt **Nginx/Caddy HTTPS TLS** phía trước `frontend:3000`, loại bỏ hoàn toàn `mailpit` (thay bằng SMTP thật), khóa firewall chỉ mở `80/443`, bật backup `mysqldump` + `user-assets` hàng ngày.
