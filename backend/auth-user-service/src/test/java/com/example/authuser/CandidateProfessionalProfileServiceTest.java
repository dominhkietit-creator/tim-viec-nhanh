package com.example.authuser;

import com.example.authuser.dto.CandidateProfessionalDtos.*;
import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.entity.CandidateEducation;
import com.example.authuser.entity.User;
import com.example.authuser.repository.*;
import com.example.authuser.service.CandidateProfessionalProfileService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CandidateProfessionalProfileServiceTest {
    @Mock CandidateProfileRepository profileRepository;
    @Mock CandidateWorkExperienceRepository workRepository;
    @Mock CandidateEducationRepository educationRepository;
    @Mock CandidateProjectRepository projectRepository;
    @Mock CandidateCertificationRepository certificationRepository;
    @Mock CandidateLanguageRepository languageRepository;
    private CandidateProfessionalProfileService service;

    @BeforeEach
    void setup() {
        service=new CandidateProfessionalProfileService(profileRepository,workRepository,
                educationRepository,projectRepository,certificationRepository,languageRepository);
    }

    @Test void rejectsEndDateBeforeStartDate() {
        EducationRequest request=new EducationRequest(
                "Đại học Demo","Kỹ sư","CNTT",
                LocalDate.of(2024,1,1),LocalDate.of(2023,1,1),
                "8.5","",0,null);
        assertThatThrownBy(() -> service.addEducation(42L,request))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test void deleteEducationOnlyForOwner() {
        CandidateEducation foreign=new CandidateEducation();
        foreign.setId(8L);foreign.setUserId(99L);
        when(educationRepository.findByIdAndUserId(8L,42L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.deleteEducation(42L,8L))
                .isInstanceOf(ResponseStatusException.class);
        verify(educationRepository,never()).delete(any());
    }

    @Test void completionUsesRealProfileSections() {
        User user=new User();user.setFullName("Ứng viên");user.setEmail("demo@example.test");
        CandidateProfile profile=new CandidateProfile();profile.setUser(user);
        profile.setBio("Giới thiệu nghề nghiệp");
        profile.setDesiredPosition("Backend Engineer");
        profile.setGithubUrl("https://github.com/demo");
        profile.setSkills("Java, Spring Boot");
        when(profileRepository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));
        when(workRepository.findByUserIdOrderByDisplayOrderAscIdAsc(42L)).thenReturn(List.of());
        when(projectRepository.findByUserIdOrderByDisplayOrderAscIdAsc(42L)).thenReturn(List.of());
        when(educationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(42L)).thenReturn(List.of());
        when(languageRepository.findByUserIdOrderByDisplayOrderAscIdAsc(42L)).thenReturn(List.of());
        when(certificationRepository.findByUserIdOrderByDisplayOrderAscIdAsc(42L)).thenReturn(List.of());

        CompletionResponse completion=service.completion(42L);
        assertThat(completion.percentage()).isGreaterThanOrEqualTo(50);
        assertThat(completion.completedSections()).contains("basic","bio","career_preferences","links","skills");
        assertThat(completion.missingSections()).contains("education","languages","certifications");
    }

    @Test void acceptsValidHttpUrlsAndRejectsUnsafeOrHostlessUrls() {
        ProjectRequest valid=new ProjectRequest(
                "Portfolio","Developer","Mô tả","Java",
                "https://github.com/demo/repo?tab=readme%20overview#details",
                "https://linkedin.com/in/demo",null,null,null,0,null);
        when(projectRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        assertThat(service.addProject(42L,valid).projectUrl())
                .isEqualTo(valid.projectUrl());

        for(String invalid:List.of("javascript:alert(1)","data:text/html,test","file:///tmp/cv",
                "https://","https:///missing-host","not-a-url")) {
            ProjectRequest request=new ProjectRequest(
                    "Portfolio","Developer","Mô tả","Java",invalid,null,
                    null,null,null,0,null);
            assertThatThrownBy(() -> service.addProject(42L,request))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex)
                            .getStatusCode().value()).isEqualTo(400));
        }
    }

    @Test void optionalUrlsAcceptNullAndBlank() {
        CertificationRequest request=new CertificationRequest(
                "Google Cloud","Google",null,null,null," ",0,null);
        when(certificationRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        assertThat(service.addCertification(42L,request).credentialUrl()).isNull();
    }

    @Test void updateEducationRejectsStaleExpectedVersion() {
        CandidateEducation education=new CandidateEducation();
        education.setId(8L); education.setUserId(42L); education.setVersion(5L);
        when(educationRepository.findByIdAndUserId(8L,42L)).thenReturn(Optional.of(education));
        EducationRequest request=new EducationRequest(
                "Đại học Demo","Kỹ sư","CNTT",null,null,"8.5","",0,4L);

        assertThatThrownBy(() -> service.updateEducation(42L,8L,request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
        verify(educationRepository,never()).saveAndFlush(any());
    }
}
