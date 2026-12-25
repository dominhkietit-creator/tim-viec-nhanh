# Hướng dẫn Cài đặt & Chạy Dự án (Getting Started)

Tài liệu dành cho thành viên mới từ lúc chưa có mã nguồn đến khi khởi chạy thành công toàn bộ hệ thống **Tìm Việc Nhanh**.

---

## 1. Yêu cầu môi trường
| Công cụ | Phiên bản khuyến nghị / đã xác minh | Bắt buộc khi chạy bằng Docker? | Bắt buộc khi phát triển local? |
|---|---|---|---|
| **Git** | `2.40+` | Có | Có |
| **Docker Desktop** (Windows cần **WSL2**) | `24+` (Compose v2) | **Có** | Khuyến nghị |
| **RAM khả dụng** | Tối thiểu `8 GB` cho Docker (khuyến nghị máy `16 GB`, `~2.53 GiB` RAM idle) | Có | Có |
| **Ổ cứng trống** | Tối thiểu `15 GB` (chứa Docker images + Local Voice models) | Có | Có |
| **Java JDK** | **Java 21** (Maven compile target release 17/21) | Không | Có (Backend) |
| **Apache Maven** | `3.9+` | Không | Có (Backend) |
| **Node.js & npm** | **Node.js 22–24** (`npm 10+`) | Không | Có (Frontend) |
| **Python 3** | `3.10+` *(chỉ cần nếu chạy CV PDF extract/Local Voice ngoài Docker)* | Không (đóng gói sẵn trong container `frontend`) | Tùy chọn |

> *Ghi chú nền tảng:* Quy trình bên dưới đã được xác minh trực tiếp trên **Windows 11 + PowerShell + WSL2 + Docker Desktop**. Với macOS/Linux có script `start-docker.sh` nhưng clean clone trên macOS/Linux hiện ở trạng thái `NOT VERIFIED`.

---

## 2. Clone mã nguồn & Cấu hình `.env`

```powershell
git clone https://github.com/dominhkietit-creator/tim-viec-nhanh.git
cd tim-viec-nhanh
git checkout lethanhhoang
```

### Biến môi trường chính (`.env.example` → `.env`)
Khi chạy `.\start-docker.cmd` lần đầu, script sẽ tự tạo file `.env` cục bộ (đã được `.gitignore` bảo vệ) với secret ngẫu nhiên nếu chưa tồn tại. Bạn có thể tham khảo `.env.example` cho các biến quan trọng:

| Biến | Ý nghĩa | Mặc định local |
|---|---|---|
| `JWT_SECRET` | Khóa ký JWT (tối thiểu 32 byte, bắt buộc) | Tự sinh trong `.env` |
| `INTERNAL_API_TOKEN` | Token xác thực gọi nội bộ giữa microservices (`X-Internal-Token`) | Tự sinh trong `.env` |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` | Mật khẩu MySQL 8.4 (`tvn_app`) | Tự sinh trong `.env` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Tài khoản Admin khởi tạo bởi `AdminSeeder` | `admin@tvn.vn` / tự sinh |
| `AI_MODE` | Chế độ AI (`RULES` không tốn phí, `HYBRID`/`GEMINI` khi có key) | `RULES` |
| `AI_MATCHING_V2_ENABLED` | Bật/tắt Explainable Matching V2 | `true` (hoặc `false` fallback V1) |
| `AI_LOCAL_VOICE_ENABLED` | Bật/tắt Local Voice (Faster-Whisper + Piper) | `true` (cần `FRONTEND_MEMORY_LIMIT=2g`) |
| `FRONTEND_MEMORY_LIMIT` | Giới hạn RAM container `frontend` | `2g` (khi bật Local Voice) / `768m` |
| `GEMINI_API_KEY` | Khóa Gemini API (tùy chọn — để trống vẫn chạy đầy đủ chế độ `RULES` & `LOCAL_VOICE`) | `""` |

> **Tuyệt đối không commit file `.env`, `.env.demo`, hoặc `.local/` lên Git!**

---

## 3. Khởi động, Dừng & Rebuild từng Service (Docker)

```powershell
# Khởi động toàn bộ 8 container (Shared environment)
.\start-docker.cmd

# Kiểm tra 8/8 container healthy
docker compose ps

# Xem log của 1 service cụ thể
docker compose logs -f frontend
docker compose logs -f job-recruitment-service

# Rebuild riêng 1 service sau khi sửa code (nhanh, an toàn)
.\start-docker.cmd --rebuild frontend
.\start-docker.cmd --rebuild job-recruitment-service

# Dừng toàn bộ stack (không xóa volume database)
.\stop-docker.cmd
```

### Cơ chế bảo vệ AI Service (`Start-SharedEnvironment.ps1`)
- Dự án tích hợp startup guard ngăn rebuild vô tình `ai-service` (vì ảnh hưởng tới thuật toán/cấu hình AI của nhóm).
- Chỉ được rebuild `ai-service` khi có sự thống nhất của nhóm bằng cờ tường minh `--rebuild ai-service --allow-ai-change`. **Không tự ý bypass guard này.**

### Bảng cổng dịch vụ (Service Ports)
| Service | Port nội bộ (Docker DNS) | Port host (localhost) | Ghi chú |
|---|---:|---:|---|
| `frontend` (Next.js 16) | `3000` | **`127.0.0.1:3000`** | Cổng truy cập chính duy nhất |
| `mailpit` (SMTP Sandbox) | `1025` / `8025` | **`127.0.0.1:8025`** | Xem email OTP/Offer local dev |
| `auth-user-service` | `8081` | *(nội bộ)* | Gọi qua Next.js proxy `/api/*` |
| `cv-service` | `8082` | *(nội bộ)* | Gọi qua Next.js proxy `/api/*` |
| `job-recruitment-service` | `8083` | *(nội bộ)* | Gọi qua Next.js proxy `/api/*` |
| `ai-service` | `8084` | *(nội bộ)* | Gọi qua Next.js proxy `/api/*` |
| `subscription-service` | `8085` | *(nội bộ)* | Gọi qua Next.js proxy `/api/*` |
| `mysql` (MySQL 8.4) | `3306` | *(nội bộ)* | 5 logical DB (`tvn_*_db`) |

---

## 4. Chạy Native không cần Docker & Frontend-Only (Local Dev)

Dự án hỗ trợ chạy phát triển không cần Docker Desktop thông qua bộ script tại thư mục gốc (`scripts/local/`):

```powershell
# 1. Kiểm tra JDK 21+, Maven, Node.js 20+, MySQL cục bộ (127.0.0.1:3306), Python & cổng
.\check-environment.cmd

# 2. Kiểm tra dry-run trước khi khởi động (tự sinh .env.local-native với DB riêng tvn_local_*_db)
.\start-local.cmd -DryRun

# 3. Khởi động Full Native Stack theo thứ tự phụ thuộc (8081 -> 8085 -> 8082 -> 8083 -> 8084 -> 3000)
# (Yêu cầu MySQL cục bộ đã bật, không dùng chung DB với Docker Shared, không cần GEMINI_API_KEY)
.\start-local.cmd

# 4. Dừng an toàn đúng các tiến trình do script tạo (không kill tiến trình lạ hay Docker)
.\stop-local.cmd

# 5. Chế độ Frontend-Only nối tới Backend test dùng chung được cấp quyền
.\start-frontend.cmd -Port 3001 -BackendUrl http://localhost:3000

# 6. Chạy toàn bộ Backend unit & integration tests (không ảnh hưởng Shared DB)
cd backend
mvn test
```

> *Lưu ý tài nguyên:* Không chạy đồng thời Docker Shared (8 container) và Full Native Stack trên máy `16 GB RAM` khi RAM trống `< 4 GB`. Toàn bộ logs & PIDs native nằm trong `.local/native-runtime/` và `.env.local-native` (đều đã được `.gitignore` loại trừ).

---

## 5. Xử lý sự cố thường gặp (Troubleshooting)
1. **Lỗi `AI source is newer than its image`:** Không chạy `--allow-ai-change` nếu bạn không chủ ý sửa `ai-service`. Kiểm tra `git status backend/ai-service` để đảm bảo không có thay đổi ngoài ý muốn.
2. **Container `frontend` bị OOM khi bật Local Voice:** Đảm bảo `.env` có `FRONTEND_MEMORY_LIMIT=2g` và Docker Desktop được cấp ít nhất `6–8 GB` RAM.
3. **Cổng `3000` đang bị chiếm:** Kiểm tra `netstat -ano | findstr :3000` hoặc đặt `FRONTEND_PORT=3001` trong `.env`.
4. **Hết hạn phiên đăng nhập khi chuyển vai trò:** Đăng xuất ở góc trên bên phải trước khi đăng nhập tài khoản khác (Candidate / Recruiter / Admin).
