package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.response.CandidateApplicationHistoryResponse;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CandidateApplicationHistoryService {
    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;

    @Transactional(readOnly = true)
    public PageResponse<CandidateApplicationHistoryResponse> list(
            Long applicationId, Long candidateUserId, int page, int size) {
        if (!applicationRepository.existsByIdAndCandidateId(applicationId, candidateUserId)) {
            throw new BusinessException(ErrorCode.APPLICATION_NOT_FOUND);
        }
        return PageResponse.from(historyRepository.findCandidateVisibleStatusHistory(
                applicationId,
                candidateUserId,
                PageRequest.of(
                        PageResponse.sanitizePage(page),
                        PageResponse.sanitizeSize(size)))
                .map(CandidateApplicationHistoryResponse::from));
    }
}
