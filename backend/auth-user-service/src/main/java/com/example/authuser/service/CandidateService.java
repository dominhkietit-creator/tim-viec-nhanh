package com.example.authuser.service;

import com.example.authuser.dto.AnonymousCandidateDTO;
import com.example.authuser.dto.CandidateContactDTO;
import com.example.authuser.dto.CandidateAiContextResponse;
import com.example.authuser.dto.CandidateProfileResponse;
import com.example.authuser.dto.CandidateRefDTO;
import com.example.authuser.dto.CandidateDiscoveryPageDTO;
import com.example.authuser.dto.ConsentRequest;
import com.example.authuser.dto.ConsentResponse;
import com.example.authuser.dto.UpdateCandidateProfileRequest;
import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.entity.User;
import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;
import com.example.authuser.repository.CandidateProfileRepository;
import com.example.authuser.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.LinkedHashMap;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private final CandidateProfileRepository profileRepo;
    private final UserRepository userRepo;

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
        expectedVersion(r.expectedVersion(), p.getVersion());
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
        p.setSkills(blankToNull(r.skills()));
        p.setGithubUrl(blankToNull(r.githubUrl()));
        p.setLinkedinUrl(blankToNull(r.linkedinUrl()));
        p.setPortfolioUrl(blankToNull(r.portfolioUrl()));
        p.setPersonalWebsite(blankToNull(r.personalWebsite()));
        p.setCareerIndustry(blankToNull(r.careerIndustry()));
        p.setCareerAvailability(blankToNull(r.careerAvailability()));
        if (r.openToWork() != null) p.setOpenToWork(r.openToWork());
        return CandidateProfileResponse.from(saveProfile(p), userId);
    }

    @Transactional
    public ConsentResponse updateConsents(Long userId, ConsentRequest req) {
        CandidateProfile p = findActive(userId);
        expectedVersion(req.expectedVersion(), p.getVersion());
        if (req.consentCvAnalysis() != null) {
            p.setConsentCvAnalysis(req.consentCvAnalysis());
        }
        if (req.consentRecruiterDiscovery() != null) {
            p.setConsentRecruiterDiscovery(req.consentRecruiterDiscovery());
        }
        p.setConsentUpdatedAt(LocalDateTime.now());
        CandidateProfile saved=saveProfile(p);
        return new ConsentResponse(saved.isConsentCvAnalysis(), saved.isConsentRecruiterDiscovery(),
                saved.getConsentUpdatedAt(), saved.getVersion());
    }

    @Transactional(readOnly = true)
    public ConsentResponse getConsents(Long userId) {
        CandidateProfile p = findActive(userId);
        return new ConsentResponse(p.isConsentCvAnalysis(), p.isConsentRecruiterDiscovery(),
                p.getConsentUpdatedAt(), p.getVersion());
    }

    @Transactional(readOnly = true)
    public CandidateAiContextResponse aiContext(Long userId) {
        CandidateProfile p = findActive(userId);
        if (!p.isConsentCvAnalysis()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ứng viên chưa đồng ý phân tích CV bằng AI");
        }
        return new CandidateAiContextResponse(p.getEducationLevel(), p.getDesiredPosition(),
                p.getDesiredLocation(), p.getDesiredWorkType());
    }

    // ---------------------------------------------------------------- API nội bộ
    @Transactional(readOnly = true)
    public CandidateRefDTO findByUser(Long userId) {
        CandidateProfile p = findActive(userId);
        return new CandidateRefDTO(p.getId(), userId);
    }

    @Transactional(readOnly = true)
    public List<AnonymousCandidateDTO> discoverable() {
        return discoverable(null, null, null, null, 0, 50);
    }

    @Transactional(readOnly = true)
    public List<AnonymousCandidateDTO> discoverable(String position, String location, String workType,
                                                   String skill, int page, int size) {
        // Skills belong to the CV service; do not claim an unverified skill match.
        if (skill != null && !skill.isBlank()) return List.of();
        int safeSize = Math.min(Math.max(size, 1), 50);
        return profileRepo.findDiscoverable().stream()
                .filter(p -> contains(p.getDesiredPosition(), position))
                .filter(p -> contains(p.getDesiredLocation(), location))
                .filter(p -> workType == null || workType.isBlank()
                        || (p.getDesiredWorkType() != null && p.getDesiredWorkType().name().equalsIgnoreCase(workType.trim())))
                .sorted(java.util.Comparator.comparing(p -> p.getUser().getId()))
                .skip((long) Math.max(page, 0) * safeSize)
                .limit(safeSize)
                .map(p -> new AnonymousCandidateDTO(p.getUser().getId(), p.getUniversity(), p.getMajor(),
                        p.getDesiredPosition(), p.getDesiredLocation(),
                        p.getEducationLevel() == null ? null : p.getEducationLevel().name(),
                        p.getDesiredWorkType() == null ? null : p.getDesiredWorkType().name()))
                .toList();
    }

    @Transactional(readOnly=true)
    public CandidateDiscoveryPageDTO discoverablePage(
            String keyword,String position,String location,String workType,
            String education,Boolean openToWork,String skillId,String sort,int page,int size) {
        int safeSize=Math.min(Math.max(size,1),50);
        int safePage=Math.max(page,0);
        if(skillId!=null && !skillId.isBlank()) {
            // Profile service has no authoritative skillId-to-name relation; avoid an unsafe match.
            return new CandidateDiscoveryPageDTO(List.of(),safePage,safeSize,0,0);
        }
        String escapeWildcard=keyword==null?"":keyword.trim();
        if(escapeWildcard.length()>200) escapeWildcard=escapeWildcard.substring(0,200);
        String keywordPattern=escapeWildcard.isBlank()?null:
                "%"+escapeWildcard.toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        String positionPattern=blankPattern(position);
        String locationPattern=blankPattern(location);
        EducationLevel educationLevel=null;
        if(education!=null && !education.isBlank()) {
            try { educationLevel=EducationLevel.valueOf(education.trim().toUpperCase(Locale.ROOT)); }
            catch(IllegalArgumentException ex) { return new CandidateDiscoveryPageDTO(List.of(),safePage,safeSize,0,0); }
        }
        WorkType desiredWorkType=null;
        if(workType!=null && !workType.isBlank()) {
            try { desiredWorkType=WorkType.valueOf(workType.trim().toUpperCase(Locale.ROOT)); }
            catch(IllegalArgumentException ex) { return new CandidateDiscoveryPageDTO(List.of(),safePage,safeSize,0,0); }
        }
        Sort sortSpec=switch(sort==null?"updatedAt":sort.trim().toLowerCase(Locale.ROOT)) {
            case "candidateid","id","createdat" -> Sort.by(Sort.Direction.ASC,"createdAt","id");
            case "name" -> Sort.by(Sort.Direction.ASC,"user.fullName","id");
            default -> Sort.by(Sort.Direction.DESC,"updatedAt","id");
        };
        Page<CandidateProfile> result=profileRepo.searchDiscoverable(
                openToWork,educationLevel,positionPattern,locationPattern,desiredWorkType,keywordPattern,
                PageRequest.of(safePage,safeSize,sortSpec));
        List<AnonymousCandidateDTO> candidates=result.getContent().stream()
                .map(p->new AnonymousCandidateDTO(p.getUser().getId(),p.getUniversity(),p.getMajor(),
                        p.getDesiredPosition(),p.getDesiredLocation(),
                        p.getEducationLevel()==null?null:p.getEducationLevel().name(),
                        p.getDesiredWorkType()==null?null:p.getDesiredWorkType().name()))
                .toList();
        return new CandidateDiscoveryPageDTO(candidates,safePage,safeSize,result.getTotalElements(),result.getTotalPages());
    }

    private String blankPattern(String value) {
        if(value==null || value.isBlank()) return null;
        String trimmed=value.trim();
        if(trimmed.length()>200) trimmed=trimmed.substring(0,200);
        return "%"+trimmed.toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
    }

    @Transactional(readOnly = true)
    public CandidateContactDTO contact(Long candidateUserId) {
        CandidateProfile p = findActive(candidateUserId);
        User u = p.getUser();
        return new CandidateContactDTO(u.getFullName(), u.getEmail(), u.getPhone());
    }

    @Transactional(readOnly=true)
    public Map<Long,String> names(List<Long> userIds) {
        Map<Long,String> result=new LinkedHashMap<>();
        if(userIds==null || userIds.isEmpty()) return result;
        List<Long> ids=userIds.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .limit(50)
                .toList();
        for(User user:userRepo.findAllById(ids)) {
            if(user.getDeletedAt()==null && user.getFullName()!=null && !user.getFullName().isBlank())
                result.put(user.getId(),user.getFullName().trim());
        }
        return result;
    }

    // ---------------------------------------------------------------- tiện ích
    private CandidateProfile findActive(Long userId) {
        return profileRepo.findActiveByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng viên"));
    }

    private CandidateProfile saveProfile(CandidateProfile profile) {
        try {
            return profileRepo.saveAndFlush(profile);
        } catch(ObjectOptimisticLockingFailureException exception) {
            throw conflict();
        }
    }

    private void expectedVersion(Long expected, long actual) {
        if(expected!=null && expected.longValue()!=actual) throw conflict();
    }

    private ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "Hồ sơ đã thay đổi; hãy tải lại phiên bản mới nhất");
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static boolean contains(String value, String filter) {
        return filter == null || filter.isBlank()
                || (value != null && value.toLowerCase(Locale.ROOT).contains(filter.trim().toLowerCase(Locale.ROOT)));
    }
}
