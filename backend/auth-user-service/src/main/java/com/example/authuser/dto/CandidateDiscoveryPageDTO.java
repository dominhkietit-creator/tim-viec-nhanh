package com.example.authuser.dto;

import java.util.List;

public record CandidateDiscoveryPageDTO(
        List<AnonymousCandidateDTO> candidates,
        int page,
        int size,
        long totalElements,
        int totalPages) {
}
