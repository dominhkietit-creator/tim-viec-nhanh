package com.timviecnhanh.ai.service;
import com.timviecnhanh.ai.api.Contracts.*;
import org.springframework.stereotype.Component;
import java.util.*;

/** Candidate-facing advisory comparison using job-relevant evidence only. */
@Component
public class MatchingEngine {
    public static final String VERSION="skills-experience-v1";
    public MatchView compare(CvData cv,Extraction extraction,JobData job) {
        Set<Long> evidence=new HashSet<>(); extraction.skills().forEach(s -> evidence.add(s.id()));
        Set<Long> required=new LinkedHashSet<>(job.requiredSkillIds()==null?List.of():job.requiredSkillIds());
        Set<Long> preferred=new LinkedHashSet<>(job.preferredSkillIds()==null?List.of():job.preferredSkillIds()); preferred.removeAll(required);
        List<Long> all=new ArrayList<>(required); all.addAll(preferred);
        List<Long> matched=all.stream().filter(evidence::contains).toList(),missing=all.stream().filter(s -> !evidence.contains(s)).toList();
        double denominator=required.size()*3.0+preferred.size();
        Double skillScore=denominator==0?null:round(100*(required.stream().filter(evidence::contains).count()*3.0+preferred.stream().filter(evidence::contains).count())/denominator);
        int minimum=job.minExperienceMonths()==null?0:Math.max(0,job.minExperienceMonths());
        // An uploaded file without declared months provides no reliable numeric experience evidence.
        Double experience=minimum==0?null:("UPLOAD".equals(cv.sourceType()) && cv.totalExperienceMonths()==0?null:round(Math.min(100,100.0*cv.totalExperienceMonths()/minimum)));
        Double overall;
        if(skillScore==null) overall=experience;
        else if(experience==null) overall=skillScore;
        else overall=round(skillScore*0.8+experience*0.2);
        String explanation="Kỹ năng bắt buộc có trọng số 3, ưu tiên trọng số 1. Khi có đủ dữ liệu: 80% kỹ năng + 20% số tháng kinh nghiệm; mục không có dữ liệu/yêu cầu không tính. Khớp "+matched.size()+"/"+all.size()+" kỹ năng. Điểm phản ánh dữ liệu khai báo/từ khóa, không xác nhận năng lực thực tế.";
        return new MatchView(null,cv.id(),cv.version(),job.jobId(),job.version(),job.title(),overall,skillScore,experience,matched,missing,explanation,VERSION,null);
    }
    public static double round(double value) { return Math.round(value*10)/10.0; }
}
