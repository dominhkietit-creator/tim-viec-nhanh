package com.timviecnhanh.job.job.risk;

import com.timviecnhanh.job.job.enums.RiskLevel;

import java.util.List;

/**
 * Kết quả tổng hợp mức độ thận trọng và danh sách dấu hiệu cần kiểm chứng cho một tin tuyển dụng.
 */
public record JobRiskAssessment(
        RiskLevel riskLevel,
        List<String> riskSignals,
        int totalScore,
        List<RiskFinding> riskDetails
) {
    public JobRiskAssessment(RiskLevel riskLevel,List<String> riskSignals,int totalScore) {
        this(riskLevel,riskSignals,totalScore,List.of());
    }
}
