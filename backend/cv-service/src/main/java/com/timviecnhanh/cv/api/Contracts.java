package com.timviecnhanh.cv.api;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class Contracts {
    private Contracts() {}
    public record ApiResponse<T>(boolean success, String code, String message, T data) {
        public static <T> ApiResponse<T> ok(T data) { return new ApiResponse<>(true, "SUCCESS", "Thành công", data); }
        public static ApiResponse<Void> error(String code, String message) { return new ApiResponse<>(false, code, message, null); }
    }
    public enum Proficiency { BEGINNER, INTERMEDIATE, ADVANCED, EXPERT }
    public record SkillInput(@NotNull @Positive Long skillId, @NotNull Proficiency proficiency,
                             @NotNull @DecimalMin("0") @DecimalMax("80") @Digits(integer=2,fraction=1) BigDecimal years) {}
    public record CvInput(@NotBlank @Size(max=200) String title, @Positive Long templateId,
                          @NotNull JsonNode structuredContent,
                          @NotNull @Size(max=100) List<@NotNull @Valid SkillInput> skills,
                          @Min(0) @Max(960) int totalExperienceMonths,
                          @Min(0) @Max(1000) int projectCount,
                          @Positive Integer expectedVersion) {}
    public record TemplateInput(@NotBlank @Size(max=100) String name,
                                @NotBlank @Pattern(regexp="[a-z0-9]+(?:-[a-z0-9]+)*") @Size(max=100) String slug,
                                boolean isPremium, boolean isActive, @NotNull JsonNode layoutConfig) {}
    public record SkillView(Long skillId, String skillName, Proficiency proficiency, BigDecimal years) {}
    public record SkillUpdate(@Positive int expectedVersion, @NotNull @Size(max=100) List<@NotNull @Valid SkillInput> skills) {}
    public record CvCheck(Long cvId, int version, String sourceType, List<String> suggestions) {}
    public record CvView(Long id, Long candidateId, Long templateId, String title, String sourceType,
                         boolean isPrimary, int version, JsonNode structuredContent, List<SkillView> skills,
                         int totalExperienceMonths, int projectCount, String fileUrl,
                         Instant createdAt, Instant updatedAt) {}
    public record TemplateView(Long id, String name, String slug, boolean isPremium, boolean isActive,
                               JsonNode layoutConfig, Instant createdAt) {}
    public record RevisionView(int version, String title, Instant createdAt) {}
    public record Summary(Long cvId, Long candidateId, String title, List<String> skills, String summary, boolean primary) {}
    public record PageView<T>(List<T> content, int number, int size, long totalElements, int totalPages) {}
    public record ApplicationSnapshotView(
            Long cvId,
            Long candidateId,
            int cvVersion,
            String sourceType,
            Long templateId,
            String templateVersion,
            String title,
            JsonNode structuredContent,
            List<SkillView> skills,
            int totalExperienceMonths,
            int projectCount,
            Instant createdAt,
            Instant updatedAt,
            byte[] pdf) {}
}
