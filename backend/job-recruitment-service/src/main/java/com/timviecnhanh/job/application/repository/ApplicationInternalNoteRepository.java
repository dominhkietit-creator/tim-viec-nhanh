package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationInternalNote;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationInternalNoteRepository extends JpaRepository<ApplicationInternalNote, Long> {
    Page<ApplicationInternalNote> findAllByApplicationIdOrderByCreatedAtDesc(Long applicationId, Pageable pageable);
}
