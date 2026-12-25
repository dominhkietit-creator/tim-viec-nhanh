package com.timviecnhanh.job.client.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CvSnapshotDTO {
    private Long cvId;
    private Long candidateId;
    private Integer cvVersion;
    private String sourceType;
    private Long templateId;
    private String templateVersion;
    private String title;
    private JsonNode structuredContent;
    private List<CvSnapshotSkillDTO> skills;
    private Integer totalExperienceMonths;
    private Integer projectCount;
    private Instant createdAt;
    private Instant updatedAt;
    private byte[] pdf;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CvSnapshotSkillDTO {
        private Long skillId;
        private String skillName;
        private String proficiency;
        private java.math.BigDecimal years;
    }
}
