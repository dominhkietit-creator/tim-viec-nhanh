package com.timviecnhanh.cv.domain;
import jakarta.persistence.*;
import lombok.*;

/** A row lock serializes changes for one candidate; primary is stored only here. */
@Entity @Table(name="cv_owners") @Getter @Setter @NoArgsConstructor
public class CvOwner {
    @Id private Long candidateId;
    private Long primaryCvId;
}
