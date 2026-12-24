package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.enums.OfferStatus;

public interface OfferStatusCount {
    OfferStatus getStatus();
    Long getCount();
}
