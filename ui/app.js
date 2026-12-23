/**
 * JobPortal Frontend (Vanilla JS)
 *
 * Designed to be easy to read alongside your Spring Boot controllers:
 *  - AuthController        -> /api/auth/*
 *  - JobController         -> /api/jobs/*, /api/recruiter/jobs
 *  - ApplicationController -> /api/jobs/{id}/apply, /api/applications/*
 *  - AdminController       -> /api/admin/*
 */

const STORAGE_KEY = 'jobportal_auth';

const state = {
  auth: loadAuth(), // { token, role, name, approved } | null
  page: 0,
  size: 6,
  totalPages: 1,
  selectedJobId: null,
  activeApplicantsJobId: null,
  logs: [],
};

// ============================================================================
// 1. Core API Helper (attaches JWT + logs every call to the API Inspector)
// ============================================================================
async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.auth?.token) {
    headers['Authorization'] = `Bearer ${state.auth.token}`;
  }

  const isFormData = options.body instanceof FormData;
  if (options.body && !isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';

  // Handle binary PDF download separately
  if (contentType.includes('application/pdf')) {
    logApiCall(options.method || 'GET', url, response.status, '[PDF binary stream]');
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.blob();
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  logApiCall(options.method || 'GET', url, response.status, data);

  if (!response.ok) {
    // Matches GlobalExceptionHandler's { status, error, message } format
    let msg = `Error ${response.status}`;
    if (data && typeof data === 'object') {
      if (typeof data.message === 'string') {
        msg = data.message;
      } else if (data.message && typeof data.message === 'object') {
        // Bean validation field map: { field: "message" }
        msg = Object.entries(data.message)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
      } else if (data.error) {
        msg = data.error;
      }
    }
    throw new Error(msg);
  }

  return data;
}

function logApiCall(method, url, status, payload) {
  state.logs.unshift({
    time: new Date().toLocaleTimeString(),
    method,
    url,
    status,
    payload,
  });
  if (state.logs.length > 40) state.logs.pop();
  renderLogs();
}

// ============================================================================
// 2. Auth State & Navigation
// ============================================================================
function loadAuth() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveAuth(auth) {
  state.auth = auth;
  if (auth) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
  updateAuthUI();
}

function updateAuthUI() {
  const role = state.auth?.role;
  const badge = document.getElementById('user-badge');
  const openAuthBtn = document.getElementById('open-auth-btn');
  const logoutBtn = document.getElementById('logout-btn');

  // Show/hide role-specific navigation tabs
  document.getElementById('tab-applications').classList.toggle('hidden', role !== 'CANDIDATE');
  document.getElementById('tab-recruiter').classList.toggle('hidden', role !== 'RECRUITER');
  document.getElementById('tab-admin').classList.toggle('hidden', role !== 'ADMIN');

  if (state.auth) {
    const approvalNote =
      role === 'RECRUITER' && !state.auth.approved ? ' (Pending Approval)' : '';
    badge.textContent = `${state.auth.name} · ${role}${approvalNote}`;
    badge.classList.remove('hidden');
    openAuthBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
    openAuthBtn.classList.remove('hidden');
    logoutBtn.classList.add('hidden');
    switchTab('jobs');
  }

  // Recruiter approval warning banner
  document
    .getElementById('recruiter-approval-alert')
    .classList.toggle('hidden', !(role === 'RECRUITER' && !state.auth.approved));
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.view').forEach((view) => {
    view.classList.toggle('hidden', view.id !== `view-${tabName}`);
  });

  if (tabName === 'jobs') loadJobs();
  if (tabName === 'applications') loadMyApplications();
  if (tabName === 'recruiter') loadRecruiterJobs();
  if (tabName === 'admin') loadAdminDashboard();
}

// ============================================================================
// 3. Public Jobs: Search, Pagination, Details & Apply
// ============================================================================
async function loadJobs() {
  const params = new URLSearchParams({
    page: String(state.page),
    size: String(state.size),
    sort: document.getElementById('search-sort').value,
  });

  const keyword = document.getElementById('search-keyword').value.trim();
  const location = document.getElementById('search-location').value.trim();
  const minSalary = document.getElementById('search-salary').value.trim();

  if (keyword) params.set('keyword', keyword);
  if (location) params.set('location', location);
  if (minSalary) params.set('minSalary', minSalary);

  const list = document.getElementById('jobs-list');
  list.innerHTML = '<div class="muted">Loading jobs...</div>';

  try {
    const pageData = await apiFetch(`/api/jobs?${params.toString()}`);
    state.totalPages = Math.max(pageData.totalPages || 1, 1);

    document.getElementById('jobs-total').textContent = `(${pageData.totalElements} found)`;
    document.getElementById('page-info').textContent = `Page ${(pageData.number || 0) + 1} of ${state.totalPages}`;
    document.getElementById('prev-page-btn').disabled = state.page <= 0;
    document.getElementById('next-page-btn').disabled = state.page >= state.totalPages - 1;

    if (!pageData.content || pageData.content.length === 0) {
      list.innerHTML = '<div class="card muted">No matching jobs found. Try clearing filters or posting a job as a Recruiter.</div>';
      return;
    }

    const isAdmin = state.auth?.role === 'ADMIN';
    list.innerHTML = pageData.content
      .map(
        (job) => `
      <article class="card job-card">
        <div>
          <h3>${escapeHtml(job.title)}</h3>
          <div class="job-meta">${escapeHtml(job.company)} · ${escapeHtml(job.location)}</div>
          ${job.salary != null ? `<div class="job-salary">₹${Number(job.salary).toLocaleString()} / yr</div>` : ''}
        </div>
        <div class="skills-row">${renderSkills(job.skills)}</div>
        <div class="job-card-footer">
          <span class="muted small">By ${escapeHtml(job.postedBy || 'Recruiter')}</span>
          <div style="display:flex; gap:0.4rem;">
            ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="adminRemoveJob(${job.id})">Remove</button>` : ''}
            <button class="btn btn-primary btn-sm" onclick="openJobModal(${job.id})">View &amp; Apply</button>
          </div>
        </div>
      </article>
    `
      )
      .join('');
  } catch (err) {
    list.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
  }
}

async function openJobModal(jobId) {
  try {
    const job = await apiFetch(`/api/jobs/${jobId}`);
    state.selectedJobId = job.id;

    document.getElementById('modal-job-title').textContent = job.title;
    document.getElementById('modal-job-meta').textContent =
      `${job.company} · ${job.location}` +
      (job.salary != null ? ` · ₹${Number(job.salary).toLocaleString()}/yr` : '');
    document.getElementById('modal-job-skills').innerHTML = renderSkills(job.skills);
    document.getElementById('modal-job-description').textContent = job.description;
    document.getElementById('modal-job-poster').textContent = job.postedBy || 'Recruiter';

    const isCandidate = state.auth?.role === 'CANDIDATE';
    document.getElementById('apply-section').classList.toggle('hidden', !isCandidate);
    document.getElementById('apply-guest-hint').classList.toggle('hidden', isCandidate);
    document.getElementById('resume-file').value = '';

    openModal('job-modal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleApplySubmit(e) {
  e.preventDefault();
  const fileInput = document.getElementById('resume-file');
  const file = fileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('resume', file);

  try {
    await apiFetch(`/api/jobs/${state.selectedJobId}/apply`, {
      method: 'POST',
      body: formData,
    });
    closeModal('job-modal');
    showToast('Application submitted!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ============================================================================
// 4. Candidate: My Applications
// ============================================================================
async function loadMyApplications() {
  const container = document.getElementById('my-applications-list');
  container.innerHTML = '<div class="muted">Loading your applications...</div>';

  try {
    const apps = await apiFetch('/api/applications/my');
    if (!apps.length) {
      container.innerHTML = '<div class="card muted">You have not applied to any jobs yet.</div>';
      return;
    }

    container.innerHTML = apps
      .map(
        (app) => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <strong>${escapeHtml(app.jobTitle)}</strong>
          <div class="muted small">${escapeHtml(app.company)} · Applied ${formatDate(app.appliedAt)}</div>
        </div>
        <span class="status-badge status-${app.status}">${app.status}</span>
      </div>
    `
      )
      .join('');
  } catch (err) {
    container.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
  }
}

// ============================================================================
// 5. Recruiter: Post/Edit/Delete Jobs & Manage Applicants
// ============================================================================
async function loadRecruiterJobs() {
  const container = document.getElementById('recruiter-jobs-list');
  container.innerHTML = '<div class="muted">Loading your jobs...</div>';

  try {
    const jobs = await apiFetch('/api/recruiter/jobs');
    if (!jobs.length) {
      container.innerHTML = '<div class="card muted">No jobs posted yet. Use the form on the left to post one!</div>';
      return;
    }

    container.innerHTML = jobs
      .map(
        (job) => `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:start; gap:0.5rem;">
          <div>
            <strong>${escapeHtml(job.title)}</strong>
            <div class="muted small">${escapeHtml(job.company)} · ${escapeHtml(job.location)}</div>
          </div>
          <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" onclick="viewApplicants(${job.id}, '${escapeAttr(job.title)}')">Applicants</button>
            <button class="btn btn-outline btn-sm" onclick='startEditJob(${JSON.stringify(job)})'>Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteRecruiterJob(${job.id})">Delete</button>
          </div>
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    container.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
  }
}

async function handleJobFormSubmit(e) {
  e.preventDefault();
  const editId = document.getElementById('edit-job-id').value;
  const salaryRaw = document.getElementById('job-salary').value;

  const payload = {
    title: document.getElementById('job-title').value.trim(),
    company: document.getElementById('job-company').value.trim(),
    location: document.getElementById('job-location').value.trim(),
    salary: salaryRaw === '' ? 0 : Number(salaryRaw),
    skills: document.getElementById('job-skills').value.trim(),
    description: document.getElementById('job-description').value.trim(),
  };

  try {
    if (editId) {
      await apiFetch(`/api/jobs/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Job updated!', 'success');
      resetJobForm();
    } else {
      await apiFetch('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Job posted!', 'success');
      document.getElementById('job-form').reset();
    }
    loadRecruiterJobs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function startEditJob(job) {
  document.getElementById('edit-job-id').value = job.id;
  document.getElementById('job-title').value = job.title || '';
  document.getElementById('job-company').value = job.company || '';
  document.getElementById('job-location').value = job.location || '';
  document.getElementById('job-salary').value = job.salary ?? '';
  document.getElementById('job-skills').value = job.skills || '';
  document.getElementById('job-description').value = job.description || '';

  document.getElementById('job-form-title').textContent = `Edit Job #${job.id}`;
  document.getElementById('job-form-endpoint').textContent = `PUT /api/jobs/${job.id}`;
  document.getElementById('job-submit-btn').textContent = 'Save Changes';
  document.getElementById('cancel-edit-btn').classList.remove('hidden');
}

function resetJobForm() {
  document.getElementById('job-form').reset();
  document.getElementById('edit-job-id').value = '';
  document.getElementById('job-form-title').textContent = 'Post a New Job';
  document.getElementById('job-form-endpoint').textContent = 'POST /api/jobs';
  document.getElementById('job-submit-btn').textContent = 'Post Job';
  document.getElementById('cancel-edit-btn').classList.add('hidden');
}

async function deleteRecruiterJob(jobId) {
  if (!confirm('Delete this job? (Soft-deleted in database)')) return;
  try {
    await apiFetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
    showToast('Job deleted', 'success');
    loadRecruiterJobs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function viewApplicants(jobId, jobTitle) {
  state.activeApplicantsJobId = jobId;
  const panel = document.getElementById('applicants-panel');
  const list = document.getElementById('applicants-list');
  document.getElementById('applicants-job-title').textContent = jobTitle;
  document.getElementById('applicants-endpoint').textContent = `GET /api/recruiter/jobs/${jobId}/applications`;
  panel.classList.remove('hidden');
  list.innerHTML = '<div class="muted">Loading applicants...</div>';

  try {
    const apps = await apiFetch(`/api/recruiter/jobs/${jobId}/applications`);
    if (!apps.length) {
      list.innerHTML = '<div class="muted">No candidates have applied to this job yet.</div>';
      return;
    }

    const statuses = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED'];
    list.innerHTML = apps
      .map(
        (app) => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <strong>${escapeHtml(app.candidateName)}</strong>
          <div class="muted small">${escapeHtml(app.candidateEmail)} · Applied ${formatDate(app.appliedAt)}</div>
        </div>
        <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="downloadResume(${app.id})">Download PDF</button>
          <select onchange="updateApplicationStatus(${app.id}, this.value)">
            ${statuses
              .map(
                (s) =>
                  `<option value="${s}" ${s === app.status ? 'selected' : ''}>${s}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    list.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
  }
}

async function updateApplicationStatus(applicationId, status) {
  try {
    await apiFetch(`/api/applications/${applicationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(`Status updated to ${status} (email triggered)`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function downloadResume(applicationId) {
  try {
    const blob = await apiFetch(`/api/applications/${applicationId}/resume`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume-${applicationId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ============================================================================
// 6. Admin Console
// ============================================================================
async function loadAdminDashboard() {
  const statsGrid = document.getElementById('admin-stats-grid');
  const pendingList = document.getElementById('pending-recruiters-list');
  statsGrid.innerHTML = '<div class="muted">Loading stats...</div>';
  pendingList.innerHTML = '<div class="muted">Loading pending recruiters...</div>';

  try {
    const [stats, pending] = await Promise.all([
      apiFetch('/api/admin/stats'),
      apiFetch('/api/admin/recruiters/pending'),
    ]);

    const labels = [
      ['totalUsers', 'Total Users'],
      ['candidates', 'Candidates'],
      ['recruiters', 'Recruiters'],
      ['activeJobs', 'Active Jobs'],
      ['totalApplications', 'Applications'],
    ];

    statsGrid.innerHTML = labels
      .map(
        ([key, label]) => `
      <div class="stat-card">
        <div class="stat-value">${stats[key] ?? 0}</div>
        <div class="stat-label">${label}</div>
      </div>
    `
      )
      .join('');

    if (!pending.length) {
      pendingList.innerHTML = '<div class="muted">No recruiters waiting for approval.</div>';
      return;
    }

    pendingList.innerHTML = pending
      .map(
        (r) => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem;">
        <div>
          <strong>${escapeHtml(r.name)}</strong>
          <div class="muted small">${escapeHtml(r.email)} · ID #${r.id}</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="approveRecruiter(${r.id})">Approve</button>
      </div>
    `
      )
      .join('');
  } catch (err) {
    pendingList.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
  }
}

async function approveRecruiter(id) {
  try {
    await apiFetch(`/api/admin/recruiters/${id}/approve`, { method: 'PUT' });
    showToast('Recruiter approved!', 'success');
    loadAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminRemoveJob(id) {
  if (!confirm(`Remove job #${id} as Admin?`)) return;
  try {
    await apiFetch(`/api/admin/jobs/${id}`, { method: 'DELETE' });
    showToast('Job removed by admin', 'success');
    loadJobs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ============================================================================
// 7. Auth Modal Handlers
// ============================================================================
function setAuthMode(mode) {
  document.querySelectorAll('.auth-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.authMode === mode);
  });
  document.getElementById('login-form').classList.toggle('hidden', mode !== 'login');
  document.getElementById('register-form').classList.toggle('hidden', mode !== 'register');
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const auth = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    saveAuth(auth);
    closeModal('auth-modal');
    showToast(`Welcome back, ${auth.name}!`, 'success');
    if (auth.role === 'RECRUITER') switchTab('recruiter');
    else if (auth.role === 'ADMIN') switchTab('admin');
    else loadJobs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('reg-name').value.trim(),
    email: document.getElementById('reg-email').value.trim(),
    password: document.getElementById('reg-password').value,
    role: document.getElementById('reg-role').value,
  };

  try {
    const auth = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    saveAuth(auth);
    closeModal('auth-modal');
    showToast(`Account created (${auth.role})!`, 'success');
    if (auth.role === 'RECRUITER') switchTab('recruiter');
    else loadJobs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ============================================================================
// 8. Utilities, Modals, Toast, API Inspector
// ============================================================================
function renderSkills(skills) {
  if (!skills) return '';
  return skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<span class="skill-chip">${escapeHtml(s)}</span>`)
    .join('');
}

function renderLogs() {
  document.getElementById('log-count').textContent = String(state.logs.length);
  const container = document.getElementById('inspector-logs');
  if (!state.logs.length) {
    container.innerHTML =
      '<div class="muted small" style="padding:1rem;">No API calls yet.</div>';
    return;
  }

  container.innerHTML = state.logs
    .map((entry) => {
      const ok = entry.status >= 200 && entry.status < 300;
      const bodyStr =
        typeof entry.payload === 'string'
          ? entry.payload
          : JSON.stringify(entry.payload, null, 2);
      return `
        <div class="log-entry">
          <div class="log-entry-top">
            <span>${escapeHtml(entry.method)} ${escapeHtml(entry.url)}</span>
            <span class="${ok ? 'log-ok' : 'log-err'}">${entry.status} · ${entry.time}</span>
          </div>
          ${bodyStr ? `<pre class="log-body">${escapeHtml(bodyStr)}</pre>` : ''}
        </div>
      `;
    })
    .join('');
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

let toastTimer;
function showToast(message, type = '') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3500);
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/\\/g, '\\\\');
}

// ============================================================================
// 9. Wire Up Event Listeners
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();
  loadJobs();

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Search & pagination
  document.getElementById('search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.page = 0;
    loadJobs();
  });
  document.getElementById('reset-search-btn').addEventListener('click', () => {
    document.getElementById('search-form').reset();
    state.page = 0;
    loadJobs();
  });
  document.getElementById('prev-page-btn').addEventListener('click', () => {
    if (state.page > 0) {
      state.page -= 1;
      loadJobs();
    }
  });
  document.getElementById('next-page-btn').addEventListener('click', () => {
    if (state.page < state.totalPages - 1) {
      state.page += 1;
      loadJobs();
    }
  });

  // Auth
  document.getElementById('open-auth-btn').addEventListener('click', () => openModal('auth-modal'));
  document.getElementById('logout-btn').addEventListener('click', () => {
    saveAuth(null);
    showToast('Logged out');
  });
  document.querySelectorAll('.auth-tab').forEach((t) => {
    t.addEventListener('click', () => setAuthMode(t.dataset.authMode));
  });
  document.getElementById('fill-admin-btn').addEventListener('click', () => {
    document.getElementById('login-email').value = 'admin@jobportal.com';
    document.getElementById('login-password').value = 'Admin@123';
  });
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('register-form').addEventListener('submit', handleRegister);

  // Forms & refresh buttons
  document.getElementById('apply-form').addEventListener('submit', handleApplySubmit);
  document.getElementById('job-form').addEventListener('submit', handleJobFormSubmit);
  document.getElementById('cancel-edit-btn').addEventListener('click', resetJobForm);
  document.getElementById('refresh-my-apps-btn').addEventListener('click', loadMyApplications);
  document.getElementById('refresh-recruiter-jobs-btn').addEventListener('click', loadRecruiterJobs);
  document.getElementById('refresh-admin-btn').addEventListener('click', loadAdminDashboard);
  document.getElementById('close-applicants-btn').addEventListener('click', () => {
    document.getElementById('applicants-panel').classList.add('hidden');
  });

  // Modal close buttons / backdrops
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.close));
  });

  // Guide banner & API Inspector
  document.getElementById('dismiss-guide-btn').addEventListener('click', () => {
    document.getElementById('guide-banner').classList.add('hidden');
  });
  document.getElementById('toggle-inspector-btn').addEventListener('click', () => {
    document.getElementById('api-inspector').classList.toggle('hidden');
  });
  document.getElementById('close-inspector-btn').addEventListener('click', () => {
    document.getElementById('api-inspector').classList.add('hidden');
  });
  document.getElementById('clear-logs-btn').addEventListener('click', () => {
    state.logs = [];
    renderLogs();
  });
});
