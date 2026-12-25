package com.timviecnhanh.job.application.scheduler;

import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.service.RecruiterApplicationOfferService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ApplicationOfferExpirationScheduler {
    private final ApplicationOfferRepository offerRepository;
    private final RecruiterApplicationOfferService offerService;

    @Scheduled(cron = "${app.offers.expiration-cron:0 0 * * * *}", zone = "UTC")
    public void expireOffers() {
        offerRepository.findExpired(OfferStatus.SENT, PageRequest.of(0, 100))
                .forEach(offer -> offerService.expireOffer(offer.getId()));
    }
}
