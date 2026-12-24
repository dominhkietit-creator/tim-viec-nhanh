package com.timviecnhanh.job.application.dto.response;

import com.fasterxml.jackson.databind.JsonNode;
import com.timviecnhanh.job.application.entity.ApplicationCvSnapshot;
import com.timviecnhanh.job.application.service.CvSnapshotPrivacy;

import java.time.Instant;

public record ApplicationCvSnapshotResponse(
        Long applicationId,
        Long cvId,
        Integer cvVersion,
        String cvTitle,
        String sourceType,
        Long templateId,
        String templateVersion,
        JsonNode structuredContent,
        JsonNode skills,
        JsonNode presentation,
        String pdfSha256,
        Instant createdAt
) {
    public static ApplicationCvSnapshotResponse from(
            ApplicationCvSnapshot snapshot, JsonNode structuredContent,
            JsonNode skills, JsonNode presentation) {
        JsonNode filtered=CvSnapshotPrivacy.filter(structuredContent);
        JsonNode visibleSkills=CvSnapshotPrivacy.visible(filtered,"skills") ? skills : null;
        return new ApplicationCvSnapshotResponse(
                snapshot.getApplication().getId(),
                snapshot.getCvId(),
                snapshot.getCvVersion(),
                snapshot.getCvTitle(),
                snapshot.getSourceType(),
                snapshot.getTemplateId(),
                snapshot.getTemplateVersion(),
                filtered,
                visibleSkills,
                presentation,
                snapshot.getPdfSha256(),
                snapshot.getCreatedAt());
    }
}
