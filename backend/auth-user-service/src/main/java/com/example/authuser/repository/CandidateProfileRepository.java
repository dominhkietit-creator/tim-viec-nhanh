package com.example.authuser.repository;

import com.example.authuser.entity.CandidateProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;

import java.util.List;
import java.util.Optional;

public interface CandidateProfileRepository extends JpaRepository<CandidateProfile, Long> {

    Optional<CandidateProfile> findByUserId(Long userId);

    /** Hồ sơ của tài khoản còn hoạt động (chưa bị xóa mềm). */
    @Query("""
           select p from CandidateProfile p join p.user u
           where u.id = :userId and u.deletedAt is null
           """)
    Optional<CandidateProfile> findActiveByUserId(@Param("userId") Long userId);

    @Query("""
           select p from CandidateProfile p join fetch p.user u
           where p.consentRecruiterDiscovery = true
             and u.deletedAt is null
             and u.status = com.example.authuser.enums.UserStatus.ACTIVE
           """)
    List<CandidateProfile> findDiscoverable();

    @Query("""
           select p from CandidateProfile p join fetch p.user u
           where p.consentRecruiterDiscovery=true
             and u.deletedAt is null
             and u.status=com.example.authuser.enums.UserStatus.ACTIVE
             and (:openToWork is null or p.openToWork=:openToWork)
             and (:education is null or p.educationLevel=:education)
             and (:position is null or lower(p.desiredPosition) like :position)
             and (:location is null or lower(p.desiredLocation) like :location)
             and (:workType is null or p.desiredWorkType=:workType)
             and (:keyword is null or
                  lower(coalesce(p.university,'')) like :keyword or
                  lower(coalesce(p.major,'')) like :keyword or
                  lower(coalesce(p.desiredPosition,'')) like :keyword or
                  lower(coalesce(p.desiredLocation,'')) like :keyword or
                  lower(coalesce(p.careerIndustry,'')) like :keyword or
                  lower(coalesce(p.careerAvailability,'')) like :keyword or
                  lower(coalesce(p.skills,'')) like :keyword)
           """)
    Page<CandidateProfile> searchDiscoverable(
            @Param("openToWork") Boolean openToWork,
            @Param("education") EducationLevel education,
            @Param("position") String position,
            @Param("location") String location,
            @Param("workType") WorkType workType,
            @Param("keyword") String keyword,
            Pageable pageable);
}
