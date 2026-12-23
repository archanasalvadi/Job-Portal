package com.jobportal.service;

import com.jobportal.dto.ApplicationResponse;
import com.jobportal.entity.Application;
import com.jobportal.entity.ApplicationStatus;
import com.jobportal.entity.Job;
import com.jobportal.entity.User;
import com.jobportal.exception.BadRequestException;
import com.jobportal.exception.ResourceNotFoundException;
import com.jobportal.repository.ApplicationRepository;
import com.jobportal.repository.JobRepository;
import com.jobportal.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;

    @Value("${file.upload-dir:uploads}")
    private String uploadDir;

    @Transactional
    public ApplicationResponse apply(Long jobId, MultipartFile resume, String candidateEmail) {
        Job job = jobRepository.findById(jobId)
                .filter(Job::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + jobId));
        User candidate = userRepository.findByEmail(candidateEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (applicationRepository.existsByJobIdAndCandidateId(jobId, candidate.getId())) {
            throw new BadRequestException("You have already applied to this job");
        }
        validateResume(resume);
        String storedName = storeResume(resume);

        Application application = Application.builder()
                .job(job)
                .candidate(candidate)
                .resumeFile(storedName)
                .status(ApplicationStatus.APPLIED)
                .build();
        try {
            return ApplicationResponse.from(applicationRepository.save(application));
        } catch (DataIntegrityViolationException e) {
            // two requests at the same time: the unique constraint is the final safety net
            throw new BadRequestException("You have already applied to this job");
        }
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> myApplications(String candidateEmail) {
        User candidate = userRepository.findByEmail(candidateEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return applicationRepository.findByCandidateIdOrderByAppliedAtDesc(candidate.getId())
                .stream().map(ApplicationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> applicantsForJob(Long jobId, String recruiterEmail) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + jobId));
        if (!job.getPostedBy().getEmail().equals(recruiterEmail)) {
            throw new AccessDeniedException("Not your job posting");
        }
        return applicationRepository.findByJobIdOrderByAppliedAtDesc(jobId)
                .stream().map(ApplicationResponse::from).toList();
    }

    @Transactional
    public ApplicationResponse updateStatus(Long applicationId, ApplicationStatus status, String recruiterEmail) {
        Application app = findOwnedApplication(applicationId, recruiterEmail);
        app.setStatus(status);
        applicationRepository.save(app);
        emailService.sendStatusUpdate(app.getCandidate().getEmail(), app.getCandidate().getName(),
                app.getJob().getTitle(), status);
        return ApplicationResponse.from(app);
    }

    @Transactional(readOnly = true)
    public Resource getResume(Long applicationId, String recruiterEmail) {
        Application app = findOwnedApplication(applicationId, recruiterEmail);
        try {
            Path file = uploadPath().resolve(app.getResumeFile()).normalize();
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists()) {
                throw new ResourceNotFoundException("Resume file not found");
            }
            return resource;
        } catch (MalformedURLException e) {
            throw new ResourceNotFoundException("Resume file not found");
        }
    }

    // ---------- helpers ----------

    private Application findOwnedApplication(Long applicationId, String recruiterEmail) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found: " + applicationId));
        if (!app.getJob().getPostedBy().getEmail().equals(recruiterEmail)) {
            throw new AccessDeniedException("This application is not for your job posting");
        }
        return app;
    }

    private void validateResume(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Resume file is required");
        }
        String name = file.getOriginalFilename();
        boolean isPdf = "application/pdf".equalsIgnoreCase(file.getContentType())
                && name != null && name.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            throw new BadRequestException("Only PDF resumes are allowed");
        }
    }

    private String storeResume(MultipartFile file) {
        try {
            Path dir = uploadPath();
            Files.createDirectories(dir);
            String storedName = UUID.randomUUID() + ".pdf"; // never trust the user's file name UUID.Universally Unique Identifier.generates a random filename for every uploaded resume.
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, dir.resolve(storedName), StandardCopyOption.REPLACE_EXISTING);
            }
            return storedName;
        } catch (IOException e) {
            throw new BadRequestException("Could not store resume, please try again");
        }
    }

    private Path uploadPath() {
        return Paths.get(uploadDir).toAbsolutePath().normalize();
    }
}
