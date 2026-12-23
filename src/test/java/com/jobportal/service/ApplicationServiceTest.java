package com.jobportal.service;

import com.jobportal.entity.Job;
import com.jobportal.entity.Role;
import com.jobportal.entity.User;
import com.jobportal.exception.BadRequestException;
import com.jobportal.repository.ApplicationRepository;
import com.jobportal.repository.JobRepository;
import com.jobportal.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceTest {

    @Mock ApplicationRepository applicationRepository;
    @Mock JobRepository jobRepository;
    @Mock UserRepository userRepository;
    @Mock EmailService emailService;

    @InjectMocks ApplicationService applicationService;

    @Test
    void applyingTwiceToSameJobIsRejected() {
        Job job = Job.builder().id(1L).active(true).build();
        User candidate = User.builder().id(2L).email("c@test.com").role(Role.CANDIDATE).build();

        when(jobRepository.findById(1L)).thenReturn(Optional.of(job));
        when(userRepository.findByEmail("c@test.com")).thenReturn(Optional.of(candidate));
        when(applicationRepository.existsByJobIdAndCandidateId(1L, 2L)).thenReturn(true);

        MockMultipartFile resume = new MockMultipartFile("resume", "cv.pdf", "application/pdf", "x".getBytes());

        assertThrows(BadRequestException.class,
                () -> applicationService.apply(1L, resume, "c@test.com"));
    }
}
