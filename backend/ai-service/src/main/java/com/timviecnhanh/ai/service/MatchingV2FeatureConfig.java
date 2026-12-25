package com.timviecnhanh.ai.service;

/**
 * Chuẩn bị cấu hình feature flag cô lập cho Matching Engine V2 (Phase 5.5A).
 * Mặc định TẮT (AI_MATCHING_V2_ENABLED=false); chưa được nối vào AiService/AiController production.
 */
public final class MatchingV2FeatureConfig {
    public static final String ENV_KEY = "AI_MATCHING_V2_ENABLED";

    private final boolean enabled;

    public MatchingV2FeatureConfig() {
        this(parseFlag(System.getenv(ENV_KEY)));
    }

    public MatchingV2FeatureConfig(boolean enabled) {
        this.enabled = enabled;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public static boolean parseFlag(String raw) {
        if (raw == null || raw.isBlank()) return false;
        String v = raw.trim().toLowerCase(java.util.Locale.ROOT);
        return "true".equals(v) || "1".equals(v) || "yes".equals(v) || "on".equals(v);
    }
}
