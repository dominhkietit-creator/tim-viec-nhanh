package com.timviecnhanh.job.job.risk;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

public final class VietnameseRiskText {
    private static final Pattern NEGATED_REQUEST_PREFIX = Pattern.compile(
            ".*\\b(?:(?:tuyet doi\\s+)?khong"
            +"(?:\\s+(?:can|yeu cau|phai|thu|nop|dong|dat coc|bao gio))*|mien)"
            +"(?:\\s+[\\p{L}]+){0,4}\\s*$");

    private VietnameseRiskText() {}

    public static String normalize(String value) {
        if(value==null || value.isBlank()) return "";
        return Normalizer.normalize(value,Normalizer.Form.NFD)
                .replace('đ','d').replace('Đ','D')
                .replaceAll("\\p{M}+","")
                .toLowerCase(Locale.ROOT)
                .replaceAll("(?U)[\\s\\p{Z}]+"," ")
                .trim();
    }

    public static List<String> clauses(String value) {
        String text=normalize(value);
        if(text.isBlank()) return List.of();
        String[] parts=text.split("[.!?,;:\\n\\r]+|\\b(?:nhung|tuy nhien|song)\\b");
        List<String> result=new ArrayList<>();
        for(String part:parts) {
            String clause=part.trim();
            if(!clause.isBlank()) result.add(clause);
        }
        return result;
    }

    public static boolean positiveRequest(String value,Pattern requestPattern) {
        for(String clause:clauses(value)) {
            if(requestPattern.matcher(clause).find() && !negatesRequest(clause,requestPattern))
                return true;
        }
        return false;
    }

    private static boolean negatesRequest(String clause,Pattern requestPattern) {
        var match=requestPattern.matcher(clause);
        while(match.find()) {
            int matchStart=match.start();
            int prefixStart=Math.max(0,matchStart-64);
            String prefix=clause.substring(prefixStart,matchStart).strip();
            if(NEGATED_REQUEST_PREFIX.matcher(prefix).matches()) continue;
            return false;
        }
        return true;
    }

    /** Làm sạch đoạn trích bằng chứng: loại bỏ HTML, ẩn dãy số nhạy cảm (OTP/thẻ/SĐT) và giới hạn độ dài. */
    public static String sanitizeEvidence(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String cleaned = raw
                .replaceAll("<[^>]*>", " ")
                .replaceAll("\\b\\d{4,}\\b", "[***]")
                .replaceAll("[\\r\\n\\t]+", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();
        return cleaned.length() <= 120 ? cleaned : cleaned.substring(0, 117) + "...";
    }
}
