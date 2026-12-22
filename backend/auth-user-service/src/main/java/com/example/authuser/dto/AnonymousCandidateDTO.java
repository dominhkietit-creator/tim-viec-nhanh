package com.example.authuser.dto;

/** Privacy by Design: KHONG co ten, email, sdt. */
public record AnonymousCandidateDTO(Long candidateId, String university, String major,
                                    String desiredPosition, String desiredLocation,
                                    String educationLevel, String desiredWorkType) {
}
