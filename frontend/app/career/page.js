import Link from "next/link";
import { BookOpen, ChevronDown } from "lucide-react";
import CareerPage from "@/components/CareerPage";

export const metadata = {
  title: "Cẩm nang nghề nghiệp",
  description: "Hướng dẫn chuẩn bị CV, đọc tin tuyển dụng, luyện phỏng vấn và theo dõi hồ sơ.",
  alternates: { canonical: "/career" },
};

const guides = [
  ["vi-cv", "Viết CV theo vị trí ứng tuyển", "Đọc phần yêu cầu của tin tuyển dụng trước. Ưu tiên kinh nghiệm liên quan và dùng kết quả cụ thể để mô tả đóng góp. Kiểm tra địa chỉ email, số điện thoại và tên tệp trước khi gửi.", "/cv-templates", "Chọn mẫu CV"],
  ["tim-viec", "Đọc kỹ tin tuyển dụng", "So sánh nhiệm vụ, địa điểm, hình thức làm việc và yêu cầu kinh nghiệm với mục tiêu của bạn. Lưu các vị trí phù hợp để có thể quay lại đối chiếu trước khi ứng tuyển.", "/jobs", "Tìm tin tuyển dụng"],
  ["phong-van", "Chuẩn bị cho buổi phỏng vấn", "Chọn hai hoặc ba tình huống có liên quan đến vị trí. Với mỗi tình huống, kể ngắn gọn bối cảnh, trách nhiệm của bạn, cách bạn xử lý và kết quả. Chuẩn bị thêm câu hỏi về công việc và cách đội nhóm phối hợp.", "/ai-studio?tool=interview#interview", "Luyện phỏng vấn"],
  ["theo-doi", "Theo dõi sau khi gửi hồ sơ", "Ghi lại ngày ứng tuyển và xem trạng thái của từng hồ sơ. Đọc kỹ lời mời, kiểm tra thời gian và hình thức phỏng vấn trước khi xác nhận.", "/my-jobs?section=applications#applications", "Xem đơn ứng tuyển"],
];

export default function CareerGuidePage() {
  return <CareerPage icon={BookOpen} title="Cẩm nang nghề nghiệp" description="Từ lúc đọc tin tuyển dụng đến khi theo dõi hồ sơ đã gửi.">
    <div className="career-guide-grid">
      {guides.map(([id, title, content, href, label]) => <article id={id} className="portal-shortcut scroll-mt-24" key={id}>
        <h2>{title}</h2><p>{content}</p><Link className="portal-text-link mt-3" href={href}>{label}</Link>
      </article>)}
    </div>
    <section id="cau-hoi-phong-van" className="portal-section scroll-mt-20">
      <h2 className="mb-5 text-2xl font-bold">Câu hỏi phỏng vấn thường gặp</h2>
      <div className="max-w-3xl space-y-3">
        {[
          ["Bạn từng giải quyết một vấn đề khó trong công việc như thế nào?", "Chọn một tình huống có kết quả rõ ràng. Giải thích lựa chọn của bạn, cách phối hợp với người khác và điều bạn rút ra."],
          ["Điều gì khiến bạn quan tâm đến vị trí này?", "Liên hệ một nhiệm vụ cụ thể trong tin tuyển dụng với kinh nghiệm và mục tiêu gần nhất của bạn."],
          ["Khi nhiều công việc cùng đến hạn, bạn ưu tiên thế nào?", "Mô tả tiêu chí bạn dùng để sắp xếp công việc và một ví dụ về cách bạn trao đổi khi cần đổi thời hạn."],
        ].map(([question, answer]) => <details className="portal-shortcut" key={question}>
          <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary><p>{answer}</p>
        </details>)}
      </div>
    </section>
  </CareerPage>;
}
