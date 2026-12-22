package com.timviecnhanh.cv.repository;
import com.timviecnhanh.cv.domain.CvTemplate;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface TemplateRepository extends JpaRepository<CvTemplate, Long> {
List<CvTemplate> findByActiveTrueOrderById();
}
