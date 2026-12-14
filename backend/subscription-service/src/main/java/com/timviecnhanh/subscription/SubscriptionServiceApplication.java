package com.timviecnhanh.subscription;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Điểm khởi chạy chính của dịch vụ subscription-service (Port 8085, DB tvn_sub_db).
 * Chịu trách nhiệm quản lý gói dịch vụ (Free/Pro/B2B), hạn mức tính năng,
 * AI Credits và đối soát thanh toán qua Webhook.
 */
@SpringBootApplication
@EnableScheduling
public class SubscriptionServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(SubscriptionServiceApplication.class, args);
    }
}
