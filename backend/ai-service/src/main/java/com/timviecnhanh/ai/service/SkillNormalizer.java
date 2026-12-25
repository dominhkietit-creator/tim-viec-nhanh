package com.timviecnhanh.ai.service;

import java.text.Normalizer;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Chuẩn hóa tên kỹ năng có phiên bản (tiếng Việt + tiếng Anh).
 * Tuyệt đối không dùng substring/fuzzy matching; kỹ năng liên quan (RELATED_SKILL)
 * chỉ phục vụ giải thích và không bao giờ được chấm như EXACT_MATCH.
 */
public final class SkillNormalizer {
    public static final String TAXONOMY_VERSION = "tvn-skills-v2.1";

    public enum MatchKind { EXACT_MATCH, VERIFIED_ALIAS, RELATED_SKILL, NOT_MATCHED, UNKNOWN }

    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Map<String, String> ALIASES = aliases();
    private static final Map<String, Set<String>> RELATED = relatedGraph();

    public String rawKey(String value) {
        if (value == null || value.isBlank()) return "";
        return MARKS.matcher(Normalizer.normalize(value, Normalizer.Form.NFD))
                .replaceAll("").replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT).replaceAll("(?U)[\\s\\p{Z}]+", " ").strip();
    }

    public String key(String value) {
        String raw = rawKey(value);
        if (raw.isBlank()) return "";
        return ALIASES.getOrDefault(raw, raw);
    }

    public Set<String> normalizeAll(Collection<String> values) {
        Set<String> normalized = new LinkedHashSet<>();
        if (values != null) {
            for (String value : values) {
                String k = key(value);
                if (!k.isBlank()) normalized.add(k);
            }
        }
        return normalized;
    }

    public MatchKind classify(String targetSkill, Collection<String> cvSkills) {
        String targetRaw = rawKey(targetSkill);
        String targetCanonical = key(targetSkill);
        if (targetCanonical.isBlank()) return MatchKind.UNKNOWN;
        if (cvSkills == null || cvSkills.isEmpty()) return MatchKind.NOT_MATCHED;

        boolean matchedViaAlias = false;
        Set<String> cvCanonical = new LinkedHashSet<>();
        for (String s : cvSkills) {
            String sRaw = rawKey(s);
            String sCanon = key(s);
            if (sCanon.isBlank()) continue;
            cvCanonical.add(sCanon);
            if (sRaw.equals(targetRaw)) return MatchKind.EXACT_MATCH;
            if (sCanon.equals(targetCanonical)) matchedViaAlias = true;
        }
        if (matchedViaAlias) return MatchKind.VERIFIED_ALIAS;
        Set<String> neighbors = RELATED.getOrDefault(targetCanonical, Set.of());
        for (String n : neighbors) {
            if (cvCanonical.contains(n)) return MatchKind.RELATED_SKILL;
        }
        return MatchKind.NOT_MATCHED;
    }

    public List<String> findRelated(String missingSkill, Set<String> cvCanonicalKeys) {
        String target = key(missingSkill);
        if (target.isBlank() || cvCanonicalKeys == null || cvCanonicalKeys.isEmpty()) return List.of();
        Set<String> neighbors = RELATED.getOrDefault(target, Set.of());
        return neighbors.stream().filter(cvCanonicalKeys::contains).toList();
    }

    private static Map<String, String> aliases() {
        Map<String, String> aliases = new LinkedHashMap<>();
        alias(aliases, "javascript", "javascript", "js");
        alias(aliases, "typescript", "typescript", "ts");
        alias(aliases, "react.js", "react.js", "reactjs");
        alias(aliases, "node.js", "node.js", "nodejs");
        alias(aliases, "postgresql", "postgresql", "postgres");
        alias(aliases, "spring boot", "spring boot", "springboot");
        alias(aliases, "c#", "c#", "c sharp", "c-sharp");
        alias(aliases, "go", "go", "golang");
        alias(aliases, "kubernetes", "kubernetes", "k8s");
        alias(aliases, "c++", "c++", "cplusplus");
        alias(aliases, ".net", ".net", "dotnet");
        alias(aliases, "asp.net", "asp.net", "aspnet");
        alias(aliases, "next.js", "next.js", "nextjs");
        alias(aliases, "react native", "react native", "react-native");
        alias(aliases, "html5", "html5");
        alias(aliases, "rest api", "rest api", "restful api", "restful");
        alias(aliases, "ci/cd", "ci/cd", "cicd");
        alias(aliases, "microsoft excel", "microsoft excel", "ms excel", "excel");
        alias(aliases, "cham soc khach hang", "cham soc khach hang", "cskh");
        alias(aliases, "ke toan tong hop", "ke toan tong hop");
        return Map.copyOf(aliases);
    }

    private static Map<String, Set<String>> relatedGraph() {
        Map<String, Set<String>> m = new LinkedHashMap<>();
        m.put("next.js", Set.of("react.js", "react", "typescript"));
        m.put("kubernetes", Set.of("docker"));
        m.put("machine learning", Set.of("python"));
        m.put("mysql", Set.of("sql", "postgresql"));
        m.put("postgresql", Set.of("sql", "mysql"));
        m.put("spring boot", Set.of("spring", "java"));
        m.put("asp.net", Set.of(".net", "c#"));
        m.put("react native", Set.of("react.js", "react"));
        return Map.copyOf(m);
    }

    private static void alias(Map<String, String> target, String canonical, String... forms) {
        for (String form : forms) target.put(form, canonical);
    }
}
