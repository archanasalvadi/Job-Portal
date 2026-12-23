package com.jobportal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "jobs", indexes = {
        @Index(name = "idx_job_location", columnList = "location"),
        @Index(name = "idx_job_title", columnList = "title")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Job {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, length = 4000)
    private String description;

    @Column(nullable = false)
    private String company;

    @Column(nullable = false)
    private String location;

    private Double salary;

    /** Comma separated, e.g. "Java,Spring Boot,MySQL" */
    private String skills;

    @ManyToOne(optional = false)
    @JoinColumn(name = "posted_by")
    private User postedBy;

    private LocalDateTime createdAt;

    @Builder.Default
    private boolean active = true;

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
