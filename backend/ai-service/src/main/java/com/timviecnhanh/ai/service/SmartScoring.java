package com.timviecnhanh.ai.service;

import com.timviecnhanh.ai.api.Contracts.*;
import java.util.*;

final class SmartScoring {
    private static final List<String> EDUCATION = List.of("HIGH_SCHOOL","COLLEGE","BACHELOR","MASTER");
    private static final Set<String> WORK_TYPES = Set.of("REMOTE","HYBRID","INTERNSHIP","PART_TIME","FULL_TIME");

    private SmartScoring() {}

    static SmartMatch evaluate(MatchView match, CvData cv, JobData job, Preferences profile) {
        int education = EDUCATION.indexOf(clean(profile.educationLevel()));
        int minimum = EDUCATION.indexOf(clean(job.minEducation()));
        Double degree = education < 0 || minimum < 0 ? null : points(education >= minimum);
        Set<String> wanted = words(profile.desiredPosition());
        Set<String> title = words(job.title());
        Double position = wanted.isEmpty() || title.isEmpty() ? null :
                MatchingEngine.round(100.0 * wanted.stream().filter(title::contains).count() / wanted.size());

        String work = clean(job.workType()), preferred = clean(profile.desiredWorkType());
        String city = city(profile.desiredLocation()), location = city(job.location());
        boolean compareCity = !work.equals("REMOTE") && !city.isEmpty() && !location.isEmpty();
        boolean compareWork = WORK_TYPES.contains(work) && WORK_TYPES.contains(preferred);
        int factors = (compareCity ? 1 : 0) + (compareWork ? 1 : 0);
        int hits = (compareCity && city.equals(location) ? 1 : 0) + (compareWork && work.equals(preferred) ? 1 : 0);
        Double workplace = factors == 0 ? null : 100.0 * hits / factors;
        List<Criterion> criteria = List.of(
                criterion("skills",40,match.skillScore(),"Kỹ năng bắt buộc có trọng số gấp ba kỹ năng ưu tiên."),
                criterion("experience",25,match.experienceScore(),"So sánh số tháng kinh nghiệm. Số dự án chỉ để tham khảo."),
                criterion("education",10,degree,"So sánh bậc học khai báo với yêu cầu tối thiểu."),
                criterion("position",15,position,"Tỷ lệ từ khóa vị trí mong muốn có trong tiêu đề tin."),
                criterion("workplace",10,workplace,compareCity && compareWork ? "Địa điểm và hình thức có trọng số ngang nhau."
                        : compareCity ? "Chỉ so sánh địa điểm." : "Chỉ so sánh hình thức làm việc."));
        double sum = 0;
        int weight = 0;
        for (Criterion item : criteria) {
            if (item.score() == null) continue;
            sum += item.score() * item.weight();
            weight += item.weight();
        }
        return new SmartMatch(match.id(),"smart-5-v1",weight == 0 ? null : MatchingEngine.round(sum / weight),
                weight,cv.projectCount(),criteria);
    }

    private static Criterion criterion(String key,int weight,Double score,String explanation) {
        return new Criterion(key,weight,score,score == null ? "Thiếu dữ liệu hoặc tin không yêu cầu, bỏ qua tiêu chí này." : explanation);
    }

    private static double points(boolean matches) { return matches ? 100.0 : 0.0; }
    private static String clean(String value) { return value == null ? "" : value.strip().toUpperCase(Locale.ROOT); }
    private static String normalized(String value) {
        return value == null ? "" : CvExtractor.normalize(value).replaceAll("(?U)\\s+"," ").strip();
    }
    private static Set<String> words(String value) {
        Set<String> words = new HashSet<>(Arrays.asList(normalized(value).split("[^\\p{L}\\p{N}+#.]+")));
        words.removeIf(word -> word.codePoints().noneMatch(Character::isLetterOrDigit));
        return words;
    }
    private static String city(String value) {
        String key = normalized(value).replaceFirst("^(?:thanh pho |tp\\.? *)","").replace(".","");
        return switch (key) {
            case "hcm","sai gon","ho chi minh" -> "ho chi minh";
            case "hn" -> "ha noi";
            default -> key;
        };
    }
}
