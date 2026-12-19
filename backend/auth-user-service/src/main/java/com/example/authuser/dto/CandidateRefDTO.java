package com.example.authuser.dto;

/** Ánh xạ userId ↔ candidateId cho các service khác (không chứa thông tin cá nhân). */
public record CandidateRefDTO(Long candidateId, Long userId) {
}
