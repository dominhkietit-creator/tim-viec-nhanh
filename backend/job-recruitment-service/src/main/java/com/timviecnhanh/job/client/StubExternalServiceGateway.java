package com.timviecnhanh.job.client;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Locale;

/**
 * Cài đặt giả lập ({@code @Profile("dev-stub")}) phục vụ chạy thử/demo độc lập
 * {@code job-recruitment-service} khi chưa khởi chạy {@code auth-user-service}, {@code cv-service}
 * hoặc {@code subscription-service}.
 */
@Slf4j
@Component
@Profile("dev-stub")
public class StubExternalServiceGateway implements ExternalServiceGateway {

    private static final List<DiscoverableCandidateDTO> SAMPLE_CANDIDATES = List.of(
            DiscoverableCandidateDTO.builder()
                    .candidateId(1001L)
                    .university("Cao đẳng Công Thương TP.HCM (HITC)")
                    .major("Công nghệ Thông tin")
                    .educationLevel("COLLEGE")
                    .desiredPosition("Thực tập sinh Java Backend")
                    .desiredLocation("TP. Hồ Chí Minh")
                    .desiredWorkType("ONSITE")
                    .primaryCvId(5001L)
                    .skills(List.of("Java", "Spring Boot", "MySQL", "Docker"))
                    .experienceMonths(6)
                    .build(),
            DiscoverableCandidateDTO.builder()
                    .candidateId(1002L)
                    .university("Đại học Công nghệ Thông tin (UIT)")
                    .major("Kỹ thuật Phần mềm")
                    .educationLevel("BACHELOR")
                    .desiredPosition("Frontend React Developer")
                    .desiredLocation("TP. Hồ Chí Minh")
                    .desiredWorkType("HYBRID")
                    .primaryCvId(5002L)
                    .skills(List.of("React", "TypeScript", "TailwindCSS"))
                    .experienceMonths(12)
                    .build(),
            DiscoverableCandidateDTO.builder()
                    .candidateId(1003L)
                    .university("Đại học Bách Khoa Hà Nội")
                    .major("Khoa học Máy tính")
                    .educationLevel("BACHELOR")
                    .desiredPosition("AI / Python Intern")
                    .desiredLocation("Hà Nội")
                    .desiredWorkType("REMOTE")
                    .primaryCvId(5003L)
                    .skills(List.of("Python", "FastAPI", "SQL"))
                    .experienceMonths(3)
                    .build()
    );

    @Override
    public SubscriptionQuotaDTO getRecruiterQuota(Long recruiterUserId) {
        log.debug("[dev-stub] Trả gói B2B giả lập RECRUITER_BASIC (30 lượt/tháng) cho userId={}", recruiterUserId);
        return SubscriptionQuotaDTO.builder()
                .userId(recruiterUserId)
                .planCode("RECRUITER_BASIC")
                .planName("Gói Nhà tuyển dụng Cơ bản (Stub)")
                .activePaidPlan(true)
                .maxCandidateDiscoveryViews(30)
                .maxActiveJobs(20)
                .endDate(Instant.now().plus(30, ChronoUnit.DAYS))
                .build();
    }

    @Override
    public List<DiscoverableCandidateDTO> searchDiscoverableCandidates(
            String position, String location, String workType, String skill, int page, int size) {
        log.debug("[dev-stub] Lọc ứng viên ẩn danh giả lập: position={}, location={}, workType={}, skill={}",
                position, location, workType, skill);
        List<DiscoverableCandidateDTO> filtered = SAMPLE_CANDIDATES.stream()
                .filter(c -> matchesIgnoreCase(c.getDesiredPosition(), position))
                .filter(c -> matchesIgnoreCase(c.getDesiredLocation(), location))
                .filter(c -> workType == null || workType.isBlank()
                        || workType.equalsIgnoreCase(c.getDesiredWorkType()))
                .filter(c -> skill == null || skill.isBlank()
                        || c.getSkills().stream().anyMatch(s -> s.toLowerCase(Locale.ROOT)
                        .contains(skill.trim().toLowerCase(Locale.ROOT))))
                .toList();

        int from = Math.min(Math.max(0, page) * Math.max(1, size), filtered.size());
        int to = Math.min(from + Math.max(1, size), filtered.size());
        return filtered.subList(from, to);
    }

    @Override
    public CandidateContactDTO getCandidateContact(Long candidateUserId) {
        log.debug("[dev-stub] Trả thông tin liên hệ giả lập cho candidateUserId={}", candidateUserId);
        return CandidateContactDTO.builder()
                .candidateId(candidateUserId)
                .fullName("Nguyễn Văn Demo #" + candidateUserId)
                .email("candidate" + candidateUserId + "@student.hitc.edu.vn")
                .phone("0901234567")
                .university("Cao đẳng Công Thương TP.HCM (HITC)")
                .major("Công nghệ Thông tin")
                .build();
    }

    @Override
    public CvSummaryDTO getCvSummary(Long cvId) {
        log.debug("[dev-stub] Trả tóm tắt CV giả lập cho cvId={}", cvId);
        var owner = SAMPLE_CANDIDATES.stream().filter(c -> c.getPrimaryCvId().equals(cvId))
                .findFirst().orElseThrow(() -> new IllegalArgumentException("Unknown sample CV"));
        return CvSummaryDTO.builder()
                .cvId(cvId)
                .candidateId(owner.getCandidateId())
                .title("CV Thực tập sinh Java Spring Boot (Stub)")
                .skills(List.of("Java", "Spring Boot", "MySQL"))
                .summary("Sinh viên năm cuối CNTT có kinh nghiệm xây dựng REST API với Spring Boot.")
                .primary(true)
                .build();
    }

    @Override
    public Map<Long,Long> primaryCvIds(List<Long> userIds) {
        Map<Long,Long> ids = new HashMap<>();
        SAMPLE_CANDIDATES.stream().filter(c -> userIds.contains(c.getCandidateId()))
                .forEach(c -> ids.put(c.getCandidateId(),c.getPrimaryCvId()));
        return ids;
    }

    @Override
    public boolean ownsCv(Long userId, Long cvId) {
        return SAMPLE_CANDIDATES.stream().anyMatch(candidate ->
                candidate.getCandidateId().equals(userId) && candidate.getPrimaryCvId().equals(cvId));
    }

    private boolean matchesIgnoreCase(String value, String filter) {
        if (filter == null || filter.isBlank()) {
            return true;
        }
        return value != null && value.toLowerCase(Locale.ROOT).contains(filter.trim().toLowerCase(Locale.ROOT));
    }
}
