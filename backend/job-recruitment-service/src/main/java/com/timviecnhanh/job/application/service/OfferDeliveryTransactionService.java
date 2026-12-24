package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class OfferDeliveryTransactionService {
    private final ApplicationRepository applicationRepository;
    private final ApplicationOfferRepository offerRepository;
    private final ApplicationHistoryWriter historyWriter;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public OfferMailPayload begin(
            Long applicationId,
            Long offerId,
            Long recruiterUserId,
            String recipient,
            String candidateName) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        ApplicationOffer offer = getOffer(offerId, applicationId);
        if (offer.getStatus() != OfferStatus.DRAFT
                || application.getRecruitmentStage() != ApplicationRecruitmentStage.INTERVIEWING
                || (application.getStatus() != ApplicationStatus.INTERVIEWING
                    && application.getStatus() != ApplicationStatus.OFFERED)) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ gửi Offer nháp cho hồ sơ đang ở vòng phỏng vấn");
        }
        if (offer.getExpiresAt() != null && !offer.getExpiresAt().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION, "Offer đã hết hạn trước khi gửi");
        }

        offer.setStatus(OfferStatus.SENDING);
        offerRepository.save(offer);
        historyWriter.append(application, "OFFER_SEND_STARTED",
                application.getStatus(), application.getStatus(),
                application.getRecruitmentStage(), application.getRecruitmentStage(),
                "Bắt đầu gửi Offer qua Mailpit", recruiterUserId, "RECRUITER", "OFFER", offer.getId());
        return new OfferMailPayload(
                recipient,
                candidateName,
                application.getJob().getCompany().getName(),
                application.getJob().getTitle(),
                offer.getSalaryAmount(),
                offer.getCurrency(),
                offer.getEmploymentType(),
                offer.getEmploymentStartDate(),
                offer.getExpiresAt(),
                offer.getTerms());
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ApplicationOffer markSent(Long applicationId, Long offerId, Long recruiterUserId) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        ApplicationOffer offer = getOffer(offerId, applicationId);
        if (offer.getStatus() != OfferStatus.SENDING) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Offer không ở trạng thái gửi");
        }
        ApplicationStatus fromStatus = application.getStatus();
        ApplicationRecruitmentStage fromStage = application.getRecruitmentStage();
        if (application.getStatus() != ApplicationStatus.OFFERED) {
            application.transitionTo(ApplicationStatus.OFFERED);
        }
        application.transitionRecruitmentStageTo(ApplicationRecruitmentStage.OFFERED);
        offer.setStatus(OfferStatus.SENT);
        offer.setSentAt(Instant.now());
        offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application, "OFFER_SENT",
                fromStatus, application.getStatus(), fromStage, application.getRecruitmentStage(),
                "Offer được gửi thành công qua Mailpit", recruiterUserId, "RECRUITER", "OFFER", offer.getId());
        return offer;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailed(Long applicationId, Long offerId, Long recruiterUserId) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        ApplicationOffer offer = getOffer(offerId, applicationId);
        if (offer.getStatus() != OfferStatus.SENDING) {
            return;
        }
        offer.setStatus(OfferStatus.FAILED);
        offerRepository.save(offer);
        historyWriter.append(application, "OFFER_DELIVERY_FAILED",
                application.getStatus(), application.getStatus(),
                application.getRecruitmentStage(), application.getRecruitmentStage(),
                "Mailpit từ chối gửi Offer; không tự động gửi lại để tránh gửi trùng",
                recruiterUserId, "RECRUITER", "OFFER", offer.getId());
    }

    private ApplicationOffer getOffer(Long offerId, Long applicationId) {
        ApplicationOffer offer = offerRepository.findForUpdateById(offerId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy Offer"));
        if (!Objects.equals(offer.getApplication().getId(), applicationId)) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy Offer");
        }
        return offer;
    }

    private void ensureRecruiterOwns(Application application, Long recruiterUserId) {
        if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập hồ sơ ứng tuyển này");
        }
    }
}
