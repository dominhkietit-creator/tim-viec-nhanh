package com.example.authuser.repository;

import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByEmail(String email);

    Optional<User> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.email = :email")
    Optional<User> lockByEmail(@Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> lockById(@Param("id") Long id);

    /** Đếm cả tài khoản đã xóa mềm (native query không bị @SQLRestriction) để không đăng ký trùng email. */
    @Query(value = "select count(*) from users where email = :email", nativeQuery = true)
    long countByEmailIncludingDeleted(@Param("email") String email);

    @Query("""
           select u from User u
           where (:role is null or u.role = :role)
             and (:status is null or u.status = :status)
             and (:kw is null or lower(u.email) like :kw or lower(u.fullName) like :kw)
           """)
    Page<User> search(@Param("role") Role role,
                      @Param("status") UserStatus status,
                      @Param("kw") String kw,
                      Pageable pageable);
}
