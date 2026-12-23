package com.jobportal.service;

import com.jobportal.dto.JobRequest;
import com.jobportal.dto.JobResponse;
import com.jobportal.entity.Job;
import com.jobportal.entity.User;
import com.jobportal.exception.BadRequestException;
import com.jobportal.exception.ResourceNotFoundException;
import com.jobportal.repository.JobRepository;
import com.jobportal.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class JobService {

    private final JobRepository jobRepository;
    private final UserRepository userRepository;

    public JobResponse create(JobRequest req, String recruiterEmail) {
        User recruiter = userRepository.findByEmail(recruiterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!recruiter.isApproved()) {
            throw new BadRequestException("Your recruiter account is waiting for admin approval");
        }
        Job job = Job.builder()
                .title(req.title())
                .description(req.description())
                .company(req.company())
                .location(req.location())
                .salary(req.salary())
                .skills(req.skills())
                .postedBy(recruiter)
                .build();
        return JobResponse.from(jobRepository.save(job));
    }

    public JobResponse update(Long id, JobRequest req, String recruiterEmail) {
        Job job = findOwnedJob(id, recruiterEmail);
        job.setTitle(req.title());
        job.setDescription(req.description());
        job.setCompany(req.company());
        job.setLocation(req.location());
        job.setSalary(req.salary());
        job.setSkills(req.skills());
        return JobResponse.from(jobRepository.save(job));
    }

    /** Soft delete so existing applications are not lost. */
    public void delete(Long id, String recruiterEmail) {
        Job job = findOwnedJob(id, recruiterEmail);
        job.setActive(false);
        jobRepository.save(job);
    }

    public Page<JobResponse> search(String keyword, String location, Double minSalary, Pageable pageable) {
        return jobRepository.search(blankToNull(keyword), blankToNull(location), minSalary, pageable)
                .map(JobResponse::from);
    }

    public JobResponse get(Long id) {
        Job job = jobRepository.findById(id)
                .filter(Job::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + id));
        return JobResponse.from(job);
    }

    public List<JobResponse> myJobs(String recruiterEmail) {
        User recruiter = userRepository.findByEmail(recruiterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return jobRepository.findByPostedByIdAndActiveTrueOrderByCreatedAtDesc(recruiter.getId())
                .stream().map(JobResponse::from).toList();
    }

    private Job findOwnedJob(Long id, String recruiterEmail) {
        Job job = jobRepository.findById(id)
                .filter(Job::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + id));
        if (!job.getPostedBy().getEmail().equals(recruiterEmail)) {
            throw new AccessDeniedException("Not your job posting");
        }
        return job;
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
