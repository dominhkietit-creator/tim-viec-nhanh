package com.timviecnhanh.job.common.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Tiện ích chuẩn hóa chuỗi tiếng Việt không dấu sang dạng slug URL / {@code normalized_name}.
 * Dùng cho từ điển kỹ năng ({@code skills.normalized_name}) và đường dẫn SEO tin tuyển dụng ({@code jobs.slug}).
 */
public final class SlugUtil {

    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
    private static final Pattern NON_ALPHANUMERIC = Pattern.compile("[^a-z0-9]+");

    private SlugUtil() {
    }

    /**
     * Chuyển chuỗi tiếng Việt có dấu sang slug chữ thường không dấu (VD: "Thực tập sinh Java" -> "thuc-tap-sinh-java").
     */
    public static String toSlug(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String replaced = input.trim()
                .replace('đ', 'd')
                .replace('Đ', 'D');
        String normalized = Normalizer.normalize(replaced, Normalizer.Form.NFD);
        String withoutAccents = COMBINING_MARKS.matcher(normalized).replaceAll("");
        String slug = NON_ALPHANUMERIC.matcher(withoutAccents.toLowerCase(Locale.ROOT)).replaceAll("-");
        return slug.replaceAll("^-+|-+$", "");
    }
}
