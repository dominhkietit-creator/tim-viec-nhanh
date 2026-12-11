-- ============================================================================
-- Flyway V2: Dữ liệu khởi tạo mẫu (Seed Data) cho bộ từ điển kỹ năng chuẩn
-- Tham chiếu: Tài liệu Đặc tả Thiết kế CSDL v1.0 (Mục 4.2)
-- ============================================================================

INSERT INTO skills (name, normalized_name, category, aliases) VALUES
('Java', 'java', 'TECHNICAL', JSON_ARRAY('Java Core', 'JDK', 'J2EE')),
('Spring Boot', 'spring-boot', 'TECHNICAL', JSON_ARRAY('Spring', 'Spring Framework', 'Spring MVC')),
('ReactJS', 'reactjs', 'TECHNICAL', JSON_ARRAY('React', 'React.js')),
('Next.js', 'nextjs', 'TECHNICAL', JSON_ARRAY('NextJS', 'Next')),
('MySQL', 'mysql', 'TECHNICAL', JSON_ARRAY('SQL', 'MySQL 8', 'MariaDB')),
('Git', 'git', 'TOOL', JSON_ARRAY('GitHub', 'GitLab', 'Version Control')),
('Giao tiếp', 'giao-tiep', 'SOFT_SKILL', JSON_ARRAY('Communication', 'Kỹ năng giao tiếp', 'Thuyết trình'));
