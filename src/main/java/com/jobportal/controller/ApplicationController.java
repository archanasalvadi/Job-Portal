package com.jobportal.controller;

import com.jobportal.dto.ApplicationResponse;
import com.jobportal.dto.StatusUpdateRequest;
import com.jobportal.service.ApplicationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ApplicationController {

    private final ApplicationService applicationService;

    // ---- candidate ----
    @PostMapping(value = "/api/jobs/{jobId}/apply", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<ApplicationResponse> apply(@PathVariable Long jobId,
                                                     @RequestPart("resume") MultipartFile resume,
                                                     Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.apply(jobId, resume, auth.getName()));
    }

    @GetMapping("/api/applications/my")
    @PreAuthorize("hasRole('CANDIDATE')")
    public List<ApplicationResponse> myApplications(Authentication auth) {
        return applicationService.myApplications(auth.getName());
    }

    // ---- recruiter ----
    @GetMapping("/api/recruiter/jobs/{jobId}/applications")
    @PreAuthorize("hasRole('RECRUITER')")
    public List<ApplicationResponse> applicants(@PathVariable Long jobId, Authentication auth) {
        return applicationService.applicantsForJob(jobId, auth.getName());
    }

    @PatchMapping("/api/applications/{id}/status")
    @PreAuthorize("hasRole('RECRUITER')")
    public ApplicationResponse updateStatus(@PathVariable Long id,
                                            @Valid @RequestBody StatusUpdateRequest request,
                                            Authentication auth) {
        return applicationService.updateStatus(id, request.status(), auth.getName());
    }

    @GetMapping("/api/applications/{id}/resume")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<Resource> downloadResume(@PathVariable Long id, Authentication auth) {
        Resource resource = applicationService.getResume(id, auth.getName());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"resume-" + id + ".pdf\"")
                .body(resource);
    }
}
