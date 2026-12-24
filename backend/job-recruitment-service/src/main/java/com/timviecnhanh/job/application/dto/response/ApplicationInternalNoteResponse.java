package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationInternalNote;

import java.time.Instant;

public record ApplicationInternalNoteResponse(
        Long id,
        Long authorUserId,
        String body,
        Instant createdAt
) {
    public static ApplicationInternalNoteResponse from(ApplicationInternalNote note) {
        return new ApplicationInternalNoteResponse(
                note.getId(), note.getAuthorUserId(), note.getBody(), note.getCreatedAt());
    }
}
