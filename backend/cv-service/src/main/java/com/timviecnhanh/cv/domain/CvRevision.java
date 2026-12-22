package com.timviecnhanh.cv.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="cv_revisions", uniqueConstraints=@UniqueConstraint(columnNames={"cv_id","version"}))
@Getter @Setter @NoArgsConstructor
public class CvRevision {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long cvId;
    @Column(nullable=false) private int version;
    @Column(nullable=false, length=200) private String title;
    @Column(nullable=false, columnDefinition="longtext") private String snapshot;
    @Lob @Column(columnDefinition="longblob") private byte[] pdf;
    @Column(nullable=false) private Instant createdAt;
    @PrePersist void insert() { createdAt = Instant.now(); }
}
