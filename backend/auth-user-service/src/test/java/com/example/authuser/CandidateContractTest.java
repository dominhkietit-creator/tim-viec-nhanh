package com.example.authuser;

import com.example.authuser.controller.InternalCandidateController;
import com.example.authuser.enums.EducationLevel;
import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.entity.User;
import com.example.authuser.dto.UpdateCandidateProfileRequest;
import com.example.authuser.enums.WorkType;
import com.example.authuser.repository.CandidateProfileRepository;
import com.example.authuser.repository.UserRepository;
import com.example.authuser.service.CandidateService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class CandidateContractTest {
    @Test
    void cvServiceReceivesIndependentConsentFlags() {
        CandidateProfile p = profile(42,3,"Java Intern");
        p.setConsentCvAnalysis(true);
        p.setConsentRecruiterDiscovery(false);
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(p));
        var response = new InternalCandidateController(service).consents(42L);
        assertThat(response.success()).isTrue();
        assertThat(response.data().consentCvAnalysis()).isTrue();
        assertThat(response.data().consentRecruiterDiscovery()).isFalse();
    }

    @Test
    void aiContextReturnsOnlyPermittedPreferencesWhenCvConsentIsEnabled() {
        CandidateProfile profile = profile(42, 3, "Java Intern");
        profile.setEducationLevel(EducationLevel.COLLEGE);
        profile.setConsentCvAnalysis(true);
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));

        var response = new InternalCandidateController(service).aiContext(42L);

        assertThat(response.success()).isTrue();
        assertThat(response.data().educationLevel()).isEqualTo(EducationLevel.COLLEGE);
        assertThat(response.data().desiredPosition()).isEqualTo("Java Intern");
        assertThat(response.data().desiredLocation()).isEqualTo("HCM");
        assertThat(response.data().desiredWorkType()).isEqualTo(WorkType.INTERNSHIP);
    }

    @Test
    void aiContextRejectsRequestsWithoutCvConsent() {
        CandidateProfile profile = profile(42, 3, "Java Intern");
        profile.setConsentCvAnalysis(false);
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.aiContext(42L))
                .isInstanceOfSatisfying(org.springframework.web.server.ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(403));
    }
    private final CandidateProfileRepository repository = mock(CandidateProfileRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final CandidateService service = new CandidateService(repository,userRepository);

    @Test
    void batchNamesUsesOnlyActiveUsersAndTrimsFullName() {
        User first=profile(42L,7L,"Candidate").getUser();
        first.setFullName("  Candidate 42  ");
        User deleted=profile(43L,8L,"Candidate").getUser();
        deleted.setFullName("Deleted Candidate");
        deleted.setDeletedAt(java.time.LocalDateTime.now());
        when(userRepository.findAllById(List.of(42L,43L))).thenReturn(List.of(first,deleted));

        var names=service.names(List.of(42L,43L));

        assertThat(names).containsEntry(42L,"Candidate 42");
        assertThat(names).doesNotContainKey(43L);
    }

    private CandidateProfile profile(long userId, long profileId, String position) {
        User user = new User();
        user.setId(userId);
        user.setFullName("Candidate");
        user.setEmail("candidate@example.com");
        CandidateProfile profile = new CandidateProfile();
        profile.setId(profileId);
        profile.setUser(user);
        profile.setDesiredPosition(position);
        profile.setDesiredLocation("HCM");
        profile.setDesiredWorkType(WorkType.INTERNSHIP);
        return profile;
    }

    @Test
    void discoveryUsesUserIdsAndAnEnvelopeWithoutContactDetails() throws Exception {
        when(repository.findDiscoverable()).thenReturn(List.of(profile(42, 3, "Java Intern")));
        var controller = new InternalCandidateController(service);
        var json = new ObjectMapper().valueToTree(controller.discoverable(null, null, null, null, 0, 20));
        assertThat(json.path("success").asBoolean()).isTrue();
        assertThat(json.path("data").get(0).path("candidateId").asLong()).isEqualTo(42);
        assertThat(json.toString()).doesNotContain("candidate@example.com", "fullName", "phone");
    }

    @Test
    void discoveryFiltersBeforeApplyingStablePagination() {
        when(repository.findDiscoverable()).thenReturn(List.of(
                profile(43, 4, "Java Developer"), profile(41, 1, "Designer"), profile(42, 3, "Java Intern")));
        var result = service.discoverable("java", "hcm", "internship", null, 1, 1);
        assertThat(result).hasSize(1);
        assertThat(result.get(0).candidateId()).isEqualTo(43);
        assertThat(service.discoverable("java", null, "FULL_TIME", null, 0, 20)).isEmpty();
    }

    @Test
    void contactLooksUpTheUserIdUsedByInvitations() {
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile(42, 3, "Java Intern")));
        assertThat(service.contact(42L).email()).isEqualTo("candidate@example.com");
        verify(repository, never()).findById(anyLong());
    }

    @Test
    void profileUpdateStoresSkillsWithoutChangingConsent() {
        CandidateProfile profile = profile(42, 3, "Java Intern");
        profile.setConsentCvAnalysis(true);
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));
        when(repository.saveAndFlush(profile)).thenReturn(profile);
        UpdateCandidateProfileRequest request = new UpdateCandidateProfileRequest(
                null,null,null,null,null,null,null,null,null,
                null,"Java, Spring Boot",null,null,null,null,null,null,null,null);

        var response = service.updateProfile(42L, request);

        assertThat(response.skills()).isEqualTo("Java, Spring Boot");
        assertThat(response.consentCvAnalysis()).isTrue();
        assertThat(profile.getSkills()).isEqualTo("Java, Spring Boot");
    }

    @Test
    void profileUpdateRejectsStaleExpectedVersion() {
        CandidateProfile profile = profile(42, 3, "Java Intern");
        profile.setVersion(5L);
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));
        UpdateCandidateProfileRequest request = new UpdateCandidateProfileRequest(
                null,null,null,null,null,null,null,null,null,
                null,null,null,null,null,null,null,null,null,4L);

        assertThatThrownBy(() -> service.updateProfile(42L, request))
                .isInstanceOfSatisfying(org.springframework.web.server.ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void profileUpdateMapsOptimisticConflictTo409() {
        CandidateProfile profile = profile(42, 3, "Java Intern");
        when(repository.findActiveByUserId(42L)).thenReturn(Optional.of(profile));
        when(repository.saveAndFlush(profile))
                .thenThrow(new ObjectOptimisticLockingFailureException(CandidateProfile.class, 3L));
        UpdateCandidateProfileRequest request = new UpdateCandidateProfileRequest(
                null,null,null,null,null,null,null,null,null,
                null,null,null,null,null,null,null,null,null,null);

        assertThatThrownBy(() -> service.updateProfile(42L, request))
                .isInstanceOfSatisfying(org.springframework.web.server.ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
    }
}
