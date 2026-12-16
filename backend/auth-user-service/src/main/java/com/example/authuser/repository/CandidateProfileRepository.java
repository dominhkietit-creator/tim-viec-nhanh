package com.example.authuser.repository;

import com.example.authuser.entity.CandidateProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
