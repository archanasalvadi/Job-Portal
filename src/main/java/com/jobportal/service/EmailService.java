package com.jobportal.service;

import com.jobportal.entity.ApplicationStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String from;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider,
                        @Value("${spring.mail.username:noreply@jobportal.com}") String from) {
        this.mailSenderProvider = mailSenderProvider;
        this.from = from;
    }

    /** Runs in a background thread so the API response is not delayed. */
    @Async
    public void sendStatusUpdate(String to, String candidateName, String jobTitle, ApplicationStatus status) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.info("[Email disabled] To: {} | Application for '{}' is now {}", to, jobTitle, status);
            return;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(from);
            msg.setTo(to);
            msg.setSubject("Application update: " + jobTitle);
            msg.setText("Hi " + candidateName + ",\n\nYour application for \"" + jobTitle
                    + "\" is now: " + status + ".\n\nRegards,\nJob Portal");
            sender.send(msg);
        } catch (Exception e) {
            log.error("Could not send email to {}: {}", to, e.getMessage());
        }
    }
}
