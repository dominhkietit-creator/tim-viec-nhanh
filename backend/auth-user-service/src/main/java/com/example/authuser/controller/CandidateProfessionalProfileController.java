package com.example.authuser.controller;

import com.example.authuser.dto.CandidateProfessionalDtos.*;
import com.example.authuser.service.CandidateProfessionalProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/candidates/me/profile-v2")
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateProfessionalProfileController {
    private final CandidateProfessionalProfileService service;

    @GetMapping public ProfileV2Response get(@AuthenticationPrincipal Long userId){return service.get(userId);}
    @GetMapping("/completion") public CompletionResponse completion(@AuthenticationPrincipal Long userId){return service.completion(userId);}

    @GetMapping("/work-experience") public java.util.List<WorkExperienceResponse> work(@AuthenticationPrincipal Long userId){return service.get(userId).workExperience();}
    @PostMapping("/work-experience") @ResponseStatus(HttpStatus.CREATED) public WorkExperienceResponse addWork(@AuthenticationPrincipal Long userId,@Valid @RequestBody WorkExperienceRequest r){return service.addWork(userId,r);}
    @PutMapping("/work-experience/{id}") public WorkExperienceResponse updateWork(@AuthenticationPrincipal Long userId,@PathVariable Long id,@Valid @RequestBody WorkExperienceRequest r){return service.updateWork(userId,id,r);}
    @DeleteMapping("/work-experience/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteWork(@AuthenticationPrincipal Long userId,@PathVariable Long id){service.deleteWork(userId,id);}

    @GetMapping("/education") public java.util.List<EducationResponse> education(@AuthenticationPrincipal Long userId){return service.get(userId).education();}
    @PostMapping("/education") @ResponseStatus(HttpStatus.CREATED) public EducationResponse addEducation(@AuthenticationPrincipal Long userId,@Valid @RequestBody EducationRequest r){return service.addEducation(userId,r);}
    @PutMapping("/education/{id}") public EducationResponse updateEducation(@AuthenticationPrincipal Long userId,@PathVariable Long id,@Valid @RequestBody EducationRequest r){return service.updateEducation(userId,id,r);}
    @DeleteMapping("/education/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteEducation(@AuthenticationPrincipal Long userId,@PathVariable Long id){service.deleteEducation(userId,id);}

    @GetMapping("/projects") public java.util.List<ProjectResponse> projects(@AuthenticationPrincipal Long userId){return service.get(userId).projects();}
    @PostMapping("/projects") @ResponseStatus(HttpStatus.CREATED) public ProjectResponse addProject(@AuthenticationPrincipal Long userId,@Valid @RequestBody ProjectRequest r){return service.addProject(userId,r);}
    @PutMapping("/projects/{id}") public ProjectResponse updateProject(@AuthenticationPrincipal Long userId,@PathVariable Long id,@Valid @RequestBody ProjectRequest r){return service.updateProject(userId,id,r);}
    @DeleteMapping("/projects/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteProject(@AuthenticationPrincipal Long userId,@PathVariable Long id){service.deleteProject(userId,id);}

    @GetMapping("/certifications") public java.util.List<CertificationResponse> certifications(@AuthenticationPrincipal Long userId){return service.get(userId).certifications();}
    @PostMapping("/certifications") @ResponseStatus(HttpStatus.CREATED) public CertificationResponse addCertification(@AuthenticationPrincipal Long userId,@Valid @RequestBody CertificationRequest r){return service.addCertification(userId,r);}
    @PutMapping("/certifications/{id}") public CertificationResponse updateCertification(@AuthenticationPrincipal Long userId,@PathVariable Long id,@Valid @RequestBody CertificationRequest r){return service.updateCertification(userId,id,r);}
    @DeleteMapping("/certifications/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteCertification(@AuthenticationPrincipal Long userId,@PathVariable Long id){service.deleteCertification(userId,id);}

    @GetMapping("/languages") public java.util.List<LanguageResponse> languages(@AuthenticationPrincipal Long userId){return service.get(userId).languages();}
    @PostMapping("/languages") @ResponseStatus(HttpStatus.CREATED) public LanguageResponse addLanguage(@AuthenticationPrincipal Long userId,@Valid @RequestBody LanguageRequest r){return service.addLanguage(userId,r);}
    @PutMapping("/languages/{id}") public LanguageResponse updateLanguage(@AuthenticationPrincipal Long userId,@PathVariable Long id,@Valid @RequestBody LanguageRequest r){return service.updateLanguage(userId,id,r);}
    @DeleteMapping("/languages/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteLanguage(@AuthenticationPrincipal Long userId,@PathVariable Long id){service.deleteLanguage(userId,id);}
}
