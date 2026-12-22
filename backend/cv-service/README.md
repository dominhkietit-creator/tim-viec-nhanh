# CV Service

Dịch vụ quản lý CV, chạy ở cổng **8082**, database **tvn_cv_db**.
Java 17+, Spring Boot 3.5.16, JPA, Flyway, MySQL và Apache PDFBox 3.

## Chức năng đã triển khai

- CRUD CV theo tài khoản ứng viên; người khác không đọc/sửa/xóa được CV.
- CV Builder lưu nội dung JSON và kỹ năng chuẩn từ job-recruitment-service.
- Upload PDF tối đa 10 MB, tối đa 100 trang; kiểm tra nội dung thực tế,
  từ chối PDF bị khóa và một số loại nội dung chủ động (JavaScript, embedded files...).
- Tải PDF gốc hoặc xuất PDF từ Builder, hỗ trợ tiếng Việt bằng font TTF nhúng.
- Mỗi thay đổi nội dung/kỹ năng tạo một phiên bản bất biến; xem và tải PDF của
  phiên bản cũ; khôi phục bằng cách tạo phiên bản mới.
- Chọn một CV chính trên mỗi ứng viên. Khóa dòng cv_owners giúp tuần tự hóa
  thay đổi cùng tài khoản; expectedVersion ngăn sửa đè từ nhiều tab.
- Mẫu thường/cao cấp; quản trị tạo/sửa/ngừng sử dụng mẫu bằng isActive=false.
  Kiểm tra quyền gói hiện tại khi sử dụng/xuất CV Builder từ mẫu cao cấp.
- API nội bộ trả tóm tắt CV chính cho tuyển dụng khi đã có consentRecruiterDiscovery;
  dữ liệu đầy đủ/file cho AI chỉ được cấp khi có consentCvAnalysis.

PDF Builder hiện xuất bố cục **một cột**, lấy màu accent từ mẫu. Metadata
font/layout của mẫu được giữ cho giao diện; chưa xuất đúng bố cục hai cột/banner.
PDF upload chưa được OCR/phân tích tự động. Dữ liệu và file PDF được lưu trong
MySQL; các phiên bản upload cũng giữ bản PDF để khôi phục đầy đủ.

## Cấu hình và chạy

Chạy tại thư mục backend:

```powershell
$env:DB_URL = "jdbc:mysql://localhost:3306/tvn_cv_db?useUnicode=true&characterEncoding=UTF-8&serverTimezone=UTC&createDatabaseIfNotExist=true"
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "<mat-khau-MySQL-cua-ban>"
$env:INTERNAL_API_TOKEN = "<token-noi-bo-dung-chung-giua-cac-service>"
mvn -pl cv-service spring-boot:run
```

Không có Maven Wrapper riêng trong thư mục này; dùng lệnh mvn đã cài.
Flyway tự tạo bảng và seed 3 mẫu. Tài khoản MySQL cần quyền tạo database/bảng
khi khởi tạo; có thể tạo database trước và bỏ createDatabaseIfNotExist.
Đảm bảo max_allowed_packet đủ chứa PDF (ví dụ 32 MB).

| Biến | Mặc định |
| --- | --- |
| SERVER_PORT | 8082 |
| AUTH_USER_SERVICE_URL | http://localhost:8081 |
| JOB_SERVICE_URL | http://localhost:8083 |
| SUBSCRIPTION_SERVICE_URL | http://localhost:8085 |
| INTERNAL_API_TOKEN | rỗng; API nội bộ từ chối truy cập |
| CV_PDF_FONT_PATH | tự tìm Arial trên Windows hoặc DejaVu Sans trên Linux |

Trên Linux có thể cài fonts-dejavu-core hoặc đặt CV_PDF_FONT_PATH tới font TTF
có quyền sử dụng và hỗ trợ tiếng Việt. Font không được đóng gói từ Windows
vào mã nguồn dự án.

API ứng viên nhận X-User-Id và X-User-Role=CANDIDATE theo kiến trúc hiện tại.
API quản trị dùng X-User-Role=ADMIN. Đây là danh tính do API Gateway cung cấp:
Gateway phải xác thực JWT, loại bỏ header danh tính do client tự gửi rồi gắn
header đã xác thực; các service phải nằm trong mạng nội bộ khi triển khai.
Trong môi trường local có thể tự đặt header để kiểm thử.

Các API /internal/** chỉ nhận X-Internal-Token hợp lệ, không nhận role giả từ
X-User-Role. Token phải giống nhau trên auth-user-service, cv-service,
job-recruitment-service và subscription-service. Gateway không public các API này.

## API

Mọi JSON response thành công có dạng {success:true,code:"SUCCESS",message:"Thành công",data:...}.
DELETE trả HTTP 204; PDF trả application/pdf dạng attachment, Cache-Control:no-store.
Không có URL file công khai.

| Method | Đường dẫn | Mục đích |
| --- | --- | --- |
| GET | /api/cvs?page=0&size=20 | Danh sách CV của tôi |
| POST | /api/cvs | Tạo CV Builder |
| GET / PUT / DELETE | /api/cvs/{id} | Xem/sửa/xóa CV của tôi |
| PUT | /api/cvs/{id}/skills | Thay toàn bộ kỹ năng; tạo phiên bản mới |
| POST | /api/cvs/upload | multipart: title và file |
| PATCH | /api/cvs/{id}/primary | Chọn CV chính |
| GET | /api/cvs/{id}/pdf | Tải/xuất PDF hiện tại |
| GET | /api/cvs/{id}/versions | Danh sách phiên bản, hỗ trợ page/size |
| GET | /api/cvs/{id}/versions/{version} | Nội dung phiên bản |
| GET | /api/cvs/{id}/versions/{version}/pdf | PDF phiên bản |
| POST | /api/cvs/{id}/versions/{version}/restore?expectedVersion=2 | Khôi phục thành phiên bản mới |
| GET | /api/cv-templates | Mẫu đang hoạt động, công khai |
| GET / POST | /api/admin/cv-templates | Danh sách toàn bộ / tạo mẫu |
| PUT | /api/admin/cv-templates/{id} | Sửa mẫu hoặc tắt isActive |
| GET | /internal/cvs/{id}/summary | Tóm tắt ẩn danh, chỉ CV chính, cần consent discovery |
| GET | /internal/cvs/candidates/{candidateId}/primary | Tóm tắt CV chính theo user ID |
| GET | /internal/cvs/{id}/ai-data | Dữ liệu đầy đủ, cần consent AI |
| GET | /internal/cvs/{id}/ai-file | PDF cho AI, cần consent AI |

candidateId là **user ID**, thống nhất với ứng tuyển/lời mời. Tóm tắt tuyển dụng
không đưa title và personal.summary do người dùng nhập ra ngoài vì có thể chứa
thông tin liên hệ; chỉ có tiêu đề sinh tự động, tên kỹ năng chuẩn, số tháng kinh
nghiệm và số dự án. Thay đổi CV chính không tạo phiên bản nội dung mới. Xóa CV
chính sẽ bỏ lựa chọn; ứng viên có thể chọn CV khác.

### Tạo/sửa CV Builder

POST /api/cvs, PUT /api/cvs/{id}:

```json
{
  "title": "CV Backend Java",
  "templateId": 1,
  "structuredContent": {
    "personal": {
      "fullName": "Nguyễn Văn A",
      "title": "Java Intern",
      "email": "candidate@example.com",
      "summary": "Sinh viên CNTT định hướng Backend"
    },
    "education": [{"school": "Trường của bạn", "major": "CNTT", "period": "2024 - 2027"}],
    "experience": [],
    "projects": [{"name": "Website tuyển dụng", "tech": "Java, MySQL", "detail": "Xây dựng REST API"}],
    "certificates": []
  },
  "skills": [{"skillId": 1, "proficiency": "INTERMEDIATE", "years": 1.5}],
  "totalExperienceMonths": 6,
  "projectCount": 1,
  "expectedVersion": 1
}
```

expectedVersion không cần khi tạo, bắt buộc khi sửa. skills luôn là danh sách
(thậm chí []); kỹ năng trùng/không tồn tại bị từ chối. Tên kỹ năng được lấy từ
job-recruitment-service; trường skills trong structuredContent được đồng bộ
bằng danh sách trên. PUT toàn bộ CV chuyển dữ liệu upload sang Builder và tạo
phiên bản mới; bản PDF cũ vẫn nằm trong lịch sử. PUT /skills giữ nguyên PDF gốc.
Nội dung JSON tối đa 100.000 ký tự, 2.000 node, độ sâu 10.

Body cập nhật kỹ năng:

```json
{"expectedVersion": 1, "skills": [{"skillId": 1, "proficiency": "ADVANCED", "years": 2}]}
```

Body mẫu CV:

```json
{"name":"Mẫu tối giản","slug":"mau-toi-gian","isPremium":false,"isActive":true,"layoutConfig":{"accent":"#329DD2","font":"sans","layout":"single"}}
```

font nhận sans/serif, layout nhận single/two-column/banner. Thay vì xóa mẫu
đang được tham chiếu bởi CV/lịch sử, đặt isActive=false.

## Tích hợp với service khác

- job-recruitment-service: GET /api/skills/{id} lấy tên kỹ năng chuẩn.
- subscription-service: GET /internal/subs/{userId}/cv-access kiểm tra mẫu cao cấp.
- auth-user-service: GET /internal/candidates/{userId}/consents kiểm tra từng quyền.
  Endpoint này được bổ sung cùng cv-service và cần cập nhật auth-user-service.
- Hợp đồng /internal/cvs/{id}/summary khớp CvFeignClient hiện có. Job service
  kiểm tra CV trả về đúng candidateId trước khi ghi nhận lượt xem.
- Khi service liên quan lỗi/timeout, yêu cầu cần kiểm tra quyền trả 503;
  không tự mặc định cho phép premium hay consent.
- Frontend hiện vẫn dùng dữ liệu CV demo; phần này triển khai backend và API,
  chưa nối lại giao diện CV/AI trên frontend.

## Kiểm thử

```powershell
mvn -pl cv-service test
mvn -pl cv-service package
```

Bộ test gồm nghiệp vụ/JPA với H2, SQL smoke check với H2 MySQL mode,
phân quyền MockMvc và xử lý PDF. Kiểm thử xuất chữ Việt bỏ qua nếu máy không
có font TTF hỗ trợ trong các vị trí mặc định.

Kiểm thử H2 không thay thế kiểm thử Flyway/schema/upload trên MySQL thật.
Để chạy trọn bộ cần tải được dependencies Maven, gồm PDFBox và H2.

### Kết quả kiểm tra

- Biên dịch mã nguồn và mã kiểm thử của toàn bộ backend: BUILD SUCCESS.
- Chạy trọn bộ 26 kiểm thử cv-service: đạt, không lỗi và không bỏ qua;
  bao gồm ba kiểm thử PDF, xuất chữ Việt bằng font nhúng và schema H2.
- Kiểm thử dùng đúng dependencies của module, gồm PDFBox 3.0.7 và H2 2.3.232.
  Chưa xác minh schema hoặc chạy liên dịch vụ trên MySQL thật.

### Gạch đỏ Lombok trong VS Code

Đã xác nhận tiện ích Oracle Java 27.0.1 trên máy hiện tại bị lỗi khởi tạo
Lombok (ClassNotFoundException: com.sun.tools.javac.tree.EndPosTable), dẫn đến
báo thiếu constructor dù Maven biên dịch thành công. Oracle Java đã được tắt
riêng cho workspace này; Red Hat Java tiếp tục cung cấp phân tích Java/Lombok.
Cấu hình workspace bật hỗ trợ Lombok và tự đồng bộ khi pom.xml thay đổi.
