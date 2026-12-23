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
3. Open Swagger UI: http://localhost:8080/swagger-ui.html

The database and tables are created automatically. A default admin is created on first start:
`admin@jobportal.com` / `Admin@123` (change it in `application.properties`).

## Typical flow (curl)

```bash
# 1. Register a recruiter and a candidate
curl -X POST localhost:8080/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Rita","email":"rita@acme.com","password":"secret123","role":"RECRUITER"}'
curl -X POST localhost:8080/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Arun","email":"arun@mail.com","password":"secret123","role":"CANDIDATE"}'

# 2. Login as admin, approve the recruiter
curl -X POST localhost:8080/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@jobportal.com","password":"Admin@123"}'
curl localhost:8080/api/admin/recruiters/pending -H "Authorization: Bearer <ADMIN_TOKEN>"
curl -X PUT localhost:8080/api/admin/recruiters/2/approve -H "Authorization: Bearer <ADMIN_TOKEN>"

# 3. Recruiter posts a job (login again after approval, or reuse the token)
curl -X POST localhost:8080/api/jobs -H "Authorization: Bearer <RECRUITER_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Java Developer","description":"Build APIs","company":"Acme","location":"Bengaluru","salary":600000,"skills":"Java,Spring Boot,MySQL"}'

# 4. Anyone can search
curl "localhost:8080/api/jobs?keyword=java&location=bengaluru&page=0&size=5"

# 5. Candidate applies with a PDF resume
curl -X POST localhost:8080/api/jobs/1/apply -H "Authorization: Bearer <CANDIDATE_TOKEN>" \
  -F "resume=@/path/to/resume.pdf;type=application/pdf"

# 6. Recruiter reviews applicants and changes status (candidate gets an email)
curl localhost:8080/api/recruiter/jobs/1/applications -H "Authorization: Bearer <RECRUITER_TOKEN>"
curl -X PATCH localhost:8080/api/applications/1/status -H "Authorization: Bearer <RECRUITER_TOKEN>" \
  -H "Content-Type: application/json" -d '{"status":"SHORTLISTED"}'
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

## Enable real emails
Uncomment the `spring.mail.*` lines in `application.properties` (Gmail needs an App Password).
Without them, the email is just logged to the console.

## Design notes (good interview talking points)
- Duplicate applications: checked in the service **and** enforced by a unique constraint on (job_id, candidate_id) to handle simultaneous requests.
- Recruiter ownership is verified on every update/status change, so one recruiter cannot touch another's jobs.
- Uploaded files are saved under a random UUID name, never the user's file name (prevents path traversal).
- Jobs are soft-deleted so application history is never lost.
- Passwords are BCrypt-hashed; the JWT secret and DB credentials can be overridden by environment variables.

## Run tests
`mvn test`
