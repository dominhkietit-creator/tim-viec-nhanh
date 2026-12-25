package com.timviecnhanh.job.client.dto;

import java.util.List;

public record CandidateDiscoveryPageDTO(
        List<DiscoverableCandidateDTO> candidates,
        int page,
        int size,
        long totalElements,
        int totalPages) {
}
