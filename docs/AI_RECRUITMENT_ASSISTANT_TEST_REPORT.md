# AI Recruitment Assistant - Test Report

## Trạng thái
- AI Service compile: DONE
- Targeted AI test: DONE
- Recruiter security test: DONE
- Frontend lint: DONE
- Frontend test: DONE
- Frontend build: DONE
- E2E browser: NOT TESTED

## Backend
Targeted test:

```powershell
cd D:\tim-viec-nhanh\backend
mvn -pl ai-service "-Dtest=SecurityWebMvcTest,EngineTest,CoachingEngineTest,MatchingServiceTest,SmartScoringTest,ExternalServicesTest" test
```

Kết quả: 35 test pass.

## Frontend
```powershell
cd D:\tim-viec-nhanh\frontend
npm run lint
npm test
npm run build
```

Kết quả: lint pass, 35/35 test pass, build pass.

## Rủi ro và dependency
- JD analysis có fallback rule-based; Gemini chỉ chạy khi cấu hình hợp lệ.
- Câu hỏi phỏng vấn được tạo bằng RULES-v1, không gọi model để trình bày như AI.
- Matching CV–JD có sẵn cho Candidate; chưa có endpoint scoped Recruiter an toàn.
- Chưa có lịch phỏng vấn thực tế để hiển thị ngày giờ.
