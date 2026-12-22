package com.timviecnhanh.cv.domain;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import com.timviecnhanh.cv.api.Contracts.Proficiency;

@Entity @Table(name="cv_skills", uniqueConstraints=@UniqueConstraint(columnNames={"cv_id","skill_id"}))
@Getter @Setter @NoArgsConstructor
public class CvSkill {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long cvId;
    @Column(nullable=false) private Long skillId;
    @Column(nullable=false, length=150) private String skillName;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) private Proficiency proficiency;
    @Column(name="years_experience", nullable=false, precision=4, scale=1) private BigDecimal years;
}
