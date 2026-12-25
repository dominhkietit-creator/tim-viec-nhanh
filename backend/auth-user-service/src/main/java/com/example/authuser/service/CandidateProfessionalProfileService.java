package com.example.authuser.service;

import com.example.authuser.dto.CandidateProfessionalDtos.*;
import com.example.authuser.entity.*;
import com.example.authuser.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

@Service
@RequiredArgsConstructor
public class CandidateProfessionalProfileService {
    private final CandidateProfileRepository profileRepository;
    private final CandidateWorkExperienceRepository workRepository;
    private final CandidateEducationRepository educationRepository;
    private final CandidateProjectRepository projectRepository;
    private final CandidateCertificationRepository certificationRepository;
    private final CandidateLanguageRepository languageRepository;

    @Transactional(readOnly=true)
    public ProfileV2Response get(Long userId) {
        return new ProfileV2Response(
                workRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).stream().map(this::work).toList(),
                educationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).stream().map(this::education).toList(),
                projectRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).stream().map(this::project).toList(),
                certificationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).stream().map(this::certification).toList(),
                languageRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).stream().map(this::language).toList());
    }

    @Transactional public WorkExperienceResponse addWork(Long userId,WorkExperienceRequest r) {
        validateDates(r.startDate(),r.endDate());
        CandidateWorkExperience e=new CandidateWorkExperience();
        e.setUserId(userId); e.setCompany(r.company().trim()); e.setPosition(r.position().trim());
        e.setEmploymentType(trim(r.employmentType())); e.setLocation(trim(r.location()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate());
        e.setCurrentlyWorking(Boolean.TRUE.equals(r.currentlyWorking()));
        e.setDescription(trim(r.description())); e.setAchievements(trim(r.achievements())); e.setSkills(trim(r.skills()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return work(workRepository.save(e));
    }
    @Transactional public WorkExperienceResponse updateWork(Long userId,Long id,WorkExperienceRequest r) {
        validateDates(r.startDate(),r.endDate());
        CandidateWorkExperience e=workRepository.findByIdAndUserId(id,userId)
                .orElseThrow(() -> notFound());
        expectedVersion(r.expectedVersion(),e.getVersion());
        e.setCompany(r.company().trim()); e.setPosition(r.position().trim());
        e.setEmploymentType(trim(r.employmentType())); e.setLocation(trim(r.location()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate());
        e.setCurrentlyWorking(Boolean.TRUE.equals(r.currentlyWorking()));
        e.setDescription(trim(r.description())); e.setAchievements(trim(r.achievements())); e.setSkills(trim(r.skills()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return work(saveUpdate(() -> workRepository.saveAndFlush(e)));
    }
    @Transactional public void deleteWork(Long userId,Long id) {
        CandidateWorkExperience e=workRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        workRepository.delete(e);
    }

    @Transactional public EducationResponse addEducation(Long userId,EducationRequest r) {
        validateDates(r.startDate(),r.endDate());
        CandidateEducation e=new CandidateEducation();
        e.setUserId(userId); e.setInstitution(r.institution().trim()); e.setDegree(trim(r.degree())); e.setMajor(trim(r.major()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate()); e.setGpa(trim(r.gpa())); e.setDescription(trim(r.description()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return education(educationRepository.save(e));
    }
    @Transactional public EducationResponse updateEducation(Long userId,Long id,EducationRequest r) {
        validateDates(r.startDate(),r.endDate());
        CandidateEducation e=educationRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        expectedVersion(r.expectedVersion(),e.getVersion());
        e.setInstitution(r.institution().trim()); e.setDegree(trim(r.degree())); e.setMajor(trim(r.major()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate()); e.setGpa(trim(r.gpa())); e.setDescription(trim(r.description()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return education(saveUpdate(() -> educationRepository.saveAndFlush(e)));
    }
    @Transactional public void deleteEducation(Long userId,Long id) {
        CandidateEducation e=educationRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        educationRepository.delete(e);
    }

    @Transactional public ProjectResponse addProject(Long userId,ProjectRequest r) {
        validateDates(r.startDate(),r.endDate()); validateUrls(r.projectUrl(),r.repositoryUrl());
        CandidateProject e=new CandidateProject();
        e.setUserId(userId); e.setProjectName(r.projectName().trim()); e.setRole(trim(r.role()));
        e.setDescription(trim(r.description())); e.setTechnologies(trim(r.technologies()));
        e.setProjectUrl(trim(r.projectUrl())); e.setRepositoryUrl(trim(r.repositoryUrl()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate()); e.setAchievements(trim(r.achievements()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return project(projectRepository.save(e));
    }
    @Transactional public ProjectResponse updateProject(Long userId,Long id,ProjectRequest r) {
        validateDates(r.startDate(),r.endDate()); validateUrls(r.projectUrl(),r.repositoryUrl());
        CandidateProject e=projectRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        expectedVersion(r.expectedVersion(),e.getVersion());
        e.setProjectName(r.projectName().trim()); e.setRole(trim(r.role())); e.setDescription(trim(r.description()));
        e.setTechnologies(trim(r.technologies())); e.setProjectUrl(trim(r.projectUrl())); e.setRepositoryUrl(trim(r.repositoryUrl()));
        e.setStartDate(r.startDate()); e.setEndDate(r.endDate()); e.setAchievements(trim(r.achievements()));
        e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return project(saveUpdate(() -> projectRepository.saveAndFlush(e)));
    }
    @Transactional public void deleteProject(Long userId,Long id) {
        CandidateProject e=projectRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        projectRepository.delete(e);
    }

    @Transactional public CertificationResponse addCertification(Long userId,CertificationRequest r) {
        validateDates(r.issueDate(),r.expirationDate()); validateUrls(r.credentialUrl());
        CandidateCertification e=new CandidateCertification();
        e.setUserId(userId); e.setCertificateName(r.certificateName().trim()); e.setOrganization(trim(r.organization()));
        e.setIssueDate(r.issueDate()); e.setExpirationDate(r.expirationDate()); e.setCredentialId(trim(r.credentialId()));
        e.setCredentialUrl(trim(r.credentialUrl())); e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return certification(certificationRepository.save(e));
    }
    @Transactional public CertificationResponse updateCertification(Long userId,Long id,CertificationRequest r) {
        validateDates(r.issueDate(),r.expirationDate()); validateUrls(r.credentialUrl());
        CandidateCertification e=certificationRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        expectedVersion(r.expectedVersion(),e.getVersion());
        e.setCertificateName(r.certificateName().trim()); e.setOrganization(trim(r.organization()));
        e.setIssueDate(r.issueDate()); e.setExpirationDate(r.expirationDate()); e.setCredentialId(trim(r.credentialId()));
        e.setCredentialUrl(trim(r.credentialUrl())); e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return certification(saveUpdate(() -> certificationRepository.saveAndFlush(e)));
    }
    @Transactional public void deleteCertification(Long userId,Long id) {
        CandidateCertification e=certificationRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        certificationRepository.delete(e);
    }

    @Transactional public LanguageResponse addLanguage(Long userId,LanguageRequest r) {
        CandidateLanguage e=new CandidateLanguage();
        e.setUserId(userId); e.setLanguage(r.language().trim()); e.setProficiency(trim(r.proficiency()));
        e.setCertificate(trim(r.certificate())); e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return language(languageRepository.save(e));
    }
    @Transactional public LanguageResponse updateLanguage(Long userId,Long id,LanguageRequest r) {
        CandidateLanguage e=languageRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        expectedVersion(r.expectedVersion(),e.getVersion());
        e.setLanguage(r.language().trim()); e.setProficiency(trim(r.proficiency()));
        e.setCertificate(trim(r.certificate())); e.setDisplayOrder(r.displayOrder()==null?0:r.displayOrder());
        return language(saveUpdate(() -> languageRepository.saveAndFlush(e)));
    }
    @Transactional public void deleteLanguage(Long userId,Long id) {
        CandidateLanguage e=languageRepository.findByIdAndUserId(id,userId).orElseThrow(() -> notFound());
        languageRepository.delete(e);
    }

    @Transactional(readOnly=true)
    public CompletionResponse completion(Long userId) {
        CandidateProfile p=profileRepository.findActiveByUserId(userId).orElseThrow(() -> notFound());
        List<String> completed=new ArrayList<>(), missing=new ArrayList<>(), actions=new ArrayList<>();
        int score=0;
        if(p.getUser()!=null && p.getUser().getFullName()!=null && p.getUser().getEmail()!=null) {score+=20;completed.add("basic");} else missing.add("basic");
        if(p.getBio()!=null && !p.getBio().isBlank()) {score+=10;completed.add("bio");} else {missing.add("bio");actions.add("Bổ sung giới thiệu nghề nghiệp");}
        if(!workRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).isEmpty()
                || !projectRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).isEmpty()) {score+=20;completed.add("experience_or_projects");} else {missing.add("experience_or_projects");actions.add("Thêm kinh nghiệm hoặc dự án");}
        if(!educationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).isEmpty()) {score+=10;completed.add("education");} else missing.add("education");
        if(p.getDesiredPosition()!=null || p.getDesiredLocation()!=null || p.getDesiredWorkType()!=null) {score+=10;completed.add("career_preferences");} else {missing.add("career_preferences");actions.add("Hoàn thiện mong muốn nghề nghiệp");}
        if(p.getGithubUrl()!=null||p.getLinkedinUrl()!=null||p.getPortfolioUrl()!=null||p.getPersonalWebsite()!=null) {score+=10;completed.add("links");} else missing.add("links");
        if(p.getSkills()!=null && !p.getSkills().isBlank()) {score+=10;completed.add("skills");} else {missing.add("skills");actions.add("Bổ sung kỹ năng chuyên môn");}
        if(!languageRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).isEmpty()) {score+=5;completed.add("languages");} else missing.add("languages");
        if(!certificationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(userId).isEmpty()) {score+=5;completed.add("certifications");} else missing.add("certifications");
        return new CompletionResponse(Math.min(score,100),completed,missing,actions);
    }

    private WorkExperienceResponse work(CandidateWorkExperience e){return new WorkExperienceResponse(e.getId(),e.getCompany(),e.getPosition(),e.getEmploymentType(),e.getLocation(),e.getStartDate(),e.getEndDate(),e.isCurrentlyWorking(),e.getDescription(),e.getAchievements(),e.getSkills(),e.getDisplayOrder(),e.getVersion());}
    private EducationResponse education(CandidateEducation e){return new EducationResponse(e.getId(),e.getInstitution(),e.getDegree(),e.getMajor(),e.getStartDate(),e.getEndDate(),e.getGpa(),e.getDescription(),e.getDisplayOrder(),e.getVersion());}
    private ProjectResponse project(CandidateProject e){return new ProjectResponse(e.getId(),e.getProjectName(),e.getRole(),e.getDescription(),e.getTechnologies(),e.getProjectUrl(),e.getRepositoryUrl(),e.getStartDate(),e.getEndDate(),e.getAchievements(),e.getDisplayOrder(),e.getVersion());}
    private CertificationResponse certification(CandidateCertification e){return new CertificationResponse(e.getId(),e.getCertificateName(),e.getOrganization(),e.getIssueDate(),e.getExpirationDate(),e.getCredentialId(),e.getCredentialUrl(),e.getDisplayOrder(),e.getVersion());}
    private LanguageResponse language(CandidateLanguage e){return new LanguageResponse(e.getId(),e.getLanguage(),e.getProficiency(),e.getCertificate(),e.getDisplayOrder(),e.getVersion());}
    private void validateDates(LocalDate start,LocalDate end){if(start!=null&&end!=null&&end.isBefore(start)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Ngày kết thúc không được trước ngày bắt đầu");}
    private void validateUrls(String...urls){
        for(String u:urls) {
            if(u==null || u.isBlank()) continue;
            try {
                URI uri=URI.create(u.trim());
                if(!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                        || uri.getHost()==null || uri.getHost().isBlank())
                    throw invalidUrl();
            } catch(IllegalArgumentException exception) {
                throw invalidUrl();
            }
        }
    }
    private void expectedVersion(Long expected,long actual) {
        if(expected!=null && expected.longValue()!=actual) throw conflict();
    }
    private <T> T saveUpdate(Supplier<T> operation) {
        try {
            return operation.get();
        } catch(ObjectOptimisticLockingFailureException exception) {
            throw conflict();
        }
    }
    private ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "Hồ sơ đã thay đổi; hãy tải lại phiên bản mới nhất");
    }
    private ResponseStatusException invalidUrl() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,"URL không hợp lệ");
    }
    private String trim(String v){return v==null||v.isBlank()?null:v.trim();}
    private ResponseStatusException notFound(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ phần tử");}
}
