package com.timviecnhanh.job.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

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
}
