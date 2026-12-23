package com.jobportal.controller;

import com.jobportal.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/recruiters/pending")
    public List<Map<String, Object>> pendingRecruiters() {
        return adminService.pendingRecruiters();
    }

    @PutMapping("/recruiters/{id}/approve")
    public Map<String, String> approve(@PathVariable Long id) {
        adminService.approveRecruiter(id);
        return Map.of("message", "Recruiter approved");
    }

    @DeleteMapping("/jobs/{id}")
    public ResponseEntity<Void> removeJob(@PathVariable Long id) {
        adminService.removeJob(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/stats")
    public Map<String, Long> stats() {
        return adminService.stats();
    }
}
