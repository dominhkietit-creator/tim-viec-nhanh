# Hướng dẫn Kiểm thử (Testing Guide)

## 1. Kiểm thử Backend (Maven — `458 / 458 PASS`)
Chạy toàn bộ 6 modules (`image-storage: 4`, `auth-user: 24`, `cv: 56`, `ai: 68`, `job-recruitment: 228`, `subscription: 78`):

```powershell
cd d:\tim-viec-nhanh\backend
mvn test
```

Chạy riêng từng module khi phát triển:
```powershell
mvn test -pl job-recruitment-service
mvn test -pl ai-service
mvn test -pl subscription-service
```

Chạy kiểm thử tích hợp MySQL cô lập (nếu cần xác minh Flyway schema trên MySQL test):
```powershell
mvn test -pl job-recruitment-service -Dtest=JobSchemaAndRepositoryMysqlTest
mvn test -pl subscription-service -Dtest=SubscriptionSchemaAndRepositoryMysqlTest
```

---

## 2. Kiểm thử Frontend (`229 / 229 PASS`, `10/10` Security, `67/67` Routes)
```powershell
cd d:\tim-viec-nhanh\frontend
npm run lint          # ESLint (yêu cầu 0 lỗi, 0 cảnh báo)
npm test              # Node test runner — 229 unit, contract, security & UI behavior tests
npm run build         # Next.js 16 production build — 67 routes
```

Chạy riêng bộ kiểm thử bảo mật (`SEC-01..05`, streaming `413`, DEFLATE ZIP bomb `422`):
```powershell
node --test tests/fe58a-security-hardening.test.mjs
```

---

## 3. Kiểm thử Cấu hình Docker & Trình duyệt
```powershell
# Kiểm tra cú pháp Docker Compose
docker compose config -q

# Kiểm tra trạng thái 8/8 container healthy
docker compose ps
```
- **Browser QA (Read-only trên Shared `http://localhost:3000`):** Kiểm tra đủ 4 vai trò (Public, Candidate, Recruiter, Admin) trên Desktop (`1440px`), Laptop 150% DPI (`1200px`), Tablet (`768px`), Mobile (`375px`). Không ghi dữ liệu rác hay tiêu AI quota trên Shared DB.
- **Human Validation:** Tham khảo danh sách 14 hạng mục kiểm thử người thật trong `docs/COMPETITION_DEMO.md` (trạng thái hiện tại: `NOT TESTED`).
