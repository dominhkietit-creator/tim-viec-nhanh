package com.timviecnhanh.job;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Điểm khởi chạy chính của dịch vụ job-recruitment-service (Port 8083, DB tvn_job_db).
 * Chịu trách nhiệm quản lý từ điển kỹ năng, xác minh doanh nghiệp, kho JD,
 * chỉ báo rủi ro minh bạch, nộp đơn ứng tuyển, Candidate Discovery và lời mời kết nối.
 */
@SpringBootApplication
@EnableFeignClients
@EnableScheduling
public class JobRecruitmentServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(JobRecruitmentServiceApplication.class, args);
    }
}
