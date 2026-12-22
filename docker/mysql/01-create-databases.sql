CREATE DATABASE IF NOT EXISTS tvn_user_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS tvn_cv_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS tvn_ai_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS tvn_job_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS tvn_sub_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- The official MySQL entrypoint creates tvn_app using MYSQL_PASSWORD first.
GRANT ALL PRIVILEGES ON tvn_user_db.* TO 'tvn_app'@'%';
GRANT ALL PRIVILEGES ON tvn_cv_db.* TO 'tvn_app'@'%';
GRANT ALL PRIVILEGES ON tvn_ai_db.* TO 'tvn_app'@'%';
GRANT ALL PRIVILEGES ON tvn_job_db.* TO 'tvn_app'@'%';
GRANT ALL PRIVILEGES ON tvn_sub_db.* TO 'tvn_app'@'%';
