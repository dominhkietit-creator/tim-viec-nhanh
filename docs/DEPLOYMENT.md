# Hướng dẫn Triển khai & Vận hành VPS (Deployment Guide)

> **Trạng thái:** Hồ sơ kế hoạch triển khai chuẩn production (**chưa deploy lên VPS thực tế**; không dùng secrets local cho production).

---

## 1. Lựa chọn Cấu hình VPS (Capacity Planning)
Cơ sở từ số liệu thực đo (`~2.53 GiB` RAM idle cho 8 containers; `frontend` cần `2 GiB` khi bật Local Voice Faster-Whisper + Piper):

| Tier | Cấu hình VPS | Local Voice | Phù hợp cho |
|---|---|---|---|
| **Minimum Demo** | `2 vCPU / 4 GB RAM (+2 GB swap) / 40 GB SSD` | Tắt (`AI_LOCAL_VOICE_ENABLED=false`) | Demo cơ bản 5–15 CCU CRUD |
| **Recommended Competition** | **`4 vCPU / 8 GB RAM (+2 GB swap) / 80 GB NVMe`** | **Bật (`FRONTEND_MEMORY_LIMIT=2g`, `STT=1, TTS=2`)** | **Trình diễn cuộc thi & pilot 30–80 CCU** |
| **Growth Production** | `8 vCPU / 16 GB RAM / 120+ GB NVMe` | Bật hoặc tách Voice Worker | 150–300+ CCU |

---

## 2. Checklist Bắt buộc trước khi Go-Live trên VPS
1. **Reverse Proxy & HTTPS/TLS (Nginx / Caddy):**
   - Expose duy nhất cổng `80` (redirect 301 → `443`) và `443` (Let's Encrypt TLS 1.2/1.3).
   - Đặt `client_max_body_size 12m;` và rate-limit cho `/api/auth/login`, `/api/cv-extract`, `/api/cvs/*/pdf`, `/api/interview-transcript`.
2. **Firewall & Mạng riêng:**
   - Chỉ mở `80/tcp`, `443/tcp` và `22/tcp` (SSH key-only).
   - **Tuyệt đối không** expose `3306` (MySQL), `8081–8085` (microservices), `8025` (Mailpit) ra Internet.
3. **Loại bỏ Mailpit & Sinh mới Secrets:**
   - Bỏ container `mailpit`, cấu hình SMTP thật (`MAIL_HOST`, `MAIL_PORT=587`, `MAIL_STARTTLS=true`, `MAIL_SMTP_AUTH=true`).
   - Sinh mới 100% secrets bằng `openssl rand -hex 32` cho `JWT_SECRET`, `INTERNAL_API_TOKEN`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `ADMIN_PASSWORD`; phân quyền `.env` `chmod 600`.
4. **Backup, Log Rotation & Giám sát:**
   - Cron hàng ngày (02:00 UTC+7): `mysqldump --single-transaction --routines --triggers --all-databases | gzip > /var/backups/tvn/mysql-$(date +%F).sql.gz` (giữ 14 ngày) + `rsync` volume `user-assets`.
   - Giữ log rotation `json-file` (`max-size: 10m`, `max-file: 3`), `restart: always`, `stop_grace_period: 30s`.

---

## 3. Quy trình Deploy Có kiểm soát & Rollback (Docker)
Luôn tạo tag backup từ image đang chạy trước khi rebuild từng service:
```powershell
# 1. Backup running image
docker tag tim-viec-nhanh/job-recruitment-service:local tim-viec-nhanh/job-recruitment-service:pre-release
docker tag tim-viec-nhanh/frontend:local tim-viec-nhanh/frontend:pre-release

# 2. Rebuild tuần tự từng service thay đổi
.\start-docker.cmd --rebuild job-recruitment-service
.\start-docker.cmd --rebuild frontend

# 3. Rollback ngay lập tức nếu healthcheck lỗi
docker tag tim-viec-nhanh/frontend:pre-release tim-viec-nhanh/frontend:local
docker compose up -d --no-deps --force-recreate frontend
```
