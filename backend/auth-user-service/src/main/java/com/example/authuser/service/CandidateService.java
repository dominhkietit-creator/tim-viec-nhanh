package com.example.authuser.service;

import com.example.authuser.dto.AnonymousCandidateDTO;
import com.example.authuser.dto.CandidateContactDTO;
import com.example.authuser.dto.CandidateProfileResponse;
import com.example.authuser.dto.CandidateRefDTO;
import com.example.authuser.dto.ConsentRequest;
import com.example.authuser.dto.ConsentResponse;
import com.example.authuser.dto.UpdateCandidateProfileRequest;
import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.entity.User;
import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;
import com.example.authuser.repository.CandidateProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private final CandidateProfileRepository profileRepo;

    // ---------------------------------------------------------------- hồ sơ của chính ứng viên
    @Transactional(readOnly = true)
    public CandidateProfileResponse getProfile(Long userId) {
        return CandidateProfileResponse.from(findActive(userId), userId);
    }

    @Transactional
    public CandidateProfileResponse updateProfile(Long userId, UpdateCandidateProfileRequest r) {
        if (r.expectedSalaryMin() != null && r.expectedSalaryMax() != null
                && r.expectedSalaryMin() > r.expectedSalaryMax()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Mức lương tối thiểu không được lớn hơn mức lương tối đa");
        }
        CandidateProfile p = findActive(userId);
        p.setUniversity(blankToNull(r.university()));
        p.setMajor(blankToNull(r.major()));
        p.setEducationLevel(r.educationLevel() != null ? r.educationLevel() : EducationLevel.COLLEGE);
        p.setGraduationYear(r.graduationYear());
        p.setDesiredPosition(blankToNull(r.desiredPosition()));
        p.setDesiredLocation(blankToNull(r.desiredLocation()));
        p.setDesiredWorkType(r.desiredWorkType() != null ? r.desiredWorkType() : WorkType.INTERNSHIP);
        p.setExpectedSalaryMin(r.expectedSalaryMin());
        p.setExpectedSalaryMax(r.expectedSalaryMax());
        p.setBio(blankToNull(r.bio()));
        return CandidateProfileResponse.from(p, userId);
    }

    @Transactional
    public ConsentResponse updateConsents(Long userId, ConsentRequest req) {
        CandidateProfile p = findActive(userId);
        if (req.consentCvAnalysis() != null) {
            p.setConsentCvAnalysis(req.consentCvAnalysis());
        }
        if (req.consentRecruiterDiscovery() != null) {
            p.setConsentRecruiterDiscovery(req.consentRecruiterDiscovery());
        }
        p.setConsentUpdatedAt(LocalDateTime.now());
        return new ConsentResponse(p.isConsentCvAnalysis(), p.isConsentRecruiterDiscovery(), p.getConsentUpdatedAt());
    }

    // ---------------------------------------------------------------- API nội bộ
    @Transactional(readOnly = true)
    public CandidateRefDTO findByUser(Long userId) {
        CandidateProfile p = findActive(userId);
        return new CandidateRefDTO(p.getId(), userId);
    }

    @Transactional(readOnly = true)
    public List<AnonymousCandidateDTO> discoverable() {
        return profileRepo.findDiscoverable().stream()
                .map(p -> new AnonymousCandidateDTO(p.getId(), p.getUniversity(), p.getMajor(),
                        p.getDesiredPosition(), p.getDesiredLocation()))
                .toList();
    }

    @Transactional(readOnly = true)
    public CandidateContactDTO contact(Long candidateId) {
        CandidateProfile p = profileRepo.findById(candidateId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ứng viên"));
        User u = p.getUser();
        return new CandidateContactDTO(u.getFullName(), u.getEmail(), u.getPhone());
    }

    // ---------------------------------------------------------------- tiện ích
    private CandidateProfile findActive(Long userId) {
        return profileRepo.findActiveByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng viên"));
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
