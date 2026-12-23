package com.jobportal.controller;

import com.jobportal.dto.JobRequest;
import com.jobportal.dto.JobResponse;
import com.jobportal.service.JobService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class JobController {

    private final JobService jobService;

    // ---- public ----
    @GetMapping("/api/jobs")
    public Page<JobResponse> search(@RequestParam(required = false) String keyword,
                                    @RequestParam(required = false) String location,
                                    @RequestParam(required = false) Double minSalary,
                                    @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC)
                                    Pageable pageable) {
        return jobService.search(keyword, location, minSalary, pageable);
    }

    @GetMapping("/api/jobs/{id}")
    public JobResponse get(@PathVariable Long id) {
        return jobService.get(id);
    }

    // ---- recruiter ----
    @PostMapping("/api/jobs")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<JobResponse> create(@Valid @RequestBody JobRequest request, Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED).body(jobService.create(request, auth.getName()));
    }

    @PutMapping("/api/jobs/{id}")
    @PreAuthorize("hasRole('RECRUITER')")
    public JobResponse update(@PathVariable Long id, @Valid @RequestBody JobRequest request, Authentication auth) {
        return jobService.update(id, request, auth.getName());
    }

    @DeleteMapping("/api/jobs/{id}")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication auth) {
        jobService.delete(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/recruiter/jobs")
    @PreAuthorize("hasRole('RECRUITER')")
    public List<JobResponse> myJobs(Authentication auth) {
        return jobService.myJobs(auth.getName());
    }
}
