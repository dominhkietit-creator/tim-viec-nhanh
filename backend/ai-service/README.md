# AI Service

Service cho ứng viên, cổng **8084**, database **tvn_ai_db**.
Java 17+, Spring Boot 3.5.16, MySQL/JPA/Flyway và PDFBox.

## Các chức năng

- Đọc CV Builder hoặc trích xuất chữ từ PDF của cv-service; nhận diện kỹ năng
  bằng tên/alias từ từ điển của job-recruitment-service. Trả thông tin liên hệ
  tìm được và các mục CV để chủ sở hữu kiểm tra lại.
- Phân tích/góp ý CV; cache theo user, CV ID, phiên bản CV và phiên bản engine.
- So khớp CV–JD, giải thích kỹ năng khớp/thiếu; cache theo phiên bản CV, JD và
  thuật toán. Không trả lại điểm cũ nếu CV/JD đổi hoặc tin không còn công khai.
- Gợi ý danh sách tin theo điểm, giới hạn tối đa theo maxMatchResults của gói.
- Phỏng vấn thử TECHNICAL/BEHAVIORAL/MIXED với 3–8 câu; cấp INTERN/FRESHER/JUNIOR;
  lưu câu hỏi/trả lời, phản hồi, điểm luyện tập, hoàn tất sớm hoặc bỏ phiên.
- Hạn mức phỏng vấn theo tháng UTC từ subscription-service; tối đa 3 phiên
  đang mở; giới hạn số lượt xử lý mới trong ngày UTC (mặc định 100).
- Nhật ký số token, engine, trạng thái và chi phí API ước tính; người dùng chỉ
  đọc được nhật ký của mình; admin xem danh sách và thống kê.
- Xóa nội dung lịch sử của mình mà không làm mới số lượt phỏng vấn đã dùng.

## Hai chế độ xử lý

**RULES (mặc định)**: chạy offline ở phần engine, dùng quy tắc/từ khóa và ngân
hàng câu hỏi theo JD. Không cần model/key, không phải LLM. Các service database
và API liên quan vẫn phải hoạt động. Response có engine=RULES-v1.

**GEMINI**: gọi Gemini API để góp ý CV, hướng dẫn chuẩn bị và
phản hồi câu trả lời. Sau câu mở đầu theo kỹ năng của JD, model đặt câu hỏi tiếp
nối dựa trên câu trả lời vừa nhận, vị trí và cấp độ. Chế độ RULES chọn câu hỏi
đào sâu theo quy tắc. Điểm Matching và điểm cấu trúc câu trả lời vẫn do công
thức quyết định. Model lỗi/JSON sai trả 503, không giả lập
thành công rồi ghi nhãn AI.

Với Docker, đặt `AI_MODE=GEMINI` và `GEMINI_API_KEY` trong `.env`.
Dùng `GEMINI_MODEL` để đổi model văn bản khi cần.

## Chạy service

Từ thư mục backend:

```powershell
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "<mat-khau-MySQL-cua-ban>"
$env:INTERNAL_API_TOKEN = "<token-noi-bo-dung-chung>"
$env:AI_MODE = "RULES"
mvn -pl ai-service spring-boot:run
```

Flyway tạo schema trong tvn_ai_db. Có thể đặt DB_URL để dùng MySQL khác.
Mặc định jdbc:mysql://localhost:3306/tvn_ai_db với createDatabaseIfNotExist=true.
Không có Maven Wrapper riêng, dùng Maven đã cài.

| Biến môi trường | Mặc định |
| --- | --- |
| SERVER_PORT | 8084 |
| CV_SERVICE_URL | http://localhost:8082 |
| JOB_SERVICE_URL | http://localhost:8083 |
| AUTH_USER_SERVICE_URL | http://localhost:8081 |
| SUBSCRIPTION_SERVICE_URL | http://localhost:8085 |
| INTERNAL_API_TOKEN | rỗng; không cấp quyền gọi API nội bộ |
| AI_MODE | RULES |
| GEMINI_API_KEY | Khóa Google AI Studio |
| GEMINI_MODEL | gemini-4-hydrogen |
| AI_DAILY_REQUEST_LIMIT | 100 |

Token phải giống nhau giữa các microservice. Request ứng viên dùng X-User-Id
và X-User-Role=CANDIDATE; admin dùng role ADMIN. Khi triển khai thật, Gateway
phải xác thực JWT, loại bỏ header danh tính do client tự gửi rồi gắn header
đã xác thực. Không public trực tiếp service hoặc các API /internal/**.

## Quyền dữ liệu và chi phí

- Chứng minh quyền sở hữu qua GET /api/cvs/{id} trước khi gọi internal AI data.
- cv-service kiểm tra consentCvAnalysis trước khi trả dữ liệu/file. Đọc lịch
  sử/câu trả lời cũng kiểm tra lại consent qua auth-user-service.
- Người dùng thu hồi consent vẫn có thể gọi DELETE /api/ai/history để xóa
  kết quả phân tích, Matching, câu trả lời và câu hỏi đã lưu. Metadata tối thiểu
  của phiên (ID chủ sở hữu/CV/JD, thời điểm, trạng thái) còn để đếm hạn mức tháng;
  nhật ký usage chỉ giữ ID, feature, engine, token, lỗi chuẩn hóa và thời điểm.
- Không lưu raw PDF/text vào ai-service, không ghi prompt/answer vào usage log.
  Kết quả phân tích có thể có thông tin liên hệ; chỉ chủ tài khoản đọc được.
- Góp ý CV gửi sang Gemini chỉ dùng danh sách kỹ năng, các mục được tìm thấy,
  tháng kinh nghiệm và số dự án; không gửi tên/email/điện thoại hoặc toàn bộ PDF.
  Phản hồi phỏng vấn gửi câu hỏi và câu trả lời mà ứng viên nhập.
- Nhật ký token Gemini lấy từ response; RULES dùng 0 token. estimatedCostUsd=0
  biểu thị không có phí API model bên ngoài, không phải chi phí điện/hardware=0.
- Chưa tự trừ AI Credits khi hết lượt tháng; trả 403. Không có thao tác tính phí
  hoặc gọi model trả phí. Lượt lỗi provider được ghi riêng và tính vào giới hạn
  xử lý trong ngày; retry từ cache không gọi model lại.

## Điểm số

Matching dùng kỹ năng bắt buộc trọng số 3, kỹ năng ưu tiên trọng số 1. Nếu có cả
hai loại dữ liệu, overallScore = 80% skillScore + 20% experienceScore. Kinh nghiệm
so sánh số tháng khai báo với yêu cầu JD, tối đa 100. Mục không có yêu cầu/dữ liệu
được bỏ khỏi công thức; thiếu toàn bộ dữ liệu thì điểm null, không gán 100.
Điểm không sử dụng tên, tuổi, giới tính, trường học hay thông tin liên hệ.

Điểm phỏng vấn chỉ là điểm luyện tập về cấu trúc, ví dụ và từ khóa, không kiểm
chứng được tính đúng chuyên môn. Có thể kết thúc sau ít nhất một câu; response
cho biết answeredCount/questionCount để không hiểu nhầm đã làm hết bài.

## API

JSON thành công: {success:true,code:"SUCCESS",message:"Thành công",data:...}.
Phân trang: page=0&size=20, tối đa 50. Admin days giới hạn 1–90 ngày.

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| POST | /api/ai/cvs/{cvId}/analyze | Phân tích CV, cần Idempotency-Key |
| GET | /api/ai/analyses | Danh sách phân tích của tôi |
| GET | /api/ai/analyses/{id} | Xem kết quả phân tích theo snapshot |
| POST | /api/ai/cvs/{cvId}/matches/{jobId} | So khớp một tin đang công khai |
| POST | /api/ai/cvs/{cvId}/recommendations | Gợi ý top tin theo gói hiện tại |
| GET | /api/ai/matches/{id} | Xem Matching nếu snapshot còn hiệu lực |
| PUT | /api/ai/matches/{id}/feedback | Góp ý hữu ích/không hữu ích |
| POST | /api/ai/interviews | Mở phiên, cần Idempotency-Key |
| GET | /api/ai/interviews | Lịch sử phiên của tôi |
| GET | /api/ai/interviews/{id} | Tiến trình và các câu đã hỏi |
| POST | /api/ai/interviews/{id}/answers | Trả lời đúng turnOrder hiện tại |
| POST | /api/ai/interviews/{id}/answers/stream | Trả lời trong chế độ gọi thoại, nhận nhận xét sớm qua NDJSON |
| POST | /api/ai/interviews/{id}/finish | Hoàn tất, có thể retry |
| POST | /api/ai/interviews/{id}/abandon | Bỏ phiên, có thể retry |
| GET | /api/ai/usage/me | Nhật ký của tôi |
| DELETE | /api/ai/history | Xóa nội dung lịch sử, trả 204 |
| GET | /api/admin/ai/usage | Nhật ký toàn hệ thống, admin |
| GET | /api/admin/ai/usage/stats | Tổng lượt/token/chi phí, admin |

Idempotency-Key là chuỗi 8–80 ký tự chữ/số/._:- (ví dụ UUID). Dùng lại cùng key
và nội dung sẽ không tạo thêm phân tích/phiên; dùng key cho thao tác/nội dung hoặc
phiên bản CV khác trả 409. Retry câu trả lời cùng turnOrder và nguyên văn nội
dung không chấm lại; câu trả lời khác cho turn đã trả lời bị từ chối.

### Mở phiên phỏng vấn

```json
{
  "cvId": 7,
  "jobId": 9,
  "interviewType": "MIXED",
  "difficulty": "INTERN",
  "questionCount": 6
}
```

questionCount có thể bỏ qua (mặc định 6). Câu tương lai không được đưa ra trước.

### Trả lời

```json
{"turnOrder":1,"answer":"Trong dự án Java, em đã..."}
```

Ở chế độ gọi thoại, phản hồi NDJSON có thể gửi sự kiện `feedback` ngay khi mô hình tạo xong câu nhận xét. Sự kiện `result` gửi phiên đã lưu và câu tiếp theo hoặc tổng kết. Nếu lượt trả lời không hoàn tất, máy chủ gửi `error` và có thể gửi lại cùng câu trả lời.

### Phản hồi Matching

```json
{"helpful":true,"note":"Giải thích kỹ năng thiếu dễ hiểu"}
```

## Kiểm thử và giới hạn

```powershell
mvn -pl ai-service test
mvn -pl ai-service package
```

Bộ test gồm nghiệp vụ/JPA H2, schema SQL ở MySQL mode, phân quyền MockMvc,
phiên bản cache, idempotency, quota, PDF, parser kỹ năng và hợp đồng HTTP của nhà cung cấp.
HTTP model/service liên quan được mock trong test; không gửi CV thật sang model.
Kiểm thử H2 không thay thế việc xác minh migration và đồng thời trên MySQL thật.

PDF hỗ trợ tối đa 10 MB, 50 trang và 60.000 ký tự; PDF scan/ảnh trả 422
OCR_REQUIRED. Trích xuất tên/liên hệ là quy tắc cần người dùng kiểm tra lại,
không tự ghi đè CV gốc. Chưa có OCR, embedding/vector search, rematch theo lịch
nền. Cache tự làm mới
khi gọi API với phiên bản CV/JD mới. Khi đổi engine, phiên cũ vẫn xem được nhưng
cần tạo phiên mới để tiếp tục trả lời.

### Kết quả xác minh

- Chạy đủ 34 kiểm thử của ai-service: 0 lỗi, 0 bỏ qua.
- Đóng gói Spring Boot executable JAR thành công.
- Biên dịch cùng toàn bộ các module backend thành công.
