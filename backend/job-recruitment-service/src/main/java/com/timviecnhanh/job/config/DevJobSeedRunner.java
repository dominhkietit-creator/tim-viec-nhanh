package com.timviecnhanh.job.config;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Khởi tạo dữ liệu mẫu phát triển (chỉ chạy ở profile {@code dev} khi {@code companies} & {@code jobs} đang trống)
 * khớp với các tài khoản demo trên Frontend để trình diễn ngay các luồng tìm việc, rủi ro, ứng tuyển, duyệt Admin và Discovery.
 */
@Slf4j
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DevJobSeedRunner implements ApplicationRunner {

    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final SkillRepository skillRepository;
    private final JobSkillRepository jobSkillRepository;
    private final ApplicationRepository applicationRepository;
    private final JobReportRepository jobReportRepository;
    private final JobRiskEvaluator jobRiskEvaluator;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (companyRepository.count() > 0 || jobRepository.count() > 0) {
            return;
        }

        Instant now = Instant.now();
        Instant nextMonth = now.plus(45, ChronoUnit.DAYS);

        Company saoViet = companyRepository.save(Company.builder()
                .ownerUserId(2005L)
                .name("Công ty TNHH Phần mềm Sao Việt")
                .taxCode("0312345678")
                .website("https://saovietsoft.example.vn")
                .industry("Phần mềm & Dịch vụ CNTT")
                .companySize("50–100 nhân sự")
                .address("Quận 7, TP. Hồ Chí Minh")
                .description("Phát triển hệ thống quản trị doanh nghiệp và chương trình thực tập sinh có mentor 1-1.")
                .verificationStatus(VerificationStatus.VERIFIED)
                .verifiedAt(now.minus(10, ChronoUnit.DAYS))
                .build());

        Company quickEarn = companyRepository.save(Company.builder()
                .ownerUserId(2006L)
                .name("Công ty TNHH QuickEarn")
                .taxCode(null)
                .website(null)
                .industry("Dịch vụ trực tuyến")
                .companySize("Dưới 20 nhân sự")
                .address("TP. Hồ Chí Minh")
                .description("Đơn vị mới thành lập chưa bổ sung hồ sơ pháp nhân.")
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .build());

        Company namA = companyRepository.save(Company.builder()
                .ownerUserId(2007L)
                .name("Nam Á Digital")
                .taxCode("0309876543")
                .website("https://namadigital.example.vn")
                .industry("Thương mại điện tử")
                .companySize("100–200 nhân sự")
                .address("Quận 1, TP. Hồ Chí Minh")
                .description("Nền tảng thương mại điện tử đa ngành tuyển fresher/intern kỹ thuật.")
                .verificationStatus(VerificationStatus.PENDING)
                .build());

        Map<String, Skill> skills = skillRepository.findAll().stream()
                .collect(Collectors.toMap(Skill::getNormalizedName, Function.identity(), (a, b) -> a));

        Job javaIntern = saveJobWithRisk(Job.builder()
                .company(saoViet)
                .postedBy(2005L)
                .title("Thực tập sinh Backend Java Spring Boot")
                .slug("thuc-tap-sinh-backend-java-spring-boot-dev1")
                .description("Tham gia xây dựng RESTful API chuẩn microservice với Java 17 và Spring Boot 3 cùng mentor 1-1.")
                .requirements("Nắm vững Java Core OOP và MySQL\nBiết sử dụng Git cơ bản\nCó tinh thần ham học hỏi")
                .benefits("Phụ cấp thực tập 4 – 6 triệu/tháng\nCơ hội trở thành nhân viên chính thức")
                .level(JobLevel.INTERN)
                .workType(WorkType.INTERNSHIP)
                .location("TP. Hồ Chí Minh")
                .salaryMin(4_000_000)
                .salaryMax(6_000_000)
                .salaryNegotiable(false)
                .minEducation(EducationLevel.COLLEGE)
                .minExperienceMonths(0)
                .sourceUrl("https://saovietsoft.example.vn/tuyen-dung/intern-java")
                .status(JobStatus.PUBLISHED)
                .version(1)
                .expiresAt(nextMonth)
                .build());
        attachSkills(javaIntern, List.of(
                skillSpec(skills.get("java"), true, 5),
                skillSpec(skills.get("spring-boot"), true, 5),
                skillSpec(skills.get("mysql"), true, 4),
                skillSpec(skills.get("git"), false, 3)
        ));

        Job frontendFresher = saveJobWithRisk(Job.builder()
                .company(saoViet)
                .postedBy(2005L)
                .title("Frontend Developer (React / Next.js)")
                .slug("frontend-developer-react-nextjs-dev2")
                .description("Phát triển giao diện người dùng hiện đại bằng React, Next.js và TailwindCSS cho nền tảng tuyển dụng.")
                .requirements("Có kinh nghiệm làm việc với ReactJS hoặc Next.js\nHiểu biết về REST API và Git")
                .benefits("Lương cạnh tranh 9 – 13 triệu/tháng\nThưởng dự án và du lịch hằng năm")
                .level(JobLevel.FRESHER)
                .workType(WorkType.FULL_TIME)
                .location("TP. Hồ Chí Minh")
                .salaryMin(9_000_000)
                .salaryMax(13_000_000)
                .salaryNegotiable(false)
                .minEducation(EducationLevel.COLLEGE)
                .minExperienceMonths(6)
                .sourceUrl("https://saovietsoft.example.vn/tuyen-dung/frontend-nextjs")
                .status(JobStatus.PUBLISHED)
                .version(1)
                .expiresAt(nextMonth)
                .build());
        attachSkills(frontendFresher, List.of(
                skillSpec(skills.get("reactjs"), true, 5),
                skillSpec(skills.get("nextjs"), true, 5),
                skillSpec(skills.get("git"), false, 3)
        ));

        Job pendingNamA = saveJobWithRisk(Job.builder()
                .company(namA)
                .postedBy(2007L)
                .title("Thực tập sinh Fullstack Web")
                .slug("thuc-tap-sinh-fullstack-web-dev3")
                .description("Hỗ trợ phát triển module nội bộ bằng Spring Boot và ReactJS.")
                .requirements("Sinh viên năm 3/4 chuyên ngành CNTT\nGiao tiếp tốt trong nhóm")
                .benefits("Hỗ trợ dấu mộc thực tập và lương 5 triệu")
                .level(JobLevel.INTERN)
                .workType(WorkType.INTERNSHIP)
                .location("TP. Hồ Chí Minh")
                .salaryMin(4_500_000)
                .salaryMax(6_000_000)
                .salaryNegotiable(false)
                .minEducation(EducationLevel.COLLEGE)
                .minExperienceMonths(0)
                .sourceUrl("https://namadigital.example.vn/careers/intern")
                .status(JobStatus.PENDING_REVIEW)
                .version(1)
                .expiresAt(nextMonth)
                .build());
        attachSkills(pendingNamA, List.of(
                skillSpec(skills.get("java"), true, 4),
                skillSpec(skills.get("reactjs"), true, 4),
                skillSpec(skills.get("giao-tiep"), false, 3)
        ));

        Job cautionJob = saveJobWithRisk(Job.builder()
                .company(quickEarn)
                .postedBy(2006L)
                .title("Tuyển gấp cộng tác viên nhập liệu tại nhà")
                .slug("tuyen-gap-ctv-nhap-lieu-tai-nha-dev4")
                .description("Việc nhẹ lương cao tại nhà. Ứng viên liên hệ quickearn.tuyendung@gmail.com để nhận lịch.")
                .requirements("Cần đặt cọc 300k tiền đồng phục trước khi nhận tài liệu hướng dẫn.")
                .benefits("Thu nhập tới 20 triệu mỗi tháng")
                .level(JobLevel.INTERN)
                .workType(WorkType.REMOTE)
                .location("TP. Hồ Chí Minh")
                .salaryMin(15_000_000)
                .salaryMax(20_000_000)
                .salaryNegotiable(false)
                .minEducation(EducationLevel.NONE)
                .minExperienceMonths(0)
                .status(JobStatus.PUBLISHED)
                .version(1)
                .expiresAt(nextMonth)
                .build());
        attachSkills(cautionJob, List.of(
                skillSpec(skills.get("giao-tiep"), true, 3)
        ));

        applicationRepository.save(Application.builder()
                .job(javaIntern)
                .candidateId(502L)
                .cvId(101L)
                .coverLetter("Em là sinh viên năm cuối HITC rất mong muốn ứng tuyển vị trí Thực tập sinh Java Spring Boot.")
                .status(ApplicationStatus.PENDING)
                .build());

        jobReportRepository.saveAndFlush(JobReport.builder()
                .job(cautionJob)
                .reporterUserId(503L)
                .reasonCode(ReportReasonCode.ASKING_FOR_MONEY)
                .details("Tin tuyển dụng yêu cầu đặt cọc tiền đồng phục trước khi phỏng vấn.")
                .status(ReportStatus.OPEN)
                .build());
        jobRiskEvaluator.applyRiskAssessment(cautionJob);
        jobRepository.save(cautionJob);

        log.info("[dev-seed] Đã khởi tạo 3 doanh nghiệp, 4 tin tuyển dụng, 1 đơn ứng tuyển và 1 báo cáo mẫu vào tvn_job_db");
    }

    private Job saveJobWithRisk(Job job) {
        jobRiskEvaluator.applyRiskAssessment(job);
        return jobRepository.save(job);
    }

    private JobSkill skillSpec(Skill skill, boolean required, int weight) {
        if (skill == null) {
            return null;
        }
        return JobSkill.builder()
                .skill(skill)
                .isRequired(required)
                .weight(weight)
                .build();
    }

    private void attachSkills(Job job, List<JobSkill> candidates) {
        List<JobSkill> valid = candidates.stream()
                .filter(js -> js != null && js.getSkill() != null)
                .peek(js -> js.setJob(job))
                .toList();
        if (!valid.isEmpty()) {
            jobSkillRepository.saveAll(valid);
        }
    }
}
