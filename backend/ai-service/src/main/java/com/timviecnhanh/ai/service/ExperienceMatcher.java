package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.timviecnhanh.ai.api.Contracts.CvData;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Matches only declared employment evidence; personal projects are not employment months. */
public final class ExperienceMatcher {
    public enum RequirementType { MANDATORY, PREFERENCE, NO_REQUIREMENT }
    public record Result(Double score, Integer experienceMonths, Integer gapMonths, String explanation) {}
    public record DetailedResult(
            RequirementType requirementType,
            Integer requiredMonths,
            Integer declaredMonths,
            Integer gapMonths,
            Double score,
            String explanation
    ) {}
    private record Interval(YearMonth start, YearMonth end) {}

    public DetailedResult evaluateWithContext(CvData cv, Integer requiredMonths, String jobText) {
        int required = requiredMonths == null ? 0 : Math.max(0, requiredMonths);
        String normalizedText = jobText == null ? "" : new SkillNormalizer().rawKey(jobText);
        if (required == 0) {
            boolean preference = normalizedText.contains("uu tien co kinh nghiem")
                    || normalizedText.contains("co kinh nghiem la loi the");
            RequirementType type = preference ? RequirementType.PREFERENCE : RequirementType.NO_REQUIREMENT;
            Integer declared = experienceMonths(cv);
            String msg = preference
                    ? "Tin ưu tiên có kinh nghiệm nhưng không bắt buộc số tháng tối thiểu."
                    : "Tin không đặt mức kinh nghiệm tối thiểu.";
            return new DetailedResult(type, 0, declared, null, null, msg);
        }
        Result base = evaluate(cv, required);
        return new DetailedResult(RequirementType.MANDATORY, required, base.experienceMonths(),
                base.gapMonths(), base.score(), base.explanation());
    }

    public Result evaluate(CvData cv, Integer requiredMonths) {
        int required = requiredMonths == null ? 0 : Math.max(0, requiredMonths);
        if (required == 0) return new Result(null, null, null, "Tin không đặt mức kinh nghiệm tối thiểu.");

        Integer months = experienceMonths(cv);
        if (months == null) return new Result(null, null, null, "CV chưa có dữ liệu kinh nghiệm làm việc định lượng.");
        double score = Math.min(100.0, 100.0 * months / required);
        int gap = Math.max(0, required - months);
        return new Result(MatchingEngine.round(score), months, gap,
                gap == 0 ? "Số tháng kinh nghiệm khai báo đáp ứng mức tối thiểu của tin."
                        : "CV còn thiếu " + gap + " tháng so với mức tối thiểu của tin.");
    }

    private Integer experienceMonths(CvData cv) {
        JsonNode entries = cv.structuredContent() == null ? null : cv.structuredContent().path("experience");
        if (entries != null && entries.isArray()) {
            if (entries.isEmpty()) return 0;
            List<Interval> intervals = new ArrayList<>();
            for (JsonNode entry : entries) {
                YearMonth start = month(entry.path("startDate").asText(null));
                YearMonth end = month(entry.path("endDate").asText(null));
                if (end == null && !entry.hasNonNull("endDate")) end = YearMonth.now();
                if (start == null || end == null || end.isBefore(start)) return positiveOrUnknown(cv.totalExperienceMonths());
                intervals.add(new Interval(start, end));
            }
            intervals.sort(Comparator.comparing(Interval::start));
            int total = 0;
            YearMonth start = intervals.get(0).start(), end = intervals.get(0).end();
            for (int i = 1; i < intervals.size(); i++) {
                Interval next = intervals.get(i);
                if (!next.start().isAfter(end.plusMonths(1))) {
                    if (next.end().isAfter(end)) end = next.end();
                } else {
                    total += inclusiveMonths(start, end);
                    start = next.start();
                    end = next.end();
                }
            }
            return total + inclusiveMonths(start, end);
        }
        return positiveOrUnknown(cv.totalExperienceMonths());
    }

    private Integer positiveOrUnknown(int months) {
        return months > 0 ? months : null;
    }

    private int inclusiveMonths(YearMonth start, YearMonth end) {
        return Math.toIntExact(java.time.temporal.ChronoUnit.MONTHS.between(start, end) + 1);
    }

    private YearMonth month(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.strip();
        if (normalized.length() >= 7) normalized = normalized.substring(0, 7);
        try {
            return YearMonth.parse(normalized);
        } catch (DateTimeParseException ignored) {
            return null;
        }
    }
}
