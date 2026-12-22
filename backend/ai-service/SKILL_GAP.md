# Phân tích kỹ năng theo tin tuyển dụng

## Điểm thử nghiệm theo năm tiêu chí

Gọi `GET /api/ai/matches/{matchId}/smart-score` bằng phiên ứng viên sở hữu kết quả Matching. API đọc hồ sơ hiện tại từ Auth User Service và kiểm tra đồng ý phân tích CV. Không cần gửi thông tin cá nhân trong body. API không ghi đè điểm cũ hoặc đổi thứ tự gợi ý.

| Khóa | Trọng số | Cách tính điểm từ 0 đến 100 |
|---|---:|---|
| skills | 40 | Tỷ lệ kỹ năng khớp, bắt buộc hệ số 3 và ưu tiên hệ số 1 |
| experience | 25 | Số tháng kinh nghiệm chia cho số tháng yêu cầu, tối đa 100%. Số dự án chỉ hiển thị tham khảo |
| education | 10 | Đạt bậc tối thiểu được 100, dưới mức được 0. Bỏ qua NONE và OTHER |
| position | 15 | Tỷ lệ từ khóa riêng biệt của vị trí mong muốn có trong tiêu đề, không phân biệt hoa thường và dấu tiếng Việt |
| workplace | 10 | Trung bình các mục có thể so sánh giữa địa điểm và hình thức. Bỏ địa điểm với REMOTE |

Mỗi phần tử trong `data.criteria` có `key`, `weight`, `score` và `explanation`. Khi `score` là null, bỏ trọng số đó khỏi mẫu số. `evaluatedWeight` là tổng trọng số được dùng. Nếu bằng 0 thì `overallScore` là null.

Ví dụ với 75 điểm kỹ năng, 50 điểm kinh nghiệm và ba mục còn lại đạt 100, kết quả là 77,5/100. Nếu chỉ có hai mục đầu thì điểm là (75 × 40 + 50 × 25) / 65 = 65,4 với tổng trọng số được dùng là 65. Điểm chỉ dùng để tự đối chiếu, chưa được hiệu chỉnh bằng dữ liệu tuyển dụng thực tế.

## Tra cứu kỹ năng còn thiếu

Ứng viên dùng cùng phiên đăng nhập cho hai bước. Lấy ID từ kết quả Matching của chính mình.

1. Gọi `POST /api/ai/cvs/{cvId}/matches/{jobId}` hoặc lấy một phần tử từ danh sách gợi ý.
2. Dùng trường `id` của kết quả đó làm `matchId` khi gọi `GET /api/ai/matches/{matchId}/skill-gap`.

Ví dụ phần `data` khi CV có Java, JD yêu cầu Java và SQL, ưu tiên Docker, cần 12 tháng kinh nghiệm và CV khai báo 6 tháng.

```json
{
  "matchId": 8,
  "cvId": 7,
  "jobId": 9,
  "matchedRequired": [{"id": 1, "name": "Java"}],
  "missingRequired": [{"id": 2, "name": "SQL"}],
  "matchedPreferred": [],
  "missingPreferred": [{"id": 3, "name": "Docker"}],
  "experienceGapMonths": 6,
  "guidance": "Ưu tiên kỹ năng bắt buộc chưa tìm thấy trong CV. Nếu đã sử dụng, hãy nêu dự án, vai trò và kết quả cụ thể."
}
```

- Các nhóm `missing` chỉ ghi nhận kỹ năng chưa tìm thấy trong CV. Kỹ năng thuộc cả hai nhóm yêu cầu được tính vào nhóm bắt buộc một lần.
- Khi danh mục không còn tên kỹ năng, `name` có thể là `null`. Giữ ID để đối chiếu.
- `experienceGapMonths` bằng 0 khi đáp ứng yêu cầu về số tháng. Giá trị `null` nghĩa là không có yêu cầu số tháng hoặc thiếu dữ liệu đáng tin cậy.
- Với HTTP 403, kiểm tra quyền ứng viên và gói dịch vụ. Với 404, kiểm tra quyền sở hữu và tin còn công khai. Với 409, tạo lại Matching vì CV, tin hoặc thuật toán đã thay đổi.

API đọc lại kết quả đã lưu và tra cứu thông tin hiện tại từ các service. Không phát sinh lượt gọi mô hình hoặc tính lại điểm. Không dùng kết quả để tự động loại ứng viên.
