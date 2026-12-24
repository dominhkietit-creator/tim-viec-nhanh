package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.request.ConfirmApplicationHireRequest;
import com.timviecnhanh.job.application.dto.request.CreateApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.request.RecordOfferResponseRequest;
import com.timviecnhanh.job.application.dto.request.WithdrawApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.request.RespondCandidateOfferRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationOfferResponse;
import com.timviecnhanh.job.application.dto.response.RecruiterOfferListItem;
import com.timviecnhanh.job.application.dto.response.RecruiterOfferSummaryResponse;
import com.timviecnhanh.job.application.dto.response.CandidateOfferResponse;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.notification.enums.NotificationType;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.repository.OfferStatusCount;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class RecruiterApplicationOfferService {
    private static final List<OfferStatus> ACTIVE_OFFER_STATUSES = List.of(
            OfferStatus.DRAFT, OfferStatus.SENDING, OfferStatus.SENT,
            OfferStatus.ACCEPTED, OfferStatus.FAILED);

    private final ApplicationRepository applicationRepository;
    private final ApplicationOfferRepository offerRepository;
    private final ApplicationHistoryWriter historyWriter;
    private final ExternalServiceGateway external;
    private final OfferMailDeliveryService mailDeliveryService;
    private final OfferDeliveryTransactionService deliveryTransactionService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public PageResponse<ApplicationOfferResponse> list(
            Long applicationId, Long recruiterUserId, int page, int size) {
        requireOwnedApplication(applicationId, recruiterUserId);
        return PageResponse.from(offerRepository.findAllByApplicationIdOrderByCreatedAtDesc(
                applicationId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)))
                .map(ApplicationOfferResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<RecruiterOfferListItem> listForRecruiter(
            Long recruiterUserId, OfferStatus status, Long jobId, Instant from, Instant to,
            String keyword, String sortBy, String direction, int page, int size) {
        validateDateRange(from, to);
        String normalizedKeyword = normalize(keyword);
        if (normalizedKeyword != null && normalizedKeyword.length() > 100) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Từ khóa tìm kiếm tối đa 100 ký tự");
        }
        String sortField = switch (sortBy == null ? "" : sortBy) {
            case "createdAt", "updatedAt", "sentAt", "expiresAt", "responseAt" -> sortBy;
            default -> throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "sortBy chỉ nhận createdAt, updatedAt, sentAt, expiresAt hoặc responseAt");
        };
        Sort.Direction sortDirection;
        try {
            sortDirection = Sort.Direction.fromString(direction);
        } catch (RuntimeException exception) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "direction chỉ nhận ASC hoặc DESC");
        }
        org.springframework.data.domain.Page<ApplicationOffer> result=offerRepository.findForRecruiter(
                recruiterUserId,status,jobId,from,to,normalizedKeyword,
                PageRequest.of(PageResponse.sanitizePage(page),PageResponse.sanitizeSize(size),
                        Sort.by(sortDirection,sortField).and(Sort.by(Sort.Direction.DESC,"id"))));
        List<Long> candidateIds=result.getContent().stream()
                .map(o->o.getApplication().getCandidateId()).filter(Objects::nonNull).distinct().toList();
        Map<Long,String> names=new java.util.HashMap<>();
        if(!candidateIds.isEmpty()) {
            try {
                Map<Long,String> found=external.getCandidateNames(candidateIds);
                if(found!=null) names.putAll(found);
            } catch(BusinessException ex) {
                // Candidate name is optional; offer list remains available if Auth is temporarily unavailable.
            }
        }
        return PageResponse.from(result.map(o->RecruiterOfferListItem.from(o,names.get(o.getApplication().getCandidateId()))));
    }

    @Transactional(readOnly=true)
    public PageResponse<CandidateOfferResponse> listForCandidate(
            Long candidateId,Long applicationId,OfferStatus status,int page,int size) {
        var result=offerRepository.findCandidateOffers(candidateId,applicationId,status,
                PageRequest.of(PageResponse.sanitizePage(page),PageResponse.sanitizeSize(size),
                        Sort.by(Sort.Direction.DESC,"createdAt").and(Sort.by(Sort.Direction.DESC,"id"))));
        return PageResponse.from(result.map(CandidateOfferResponse::from));
    }

    @Transactional(readOnly=true)
    public CandidateOfferResponse detailForCandidate(Long offerId,Long candidateId) {
        ApplicationOffer offer=offerRepository.findById(offerId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,"Không tìm thấy Offer"));
        if(!Objects.equals(offer.getApplication().getCandidateId(),candidateId))
            throw new BusinessException(ErrorCode.FORBIDDEN,"Bạn không có quyền truy cập Offer này");
        if(offer.getStatus()==OfferStatus.DRAFT || offer.getStatus()==OfferStatus.SENDING)
            throw new BusinessException(ErrorCode.FORBIDDEN,"Offer chưa được gửi");
        return CandidateOfferResponse.from(offer);
    }

    @Transactional
    public CandidateOfferResponse respondForCandidate(
            Long offerId,Long candidateId,OfferStatus response,
            RespondCandidateOfferRequest request) {
        if(response!=OfferStatus.ACCEPTED && response!=OfferStatus.DECLINED)
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Phản hồi Offer phải là ACCEPTED hoặc DECLINED");
        ApplicationOffer offer=offerRepository.findForUpdateById(offerId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,"Không tìm thấy Offer"));
        Application application=applicationRepository.findForUpdateById(offer.getApplication().getId())
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        if(!Objects.equals(application.getCandidateId(),candidateId))
            throw new BusinessException(ErrorCode.FORBIDDEN,"Bạn không có quyền phản hồi Offer này");
        if(application.getStatus()==ApplicationStatus.WITHDRAWN)
            throw new BusinessException(ErrorCode.FORBIDDEN,"Không thể phản hồi Offer của đơn đã rút");
        if(offer.getStatus()!=OfferStatus.SENT)
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,"Chỉ phản hồi Offer đã gửi");
        if(offer.getExpiresAt()!=null && !offer.getExpiresAt().isAfter(Instant.now()))
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,"Offer đã hết hạn");
        ApplicationRecruitmentStage fromStage=application.getRecruitmentStage();
        ApplicationRecruitmentStage target=response==OfferStatus.ACCEPTED
                ?ApplicationRecruitmentStage.OFFER_ACCEPTED
                :ApplicationRecruitmentStage.OFFER_DECLINED;
        offer.setStatus(response);
        offer.setResponseAt(Instant.now());
        offer.setResponseSource(com.timviecnhanh.job.application.enums.OfferResponseSource.OTHER);
        offer.setResponseNote(normalize(request.reason()));
        offer.setResponseRecordedBy(candidateId);
        application.transitionRecruitmentStageTo(target);
        ApplicationOffer saved=offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application,
                response==OfferStatus.ACCEPTED?"CANDIDATE_OFFER_ACCEPTED":"CANDIDATE_OFFER_DECLINED",
                application.getStatus(),application.getStatus(),fromStage,target,
                normalize(request.reason()),
                candidateId,"CANDIDATE","OFFER",saved.getId());
        notificationService.create(application.getJob().getPostedBy(),
                response==OfferStatus.ACCEPTED?NotificationType.OFFER_ACCEPTED:NotificationType.OFFER_DECLINED,
                response==OfferStatus.ACCEPTED?"Ứng viên chấp nhận Offer":"Ứng viên từ chối Offer",
                "Ứng viên đã "+(response==OfferStatus.ACCEPTED?"chấp nhận":"từ chối")+" Offer.",
                "OFFER",saved.getId(),"offer:"+saved.getId()+":candidate:"+response.name());
        return CandidateOfferResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public RecruiterOfferSummaryResponse summaryForRecruiter(
            Long recruiterUserId, Long jobId, Instant from, Instant to) {
        validateDateRange(from, to);
        Map<OfferStatus, Long> counts = new EnumMap<>(OfferStatus.class);
        for (OfferStatus status : OfferStatus.values()) counts.put(status, 0L);
        offerRepository.countByStatusForRecruiter(recruiterUserId, jobId, from, to)
                .forEach(item -> counts.put(item.getStatus(), item.getCount()));
        long total = counts.values().stream().mapToLong(Long::longValue).sum();
        return new RecruiterOfferSummaryResponse(total, counts, from, to);
    }

    @Transactional
    public ApplicationOfferResponse create(
            Long applicationId, Long recruiterUserId, CreateApplicationOfferRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        boolean legacyStageAllowsOffer = application.getStatus() == ApplicationStatus.INTERVIEWING
                || application.getStatus() == ApplicationStatus.OFFERED;
        if (!legacyStageAllowsOffer
                || application.getRecruitmentStage() != ApplicationRecruitmentStage.INTERVIEWING) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ tạo Offer nháp cho hồ sơ đang phỏng vấn");
        }
        if (offerRepository.existsByApplicationIdAndStatusIn(applicationId, ACTIVE_OFFER_STATUSES)) {
            throw new BusinessException(ErrorCode.CONFLICT,
                    "Hồ sơ đã có Offer đang hoạt động hoặc cần đối soát trạng thái gửi");
        }
        if (request.expiresAt() != null
                && (!request.expiresAt().isAfter(Instant.now())
                || request.expiresAt().isAfter(Instant.now().plusSeconds(366L * 24 * 60 * 60)))) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Thời hạn Offer phải nằm trong 366 ngày tới");
        }

        ApplicationOffer offer = new ApplicationOffer();
        offer.setApplication(application);
        offer.setCreatedByUserId(recruiterUserId);
        offer.setSalaryAmount(request.salaryAmount());
        offer.setCurrency(request.currency() == null ? "VND" : request.currency());
        offer.setEmploymentType(normalize(request.employmentType()));
        offer.setEmploymentStartDate(request.employmentStartDate());
        offer.setExpiresAt(request.expiresAt());
        offer.setTerms(normalize(request.terms()));
        offer.setStatus(OfferStatus.DRAFT);
        ApplicationOffer saved = offerRepository.save(offer);
        historyWriter.append(application, "OFFER_DRAFT_CREATED",
                application.getStatus(), application.getStatus(),
                application.getRecruitmentStage(), application.getRecruitmentStage(),
                "Đã tạo Offer nháp", recruiterUserId, "RECRUITER", "OFFER", saved.getId());
        return ApplicationOfferResponse.from(saved);
    }

    @Transactional
    public ApplicationOfferResponse updateDraft(
            Long applicationId, Long offerId, Long recruiterUserId,
            CreateApplicationOfferRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ApplicationOffer offer = lockOwnedOffer(offerId, applicationId);
        if (offer.getStatus() != OfferStatus.DRAFT) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ được sửa Offer ở trạng thái DRAFT");
        }
        if (request.expiresAt() != null
                && (!request.expiresAt().isAfter(Instant.now())
                || request.expiresAt().isAfter(Instant.now().plusSeconds(366L * 24 * 60 * 60)))) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Thời hạn Offer phải nằm trong 366 ngày tới");
        }
        offer.setSalaryAmount(request.salaryAmount());
        offer.setCurrency(request.currency() == null ? "VND" : request.currency());
        offer.setEmploymentType(normalize(request.employmentType()));
        offer.setEmploymentStartDate(request.employmentStartDate());
        offer.setExpiresAt(request.expiresAt());
        offer.setTerms(normalize(request.terms()));
        ApplicationOffer saved = offerRepository.save(offer);
        historyWriter.append(application, "OFFER_DRAFT_UPDATED",
                application.getStatus(), application.getStatus(),
                application.getRecruitmentStage(), application.getRecruitmentStage(),
                "Đã cập nhật Offer nháp", recruiterUserId, "RECRUITER", "OFFER", saved.getId());
        return ApplicationOfferResponse.from(saved);
    }

    public ApplicationOfferResponse send(Long applicationId, Long offerId, Long recruiterUserId) {
        Application application = applicationRepository.findWithJobById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể gửi Offer cho hồ sơ đã rút");
        }
        ApplicationOffer draft = offerRepository.findById(offerId)
                .filter(offer -> Objects.equals(offer.getApplication().getId(), applicationId))
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy Offer"));
        CandidateContactDTO candidate = external.getCandidateContact(application.getCandidateId());
        if (candidate == null || candidate.getEmail() == null || candidate.getEmail().isBlank()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "Không có email ứng viên hợp lệ để gửi Offer");
        }

        OfferMailPayload payload = deliveryTransactionService.begin(
                applicationId, draft.getId(), recruiterUserId, candidate.getEmail(), candidate.getFullName());
        try {
            mailDeliveryService.send(payload, candidate);
        } catch (BusinessException exception) {
            deliveryTransactionService.markFailed(applicationId, offerId, recruiterUserId);
            throw exception;
        }
        ApplicationOffer sent=deliveryTransactionService.markSent(applicationId,offerId,recruiterUserId);
        notificationService.create(application.getCandidateId(),NotificationType.OFFER_SENT,
                "Bạn nhận được thư mời nhận việc",
                "Bạn có một Offer mới cho vị trí "+application.getJob().getTitle()+".",
                "OFFER",sent.getId(),"offer:"+sent.getId()+":sent");
        return ApplicationOfferResponse.from(sent);
    }

    @Transactional
    public ApplicationOfferResponse withdraw(
            Long applicationId, Long offerId, Long recruiterUserId,
            WithdrawApplicationOfferRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ApplicationOffer offer = lockOwnedOffer(offerId, applicationId);
        if (application.getRecruitmentStage() == ApplicationRecruitmentStage.HIRED
                || offer.getStatus() == OfferStatus.ACCEPTED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể thu hồi Offer đã được chấp nhận hoặc hồ sơ đã tuyển");
        }
        if (offer.getStatus() != OfferStatus.SENT) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể thu hồi Offer đang ở trạng thái SENT");
        }
        if (offer.getExpiresAt() != null && !offer.getExpiresAt().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Offer đã hết hạn và không thể thu hồi");
        }
        if (application.getRecruitmentStage() != ApplicationRecruitmentStage.OFFERED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Trạng thái hồ sơ và Offer không đồng nhất");
        }
        Instant withdrawnAt = Instant.now();
        String reason = request.reason().trim();
        offer.setStatus(OfferStatus.WITHDRAWN);
        offer.setWithdrawalReason(reason);
        offer.setWithdrawnByUserId(recruiterUserId);
        offer.setWithdrawnAt(withdrawnAt);
        ApplicationRecruitmentStage previousStage = application.getRecruitmentStage();
        application.transitionRecruitmentStageTo(ApplicationRecruitmentStage.INTERVIEWING);
        ApplicationOffer saved = offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application, "OFFER_WITHDRAWN",
                application.getStatus(), application.getStatus(),
                previousStage, ApplicationRecruitmentStage.INTERVIEWING,
                reason, recruiterUserId, "RECRUITER", "OFFER", saved.getId());
        notificationService.create(application.getCandidateId(),NotificationType.OFFER_WITHDRAWN,
                "Offer đã bị thu hồi","Offer cho vị trí "+application.getJob().getTitle()+" đã bị thu hồi.",
                "OFFER",saved.getId(),"offer:"+saved.getId()+":withdrawn");
        return ApplicationOfferResponse.from(saved);
    }

    @Transactional
    public ApplicationOfferResponse recordResponse(
            Long applicationId, Long offerId, Long recruiterUserId,
            RecordOfferResponseRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ApplicationOffer offer = lockOwnedOffer(offerId, applicationId);
        if (request.response() != OfferStatus.ACCEPTED && request.response() != OfferStatus.DECLINED) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Phản hồi chỉ được là ACCEPTED hoặc DECLINED");
        }
        if (offer.getStatus() != OfferStatus.SENT) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ ghi nhận phản hồi cho Offer đã gửi");
        }
        if (offer.getExpiresAt() != null && !offer.getExpiresAt().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Offer đã hết hạn; không thể ghi nhận phản hồi");
        }

        ApplicationRecruitmentStage fromStage = application.getRecruitmentStage();
        offer.setStatus(request.response());
        offer.setResponseAt(Instant.now());
        offer.setResponseSource(request.source());
        offer.setResponseReference(normalize(request.evidenceReference()));
        offer.setResponseNote(request.confirmationNote().trim());
        offer.setResponseRecordedBy(recruiterUserId);
        ApplicationRecruitmentStage target = request.response() == OfferStatus.ACCEPTED
                ? ApplicationRecruitmentStage.OFFER_ACCEPTED
                : ApplicationRecruitmentStage.OFFER_DECLINED;
        application.transitionRecruitmentStageTo(target);
        ApplicationOffer saved = offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application,
                request.response() == OfferStatus.ACCEPTED
                        ? "OFFER_ACCEPTANCE_RECORDED" : "OFFER_DECLINE_RECORDED",
                application.getStatus(), application.getStatus(), fromStage, target,
                "Nhà tuyển dụng ghi nhận phản hồi từ " + request.source() + ": "
                        + request.confirmationNote().trim(),
                recruiterUserId, "RECRUITER", "OFFER", saved.getId());
        return ApplicationOfferResponse.from(saved);
    }

    @Transactional
    public ApplicationOfferResponse confirmHire(
            Long applicationId, Long offerId, Long recruiterUserId,
            ConfirmApplicationHireRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ApplicationOffer offer = lockOwnedOffer(offerId, applicationId);
        if (offer.getStatus() != OfferStatus.ACCEPTED
                || application.getRecruitmentStage() != ApplicationRecruitmentStage.OFFER_ACCEPTED
                || offer.getHireConfirmedAt() != null) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ xác nhận tuyển dụng sau khi Offer được nhà tuyển dụng ghi nhận là đã chấp nhận");
        }
        ApplicationRecruitmentStage fromStage = application.getRecruitmentStage();
        application.transitionRecruitmentStageTo(ApplicationRecruitmentStage.HIRED);
        offer.setEmploymentStartDate(request.employmentStartDate());
        offer.setHireConfirmationSource(request.confirmationSource());
        offer.setHireConfirmationReference(normalize(request.evidenceReference()));
        offer.setHireConfirmationNote(request.confirmationNote().trim());
        offer.setHireConfirmedAt(Instant.now());
        offer.setHireConfirmedBy(recruiterUserId);
        ApplicationOffer saved = offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application, "HIRED_CONFIRMED",
                application.getStatus(), application.getStatus(), fromStage,
                ApplicationRecruitmentStage.HIRED,
                "Nhà tuyển dụng xác nhận tuyển dụng từ " + request.confirmationSource()
                        + ": " + request.confirmationNote().trim(),
                recruiterUserId, "RECRUITER", "OFFER", saved.getId());
        return ApplicationOfferResponse.from(saved);
    }

    @Transactional
    public void expireOffer(Long offerId) {
        ApplicationOffer observedOffer = offerRepository.findById(offerId).orElse(null);
        if (observedOffer == null) {
            return;
        }
        Long applicationId = observedOffer.getApplication().getId();
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ApplicationOffer offer = offerRepository.findForUpdateById(offerId).orElse(null);
        if (offer == null || !Objects.equals(offer.getApplication().getId(), applicationId)
                || offer.getStatus() != OfferStatus.SENT
                || offer.getExpiresAt() == null || offer.getExpiresAt().isAfter(Instant.now())) {
            return;
        }
        if (application.getRecruitmentStage() != ApplicationRecruitmentStage.OFFERED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Trạng thái Offer và giai đoạn tuyển dụng không đồng nhất");
        }
        ApplicationRecruitmentStage fromStage = application.getRecruitmentStage();
        application.transitionRecruitmentStageTo(ApplicationRecruitmentStage.OFFER_EXPIRED);
        offer.setStatus(OfferStatus.EXPIRED);
        offerRepository.save(offer);
        applicationRepository.save(application);
        historyWriter.append(application, "OFFER_EXPIRED",
                application.getStatus(), application.getStatus(), fromStage,
                ApplicationRecruitmentStage.OFFER_EXPIRED,
                "Offer hết hạn theo thời hạn đã lưu", null, "SYSTEM", "OFFER", offer.getId());
    }

    private Application requireOwnedApplication(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        return application;
    }

    private Application lockOwnedApplication(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        return application;
    }

    private ApplicationOffer lockOwnedOffer(Long offerId, Long applicationId) {
        ApplicationOffer offer = offerRepository.findForUpdateById(offerId)
                .filter(candidate -> Objects.equals(candidate.getApplication().getId(), applicationId))
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy Offer"));
        return offer;
    }

    private void ensureRecruiterOwns(Application application, Long recruiterUserId) {
        if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập hồ sơ ứng tuyển này");
        }
    }

    private String normalize(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private void validateDateRange(Instant from, Instant to) {
        if (from != null && to != null
                && (!from.isBefore(to) || to.isAfter(from.plus(366, ChronoUnit.DAYS)))) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Khoảng ngày phải tăng dần và không vượt quá 366 ngày");
        }
    }
}
