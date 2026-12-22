package com.timviecnhanh.ai.service;
import com.timviecnhanh.ai.api.Contracts.*;
import org.springframework.stereotype.Component;
import java.util.*;

@Component
public class InterviewEngine {
    public List<Question> questions(JobData job,List<Skill> dictionary,InterviewType type,Difficulty difficulty,int count) {
        List<String> names=dictionary.stream().filter(s -> (job.requiredSkillIds()!=null && job.requiredSkillIds().contains(s.id())) || (job.preferredSkillIds()!=null && job.preferredSkillIds().contains(s.id()))).map(Skill::name).toList();
        List<Question> result=new ArrayList<>();
        for(int i=1;i<=count;i++) {
            boolean technical=type==InterviewType.TECHNICAL || (type==InterviewType.MIXED && i%2==1);
            if(technical) {
                String skill=names.isEmpty()?"kỹ năng chuyên môn của vị trí":names.get((i-1)%names.size());
                String prompt=switch((i-1)%8) {
                    case 0 -> "Bạn đã áp dụng "+skill+" trong dự án nào? Nêu cách làm, kết quả và một hạn chế.";
                    case 1 -> "Khi giải pháp dùng "+skill+" gặp lỗi, bạn kiểm tra và xác minh nguyên nhân như thế nào?";
                    case 2 -> "Hãy so sánh hai phương án sử dụng "+skill+" và giải thích lựa chọn theo yêu cầu dự án.";
                    case 3 -> "Bạn thiết kế kiểm thử cho phần việc dùng "+skill+" như thế nào? Nêu trường hợp biên.";
                    case 4 -> "Nếu phần việc dùng "+skill+" chạy chậm, bạn đo lường và cải thiện ra sao?";
                    case 5 -> "Bạn viết tài liệu hoặc hướng dẫn bàn giao phần việc dùng "+skill+" như thế nào?";
                    case 6 -> "Bạn xử lý dữ liệu đầu vào sai hoặc dịch vụ phụ thuộc bị lỗi khi dùng "+skill+" ra sao?";
                    default -> "Nếu được làm lại dự án dùng "+skill+", bạn sẽ thay đổi điều gì và vì sao?";
                };
                String depth=switch(difficulty) {
                    case INTERN -> "Giải thích nền tảng, có thể dùng ví dụ học tập hoặc dự án cá nhân.";
                    case FRESHER -> "Liên hệ dự án và cách bạn kiểm thử giải pháp.";
                    case JUNIOR -> "Phân tích đánh đổi, giới hạn và lỗi có thể phát sinh.";
                };
                result.add(new Question(i,"TECHNICAL","["+difficulty+"] "+prompt+" "+depth,names.isEmpty()?List.of():List.of(skill),"Nêu khái niệm đúng, ví dụ thật, cách kiểm chứng và điểm đánh đổi. Không bịa thành tích."));
            } else {
                List<String> behavioral=List.of("Kể một lần bạn giải quyết bất đồng trong nhóm.","Bạn đã tự học một kỹ năng mới như thế nào?","Kể một lần bạn nhận phản hồi khó và điều chỉnh công việc.","Nêu một sai lầm trong dự án và bài học của bạn.","Bạn đã sắp xếp những nhiệm vụ cùng hạn ra sao?","Kể lần bạn giải thích vấn đề kỹ thuật cho người chưa biết kỹ thuật.","Nêu một lần bạn hỗ trợ đồng đội hoàn thành nhiệm vụ.","Kể lần yêu cầu dự án thay đổi và cách bạn thích nghi.");
                boolean situational=type==InterviewType.MIXED && i==count;
                String prompt=situational?"Nếu sắp đến hạn mà phát hiện lỗi nghiêm trọng, bạn sẽ trao đổi và xử lý thế nào?":behavioral.get((i-1)%behavioral.size());
                result.add(new Question(i,situational?"SITUATIONAL":"BEHAVIORAL",prompt,List.of(),"Sắp xếp theo STAR: bối cảnh, nhiệm vụ, hành động của bản thân và kết quả có thể kiểm chứng."));
            }
        }
        return result;
    }
    public double practiceScore(Question question,String answer) {
        String text=CvExtractor.normalize(answer);
        int words=answer.strip().split("\\s+").length;
        double score=Math.min(35,words*0.8);
        if(text.matches("(?s).*(vi du|du an|cu the|example|project).*$")) score+=20;
        if(text.matches("(?s).*(ket qua|result|kiem thu|test|do luong|%|tiet kiem).*$")) score+=20;
        if(text.matches("(?s).*(boi canh|nhiem vu|hanh dong|dau tien|sau do|situation|task|action).*$")) score+=15;
        if(!question.keywords().isEmpty() && question.keywords().stream().anyMatch(s -> text.contains(CvExtractor.normalize(s)))) score+=10;
        else if(question.keywords().isEmpty() && words>=40) score+=10;
        return MatchingEngine.round(Math.min(100,score));
    }
    public String followUp(String answer,List<String> previousQuestions,String plannedQuestion) {
        String text = CvExtractor.normalize(answer);
        List<String> candidates = new ArrayList<>();
        if (answer.split("\\s+").length < 12) {
            candidates.add("Bạn có thể kể một ví dụ cụ thể để làm rõ câu trả lời vừa rồi không?");
        }
        if (text.contains("thoi gian het han")) {
            candidates.add("Vì sao bạn chọn thời gian hết hạn đó?");
        }
        if (text.matches("(?s).*(kiem thu|\\btest\\b|do luong|ket qua).*$")) {
            candidates.add("Bạn dựa vào tiêu chí nào để biết kết quả kiểm tra đạt yêu cầu?");
        } else {
            candidates.add("Bạn đã kiểm chứng kết quả của cách làm vừa nêu như thế nào?");
        }
        candidates.add("Trong tình huống vừa kể, phần nào do bạn trực tiếp thực hiện?");
        candidates.add("Vì sao bạn chọn cách làm đó?");
        candidates.add("Bạn gặp trở ngại nào khi thực hiện cách làm vừa nêu?");
        return candidates.stream().filter(question -> !previousQuestions.contains(question)).findFirst().orElse(plannedQuestion);
    }
    public Coaching fallback(Question question,String answer) {
        return new Coaching("Đánh giá theo cấu trúc, ví dụ và từ khóa của câu trả lời; chưa xác minh độ đúng chuyên môn.",
            List.of("Nêu phần việc của chính bạn và ví dụ có thể kiểm chứng.","Giải thích kết quả, giới hạn và cách cải thiện."),question.guidance());
    }
    public String closingSummary(List<String> answers) {
        String text = CvExtractor.normalize(String.join(" ",answers));
        boolean example = text.matches("(?s).*(vi du|du an|tinh huong).*$");
        boolean evidence = text.matches("(?s).*(kiem thu|do luong|so sanh|ket qua).*$");
        String strength = example ? "Điểm mạnh là bạn đã liên hệ câu trả lời với ví dụ hoặc tình huống thực tế."
            : "Bạn đã trả lời đầy đủ các câu hỏi trong buổi luyện tập.";
        String improvement = evidence ? "Bạn có thể nói rõ hơn phần việc mình trực tiếp làm và dẫn chứng cho kết quả."
            : "Bạn nên nêu một ví dụ cụ thể và cách kiểm chứng kết quả để câu trả lời thuyết phục hơn.";
        return strength + " " + improvement;
    }
}
