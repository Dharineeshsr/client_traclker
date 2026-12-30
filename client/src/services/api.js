const API_BASE = '/api';
const TOKEN_KEY = 'client_tracker_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

const nativeFetch = window.fetch.bind(window);
export function authFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return nativeFetch(url, { ...options, headers });
}
const fetch = authFetch;

export async function loginWithPassword(identifier, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Invalid credentials');
  }
  return data;
}

export async function fetchAllData() {
  const res = await fetch(`${API_BASE}/all`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Failed to load data: ${res.statusText}`);
  }
  return await res.json();
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return await res.json();
}

export async function saveReport(report, faculty) {
  const res = await fetch(`${API_BASE}/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ report, faculty })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save report');
  }
  return await res.json();
}

export async function deleteReport(id) {
  const res = await fetch(`${API_BASE}/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete submission');
  }
  return await res.json();
}

export async function bulkDeleteReports(ids) {
  const res = await fetch(`${API_BASE}/reports/bulk-delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete submissions');
  }
  return await res.json();
}

export async function saveUser(user) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(user)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save user');
  }
  return await res.json();
}

export async function bulkSaveUsers(users) {
  const res = await fetch(`${API_BASE}/users/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ users })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to import users');
  }
  return await res.json();
}

export async function deleteUser(id) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete user');
  }
  return await res.json();
}

export async function fetchClients() {
  const res = await fetch(`${API_BASE}/clients`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to fetch clients');
  }
  return await res.json();
}

export async function addClient(name, spoc = null) {
  const res = await fetch(`${API_BASE}/clients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, spoc })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add client');
  }
  return await res.json();
}

export async function updateClient(name, payload) {
  const res = await fetch(`${API_BASE}/clients/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update client');
  }
  return await res.json();
}

export async function deleteClient(name) {
  const res = await fetch(`${API_BASE}/clients/${encodeURIComponent(name)}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete client');
  }
  return await res.json();
}

export async function saveTrainingRow(trainingRow) {
  const res = await fetch(`${API_BASE}/training`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trainingRow })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save training');
  }
  return await res.json();
}

export async function bulkSaveTrainingRows(rows) {
  const res = await fetch(`${API_BASE}/training/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk save training');
  }
  return await res.json();
}

export async function deleteTrainingRow(id) {
  const res = await fetch(`${API_BASE}/training/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete training');
  }
  return await res.json();
}

export async function bulkDeleteTrainingRows(ids) {
  const res = await fetch(`${API_BASE}/training/bulk-delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk delete training');
  }
  return await res.json();
}

export async function getTrainingSchedule() {
  const res = await fetch(`${API_BASE}/training-schedule`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to fetch training schedule');
  }
  return await res.json();
}

export async function saveTrainingSchedule(payload) {
  const res = await fetch(`${API_BASE}/training-schedule`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save training schedule');
  }
  return await res.json();
}

export async function saveVisitNote(payload) {
  const res = await fetch(`${API_BASE}/visit-notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save visit note');
  }
  return await res.json();
}

export async function fetchVisitDriveItems(parentId = null) {
  const qs = parentId !== null ? `?parentId=${encodeURIComponent(parentId)}` : '';
  const res = await fetch(`${API_BASE}/visit-drive${qs}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to load drive items');
  }
  return await res.json();
}

export async function fetchVisitDriveItem(id) {
  const res = await fetch(`${API_BASE}/visit-drive/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to load drive item');
  }
  return await res.json();
}

export async function saveVisitDriveItem(payload) {
  const res = await fetch(`${API_BASE}/visit-drive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save drive item');
  }
  return await res.json();
}

export async function updateVisitDriveItem(id, payload) {
  const res = await fetch(`${API_BASE}/visit-drive/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update drive item');
  }
  return await res.json();
}

export async function deleteVisitDriveItem(id) {
  const res = await fetch(`${API_BASE}/visit-drive/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete drive item');
  }
  return await res.json();
}

export async function bulkCreateVisitDriveFolders(payload) {
  const res = await fetch(`${API_BASE}/visit-drive/bulk-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to create college folders');
  }
  return await res.json();
}

export async function saveVisitRow(visitRow) {
  const res = await fetch(`${API_BASE}/visits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visitRow })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save college visit');
  }
  return await res.json();
}

export async function bulkSaveVisitRows(rows) {
  const res = await fetch(`${API_BASE}/visits/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk save college visits');
  }
  return await res.json();
}

export async function deleteVisitRow(id) {
  const res = await fetch(`${API_BASE}/visits/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete college visit');
  }
  return await res.json();
}

export async function bulkDeleteVisitRows(ids) {
  const res = await fetch(`${API_BASE}/visits/bulk-delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk delete college visits');
  }
  return await res.json();
}

export async function saveGrievanceResolution(payload) {
  const res = await fetch(`${API_BASE}/grievances/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save grievance resolution');
  }
  return await res.json();
}

export async function deleteGrievance(payload) {
  const res = await fetch(`${API_BASE}/grievances`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete grievance');
  }
  return await res.json();
}

export async function bulkDeleteGrievances(items) {
  const res = await fetch(`${API_BASE}/grievances/bulk-delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete grievances');
  }
  return await res.json();
}

export async function triggerSheetSync(payload) {
  const res = await fetch(`${API_BASE}/sync/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

export async function addTrainingProgram(name, syllabusName = null, syllabusUrl = null) {
  const res = await fetch(`${API_BASE}/training-programs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, syllabusName, syllabusUrl })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add training program');
  }
  return await res.json();
}

export async function updateTrainingProgram(id, name, syllabusName = undefined, syllabusUrl = undefined) {
  const res = await fetch(`${API_BASE}/training-programs/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, syllabusName, syllabusUrl })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update training program');
  }
  return await res.json();
}

export async function deleteTrainingProgram(id) {
  const res = await fetch(`${API_BASE}/training-programs/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete training program');
  }
  return await res.json();
}

export async function addCollegeTraining(collegeName, trainingName) {
  const res = await fetch(`${API_BASE}/college-trainings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collegeName, trainingName })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add college training mapping');
  }
  return await res.json();
}

export async function bulkAddCollegeTrainings(collegeName, trainingNames) {
  const res = await fetch(`${API_BASE}/college-trainings/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collegeName, trainingNames })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk map college trainings');
  }
  return await res.json();
}

export async function syncCollegeTrainings(collegeName, trainingNames) {
  const res = await fetch(`${API_BASE}/college-trainings/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collegeName, trainingNames })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save mapped trainings');
  }
  return await res.json();
}

export async function updateCollegeTraining(id, collegeName, trainingName) {
  const res = await fetch(`${API_BASE}/college-trainings/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collegeName, trainingName })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update college training mapping');
  }
  return await res.json();
}

export async function deleteCollegeTraining(id) {
  const res = await fetch(`${API_BASE}/college-trainings/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete college training mapping');
  }
  return await res.json();
}

export async function addTrainer(name, expertise) {
  const res = await fetch(`${API_BASE}/trainers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, expertise })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add trainer');
  }
  return await res.json();
}

export async function updateTrainer(id, name, expertise) {
  const res = await fetch(`${API_BASE}/trainers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, expertise })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update trainer');
  }
  return await res.json();
}

export async function deleteTrainer(id) {
  const res = await fetch(`${API_BASE}/trainers/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete trainer');
  }
  return await res.json();
}

// Students Directory API
export async function addStudent(student) {
  const res = await fetch(`${API_BASE}/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(student)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add student');
  }
  return await res.json();
}

export async function bulkAddStudents(students) {
  const res = await fetch(`${API_BASE}/students/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ students })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to bulk import students');
  }
  return await res.json();
}

export async function updateStudent(id, student) {
  const res = await fetch(`${API_BASE}/students/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(student)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update student');
  }
  return await res.json();
}

export async function deleteStudent(id) {
  const res = await fetch(`${API_BASE}/students/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete student');
  }
  return await res.json();
}

export async function bulkDeleteStudents(ids) {
  const res = await fetch(`${API_BASE}/students/bulk-delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete students');
  }
  return await res.json();
}

export async function promoteStudents(payload) {
  const res = await fetch(`${API_BASE}/students/promote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to upgrade students');
  }
  return data;
}

export async function toggleStudentsStatus(payload) {
  const res = await fetch(`${API_BASE}/students/toggle-status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to update student status');
  }
  return data;
}

export async function addBatch(name) {
  const res = await fetch(`${API_BASE}/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to create batch');
  }
  return data;
}

export async function deleteBatch(id) {
  const res = await fetch(`${API_BASE}/batches/${id}`, { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to delete batch');
  }
  return data;
}

export async function saveRolePermissions(role, pages) {
  const res = await fetch(`${API_BASE}/role-permissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, pages })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update role permissions');
  }
  return await res.json();
}

export async function fetchNotifications() {
  const res = await fetch(`${API_BASE}/notifications`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to load notifications');
  }
  return await res.json();
}

export async function markNotificationsRead(payload) {
  const res = await fetch(`${API_BASE}/notifications/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to mark notifications read');
  }
  return await res.json();
}

export async function saveNavigatorTables(tables, updatedBy = '') {
  const res = await fetch(`${API_BASE}/navigator-tables/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tables, updatedBy })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save navigator tables');
  }
  return await res.json();
}

export async function getGoogleAuthConfig() {
  const res = await fetch(`${API_BASE}/auth/google-config`);
  if (!res.ok) {
    return { ok: false, clientId: '' };
  }
  return await res.json();
}

export async function verifyGoogleLogin(credential) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Google Sign-In failed');
  }
  return data;
}

export async function fetchCalendarEvents() {
  const res = await fetch(`${API_BASE}/calendar-events`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to load calendar events');
  }
  return data.events || [];
}

export async function fetchCalendarTodaySummary(date) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  const res = await fetch(`${API_BASE}/calendar-today-summary${qs}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to load today summary');
  }
  return data;
}

export async function saveCalendarEvent(eventData) {
  const res = await fetch(`${API_BASE}/calendar-events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(eventData)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to save calendar event');
  }
  return data.event;
}

export async function deleteCalendarEvent(id) {
  const res = await fetch(`${API_BASE}/calendar-events/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to delete calendar event');
  }
  return data;
}

export async function clearAllCalendarEvents() {
  const res = await fetch(`${API_BASE}/calendar-events/clear-all`, {
    method: 'DELETE'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to clear all calendar events');
  }
  return data;
}

export async function fetchCallLogs() {
  const res = await fetch(`${API_BASE}/call-logs`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to load call logs');
  }
  return data.logs || [];
}

export async function saveCallLog(logData) {
  const res = await fetch(`${API_BASE}/call-logs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(logData)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to save call log');
  }
  return data.log;
}

export async function deleteCallLog(id) {
  const res = await fetch(`${API_BASE}/call-logs/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to delete call log');
  }
  return data;
}

export async function bulkDeleteCallLogs(ids) {
  const res = await fetch(`${API_BASE}/call-logs/bulk-delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to delete call logs');
  }
  return data;
}


