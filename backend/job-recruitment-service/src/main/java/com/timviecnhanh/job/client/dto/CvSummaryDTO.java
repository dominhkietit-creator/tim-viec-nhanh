package com.timviecnhanh.job.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.time.Instant;

/**
 * Tóm tắt CV nhận từ {@code cv-service} qua {@code GET /internal/cvs/{cvId}/summary}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CvSummaryDTO {

    private Long cvId;
    private Long candidateId;
    private String title;
    private List<String> skills;
    private String summary;
    private boolean primary;
    private Integer cvVersion;
    private Instant snapshotAt;
    private String source;
}
