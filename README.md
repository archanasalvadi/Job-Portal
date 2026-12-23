# Job Portal REST API

A role-based recruitment platform built with **Spring Boot 3, Spring Security (JWT), Spring Data JPA and MySQL**.

## Features
- JWT authentication with 3 roles: **Candidate, Recruiter, Admin**
- Recruiters post / edit / remove jobs (only after admin approval)
- Candidates search jobs (keyword, location, min salary) with pagination and sorting
- Resume upload (PDF only, max 5MB) with duplicate-application prevention (service check + DB unique constraint)
- Application workflow: APPLIED -> SHORTLISTED -> INTERVIEW -> SELECTED / REJECTED
- Async email notification on every status change (`@Async`)
- Admin APIs: approve recruiters, remove jobs, platform stats
- Global exception handling, bean validation, Swagger UI, unit test (JUnit + Mockito)

## Run it

1. Start MySQL (pick one)
   - Docker: `docker compose up -d`
   - Or use your installed MySQL and set `DB_USERNAME` / `DB_PASSWORD` (defaults: root / root)
2. Run the app: `mvn spring-boot:run` (needs Java 17+)
3. Open UI: http://localhost:8080

The database and tables are created automatically. A default admin is created on first start:
`admin@jobportal.com` / `Admin@123` (change it in `application.properties`).
```

## Endpoints

| Method | URL | Who |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/jobs, /api/jobs/{id} | Public |
| POST / PUT / DELETE | /api/jobs, /api/jobs/{id} | Recruiter (owner) |
| GET | /api/recruiter/jobs | Recruiter |
| POST | /api/jobs/{id}/apply | Candidate |
| GET | /api/applications/my | Candidate |
| GET | /api/recruiter/jobs/{id}/applications | Recruiter (owner) |
| PATCH | /api/applications/{id}/status | Recruiter (owner) |
| GET | /api/applications/{id}/resume | Recruiter (owner) |
| GET | /api/admin/recruiters/pending | Admin |
| PUT | /api/admin/recruiters/{id}/approve | Admin |
| DELETE | /api/admin/jobs/{id} | Admin |
| GET | /api/admin/stats | Admin |


## Run tests
`mvn test`
