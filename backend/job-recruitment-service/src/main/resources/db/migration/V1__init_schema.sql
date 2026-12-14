-- ============================================================================
-- Flyway V1: Khởi tạo 8 bảng của Database tvn_job_db (job-recruitment-service)
-- Tham chiếu: Tài liệu Phân tích & Thiết kế Hệ thống v2.0 (Mục 5.3)
--             Tài liệu Đặc tả Thiết kế CSDL v1.0 (Bảng 03, 07-10, 17-19)
-- Nguyên tắc Database-per-Service:
--   - Chỉ tạo Foreign Key giữa các bảng TRONG CÙNG tvn_job_db.
--   - Các cột tham chiếu service khác (owner_user_id, posted_by, reporter_user_id,
--     candidate_id, recruiter_id, cv_id) lưu BIGINT UNSIGNED kèm Index, không FK chéo DB.
-- ============================================================================

-- 1. Bộ từ điển kỹ năng chuẩn hóa
CREATE TABLE skills (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã kỹ năng chuẩn',
    name VARCHAR(100) NOT NULL COMMENT 'Tên hiển thị chuẩn trên giao diện',
    normalized_name VARCHAR(100) NOT NULL COMMENT 'Slug chuẩn hóa chữ thường không dấu để đối sánh',
    category ENUM('TECHNICAL', 'SOFT_SKILL', 'LANGUAGE', 'TOOL', 'DOMAIN') NOT NULL DEFAULT 'TECHNICAL' COMMENT 'Nhóm kỹ năng',
    aliases JSON NULL DEFAULT NULL COMMENT 'Mảng từ đồng nghĩa Anh-Việt phục vụ chuẩn hóa',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm bổ sung vào từ điển',
    PRIMARY KEY (id),
    UNIQUE KEY uk_skills_normalized_name (normalized_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Bộ từ điển kỹ năng chuẩn hóa dùng chung cho CV và JD';

-- 2. Thông tin & Xác minh pháp nhân doanh nghiệp
CREATE TABLE companies (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã doanh nghiệp',
    owner_user_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của nhà tuyển dụng đại diện',
    name VARCHAR(200) NOT NULL COMMENT 'Tên pháp nhân đầy đủ của doanh nghiệp',
    tax_code VARCHAR(30) NULL DEFAULT NULL COMMENT 'Mã số thuế dùng đối chiếu xác minh',
    website VARCHAR(255) NULL DEFAULT NULL COMMENT 'Website chính thức của công ty',
    logo_url VARCHAR(500) NULL DEFAULT NULL COMMENT 'Đường dẫn logo công ty',
    industry VARCHAR(100) NULL DEFAULT NULL COMMENT 'Lĩnh vực hoạt động chính',
    company_size VARCHAR(50) NULL DEFAULT NULL COMMENT 'Quy mô nhân sự',
    address VARCHAR(255) NULL DEFAULT NULL COMMENT 'Địa chỉ trụ sở / văn phòng',
    description TEXT NULL COMMENT 'Giới thiệu tổng quan về công ty',
    verification_status ENUM('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'UNVERIFIED' COMMENT 'Trạng thái xác minh pháp nhân',
    verified_at TIMESTAMP NULL DEFAULT NULL COMMENT 'Thời điểm Admin duyệt xác minh',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_companies_tax_code (tax_code),
    INDEX idx_companies_owner (owner_user_id),
    INDEX idx_companies_verification (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Hồ sơ doanh nghiệp và trạng thái xác minh pháp nhân';

-- 3. Kho tin tuyển dụng (JD) & Chỉ báo rủi ro minh bạch
CREATE TABLE jobs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã tin tuyển dụng',
    company_id BIGINT UNSIGNED NOT NULL COMMENT 'Doanh nghiệp đăng tuyển',
    posted_by BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của nhân sự đăng tin',
    title VARCHAR(200) NOT NULL COMMENT 'Tiêu đề vị trí tuyển dụng',
    slug VARCHAR(220) NOT NULL COMMENT 'Đường dẫn thân thiện SEO',
    description TEXT NOT NULL COMMENT 'Mô tả chi tiết công việc',
    requirements TEXT NOT NULL COMMENT 'Yêu cầu chuyên môn và kỹ năng',
    benefits TEXT NULL COMMENT 'Quyền lợi và phụ cấp',
    level ENUM('INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR') NOT NULL DEFAULT 'INTERN' COMMENT 'Cấp bậc vị trí',
    work_type ENUM('FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'REMOTE', 'HYBRID') NOT NULL DEFAULT 'INTERNSHIP' COMMENT 'Hình thức làm việc',
    location VARCHAR(100) NOT NULL COMMENT 'Địa điểm làm việc chính',
    salary_min INT UNSIGNED NULL DEFAULT NULL COMMENT 'Mức lương tối thiểu (VNĐ)',
    salary_max INT UNSIGNED NULL DEFAULT NULL COMMENT 'Mức lương tối đa (VNĐ)',
    salary_negotiable BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'TRUE nếu hiển thị Thỏa thuận',
    min_education ENUM('NONE', 'HIGH_SCHOOL', 'COLLEGE', 'BACHELOR', 'MASTER') NOT NULL DEFAULT 'NONE' COMMENT 'Học vấn tối thiểu',
    min_experience_months SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Số tháng kinh nghiệm tối thiểu',
    risk_level ENUM('LOW', 'NEEDS_VERIFICATION', 'HIGH_CAUTION') NOT NULL DEFAULT 'LOW' COMMENT 'Chỉ báo mức độ thận trọng (không kết luận lừa đảo)',
    risk_signals JSON NULL DEFAULT NULL COMMENT 'Danh sách dấu hiệu cần kiểm chứng',
    source_url VARCHAR(500) NULL DEFAULT NULL COMMENT 'Liên kết nguồn kiểm chứng tin tuyển dụng',
    status ENUM('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'CLOSED', 'HIDDEN') NOT NULL DEFAULT 'DRAFT' COMMENT 'Vòng đời tin tuyển dụng (Mục 4.3)',
    version INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Phiên bản JD (tăng khi sửa để ai-service làm mới cache Matching)',
    expires_at TIMESTAMP NULL DEFAULT NULL COMMENT 'Hạn nộp hồ sơ',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_jobs_slug (slug),
    INDEX idx_jobs_search (status, level, work_type, location),
    INDEX idx_jobs_company (company_id),
    INDEX idx_jobs_posted_by (posted_by),
    FULLTEXT INDEX ft_jobs_search (title, description, requirements),
    CONSTRAINT fk_jobs_company FOREIGN KEY (company_id)
        REFERENCES companies (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tin tuyển dụng chuẩn hóa kèm chỉ báo rủi ro minh bạch';

-- 4. Kỹ năng yêu cầu của từng JD
CREATE TABLE job_skills (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã dòng liên kết',
    job_id BIGINT UNSIGNED NOT NULL COMMENT 'Mã tin tuyển dụng',
    skill_id BIGINT UNSIGNED NOT NULL COMMENT 'Mã kỹ năng chuẩn hóa',
    is_required BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'TRUE: Bắt buộc; FALSE: Ưu tiên',
    weight TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Độ quan trọng của kỹ năng (thang 1-5)',
    PRIMARY KEY (id),
    UNIQUE KEY uk_job_skills_job_skill (job_id, skill_id),
    INDEX idx_job_skills_skill (skill_id),
    CONSTRAINT fk_job_skills_job FOREIGN KEY (job_id)
        REFERENCES jobs (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_job_skills_skill FOREIGN KEY (skill_id)
        REFERENCES skills (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Liên kết N-N giữa tin tuyển dụng và từ điển kỹ năng';

-- 5. Báo cáo tin tuyển dụng đáng ngờ
CREATE TABLE job_reports (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã báo cáo',
    job_id BIGINT UNSIGNED NOT NULL COMMENT 'Tin tuyển dụng bị báo cáo',
    reporter_user_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của người gửi phản ánh',
    reason_code ENUM('ASKING_FOR_MONEY', 'FAKE_COMPANY', 'MISLEADING_SALARY', 'UNVERIFIED_CONTACT', 'OTHER') NOT NULL COMMENT 'Mã lý do báo cáo',
    details TEXT NULL COMMENT 'Mô tả chi tiết sự việc / bằng chứng',
    status ENUM('OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED') NOT NULL DEFAULT 'OPEN' COMMENT 'Trạng thái xử lý của Admin',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_job_reports_job_status (job_id, status),
    INDEX idx_job_reports_reporter (reporter_user_id),
    CONSTRAINT fk_job_reports_job FOREIGN KEY (job_id)
        REFERENCES jobs (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Báo cáo của người dùng về tin tuyển dụng có dấu hiệu thiếu minh bạch';

-- 6. Hồ sơ ứng tuyển của sinh viên
CREATE TABLE applications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã đơn ứng tuyển',
    job_id BIGINT UNSIGNED NOT NULL COMMENT 'Tin tuyển dụng ứng viên nộp vào',
    candidate_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của ứng viên',
    cv_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu cvs.id từ tvn_cv_db',
    cover_letter TEXT NULL COMMENT 'Thư giới thiệu ngắn gửi doanh nghiệp',
    status ENUM('PENDING', 'REVIEWED', 'INTERVIEWING', 'OFFERED', 'REJECTED', 'WITHDRAWN') NOT NULL DEFAULT 'PENDING' COMMENT 'Vòng đời đơn ứng tuyển',
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_applications_job_candidate (job_id, candidate_id),
    INDEX idx_applications_candidate (candidate_id),
    INDEX idx_applications_cv (cv_id),
    CONSTRAINT fk_applications_job FOREIGN KEY (job_id)
        REFERENCES jobs (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Đơn ứng tuyển chủ động của ứng viên vào tin tuyển dụng';

-- 7. Lời mời ứng tuyển từ Nhà tuyển dụng (Candidate Discovery)
CREATE TABLE job_invitations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã lời mời',
    job_id BIGINT UNSIGNED NOT NULL COMMENT 'Vị trí nhà tuyển dụng mời ứng tuyển',
    recruiter_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của nhà tuyển dụng gửi lời mời',
    candidate_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của ứng viên nhận lời mời',
    message TEXT NULL COMMENT 'Lời nhắn mời ứng tuyển từ doanh nghiệp',
    status ENUM('SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED') NOT NULL DEFAULT 'SENT' COMMENT 'Chỉ mở SĐT/Email khi ACCEPTED',
    contact_shared_at TIMESTAMP NULL DEFAULT NULL COMMENT 'Thời điểm ứng viên đồng ý chia sẻ liên hệ',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_job_invitations_job_candidate (job_id, candidate_id),
    INDEX idx_invitations_candidate (candidate_id),
    INDEX idx_invitations_recruiter (recruiter_id),
    INDEX idx_invitations_status_created (status, created_at),
    CONSTRAINT fk_job_invitations_job FOREIGN KEY (job_id)
        REFERENCES jobs (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lời mời ứng tuyển và cơ chế mở khóa thông tin liên hệ theo đồng ý của ứng viên';

-- 8. Nhật ký kiểm toán truy cập hồ sơ ứng viên (chống crawl & tính quota B2B)
CREATE TABLE candidate_access_logs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã nhật ký kiểm toán',
    recruiter_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của nhà tuyển dụng truy cập',
    candidate_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id của ứng viên được truy cập',
    action_type ENUM('VIEW_SUMMARY', 'VIEW_CV', 'SEND_INVITATION') NOT NULL COMMENT 'Hành động truy cập',
    ip_address VARCHAR(45) NULL DEFAULT NULL COMMENT 'Địa chỉ IPv4/IPv6 chống thu thập hàng loạt',
    accessed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm truy cập chính xác',
    PRIMARY KEY (id),
    INDEX idx_access_audit (recruiter_id, accessed_at),
    INDEX idx_access_candidate (candidate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Nhật ký kiểm toán mọi lượt xem hồ sơ ứng viên của nhà tuyển dụng';
