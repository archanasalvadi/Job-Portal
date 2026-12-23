package com.jobportal.service;

import com.jobportal.entity.Role;
import com.jobportal.entity.User;
import com.jobportal.exception.BadRequestException;
import com.jobportal.exception.ResourceNotFoundException;
import com.jobportal.repository.ApplicationRepository;
import com.jobportal.repository.JobRepository;
import com.jobportal.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;

    public List<Map<String, Object>> pendingRecruiters() {
        return userRepository.findByRoleAndApproved(Role.RECRUITER, false).stream()
                .map(u -> Map.<String, Object>of("id", u.getId(), "name", u.getName(), "email", u.getEmail()))
                .toList();
    }

    public void approveRecruiter(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));
        if (user.getRole() != Role.RECRUITER) {
            throw new BadRequestException("Only recruiters need approval");
        }
        user.setApproved(true);
        userRepository.save(user);
    }

    public void removeJob(Long jobId) {
        var job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + jobId));
        job.setActive(false);
        jobRepository.save(job);
    }

    public Map<String, Long> stats() {
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("candidates", userRepository.countByRole(Role.CANDIDATE));
        stats.put("recruiters", userRepository.countByRole(Role.RECRUITER));
        stats.put("activeJobs", jobRepository.countByActiveTrue());
        stats.put("totalApplications", applicationRepository.count());
        return stats;
    }
}
