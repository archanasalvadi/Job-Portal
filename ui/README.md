# JobPortal UI

A lightweight, zero-dependency HTML/CSS/JS frontend for the JobPortal Spring Boot REST API — built **without modifying any Java backend code**.

## Why `server.js`?
Your Spring Boot `SecurityConfig` does not enable CORS. `ui/server.js` serves the UI on `http://localhost:3000` and proxies `/api/*` requests to `http://localhost:8080/api/*` so the browser sees everything on the same origin.

## How to Run

1. **Start the Spring Boot backend** (in terminal 1):
   ```bash
   mvn spring-boot:run
   ```
   *(Make sure MySQL is running first, e.g. `docker compose up -d`)*

2. **Start the UI server** (in terminal 2):
   ```bash
   node ui/server.js
   ```

3. **Open in your browser**:
   http://localhost:3000

## Files
- `ui/server.js` — Node static server + `/api` proxy (no `npm install` needed)
- `ui/index.html` — Page layout for Public Jobs, Candidate, Recruiter, Admin, and the Live API Log
- `ui/styles.css` — Clean styling
- `ui/app.js` — Plain JavaScript calling your REST endpoints (`apiFetch()`)
