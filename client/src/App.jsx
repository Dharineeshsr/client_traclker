import React, { useState, useEffect, useRef } from 'react';
import * as api from './services/api';
import { CompletionDashboard } from './components/CompletionDashboard';
import { TrainingDashboard } from './components/TrainingDashboard';
import { MasterFilter } from './components/MasterFilter';
import { DailyChecklist } from './components/DailyChecklist';
import { ManageUsers } from './components/ManageUsers';
import { ManageClients } from './components/ManageClients';
import { ManageFaculties } from './components/ManageFaculties';
import { TrainingTable } from './components/TrainingTable';
import { CollegeVisits } from './components/CollegeVisits';
import { AddressingGrievance } from './components/AddressingGrievance';
import { EasyNavigator } from './components/EasyNavigator';
import { Calendar as CalendarPage } from './components/Calendar';
import { NotificationBell } from './components/NotificationBell';
import UserAvatar from './components/UserAvatar';
import Rewards from './components/Rewards';
import {
  LayoutDashboard,
  Menu,
  X,
  Building2,
  ClipboardList,
  Users,
  GraduationCap,
  MapPin,
  Compass,
  Calendar as CalendarIcon,
  Award,
  FileSpreadsheet,
  Edit,
  FileText,
  History,
  AlertCircle,
  Pencil,
  Trash2,
  RefreshCw,
  LogOut,
  Sparkles,
  Filter,
  CheckCircle2,
  User,
  Activity,
  ArrowRight
} from 'lucide-react';
import './styles.css';

const ACTIVITY_YEARS = [
  { key: 'y1', label: '1st Year' },
  { key: 'y2', label: '2nd Year' },
  { key: 'y3', label: '3rd Year' },
  { key: 'y4', label: '4th Year' }
];

function todayISO() {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
}

function formatTimestamp(isoStr) {
  if (!isoStr) return '';
  let normalized = String(isoStr).trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(normalized)) {
    normalized = normalized.replace(' ', 'T') + 'Z';
  }
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

const DEFAULT_CLIENTS = ['NPR', 'AVS', 'SINCET', 'IFET', 'IG', 'ARJUN'];
const SEED_USERS = [
  {
    id: 'u-admin',
    role: 'admin',
    name: 'System Admin',
    username: 'admin',
    password: 'admin123',
    department: 'Administration',
    clients: []
  },
  {
    id: 'u-fac-1',
    role: 'faculty',
    name: 'Dr. Priya Sharma',
    username: 'priya',
    password: 'pass123',
    department: 'Computer Science',
    clients: [...DEFAULT_CLIENTS]
  },
  {
    id: 'u-fac-2',
    role: 'faculty',
    name: 'Prof. Arjun Nair',
    username: 'arjun',
    password: 'pass123',
    department: 'Management Studies',
    clients: [...DEFAULT_CLIENTS]
  }
];

const SHOW_TRAINING_DETAILS = false;

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('client_tracker_session');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [portalData, setPortalData] = useState({
    users: SEED_USERS,
    customClients: DEFAULT_CLIENTS,
    trainingPrograms: [],
    collegeTrainings: [],
    reports: [],
    trainingDetails: [],
    trainingSchedule: null,
    trainingSchedules: [],
    collegeVisits: [],
    grievanceResolutions: [],
    visitDriveItems: [],
    notifications: [],
    navigatorTables: [],
    studentPromotions: [],
    studentBatches: []
  });
  const [calendarEvents, setCalendarEvents] = useState([]);

  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 860 : true));
  const [activePanel, setActivePanel] = useState(() => {
    try {
      const saved = localStorage.getItem('client_tracker_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        const roleLower = (parsed.role || '').toLowerCase();
        if (roleLower === 'ao') return 'mark-attendance';
        if (roleLower === 'trainer') return 'dashboard';
      }
    } catch (e) { }
    return 'dashboard';
  });
  const [selectedClientConclusion, setSelectedClientConclusion] = useState(null);
  const [dashboardTab, setDashboardTab] = useState(() => {
    try {
      const saved = localStorage.getItem('client_tracker_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        const roleLower = (parsed.role || '').toLowerCase();
        if (roleLower === 'trainer') return 'training';
      }
    } catch (e) { }
    return 'acg';
  });
  const [acgSubTab, setAcgSubTab] = useState('log'); // 'log' | 'submissions' | 'myreports'
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [dbMode, setDbMode] = useState('Local MySQL Workbench');
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [toast, setToast] = useState('');

  // Submissions filters for Admin
  const [filterFaculty, setFilterFaculty] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [adminFilterDate, setAdminFilterDate] = useState('');

  // Edit Submission Modal State
  const [editingReport, setEditingReport] = useState(null);
  const [editClientsDraft, setEditClientsDraft] = useState([]);
  const [editDateDraft, setEditDateDraft] = useState('');
  const [editError, setEditError] = useState('');
  const [googleClientId, setGoogleClientId] = useState(() => (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim());
  const [googleBtnReady, setGoogleBtnReady] = useState(false);
  const googleCallbackRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = async () => {
    try {
      const data = await api.fetchAllData();
      if (data.ok) {
        setPortalData(data);
        setHasLoadedData(true);
      }
      api.fetchCalendarEvents().then((evs) => {
        if (Array.isArray(evs)) setCalendarEvents(evs);
      }).catch(() => { });
      const health = await api.checkHealth();
      if (health.ok) {
        setDbMode(health.mode || 'Local MySQL Workbench');
      }
    } catch (err) {
      console.warn('API sync warning:', err.message);
    }
  };

  useEffect(() => {
    if (!isValidGoogleClientId(googleClientId)) {
      api.getGoogleAuthConfig()
        .then((gCfg) => {
          if (gCfg && gCfg.ok && gCfg.clientId) {
            setGoogleClientId(gCfg.clientId.trim());
          }
        })
        .catch(() => { });
    }
    loadData();
    const saved = localStorage.getItem('client_tracker_session');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCurrentUser(parsed);
        const roleLower = (parsed.role || '').toLowerCase();
        if (roleLower === 'ao') {
          setActivePanel('mark-attendance');
        } else if (roleLower === 'trainer') {
          setActivePanel('dashboard');
          setDashboardTab('training');
        }
      } catch (e) { }
    }
  }, []);

  // Poll notifications periodically while logged in
  useEffect(() => {
    if (!currentUser) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await api.fetchNotifications();
        if (res.ok && Array.isArray(res.notifications)) {
          setPortalData((prev) => ({
            ...prev,
            notifications: res.notifications
          }));
        }
      } catch {
        // ignore transient polling errors
      }
    }, 25000);
    return () => clearInterval(timer);
  }, [currentUser]);

  const isValidGoogleClientId = (id) =>
    Boolean(id && id.includes('.apps.googleusercontent.com') && !id.startsWith('dummy'));

  const completeUserSignIn = (user) => {
    setCurrentUser(user);
    localStorage.setItem('client_tracker_session', JSON.stringify(user));
    const roleLower = (user.role || '').toLowerCase();
    const perms = (portalData.rolePermissions || {})[roleLower];
    if (roleLower === 'ao') {
      setActivePanel('mark-attendance');
    } else if (roleLower === 'trainer') {
      setActivePanel('dashboard');
      setDashboardTab('training');
    } else if (perms && perms.length > 0 && !perms.includes('dashboard')) {
      const candidatePanels = ['dashboard', 'acg', 'training', 'visits', 'navigator', 'calendar', 'master-filter', 'users'];
      const firstAllowed = candidatePanels.find((p) => perms.includes(p)) || 'dashboard';
      setActivePanel(firstAllowed);
    } else {
      setActivePanel('dashboard');
    }
  };

  // Google Sign-In Credential Handler (verifies token on backend & matches registered DB user by email)
  const handleGoogleCredentialResponse = async (response) => {
    setLoginError('');
    try {
      if (!response || !response.credential) {
        setLoginError('Google Sign-In was cancelled or failed.');
        return;
      }
      const res = await api.verifyGoogleLogin(response.credential);
      if (res.ok && res.user) {
        completeUserSignIn(res.user);
        showToast(`Welcome back, ${res.user.name}!`);
      }
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      setLoginError(err.message || 'Failed to verify Google sign-in.');
    }
  };
  googleCallbackRef.current = handleGoogleCredentialResponse;

  // Render Google Sign In button when Google Identity Services & a valid Client ID are available
  useEffect(() => {
    if (currentUser || !isValidGoogleClientId(googleClientId)) {
      setGoogleBtnReady(false);
      return undefined;
    }

    let cancelled = false;
    let pollTimer = null;

    const tryInitGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id) return false;
      const googleBtnParent = document.getElementById('google-rendered-btn');
      if (!googleBtnParent) return false;

      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (resp) => googleCallbackRef.current && googleCallbackRef.current(resp),
          auto_select: false
        });
        googleBtnParent.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnParent, {
          theme: 'outline',
          size: 'large',
          width: 340,
          text: 'continue_with',
          shape: 'rectangular'
        });
        setGoogleBtnReady(true);
        return true;
      } catch (err) {
        console.warn('Google Identity initialization notice:', err);
        return false;
      }
    };

    if (!tryInitGoogleButton()) {
      let attempts = 0;
      pollTimer = setInterval(() => {
        attempts += 1;
        if (tryInitGoogleButton() || attempts >= 20) {
          clearInterval(pollTimer);
        }
      }, 250);
    }

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [currentUser, googleClientId]);

  // Helper to determine if a page or sub-tab is permitted for the current user's role
  const isPagePermitted = (pageId) => {
    if (!currentUser) return false;
    const role = (currentUser.role || 'coordinator').toLowerCase();
    if (role === 'admin') return true;

    // Check custom role permissions if configured
    const rolePerms = portalData.rolePermissions || {};
    if (rolePerms[role] && Array.isArray(rolePerms[role])) {
      const perms = rolePerms[role];
      if (perms.includes(pageId)) return true;

      // Backward-compat aliases
      if (pageId === 'dashboard_training' && (perms.includes('training-dashboard') || perms.includes('dashboard_training'))) {
        return true;
      }
      if (pageId === 'training-dashboard' && (perms.includes('dashboard_training') || perms.includes('training-dashboard'))) {
        return true;
      }
      if (pageId === 'training_mark' && perms.includes('mark-attendance')) {
        return true;
      }
      if (pageId === 'mark-attendance' && (perms.includes('training_mark') || perms.includes('mark-attendance'))) {
        return true;
      }

      // If checking a main menu ID, return true if the parent OR any child subpage is permitted
      if (pageId === 'dashboard') {
        return perms.includes('dashboard') || perms.includes('dashboard_acg') || perms.includes('dashboard_training') || perms.includes('training-dashboard');
      }
      if (pageId === 'acg') {
        return perms.includes('acg') || perms.includes('acg_log') || perms.includes('acg_submissions') || perms.includes('acg_grievance');
      }
      if (pageId === 'training') {
        return perms.includes('training') || perms.includes('training_schedule') || perms.includes('training_online') || perms.includes('training_offline') || perms.includes('training_mark') || perms.includes('training_summary') || perms.includes('mark-attendance');
      }
      if (pageId === 'visits') {
        return perms.includes('visits') || perms.includes('visits_inbound') || perms.includes('visits_outbound') || perms.includes('visits_notes');
      }
      return false;
    }

    // Default hardcoded fallbacks
    if (role === 'ao') {
      return ['training', 'training_mark', 'mark-attendance'].includes(pageId);
    }
    if (role === 'trainer') {
      return ['dashboard', 'dashboard_training', 'training-dashboard', 'training', 'training_online', 'training_offline'].includes(pageId);
    }
    // coordinator / faculty
    return [
      'dashboard', 'dashboard_acg', 'dashboard_training', 'training-dashboard',
      'acg', 'acg_log', 'acg_submissions', 'acg_grievance',
      'training', 'training_schedule', 'training_online', 'training_offline', 'training_mark', 'training_summary', 'mark-attendance',
      'visits', 'visits_inbound', 'visits_outbound', 'visits_notes',
      'navigator',
      'calendar',
      'master-filter'
    ].includes(pageId);
  };

  // Helper to check granular CRUD action ('create' | 'read' | 'update' | 'delete') for the current user's role
  const isPageActionAllowed = (pageId, action = 'read') => {
    if (!currentUser) return false;
    const role = (currentUser.role || 'coordinator').toLowerCase();
    if (role === 'admin') return true;
    if (action === 'read') return isPagePermitted(pageId);
    if (!isPagePermitted(pageId)) return false;

    const rolePerms = portalData.rolePermissions || {};
    if (rolePerms[role] && Array.isArray(rolePerms[role])) {
      const perms = rolePerms[role];
      const hasCrudConfig =
        perms.includes('_crud') ||
        perms.some(
          (p) =>
            typeof p === 'string' &&
            (p.endsWith(':create') || p.endsWith(':update') || p.endsWith(':delete'))
        );

      if (hasCrudConfig) {
        if (perms.includes(`${pageId}:${action}`)) return true;
        if (pageId === 'training_mark' && perms.includes(`mark-attendance:${action}`)) return true;
        if (pageId === 'mark-attendance' && (perms.includes(`training_mark:${action}`) || perms.includes(`mark-attendance:${action}`))) return true;
        return false;
      }

      const hasModesConfig = perms.includes('_modes') || perms.some((p) => typeof p === 'string' && p.endsWith(':edit'));
      if (!hasModesConfig) {
        return true;
      }
      if (perms.includes(`${pageId}:edit`)) return true;
      if (pageId === 'training_mark' && perms.includes('mark-attendance:edit')) return true;
      if (pageId === 'mark-attendance' && (perms.includes('training_mark:edit') || perms.includes('mark-attendance:edit'))) return true;
      return false;
    }

    if (role === 'ao') {
      return ['training', 'training_mark', 'mark-attendance'].includes(pageId) && ['create', 'update'].includes(action);
    }
    if (role === 'trainer') {
      return false;
    }
    if (['acg', 'acg_log', 'training_mark'].includes(pageId)) {
      return ['create', 'update'].includes(action);
    }
    if (['acg_grievance', 'training_schedule'].includes(pageId)) {
      return action === 'update';
    }
    return ['training', 'training_online', 'training_offline', 'visits', 'visits_inbound', 'visits_outbound', 'visits_notes'].includes(pageId);
  };

  // Helper to determine if a page or sub-tab has any write privilege (Create / Update / Delete)
  const isPageEditable = (pageId) => {
    return (
      isPageActionAllowed(pageId, 'create') ||
      isPageActionAllowed(pageId, 'update') ||
      isPageActionAllowed(pageId, 'delete')
    );
  };

  // Direct Google sign in click fallback
  const handleDirectGoogleSignIn = () => {
    if (!isValidGoogleClientId(googleClientId)) {
      setLoginError('Google Sign-In Client ID is not configured yet (set GOOGLE_CLIENT_ID in .env). Please sign in with Username or Email and Password.');
      return;
    }
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else {
      setLoginError('Google Sign-In script is still loading (or blocked by browser/ad-blocker). Please wait a second and try again.');
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');

    const term = usernameInput.trim().toLowerCase();
    const user = (portalData.users || []).find((u) => {
      const matchUsername = (u.username || '').toLowerCase() === term;
      const matchEmail = (u.email || '').toLowerCase() === term;
      return (matchUsername || matchEmail) && u.password === passwordInput;
    });

    if (user) {
      completeUserSignIn(user);
    } else {
      // Fallback default admin
      if ((term === 'admin' || term === 'admin@gmail.com') && passwordInput === 'admin123') {
        const adminUser = {
          id: 'u-admin',
          role: 'admin',
          name: 'System Admin',
          username: 'admin',
          email: 'admin@gmail.com',
          department: 'Administration',
          clients: []
        };
        setCurrentUser(adminUser);
        localStorage.setItem('client_tracker_session', JSON.stringify(adminUser));
        setActivePanel('dashboard');
      } else {
        setLoginError('Invalid credentials. Check username/email or password.');
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('client_tracker_session');
  };

  // Handlers for data updates
  const handleSaveReport = async (reportData) => {
    try {
      const repDate = reportData.date || todayISO();
      const existing = (portalData.reports || []).find(
        (r) => r.facultyId === currentUser.id && (r.date || '').slice(0, 10) === repDate.slice(0, 10)
      );
      const payload = {
        id: existing?.id || `r-${Date.now()}`,
        facultyId: currentUser.id,
        date: repDate,
        clients: reportData.clients
      };
      const res = await api.saveReport(payload, currentUser);
      if (res.ok) {
        showToast('✓ Daily tasks saved successfully!');
        loadData();
        return true;
      }
      return false;
    } catch (err) {
      alert('Error saving report: ' + err.message);
      return false;
    }
  };

  const handleSaveUser = async (user) => {
    try {
      const res = await api.saveUser(user);
      if (res.ok) {
        showToast('✓ User profile saved successfully!');
        // If current user updated their own profile, sync session state and localStorage
        if (currentUser && currentUser.id === user.id) {
          const updatedSession = { ...currentUser, ...user };
          setCurrentUser(updatedSession);
          try {
            localStorage.setItem('client_tracker_session', JSON.stringify(updatedSession));
          } catch (e) { }
        }
        loadData();
      }
    } catch (err) {
      alert('Error saving user: ' + err.message);
    }
  };

  const handleDeleteUser = async (id) => {
    try {
      const res = await api.deleteUser(id);
      if (res.ok) {
        showToast('✓ Faculty deleted.');
        loadData();
      }
    } catch (err) {
      alert('Error deleting faculty: ' + err.message);
    }
  };

  const handleBulkSaveUsers = async (users) => {
    try {
      const res = await api.bulkSaveUsers(users);
      if (res.ok) {
        const msg = res.skipped
          ? `✓ Imported ${res.count} user(s) (${res.skipped} skipped missing name/username/password).`
          : `✓ Imported ${res.count} user(s) successfully!`;
        showToast(msg);
        loadData();
      }
    } catch (err) {
      alert('Error importing users: ' + err.message);
    }
  };

  const handleAddClient = async (name) => {
    try {
      const res = await api.addClient(name);
      if (res.ok) {
        showToast(`✓ Client "${name}" added.`);
        loadData();
      }
    } catch (err) {
      alert('Error adding client: ' + err.message);
    }
  };

  const handleDeleteClient = async (name) => {
    try {
      const res = await api.deleteClient(name);
      if (res.ok) {
        showToast(`✓ Client "${name}" removed.`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting client: ' + err.message);
    }
  };

  // Training Programs Catalog Handlers
  const handleAddTrainingProgram = async (name, syllabusName = null, syllabusUrl = null) => {
    try {
      const res = await api.addTrainingProgram(name, syllabusName, syllabusUrl);
      if (res.ok) {
        showToast(`✓ Training program "${name}" added to catalog.`);
        loadData();
      }
    } catch (err) {
      alert('Error adding training program: ' + err.message);
    }
  };

  const handleUpdateTrainingProgram = async (id, name, syllabusName = undefined, syllabusUrl = undefined) => {
    try {
      const res = await api.updateTrainingProgram(id, name, syllabusName, syllabusUrl);
      if (res.ok) {
        showToast(`✓ Updated training program "${name}".`);
        loadData();
      }
    } catch (err) {
      alert('Error updating training program: ' + err.message);
    }
  };

  const handleDeleteTrainingProgram = async (id, name) => {
    try {
      const res = await api.deleteTrainingProgram(id);
      if (res.ok) {
        showToast(`✓ Removed training program "${name}".`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting training program: ' + err.message);
    }
  };

  const handleAddCollegeTraining = async (collegeName, trainingName) => {
    try {
      const res = await api.addCollegeTraining(collegeName, trainingName);
      if (res.ok) {
        showToast(`✓ Mapped "${trainingName}" to ${collegeName}`);
        loadData();
      }
    } catch (err) {
      alert('Error mapping training: ' + err.message);
    }
  };

  const handleBulkAddCollegeTrainings = async (collegeName, trainingNames) => {
    try {
      const res = await api.bulkAddCollegeTrainings(collegeName, trainingNames);
      if (res.ok) {
        showToast(`✓ Mapped ${trainingNames.length} training(s) to ${collegeName}`);
        loadData();
      }
    } catch (err) {
      alert('Error mapping trainings: ' + err.message);
    }
  };

  const handleSyncCollegeTrainings = async (collegeName, trainingNames) => {
    try {
      const res = await api.syncCollegeTrainings(collegeName, trainingNames);
      if (res.ok) {
        showToast(`✓ Successfully mapped ${trainingNames.length} training(s) for ${collegeName}.`);
        loadData();
      }
    } catch (err) {
      alert('Error saving mapped trainings: ' + err.message);
    }
  };

  const handleUpdateCollegeTraining = async (id, collegeName, trainingName) => {
    try {
      const res = await api.updateCollegeTraining(id, collegeName, trainingName);
      if (res.ok) {
        showToast(`✓ Updated training mapping to "${trainingName}"`);
        loadData();
      }
    } catch (err) {
      alert('Error updating training mapping: ' + err.message);
    }
  };

  const handleDeleteCollegeTraining = async (id, collegeName, trainingName) => {
    try {
      const res = await api.deleteCollegeTraining(id);
      if (res.ok) {
        showToast(`✓ Removed "${trainingName}" mapping.`);
        loadData();
      }
    } catch (err) {
      alert('Error removing training mapping: ' + err.message);
    }
  };

  // Trainer Management Handlers
  const handleAddTrainer = async (name, expertise) => {
    try {
      const res = await api.addTrainer(name, expertise);
      if (res.ok) {
        showToast(`✓ Trainer "${name}" added.`);
        loadData();
      }
    } catch (err) {
      alert('Error adding trainer: ' + err.message);
    }
  };

  const handleUpdateTrainer = async (id, name, expertise) => {
    try {
      const res = await api.updateTrainer(id, name, expertise);
      if (res.ok) {
        showToast(`✓ Updated trainer "${name}".`);
        loadData();
      }
    } catch (err) {
      alert('Error updating trainer: ' + err.message);
    }
  };

  const handleDeleteTrainer = async (id, name) => {
    try {
      const res = await api.deleteTrainer(id);
      if (res.ok) {
        showToast(`✓ Removed trainer "${name}".`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting trainer: ' + err.message);
    }
  };

  // Student Directory Handlers
  const handleAddStudent = async (student) => {
    try {
      const res = await api.addStudent(student);
      if (res.ok) {
        showToast(`✓ Student "${student.studentName}" added.`);
        loadData();
      }
    } catch (err) {
      alert('Error adding student: ' + err.message);
    }
  };

  const handleBulkAddStudents = async (studentsList) => {
    try {
      const res = await api.bulkAddStudents(studentsList);
      if (res.ok) {
        showToast(`✓ Imported ${studentsList.length} students successfully!`);
        loadData();
      }
    } catch (err) {
      alert('Error importing students: ' + err.message);
    }
  };

  const handleUpdateStudent = async (id, student) => {
    try {
      const res = await api.updateStudent(id, student);
      if (res.ok) {
        showToast(`✓ Updated student "${student.studentName}".`);
        loadData();
      }
    } catch (err) {
      alert('Error updating student: ' + err.message);
    }
  };

  const handleDeleteStudent = async (id, name) => {
    try {
      const res = await api.deleteStudent(id);
      if (res.ok) {
        showToast(`✓ Removed student "${name}".`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting student: ' + err.message);
    }
  };

  const handleBulkDeleteStudents = async (ids) => {
    try {
      const res = await api.bulkDeleteStudents(ids);
      if (res.ok) {
        showToast(`✓ Deleted ${ids.length} students.`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting students: ' + err.message);
    }
  };

  const handlePromoteStudents = async (payload) => {
    try {
      const res = await api.promoteStudents({
        ...payload,
        promotedBy: currentUser?.name || currentUser?.username || 'Admin'
      });
      if (res.ok) {
        const gradNote = res.graduatedCount ? ` (${res.graduatedCount} graduated)` : '';
        showToast(`✓ Upgraded ${res.count} student(s)${gradNote}.`);
        await loadData();
        return res;
      }
    } catch (err) {
      alert('Error upgrading students: ' + err.message);
    }
    return null;
  };

  const handleToggleStudentsStatus = async (payload) => {
    try {
      const res = await api.toggleStudentsStatus({
        ...payload,
        promotedBy: currentUser?.name || currentUser?.username || 'Admin'
      });
      if (res.ok) {
        const parts = [];
        if (res.madeInactive) parts.push(`${res.madeInactive} set Inactive`);
        if (res.madeActive) parts.push(`${res.madeActive} set Active`);
        showToast(`✓ Updated ${res.count} student(s): ${parts.join(', ')}.`);
        await loadData();
        return res;
      }
    } catch (err) {
      alert('Error toggling student status: ' + err.message);
    }
    return null;
  };

  const handleAddBatch = async (name) => {
    try {
      const res = await api.addBatch(name);
      if (res.ok && res.batch) {
        setPortalData((prev) => ({
          ...prev,
          studentBatches: [...(prev.studentBatches || []), res.batch].sort((a, b) => a.name.localeCompare(b.name))
        }));
        showToast(`✓ Created batch "${res.batch.name}".`);
        return true;
      }
    } catch (err) {
      alert('Error creating batch: ' + err.message);
    }
    return false;
  };

  const handleDeleteBatch = async (id, name) => {
    try {
      const res = await api.deleteBatch(id);
      if (res.ok) {
        setPortalData((prev) => ({
          ...prev,
          studentBatches: (prev.studentBatches || []).filter((b) => String(b.id) !== String(id))
        }));
        showToast(`✓ Removed batch "${name}".`);
        return true;
      }
    } catch (err) {
      alert('Error removing batch: ' + err.message);
    }
    return false;
  };

  const handleSaveTrainingSchedule = async (schedulePayload) => {
    try {
      const res = await api.saveTrainingSchedule(schedulePayload);
      if (res.ok) {
        showToast(`✓ ${schedulePayload.clientName || 'Training'} schedule saved successfully!`);
        setPortalData((prev) => {
          const list = [...(prev.trainingSchedules || [])];
          const idx = list.findIndex((s) => s.id === res.schedule.id || (s.clientName && s.clientName === res.schedule.clientName));
          if (idx >= 0) {
            list[idx] = res.schedule;
          } else {
            list.push(res.schedule);
          }
          return {
            ...prev,
            trainingSchedule: res.schedule,
            trainingSchedules: list
          };
        });
      }
    } catch (err) {
      alert('Error saving training schedule: ' + err.message);
    }
  };

  const handleSaveVisitNote = async (notePayload) => {
    try {
      const res = await api.saveVisitNote(notePayload);
      if (res.ok) {
        showToast(`✓ ${notePayload.clientName || 'Visit'} notes & documents saved!`);
        setPortalData((prev) => {
          const list = [...(prev.visitNotesList || [])];
          const idx = list.findIndex((n) => n.id === res.note.id || (n.clientName && n.clientName.toLowerCase() === res.note.clientName.toLowerCase()));
          if (idx >= 0) {
            list[idx] = res.note;
          } else {
            list.push(res.note);
          }
          return {
            ...prev,
            visitNotesList: list
          };
        });
      }
    } catch (err) {
      alert('Error saving visit note: ' + err.message);
    }
  };

  const handleDriveItemsChange = (updater) => {
    setPortalData((prev) => {
      const current = prev.visitDriveItems || [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return {
        ...prev,
        visitDriveItems: next
      };
    });
  };

  const handleSaveNavigatorTables = async (nextTables) => {
    setPortalData((prev) => ({
      ...prev,
      navigatorTables: nextTables
    }));
    try {
      const res = await api.saveNavigatorTables(
        nextTables,
        currentUser?.name || currentUser?.username || ''
      );
      if (res.ok) {
        showToast('✓ Easy Navigator saved to database!');
      }
    } catch (err) {
      alert('Error saving Easy Navigator: ' + err.message);
      loadData();
    }
  };

  const handleSaveTraining = async (row) => {
    try {
      const enrichedRow = {
        ...row,
        updatedBy: row.updatedBy || currentUser?.name || currentUser?.username || ''
      };
      const res = await api.saveTrainingRow(enrichedRow);
      if (res.ok) {
        showToast('✓ Training record saved successfully!');
        loadData();
      }
    } catch (err) {
      alert('Error saving training: ' + err.message);
    }
  };

  const handleMarkNotificationsRead = async (notificationIds, markAll) => {
    const userId = currentUser?.id || currentUser?.username || 'user';
    setPortalData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) => {
        if (!markAll && !notificationIds.includes(n.id)) return n;
        const readArr = Array.isArray(n.readBy)
          ? n.readBy
          : typeof n.readBy === 'string'
            ? (() => { try { return JSON.parse(n.readBy); } catch { return []; } })()
            : [];
        if (readArr.includes(userId)) return n;
        return { ...n, readBy: [...readArr, userId] };
      })
    }));
    try {
      await api.markNotificationsRead({ userId, notificationIds, markAll });
    } catch {
      // ignore network failure; localStorage fallback already updated
    }
  };

  const handleNotificationNavigate = (panel, subtab) => {
    if (panel) {
      setActivePanel(panel);
    }
    if (panel === 'acg' && subtab) {
      setAcgSubTab(subtab);
    }
  };

  const handleBulkSaveTraining = async (rows) => {
    try {
      const res = await api.bulkSaveTrainingRows(rows);
      if (res.ok) {
        showToast(`✓ Bulk imported ${rows.length} training records!`);
        loadData();
      }
    } catch (err) {
      alert('Error importing Excel: ' + err.message);
    }
  };

  const handleDeleteTraining = async (id) => {
    try {
      const res = await api.deleteTrainingRow(id);
      if (res.ok) {
        showToast('✓ Training record removed.');
        loadData();
      }
    } catch (err) {
      alert('Error deleting training: ' + err.message);
    }
  };

  const handleBulkDeleteTraining = async (ids) => {
    try {
      const res = await api.bulkDeleteTrainingRows(ids);
      if (res.ok) {
        showToast(`✓ Removed ${ids.length} training records.`);
        loadData();
      }
    } catch (err) {
      alert('Error bulk deleting training: ' + err.message);
    }
  };

  // College Visits Handlers
  const handleSaveVisit = async (visitRow) => {
    try {
      const res = await api.saveVisitRow(visitRow);
      if (res.ok) {
        showToast('✓ College visit record saved!');
        loadData();
      }
    } catch (err) {
      alert('Error saving visit: ' + err.message);
    }
  };

  const handleBulkSaveVisits = async (rows) => {
    try {
      const res = await api.bulkSaveVisitRows(rows);
      if (res.ok) {
        showToast(`✓ Bulk imported ${rows.length} college visit records!`);
        loadData();
      }
    } catch (err) {
      alert('Error importing Excel: ' + err.message);
    }
  };

  const handleDeleteVisit = async (id) => {
    try {
      const res = await api.deleteVisitRow(id);
      if (res.ok) {
        showToast('✓ College visit record removed.');
        loadData();
      }
    } catch (err) {
      alert('Error deleting visit: ' + err.message);
    }
  };

  const handleBulkDeleteVisits = async (ids) => {
    try {
      const res = await api.bulkDeleteVisitRows(ids);
      if (res.ok) {
        showToast(`✓ Removed ${ids.length} visit records.`);
        loadData();
      }
    } catch (err) {
      alert('Error bulk deleting visits: ' + err.message);
    }
  };

  // Grievance Resolution Handler
  const handleSaveResolution = async (resolutionPayload) => {
    try {
      const res = await api.saveGrievanceResolution(resolutionPayload);
      if (res.ok) {
        showToast('✓ Grievance resolution updated.');
        loadData();
      }
    } catch (err) {
      alert('Error saving grievance resolution: ' + err.message);
    }
  };

  const handleDeleteReport = async (report) => {
    if (!window.confirm(`Delete submission for ${report.date}? This action cannot be undone.`)) return;
    try {
      const res = await api.deleteReport(report.id);
      if (res.ok) {
        setSelectedReportIds((prev) => prev.filter((id) => id !== report.id));
        showToast('✓ Submission deleted.');
        loadData();
      }
    } catch (err) {
      alert('Error deleting submission: ' + err.message);
    }
  };

  const handleBulkDeleteReports = async () => {
    if (selectedReportIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedReportIds.length} selected submission(s)? This action cannot be undone.`)) return;
    try {
      const res = await api.bulkDeleteReports(selectedReportIds);
      if (res.ok) {
        setSelectedReportIds([]);
        showToast(`✓ Deleted ${selectedReportIds.length} submission(s).`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting submissions: ' + err.message);
    }
  };

  const handleToggleReportSelect = (id) => {
    setSelectedReportIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteGrievances = async (items) => {
    if (!items || items.length === 0) return;
    if (!window.confirm(`Delete ${items.length} selected grievance(s)? This action cannot be undone.`)) return;
    try {
      const res = await api.bulkDeleteGrievances(
        items.map((item) => ({
          reportId: item.reportId,
          clientName: item.collegeName,
          reportDate: item.date
        }))
      );
      if (res.ok) {
        showToast(`✓ Deleted ${items.length} grievance(s).`);
        loadData();
      }
    } catch (err) {
      alert('Error deleting grievances: ' + err.message);
    }
  };

  const handleDeleteGrievance = async (item) => {
    if (!window.confirm(`Delete grievance for ${item.collegeName} (${item.date})? This action cannot be undone.`)) return;
    try {
      const res = await api.deleteGrievance({
        reportId: item.reportId,
        clientName: item.collegeName,
        reportDate: item.date
      });
      if (res.ok) {
        showToast('✓ Grievance deleted.');
        loadData();
      }
    } catch (err) {
      alert('Error deleting grievance: ' + err.message);
    }
  };

  // Helper checks for reports
  const hasIncomplete = (report) => {
    return (report.clients || []).some((c) => {
      const y1 = c.activityYears?.y1?.status === 'not_completed';
      const y2 = c.activityYears?.y2?.status === 'not_completed';
      const y3 = c.activityYears?.y3?.status === 'not_completed';
      const y4 = c.activityYears?.y4?.status === 'not_completed';
      const cal = c.calendarStatus === 'not_completed';
      return y1 || y2 || y3 || y4 || cal;
    });
  };

  const hasGrievance = (report) => {
    return (report.clients || []).some((c) => (c.grievance || '').trim().length > 0);
  };

  // Edit Submission Modal
  const openEditModal = (report) => {
    setEditingReport(report);
    setEditDateDraft(report.date || '');
    // Deep clone clients
    const clientsClone = (report.clients || []).map((c) => ({
      name: c.name,
      activityYears: {
        y1: { status: c.activityYears?.y1?.status || '', remarks: c.activityYears?.y1?.remarks || '' },
        y2: { status: c.activityYears?.y2?.status || '', remarks: c.activityYears?.y2?.remarks || '' },
        y3: { status: c.activityYears?.y3?.status || '', remarks: c.activityYears?.y3?.remarks || '' },
        y4: { status: c.activityYears?.y4?.status || '', remarks: c.activityYears?.y4?.remarks || '' }
      },
      calendarStatus: c.calendarStatus || '',
      calendarRemarks: c.calendarRemarks || '',
      grievanceStatus: c.grievanceStatus || (c.grievance ? 'yes' : ''),
      grievance: c.grievance || ''
    }));
    setEditClientsDraft(clientsClone);
    setEditError('');
  };

  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const updateEditActStatus = (clientIdx, yearKey, status) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      const cur = { ...next[clientIdx].activityYears[yearKey] };
      cur.status = status;
      next[clientIdx] = {
        ...next[clientIdx],
        activityYears: { ...next[clientIdx].activityYears, [yearKey]: cur }
      };
      return next;
    });
  };

  const updateEditActRemarks = (clientIdx, yearKey, remarks) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      const cur = { ...next[clientIdx].activityYears[yearKey], remarks };
      next[clientIdx] = {
        ...next[clientIdx],
        activityYears: { ...next[clientIdx].activityYears, [yearKey]: cur }
      };
      return next;
    });
  };

  const updateEditCalStatus = (clientIdx, status) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      next[clientIdx] = {
        ...next[clientIdx],
        calendarStatus: status
      };
      return next;
    });
  };

  const updateEditCalRemarks = (clientIdx, remarks) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      next[clientIdx] = {
        ...next[clientIdx],
        calendarRemarks: remarks
      };
      return next;
    });
  };

  const updateEditGrievStatus = (clientIdx, status) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      next[clientIdx] = {
        ...next[clientIdx],
        grievanceStatus: status,
        grievance: status !== 'yes' ? '' : next[clientIdx].grievance
      };
      return next;
    });
  };

  const updateEditGrievText = (clientIdx, text) => {
    setEditClientsDraft((prev) => {
      const next = [...prev];
      next[clientIdx] = {
        ...next[clientIdx],
        grievance: text
      };
      return next;
    });
  };

  const handleSaveModalEdit = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editDateDraft) {
      setEditError('Please select a valid date for this submission.');
      return;
    }

    for (const c of editClientsDraft) {
      if (c.grievanceStatus === 'yes' && !(c.grievance || '').trim()) {
        setEditError(`Please provide grievance details for ${c.name}.`);
        return;
      }
    }

    setIsSavingEdit(true);
    try {
      const fac = portalData.users.find((u) => u.id === editingReport.facultyId);
      const res = await api.saveReport(
        {
          id: editingReport.id,
          facultyId: editingReport.facultyId,
          date: editDateDraft,
          clients: editClientsDraft
        },
        fac || currentUser
      );
      if (res.ok) {
        showToast(`✓ Updated submission for ${editDateDraft}`);
        setEditingReport(null);
        await loadData();
      }
    } catch (err) {
      setEditError('Failed to save edit: ' + err.message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Training Courses count: distinct courses from created trainings (trainingDetails)
  const trainingCoursesCount = React.useMemo(() => {
    const set = new Set();
    (portalData.trainingDetails || []).forEach((t) => {
      if (t.training && t.training.trim()) {
        set.add(t.training.trim());
      }
    });
    return set.size;
  }, [portalData.trainingDetails]);

  // Unsolved grievances count across reports (matching AddressingGrievance logic)
  const notSolvedGrievancesCount = React.useMemo(() => {
    const resolutionMap = {};
    (portalData.grievanceResolutions || []).forEach((r) => {
      resolutionMap[`${r.clientName}__${r.reportDate}`] = r;
    });

    let count = 0;
    (portalData.reports || []).forEach((rep) => {
      (rep.clients || []).forEach((c) => {
        const grievanceText = (c.grievance || '').trim();
        if (!grievanceText) return;

        const key = `${c.name}__${rep.date}`;
        const res = resolutionMap[key] || {};
        const status = res.status || 'not_solved';
        if (status === 'not_solved') {
          count++;
        }
      });
    });
    return count;
  }, [portalData.reports, portalData.grievanceResolutions]);

  // If not logged in, render exact Login View
  if (!currentUser) {
    return (
      <main id="login-view" className="auth-shell">
        <section className="auth-card">
          <div className="auth-brand">
            <div className="brand-badge">CT</div>
            <div>
              <h1>Client Tracker</h1>
              <p className="muted">End to End Client Management</p>
            </div>
          </div>

          <form id="login-form" className="stack-md" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="login-username">Username or Email Address</label>
              <input
                id="login-username"
                type="text"
                placeholder="Enter username or email"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                placeholder="Enter password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
              />
            </div>
            {loginError && <p id="login-error" className="error-text" role="alert">{loginError}</p>}
            <button type="submit" className="btn btn-primary btn-full">Sign In</button>

            {/* OR Divider */}
            <div style={{ display: 'flex', alignItems: 'center', margin: '1rem 0', gap: '0.75rem' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }}></div>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase' }}>or</span>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }}></div>
            </div>

            {/* Google Sign In Container & Button */}
            <div id="google-signin-btn-container" style={{ width: '100%', minHeight: '44px', display: 'flex', justifyContent: 'center' }}>
              <div
                id="google-rendered-btn"
                style={{
                  display: googleBtnReady ? 'flex' : 'none',
                  justifyContent: 'center',
                  width: '100%'
                }}
              />
              {!googleBtnReady && (
                <button
                  type="button"
                  className="btn btn-full"
                  onClick={handleDirectGoogleSignIn}
                  style={{
                    background: '#ffffff',
                    color: '#3c4043',
                    border: '1px solid #dadce0',
                    borderRadius: '8px',
                    padding: '0.65rem 1rem',
                    fontSize: '0.92rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    boxShadow: '0 1px 3px rgba(60,64,67, 0.08)',
                    cursor: 'pointer',
                    transition: 'background 0.2s, box-shadow 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f8fafd';
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(60,64,67, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#ffffff';
                    e.currentTarget.style.boxShadow = '0 1px 3px rgba(60,64,67, 0.08)';
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 18 18">
                    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.616z" />
                    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" />
                    <path fill="#FBBC05" d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.347 6.175 0 7.55 0 9s.348 2.825.957 4.039l3.007-2.332z" />
                    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.166 6.656 3.58 9 3.58z" />
                  </svg>
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>
          </form>
        </section>
      </main>
    );
  }

  // Active clients
  const allColleges = portalData.customClients || [];
  const facultyClients = currentUser?.clients && currentUser.clients.length > 0 ? currentUser.clients : allColleges;
  const activeColleges = currentUser?.role === 'admin' ? allColleges : facultyClients;

  // Filter training details and students for AO (or users with specific mapped colleges)
  const isAO = (currentUser?.role || '').toLowerCase() === 'ao';
  const permittedColleges = (isAO && currentUser?.clients && currentUser.clients.length > 0)
    ? currentUser.clients
    : allColleges;

  const aoTrainingDetails = isAO
    ? (portalData.trainingDetails || []).filter((t) => {
      // Match if explicitly assigned to this AO, or matches the AO's mapped colleges
      const isDirectlyAssigned = t.assignedAoId === currentUser?.id;
      const matchesCollege = permittedColleges.some((c) => (t.collegeName || '').trim().toLowerCase() === c.trim().toLowerCase());
      return isDirectlyAssigned || matchesCollege;
    })
    : (portalData.trainingDetails || []);

  const aoStudents = isAO
    ? (portalData.students || []).filter((s) => permittedColleges.some((c) => (s.collegeName || '').trim().toLowerCase() === c.trim().toLowerCase()))
    : (portalData.students || []);

  // Filtered reports for Admin
  const filteredSubmissions = (portalData.reports || [])
    .filter((r) => (filterFaculty === 'all' ? true : r.facultyId === filterFaculty))
    .filter((r) => (!filterDate ? true : r.date === filterDate))
    .filter((r) => {
      if (filterStatus === 'incomplete') return hasIncomplete(r);
      if (filterStatus === 'complete') return !hasIncomplete(r);
      if (filterStatus === 'grievance') return hasGrievance(r);
      return true;
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const adminMyReports = (portalData.reports || [])
    .filter((r) => r.facultyId === 'u-admin')
    .filter((r) => (!adminFilterDate ? true : (r.date || '').slice(0, 10) === adminFilterDate))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const facultyMyReports = (portalData.reports || [])
    .filter((r) => r.facultyId === currentUser?.id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  // Render a Report Card matching original HTML structure
  const renderReportCard = (r, showFaculty) => {
    const fac = portalData.users.find((u) => u.id === r.facultyId);
    const facTitle = fac ? `${fac.name} (${fac.department})` : (r.facultyId === 'u-admin' ? 'System Admin' : 'Deleted Faculty');
    const isIncomp = hasIncomplete(r);
    const isGriev = hasGrievance(r);

    return (
      <article key={r.id} className="report-card">
        <div className="report-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
            {(currentUser.role === 'admin' || r.facultyId === currentUser.id) && (
              <input
                type="checkbox"
                checked={selectedReportIds.includes(r.id)}
                onChange={() => handleToggleReportSelect(r.id)}
                aria-label={`Select submission for ${r.date}`}
                style={{ marginTop: '0.2rem', cursor: 'pointer', width: '16px', height: '16px' }}
              />
            )}
            <div>
              {showFaculty && <strong>{facTitle} · </strong>}
              <span>Date: <strong>{r.date}</strong></span>
              <div className="muted small-text">Updated {formatTimestamp(r.updatedAt)}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`badge ${isIncomp ? 'badge-danger' : 'badge-success'}`}>
              {isIncomp ? 'Action / Remarks Logged' : 'All Completed'}
            </span>
            {isGriev && <span className="badge badge-danger">Grievance Reported</span>}
            {(currentUser.role === 'admin' || r.facultyId === currentUser.id) && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={() => openEditModal(r)}
                >
                  <Pencil size={13} />
                  <span>Edit Submission</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#dc2626' }}
                  onClick={() => handleDeleteReport(r)}
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="report-grid">
          <div>
            <div className="report-block-title">1. Client Activities</div>
            <ul className="mini-client-list">
              {(r.clients || []).map((c) => {
                const y = c.activityYears || {};
                return (
                  <li key={c.name} style={{ marginBottom: '0.6rem' }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{c.name}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', paddingLeft: '0.4rem' }}>
                      {ACTIVITY_YEARS.map((yr) => {
                        const yData = y[yr.key] || {};
                        const status = yData.status;
                        const remarks = yData.remarks || '';
                        let badgeClass = 'badge-neutral';
                        let labelText = 'Not Initiated';
                        if (status === 'completed') {
                          badgeClass = 'badge-success';
                          labelText = 'Completed';
                        } else if (status === 'ongoing') {
                          badgeClass = 'badge-warning';
                          labelText = 'Ongoing';
                        } else if (status === 'not_completed') {
                          badgeClass = 'badge-danger';
                          labelText = 'Not Completed';
                        }

                        return (
                          <div key={yr.key} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.84rem' }}>
                            <span className="muted" style={{ minWidth: '65px' }}>{yr.label}:</span>
                            <span className={`badge ${badgeClass}`}>
                              {labelText}
                            </span>
                            {remarks && (
                              <span className="muted small-text" style={{ fontStyle: 'italic' }}>
                                — {remarks}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <div className="report-block-title">2. Calendar</div>
            <ul className="mini-client-list">
              {(r.clients || []).map((c) => {
                let calBadge = 'badge-neutral';
                let calLabel = 'Not Initiated';
                if (c.calendarStatus === 'completed') {
                  calBadge = 'badge-success';
                  calLabel = 'Completed';
                } else if (c.calendarStatus === 'ongoing') {
                  calBadge = 'badge-warning';
                  calLabel = 'Ongoing';
                } else if (c.calendarStatus === 'not_completed') {
                  calBadge = 'badge-danger';
                  calLabel = 'Not Completed';
                }

                return (
                  <li key={c.name} style={{ marginBottom: '0.6rem' }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{c.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', paddingLeft: '0.4rem', fontSize: '0.84rem' }}>
                      <span className={`badge ${calBadge}`}>
                        {calLabel}
                      </span>
                      {c.calendarRemarks && (
                        <span className="muted small-text" style={{ fontStyle: 'italic' }}>
                          — {c.calendarRemarks}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <div className="report-block-title">3. Grievances</div>
            <ul className="mini-client-list">
              {(r.clients || []).map((c) => {
                const isYes = c.grievanceStatus === 'yes' || Boolean((c.grievance || '').trim());
                const isNo = c.grievanceStatus === 'no';
                const badgeClass = isYes ? 'badge-danger' : isNo ? 'badge-success' : 'badge-neutral';
                const labelText = isYes ? 'Yes' : isNo ? 'No' : 'Not Marked';

                return (
                  <li key={c.name} style={{ marginBottom: '0.6rem' }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{c.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', paddingLeft: '0.4rem', fontSize: '0.84rem' }}>
                      <span className={`badge ${badgeClass}`}>{labelText}</span>
                      {isYes && c.grievance && (
                        <span className="muted small-text" style={{ fontStyle: 'italic' }}>
                          — {c.grievance}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div id="app-shell" className="app-shell">
      {/* Toast Notification Container */}
      <div id="toast-container" className="toast-container" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>

      {/* Topbar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-badge small">CT</div>
          <div>
            <strong className="topbar-title">Client Tracker</strong>
            <span id="user-role-badge" className="role-pill">
              {currentUser?.role === 'coordinator'
                ? 'CO-ORDINATOR'
                : currentUser?.role === 'trainer'
                  ? 'TRAINER'
                  : currentUser?.role === 'ao'
                    ? 'AO'
                    : (currentUser?.role || 'USER').toUpperCase()}
            </span>
          </div>
        </div>
        <div className="topbar-right">
          {/* Notification Bell */}
          <NotificationBell
            currentUser={currentUser}
            serverNotifications={portalData.notifications || []}
            reports={portalData.reports || []}
            grievanceResolutions={portalData.grievanceResolutions || []}
            trainingDetails={portalData.trainingDetails || []}
            users={portalData.users || []}
            onMarkRead={handleMarkNotificationsRead}
            onNavigate={handleNotificationNavigate}
          />

          {/* User Profile Photo / Default Avatar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.2rem 0.55rem',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.7)',
              border: '1px solid var(--border)'
            }}
          >
            <UserAvatar
              src={currentUser?.avatar}
              name={currentUser?.name || 'User'}
              size={32}
            />
            <span id="current-user-label" className="user-label" style={{ fontWeight: 600, color: '#1f2937' }}>
              {currentUser?.name || 'User'}
            </span>
          </div>

          <button id="logout-btn" type="button" className="btn btn-ghost" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </header>

      {!sidebarOpen && (
        <div className="sidebar-toggle-bar">
          <button
            type="button"
            className="hamburger-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            title="Open menu"
          >
            <Menu size={20} />
          </button>
        </div>
      )}

      {/* ADMIN VIEW */}
      {currentUser.role === 'admin' ? (
        <main id="admin-view" className="admin-layout">
          {/* Admin Sidebar Navigation */}
          <aside className={`admin-sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
            <div className="sidebar-header">
              <div className="admin-nav-title">Admin Menu</div>
              <button
                type="button"
                className="sidebar-close-btn"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                title="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="sidebar-nav">
              <ul className="admin-nav-list">
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${(activePanel === 'dashboard' || activePanel === 'training-dashboard') ? 'active' : ''}`}
                    onClick={() => setActivePanel('dashboard')}
                  >
                    <span className="nav-icon"><LayoutDashboard size={17} /></span>
                    <span>Dashboard</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'acg' ? 'active' : ''}`}
                    onClick={() => setActivePanel('acg')}
                  >
                    <span className="nav-icon"><ClipboardList size={17} /></span>
                    <span>ACG Details</span>
                  </button>
                </li>
                {SHOW_TRAINING_DETAILS && (
                  <li>
                    <button
                      type="button"
                      className={`admin-nav-btn ${(activePanel === 'training' || activePanel === 'mark-attendance') ? 'active' : ''}`}
                      onClick={() => setActivePanel('training')}
                    >
                      <span className="nav-icon"><GraduationCap size={17} /></span>
                      <span>Training Details</span>
                    </button>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'visits' ? 'active' : ''}`}
                    onClick={() => setActivePanel('visits')}
                  >
                    <span className="nav-icon"><MapPin size={17} /></span>
                    <span>College Visits</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'rewards' ? 'active' : ''}`}
                    onClick={() => setActivePanel('rewards')}
                  >
                    <span className="nav-icon"><Award size={17} /></span>
                    <span>Rewards</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'calendar' ? 'active' : ''}`}
                    onClick={() => setActivePanel('calendar')}
                  >
                    <span className="nav-icon"><CalendarIcon size={17} /></span>
                    <span>Calendar</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'navigator' ? 'active' : ''}`}
                    onClick={() => setActivePanel('navigator')}
                  >
                    <span className="nav-icon"><Compass size={17} /></span>
                    <span>Easy Navigator</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`admin-nav-btn ${activePanel === 'users' ? 'active' : ''}`}
                    onClick={() => setActivePanel('users')}
                  >
                    <span className="nav-icon"><Users size={17} /></span>
                    <span>Manage Users</span>
                  </button>
                </li>
              </ul>
            </nav>
          </aside>

          {/* Admin Content Area */}
          <div className="admin-main-content">
            {/* Top Welcome Header - only on dashboard page */}
            {(activePanel === 'dashboard' || activePanel === 'training-dashboard') && (
              <div className="top-welcome-banner">
                <h1 className="top-welcome-title">Welcome back, {currentUser?.name || 'Administrator'}</h1>
              </div>
            )}

            {/* PANEL: EASY NAVIGATOR */}
            {activePanel === 'navigator' && (
              <section className="admin-panel">
                <EasyNavigator
                  isAdmin={true}
                  navigatorTables={portalData.navigatorTables || []}
                  dataLoaded={hasLoadedData}
                  onSaveTables={handleSaveNavigatorTables}
                  masterFilterProps={{
                    initialClient: selectedClientConclusion,
                    allColleges,
                    users: portalData.users || [],
                    reports: portalData.reports || [],
                    trainingDetails: portalData.trainingDetails || [],
                    collegeVisits: portalData.collegeVisits || [],
                    visitDriveItems: portalData.visitDriveItems || [],
                    grievanceResolutions: portalData.grievanceResolutions || [],
                    navigatorTables: portalData.navigatorTables || [],
                    showTrainingDetails: SHOW_TRAINING_DETAILS
                  }}
                />
              </section>
            )}

            {/* PANEL: CALENDAR */}
            {activePanel === 'calendar' && (
              <section className="admin-panel">
                <CalendarPage
                  currentUser={currentUser}
                  users={portalData.users || []}
                  clients={allColleges}
                  trainingPrograms={portalData.trainingPrograms || []}
                  canManage={true}
                  showToast={showToast}
                />
              </section>
            )}

            {/* PANEL: REWARDS */}
            {activePanel === 'rewards' && (
              <section className="admin-panel">
                <div className="panel-header-row">
                  <div>
                    <h2>Rewards</h2>
                  </div>
                </div>
                <Rewards colleges={allColleges} />
              </section>
            )}

            {/* PANEL: COMBINED DASHBOARD (ACG & TRAINING IN TWO CARDS) */}
            {(activePanel === 'dashboard' || activePanel === 'training-dashboard') && (
              <section className="admin-panel">
                {/* Colourful Per-Client Conclusion Cards */}
                <div style={{ marginBottom: '32px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                      Client-Wise Conclusion Overview ({allColleges.length})
                    </h3>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                      gap: '1rem'
                    }}
                  >
                    {allColleges.map((collegeName, idx) => {
                      const gradients = [
                        'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)',
                        'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                        'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
                        'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
                        'linear-gradient(135deg, #db2777 0%, #f43f5e 100%)',
                        'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
                        'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
                        'linear-gradient(135deg, #b45309 0%, #eab308 100%)',
                        'linear-gradient(135deg, #be123c 0%, #fb7185 100%)',
                        'linear-gradient(135deg, #1d4ed8 0%, #60a5fa 100%)',
                        'linear-gradient(135deg, #4338ca 0%, #818cf8 100%)',
                        'linear-gradient(135deg, #15803d 0%, #4ade80 100%)'
                      ];
                      const bg = idx < gradients.length
                        ? gradients[idx]
                        : `linear-gradient(135deg, hsl(${Math.round((idx * 137.508) % 360)}, 72%, 44%) 0%, hsl(${Math.round((idx * 137.508 + 24) % 360)}, 78%, 54%) 100%)`;

                      // Latest ACG info for this college
                      let latestClient = null;
                      for (const r of (portalData.reports || [])) {
                        const found = (r.clients || []).find((c) => c.name === collegeName);
                        if (found) {
                          latestClient = found;
                          break;
                        }
                      }
                      const actStatus = latestClient?.status || 'not_initiated';
                      const calStatus = latestClient?.calendarStatus || 'not_initiated';
                      const hasGriev = latestClient?.grievanceStatus === 'yes' || Boolean((latestClient?.grievance || '').trim());

                      const collegeCalendarTrainings = (calendarEvents || []).filter(
                        (ev) => ev.category === 'Training' && (ev.collegeName === collegeName || ev.college === collegeName)
                      ).length;
                      const collegeInboundVisits = (portalData.collegeVisits || []).filter(
                        (v) => (v.visitType || 'our_faculty') === 'our_faculty' && (v.collegeName === collegeName || v.college === collegeName || v.clientName === collegeName)
                      ).length;
                      const collegeOutboundVisits = (portalData.collegeVisits || []).filter(
                        (v) => v.visitType === 'other_faculty' && (v.collegeName === collegeName || v.college === collegeName || v.clientName === collegeName)
                      ).length;

                      return (
                        <div
                          key={collegeName}
                          onClick={() => {
                            setSelectedClientConclusion(collegeName);
                            setActivePanel('navigator');
                          }}
                          title="Click to open Master Filter for this college"
                          style={{
                            background: bg,
                            color: '#fff',
                            borderRadius: '14px',
                            padding: '1rem 1.15rem',
                            cursor: 'pointer',
                            boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem'
                          }}
                        >
                          <div style={{ fontSize: '1rem', fontWeight: 800, lineHeight: 1.25 }}>
                            {collegeName}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginTop: '0.2rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.22)', fontSize: '0.76rem' }}>
                            <div>
                              <div style={{ opacity: 0.85, fontSize: '0.68rem' }}>Trainings</div>
                              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{collegeCalendarTrainings}</div>
                            </div>
                            <div>
                              <div style={{ opacity: 0.85, fontSize: '0.68rem' }}>Inbound</div>
                              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{collegeInboundVisits}</div>
                            </div>
                            <div>
                              <div style={{ opacity: 0.85, fontSize: '0.68rem' }}>Outbound</div>
                              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{collegeOutboundVisits}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2 Switcher Cards at the Top */}
                <div className="dashboard-switcher-cards">
                  <div
                    className={`dashboard-nav-card ${dashboardTab === 'acg' ? 'active' : ''}`}
                    onClick={() => {
                      setDashboardTab('acg');
                      setActivePanel('dashboard');
                    }}
                  >
                    <div className="dashboard-nav-card-icon" style={{ background: 'linear-gradient(135deg, #eef2ff, #e0e7ff)', color: '#4f46e5' }}>
                      <Activity size={26} />
                    </div>
                    <div className="dashboard-nav-card-info">
                      <div className="dashboard-nav-card-header">
                        <h3>ACG Dashboard</h3>
                        <span className="dashboard-card-status-pill">
                          {dashboardTab === 'acg' ? 'Active View' : 'Switch'}
                        </span>
                      </div>
                      <p className="dashboard-nav-card-desc">
                        Activities, calendar tracking &amp; grievance resolution overview for colleges
                      </p>
                      <div className="dashboard-nav-card-meta">
                        <span className="dashboard-nav-meta-tag">{allColleges.length} Colleges Tracked</span>
                        {false && (
                          <span className="dashboard-nav-meta-link">
                            Open ACG Dashboard <ArrowRight size={14} />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {false && (
                    <div
                      className={`dashboard-nav-card ${dashboardTab === 'training' ? 'active' : ''}`}
                      onClick={() => {
                        setDashboardTab('training');
                      }}
                    >
                      <div className="dashboard-nav-card-icon" style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)', color: '#7c3aed' }}>
                        <GraduationCap size={26} />
                      </div>
                      <div className="dashboard-nav-card-info">
                        <div className="dashboard-nav-card-header">
                          <h3>Training Dashboard</h3>
                          <span className="dashboard-card-status-pill">
                            {dashboardTab === 'training' ? 'Active View' : 'Switch'}
                          </span>
                        </div>
                        <p className="dashboard-nav-card-desc">
                          Offline &amp; online sessions, student strength, attendees count &amp; trainer metrics
                        </p>
                        <div className="dashboard-nav-card-meta">
                          <span className="dashboard-nav-meta-tag">{trainingCoursesCount} Training Courses</span>
                          <span className="dashboard-nav-meta-link">
                            Open Training Dashboard <ArrowRight size={14} />
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* VIEW 1: ACG DASHBOARD */}
                {dashboardTab === 'acg' && (
                  <div>
                    <div className="page-head" style={{ marginTop: '0.5rem' }}>
                      <div>
                        <h2>Admin ACG Dashboard</h2>
                        <p className="muted">Live college tracking overview across activities, calendar &amp; grievances.</p>
                      </div>
                      <div className="filters">
                        <input
                          type="date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="mb-lg">
                      <CompletionDashboard
                        clients={allColleges}
                        reports={portalData.reports}
                        selectedDate={selectedDate}
                      />
                    </div>
                  </div>
                )}

                {/* VIEW 2: TRAINING DASHBOARD */}
                {dashboardTab === 'training' && (
                  <div>
                    <div className="page-head" style={{ marginTop: '0.5rem' }}>
                      <div>
                        <h2>Admin Training Dashboard</h2>
                        <p className="muted">
                          Overview &amp; detailed tracking of offline and online college training programs.
                        </p>
                      </div>
                    </div>

                    <TrainingDashboard
                      trainingDetails={portalData.trainingDetails || []}
                      allColleges={allColleges || []}
                      students={portalData.students || []}
                      trainingPrograms={portalData.trainingPrograms || []}
                      users={portalData.users || []}
                    />
                  </div>
                )}
              </section>
            )}

            {/* PANEL 2: MANAGE USERS (Merged Manage Clients & Manage Faculties) */}
            {(activePanel === 'users' || activePanel === 'clients' || activePanel === 'faculties') && (
              <section className="admin-panel">
                <div className="page-head">
                  <div>
                    <h2>Manage Users</h2>
                    <p className="muted">Manage client college directories, training programs, students, and faculty user accounts.</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span className="count-pill">{allColleges.length} Clients</span>
                    <span className="count-pill">{portalData.users.length} Users</span>
                  </div>
                </div>

                <ManageUsers
                  clients={allColleges}
                  trainingPrograms={portalData.trainingPrograms || []}
                  collegeTrainings={portalData.collegeTrainings || []}
                  trainers={portalData.trainers || []}
                  students={portalData.students || []}
                  studentPromotions={portalData.studentPromotions || []}
                  studentBatches={portalData.studentBatches || []}
                  onAddBatch={handleAddBatch}
                  onDeleteBatch={handleDeleteBatch}
                  onAddClient={handleAddClient}
                  onDeleteClient={handleDeleteClient}
                  onAddTrainingProgram={handleAddTrainingProgram}
                  onUpdateTrainingProgram={handleUpdateTrainingProgram}
                  onDeleteTrainingProgram={handleDeleteTrainingProgram}
                  onAddCollegeTraining={handleAddCollegeTraining}
                  onBulkAddCollegeTrainings={handleBulkAddCollegeTrainings}
                  onSyncCollegeTrainings={handleSyncCollegeTrainings}
                  onUpdateCollegeTraining={handleUpdateCollegeTraining}
                  onDeleteCollegeTraining={handleDeleteCollegeTraining}
                  onAddTrainer={handleAddTrainer}
                  onUpdateTrainer={handleUpdateTrainer}
                  onDeleteTrainer={handleDeleteTrainer}
                  onAddStudent={handleAddStudent}
                  onBulkAddStudents={handleBulkAddStudents}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onBulkDeleteStudents={handleBulkDeleteStudents}
                  onPromoteStudents={handlePromoteStudents}
                  onToggleStudentsStatus={handleToggleStudentsStatus}
                  faculties={portalData.users}
                  onSaveFaculty={handleSaveUser}
                  onBulkSaveFaculties={handleBulkSaveUsers}
                  onDeleteFaculty={handleDeleteUser}
                  rolePermissions={portalData.rolePermissions || {}}
                  onSaveRolePermissions={async (role, pages) => {
                    const res = await api.saveRolePermissions(role, pages);
                    if (res.ok) {
                      setPortalData((prev) => ({
                        ...prev,
                        rolePermissions: {
                          ...(prev.rolePermissions || {}),
                          [role]: pages
                        }
                      }));
                      showToast(`✓ Updated permissions for ${role.toUpperCase()} role.`);
                    }
                  }}
                />
              </section>
            )}

            {/* PANEL: ACG Details (Activities, Calendar & Grievances) */}
            {activePanel === 'acg' && (
              <section className="admin-panel">
                <div className="page-head">
                  <div>
                    <h2>ACG Details (Activities, Calendar &amp; Grievances)</h2>
                    <p className="muted">Log daily client tasks and review previous submission history.</p>
                  </div>
                </div>

                {/* Sub-Navigation Tabs */}
                <div className="tabs inline-tabs mb-lg" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`training-tab-btn ${acgSubTab === 'log' ? 'active' : ''}`}
                    onClick={() => setAcgSubTab('log')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Edit size={15} />
                    <span>Log Daily Tasks</span>
                  </button>
                  <button
                    type="button"
                    className={`training-tab-btn ${acgSubTab === 'submissions' ? 'active' : ''}`}
                    onClick={() => setAcgSubTab('submissions')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <FileText size={15} />
                    <span>Previous Submissions</span>
                    <span className="badge-count">{filteredSubmissions.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`training-tab-btn ${acgSubTab === 'grievance' ? 'active' : ''}`}
                    onClick={() => setAcgSubTab('grievance')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <AlertCircle size={15} />
                    <span>Addressing Grievance</span>
                    <span className="badge-count">{notSolvedGrievancesCount}</span>
                  </button>
                </div>

                {/* SUBTAB 1: LOG DAILY TASKS */}
                {acgSubTab === 'log' && (
                  <DailyChecklist
                    clients={allColleges}
                    reportDate={selectedDate}
                    onReportDateChange={setSelectedDate}
                    onSave={handleSaveReport}
                    isAdmin={true}
                  />
                )}

                {/* SUBTAB 2: PREVIOUS SUBMISSIONS (COMBINED CO-ORDINATOR & ADMIN) */}
                {acgSubTab === 'submissions' && (
                  <div className="card">
                    <div className="card-head wrap">
                      <div>
                        <h3>Previous Submissions</h3>
                        <p className="muted small-text">
                          All submissions from co-ordinators and admin. Admin can view and directly edit any submission.
                        </p>
                      </div>
                      <div className="filters">
                        <select
                          value={filterFaculty}
                          onChange={(e) => setFilterFaculty(e.target.value)}
                        >
                          <option value="all">All Submissions (Admin &amp; Co-ordinators)</option>
                          <option value="u-admin">System Admin</option>
                          {portalData.users
                            .filter((u) => (u.role === 'coordinator' || u.role === 'faculty') && u.id !== 'u-admin')
                            .map((f) => (
                              <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                        </select>
                        <input
                          type="date"
                          value={filterDate}
                          onChange={(e) => setFilterDate(e.target.value)}
                        />
                        {(filterFaculty !== 'all' || filterDate) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setFilterFaculty('all');
                              setFilterDate('');
                            }}
                          >
                            Clear
                          </button>
                        )}
                        {filteredSubmissions.length > 0 && (
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={
                                filteredSubmissions.length > 0 &&
                                filteredSubmissions.every((r) => selectedReportIds.includes(r.id))
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedReportIds(filteredSubmissions.map((r) => r.id));
                                } else {
                                  setSelectedReportIds([]);
                                }
                              }}
                              style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                            />
                            <span>Select All</span>
                          </label>
                        )}
                        {selectedReportIds.length > 0 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={handleBulkDeleteReports}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                          >
                            <Trash2 size={13} />
                            <span>Delete Selected ({selectedReportIds.length})</span>
                          </button>
                        )}
                        <span className="count-pill">{filteredSubmissions.length} Reports</span>
                      </div>
                    </div>

                    <div className="reports-list mt-md">
                      {filteredSubmissions.length === 0 ? (
                        <div className="empty-state">No submissions match the selected filters.</div>
                      ) : (
                        filteredSubmissions.map((r) => renderReportCard(r, true))
                      )}
                    </div>
                  </div>
                )}

                {/* SUBTAB: ADDRESSING GRIEVANCE */}
                {acgSubTab === 'grievance' && (
                  <AddressingGrievance
                    reports={portalData.reports || []}
                    users={portalData.users || []}
                    resolutions={portalData.grievanceResolutions || []}
                    onSaveResolution={handleSaveResolution}
                    onDeleteGrievance={handleDeleteGrievance}
                    onBulkDeleteGrievances={handleBulkDeleteGrievances}
                    currentUser={currentUser}
                  />
                )}
              </section>
            )}

            {/* PANEL: TRAINING DETAILS (Includes Online, Offline & Training Attendance) */}
            {(activePanel === 'training' || activePanel === 'mark-attendance') && (
              <section className="admin-panel">
                <div className="page-head">
                  <div>
                    <h2>Training Details &amp; Attendance</h2>
                    <p className="muted">
                      Online &amp; offline college training sessions, bulk Excel imports, direct attendance marking, and percentage evaluation.
                    </p>
                  </div>
                </div>

                <TrainingTable
                  trainingDetails={portalData.trainingDetails}
                  allColleges={allColleges}
                  collegeTrainings={portalData.collegeTrainings || []}
                  trainers={(portalData.users || [])
                    .filter((u) => u.role === 'trainer')
                    .map((u) => ({
                      id: u.id,
                      name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username,
                      expertise: u.department || ''
                    }))}
                  users={portalData.users || []}
                  currentUser={currentUser}
                  students={portalData.students || []}
                  studentBatches={portalData.studentBatches || []}
                  onSaveTraining={handleSaveTraining}
                  onBulkSaveTraining={handleBulkSaveTraining}
                  onDeleteTraining={handleDeleteTraining}
                  onBulkDeleteTraining={handleBulkDeleteTraining}
                  isAdmin={true}
                  initialMode={activePanel === 'mark-attendance' ? 'attendance' : undefined}
                  trainingSchedule={portalData.trainingSchedule}
                  trainingSchedules={portalData.trainingSchedules || []}
                  onSaveSchedule={handleSaveTrainingSchedule}
                  isPagePermitted={isPagePermitted}
                  isPageEditable={isPageEditable}
                  isPageActionAllowed={isPageActionAllowed}
                />
              </section>
            )}

            {/* PANEL: COLLEGE VISITS (Inbound Visits / Outbound Visits) */}
            {activePanel === 'visits' && (
              <section className="admin-panel">
                <div className="page-head">
                  <div>
                    <h2>College Visits</h2>
                    <p className="muted">
                      Track inbound and outbound faculty visits to client colleges.
                    </p>
                  </div>
                </div>

                <CollegeVisits
                  collegeVisits={portalData.collegeVisits || []}
                  allColleges={allColleges}
                  onSaveVisit={handleSaveVisit}
                  onBulkSaveVisits={handleBulkSaveVisits}
                  onDeleteVisit={handleDeleteVisit}
                  onBulkDeleteVisits={handleBulkDeleteVisits}
                  isAdmin={true}
                  visitNotesList={portalData.visitNotesList || []}
                  visitDriveItems={portalData.visitDriveItems || []}
                  onDriveItemsChange={handleDriveItemsChange}
                  currentUser={currentUser}
                  onSaveNote={handleSaveVisitNote}
                  isPagePermitted={isPagePermitted}
                  isPageEditable={isPageEditable}
                  isPageActionAllowed={isPageActionAllowed}
                  dataLoaded={hasLoadedData}
                />
              </section>
            )}
          </div>
        </main>
      ) : (
        /* USER / FACULTY / CO-ORDINATOR / TRAINER VIEW */
        <main id="faculty-view" className="faculty-layout">
          {/* Sidebar Navigation */}
          <aside className={`faculty-sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
            <div className="sidebar-header">
              <div className="faculty-nav-title">
                {currentUser.role === 'trainer' ? 'Trainer Menu' : currentUser.role === 'coordinator' ? 'Co-ordinator Menu' : `${currentUser.role.toUpperCase()} Menu`}
              </div>
              <button
                type="button"
                className="sidebar-close-btn"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                title="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="sidebar-nav">
              <ul className="faculty-nav-list">
                {(isPagePermitted('dashboard') || isPagePermitted('training-dashboard')) && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${(activePanel === 'dashboard' || activePanel === 'training-dashboard') ? 'active' : ''}`}
                      onClick={() => setActivePanel('dashboard')}
                    >
                      <span className="nav-icon"><LayoutDashboard size={17} /></span>
                      <span>Dashboard</span>
                    </button>
                  </li>
                )}
                {isPagePermitted('acg') && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${activePanel === 'acg' ? 'active' : ''}`}
                      onClick={() => setActivePanel('acg')}
                    >
                      <span className="nav-icon"><ClipboardList size={17} /></span>
                      <span>ACG Details</span>
                    </button>
                  </li>
                )}
                {SHOW_TRAINING_DETAILS && (isPagePermitted('training') || isPagePermitted('mark-attendance')) && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${(activePanel === 'training' || activePanel === 'mark-attendance') ? 'active' : ''}`}
                      onClick={() => setActivePanel('training')}
                    >
                      <span className="nav-icon"><GraduationCap size={17} /></span>
                      <span>Training Details</span>
                    </button>
                  </li>
                )}
                {isPagePermitted('visits') && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${activePanel === 'visits' ? 'active' : ''}`}
                      onClick={() => setActivePanel('visits')}
                    >
                      <span className="nav-icon"><MapPin size={17} /></span>
                      <span>College Visits</span>
                    </button>
                  </li>
                )}
                {isPagePermitted('rewards') && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${activePanel === 'rewards' ? 'active' : ''}`}
                      onClick={() => setActivePanel('rewards')}
                    >
                      <span className="nav-icon"><Award size={17} /></span>
                      <span>Rewards</span>
                    </button>
                  </li>
                )}
                {isPagePermitted('calendar') && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${activePanel === 'calendar' ? 'active' : ''}`}
                      onClick={() => setActivePanel('calendar')}
                    >
                      <span className="nav-icon"><CalendarIcon size={17} /></span>
                      <span>Calendar</span>
                    </button>
                  </li>
                )}
                {isPagePermitted('navigator') && (
                  <li>
                    <button
                      type="button"
                      className={`faculty-nav-btn ${activePanel === 'navigator' ? 'active' : ''}`}
                      onClick={() => setActivePanel('navigator')}
                    >
                      <span className="nav-icon"><Compass size={17} /></span>
                      <span>Easy Navigator</span>
                    </button>
                  </li>
                )}
              </ul>
            </nav>
          </aside>

          {/* Faculty Content Area */}
          <div className="faculty-main-content">
            {/* Top Welcome Header - only on dashboard page */}
            {(activePanel === 'dashboard' || activePanel === 'training-dashboard') && (
              <div className="top-welcome-banner">
                <h1 className="top-welcome-title">Welcome back, {currentUser?.name || 'Faculty'}</h1>
              </div>
            )}

            {/* PANEL: EASY NAVIGATOR */}
            {activePanel === 'navigator' && (
              <section className="faculty-panel">
                <EasyNavigator
                  isAdmin={isPageEditable('navigator')}
                  canCreate={isPageActionAllowed('navigator', 'create')}
                  canUpdate={isPageActionAllowed('navigator', 'update')}
                  canDelete={isPageActionAllowed('navigator', 'delete')}
                  navigatorTables={portalData.navigatorTables || []}
                  dataLoaded={hasLoadedData}
                  onSaveTables={handleSaveNavigatorTables}
                  masterFilterProps={isPagePermitted('master-filter') ? {
                    allColleges,
                    users: portalData.users || [],
                    reports: portalData.reports || [],
                    trainingDetails: portalData.trainingDetails || [],
                    collegeVisits: portalData.collegeVisits || [],
                    visitDriveItems: portalData.visitDriveItems || [],
                    grievanceResolutions: portalData.grievanceResolutions || [],
                    navigatorTables: portalData.navigatorTables || [],
                    showTrainingDetails: SHOW_TRAINING_DETAILS
                  } : null}
                />
              </section>
            )}

            {/* PANEL: CALENDAR */}
            {activePanel === 'calendar' && (
              <section className="faculty-panel">
                <CalendarPage
                  currentUser={currentUser}
                  users={portalData.users || []}
                  clients={allColleges}
                  trainingPrograms={portalData.trainingPrograms || []}
                  canManage={
                    String(currentUser?.role || '').toLowerCase() === 'admin' ||
                    String(currentUser?.role || '').toLowerCase() === 'coordinator' ||
                    isPageEditable('calendar') ||
                    isPageActionAllowed('calendar', 'create')
                  }
                  showToast={showToast}
                />
              </section>
            )}

            {/* PANEL: REWARDS */}
            {activePanel === 'rewards' && (
              <section className="faculty-panel">
                <div className="panel-header-row">
                  <div>
                    <h2>Rewards</h2>
                  </div>
                </div>
                <Rewards colleges={allColleges} />
              </section>
            )}

            {/* PANEL: COMBINED DASHBOARD FOR FACULTY / CO-ORDINATOR / TRAINER */}
            {(activePanel === 'dashboard' || activePanel === 'training-dashboard') && !isAO && (
              <section className="faculty-panel">
                {/* 2 Switcher Cards at the Top (shown if permitted) */}
                <div className="dashboard-switcher-cards">
                  {isPagePermitted('dashboard_acg') && (
                    <div
                      className={`dashboard-nav-card ${dashboardTab === 'acg' ? 'active' : ''}`}
                      onClick={() => {
                        setDashboardTab('acg');
                        setActivePanel('dashboard');
                      }}
                    >
                      <div className="dashboard-nav-card-icon" style={{ background: 'linear-gradient(135deg, #eef2ff, #e0e7ff)', color: '#4f46e5' }}>
                        <Activity size={26} />
                      </div>
                      <div className="dashboard-nav-card-info">
                        <div className="dashboard-nav-card-header">
                          <h3>ACG Dashboard</h3>
                          <span className="dashboard-card-status-pill">
                            {dashboardTab === 'acg' ? 'Active View' : 'Switch'}
                          </span>
                        </div>
                        <p className="dashboard-nav-card-desc">
                          Live status of assigned college activities, calendar &amp; grievances
                        </p>
                        <div className="dashboard-nav-card-meta">
                          <span className="dashboard-nav-meta-tag">{facultyClients.length} Assigned Colleges</span>
                          {false && (
                            <span className="dashboard-nav-meta-link">
                              Open ACG Dashboard <ArrowRight size={14} />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {false && isPagePermitted('dashboard_training') && (
                    <div
                      className={`dashboard-nav-card ${dashboardTab === 'training' ? 'active' : ''}`}
                      onClick={() => {
                        setDashboardTab('training');
                      }}
                    >
                      <div className="dashboard-nav-card-icon" style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)', color: '#7c3aed' }}>
                        <GraduationCap size={26} />
                      </div>
                      <div className="dashboard-nav-card-info">
                        <div className="dashboard-nav-card-header">
                          <h3>Training Dashboard</h3>
                          <span className="dashboard-card-status-pill">
                            {dashboardTab === 'training' ? 'Active View' : 'Switch'}
                          </span>
                        </div>
                        <p className="dashboard-nav-card-desc">
                          Offline &amp; online sessions, student strength, attendees count &amp; trainer metrics
                        </p>
                        <div className="dashboard-nav-card-meta">
                          <span className="dashboard-nav-meta-tag">{trainingCoursesCount} Training Courses</span>
                          <span className="dashboard-nav-meta-link">
                            Open Training Dashboard <ArrowRight size={14} />
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* VIEW 1: ACG DASHBOARD */}
                {dashboardTab === 'acg' && isPagePermitted('dashboard_acg') && (
                  <div>
                    <div className="page-head" style={{ marginTop: '0.5rem' }}>
                      <div>
                        <h2>Faculty ACG Dashboard</h2>
                        <p className="muted">
                          Live status of college activities, calendar &amp; grievances for the selected date.
                        </p>
                      </div>
                      <div className="field inline-date">
                        <label>Report Date</label>
                        <input
                          type="date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="mb-lg">
                      <CompletionDashboard
                        clients={facultyClients}
                        reports={portalData.reports}
                        selectedDate={selectedDate}
                      />
                    </div>
                  </div>
                )}

                {/* VIEW 2: TRAINING DASHBOARD FOR FACULTY */}
                {dashboardTab === 'training' && isPagePermitted('dashboard_training') && (
                  <div>
                    <div className="page-head" style={{ marginTop: '0.5rem' }}>
                      <div>
                        <h2>Faculty Training Dashboard</h2>
                        <p className="muted">
                          Overview &amp; detailed tracking of offline and online college training programs.
                        </p>
                      </div>
                    </div>

                    <TrainingDashboard
                      trainingDetails={portalData.trainingDetails || []}
                      allColleges={allColleges || []}
                      students={portalData.students || []}
                      trainingPrograms={portalData.trainingPrograms || []}
                      users={portalData.users || []}
                    />
                  </div>
                )}
              </section>
            )}

            {/* PANEL: ACG Details (Activities, Calendar & Grievances) */}
            {activePanel === 'acg' && (
              <section className="faculty-panel">
                <div className="page-head">
                  <div>
                    <h2>ACG Details (Activities, Calendar &amp; Grievances)</h2>
                    <p className="muted">Log your assigned college tasks and view your past submission history.</p>
                  </div>
                </div>

                {/* Sub-Navigation Tabs */}
                <div className="tabs inline-tabs mb-lg" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                  {isPagePermitted('acg_log') && (
                    <button
                      type="button"
                      className={`training-tab-btn ${acgSubTab === 'log' ? 'active' : ''}`}
                      onClick={() => setAcgSubTab('log')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <Edit size={15} />
                      <span>Log Daily Tasks</span>
                    </button>
                  )}
                  {isPagePermitted('acg_submissions') && (
                    <button
                      type="button"
                      className={`training-tab-btn ${acgSubTab === 'myreports' ? 'active' : ''}`}
                      onClick={() => setAcgSubTab('myreports')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <History size={15} />
                      <span>My Previous Submissions</span>
                      <span className="badge-count">{facultyMyReports.length}</span>
                    </button>
                  )}
                  {isPagePermitted('acg_grievance') && (
                    <button
                      type="button"
                      className={`training-tab-btn ${acgSubTab === 'grievance' ? 'active' : ''}`}
                      onClick={() => setAcgSubTab('grievance')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <AlertCircle size={15} />
                      <span>Addressing Grievance</span>
                      <span className="badge-count">{notSolvedGrievancesCount}</span>
                    </button>
                  )}
                </div>

                {/* SUBTAB 1: LOG TASKS */}
                {acgSubTab === 'log' && isPagePermitted('acg_log') && (
                  <DailyChecklist
                    clients={facultyClients}
                    reportDate={selectedDate}
                    onReportDateChange={setSelectedDate}
                    onSave={handleSaveReport}
                    isAdmin={false}
                    canEdit={isPageActionAllowed('acg_log', 'create') || isPageActionAllowed('acg_log', 'update')}
                  />
                )}

                {/* SUBTAB 2: MY PREVIOUS SUBMISSIONS */}
                {acgSubTab === 'myreports' && isPagePermitted('acg_submissions') && (
                  <div className="card">
                    <div className="card-head">
                      <div>
                        <h3>My Previous Submissions</h3>
                        <p className="muted small-text">History of all submissions you have saved.</p>
                      </div>
                      <span className="count-pill">{facultyMyReports.length} Reports</span>
                    </div>
                    <div className="reports-list mt-md">
                      {facultyMyReports.length === 0 ? (
                        <div className="empty-state">
                          No submissions logged yet. Use the "Log Daily Tasks" tab to submit daily updates.
                        </div>
                      ) : (
                        facultyMyReports.map((r) => renderReportCard(r, false))
                      )}
                    </div>
                  </div>
                )}

                {/* SUBTAB: ADDRESSING GRIEVANCE FOR FACULTY */}
                {acgSubTab === 'grievance' && isPagePermitted('acg_grievance') && (
                  <AddressingGrievance
                    reports={portalData.reports || []}
                    users={portalData.users || []}
                    resolutions={portalData.grievanceResolutions || []}
                    onSaveResolution={handleSaveResolution}
                    onDeleteGrievance={handleDeleteGrievance}
                    onBulkDeleteGrievances={handleBulkDeleteGrievances}
                    currentUser={currentUser}
                    canEdit={isPageActionAllowed('acg_grievance', 'update')}
                  />
                )}
              </section>
            )}

            {/* PANEL: TRAINING DETAILS FOR FACULTY & AO */}
            {(activePanel === 'training' || activePanel === 'mark-attendance') && (
              <section className="faculty-panel">
                <div className="page-head">
                  <div>
                    <h2>{isAO ? 'Training & Attendance' : 'Training Details & Attendance'}</h2>
                    <p className="muted">
                      {isAO
                        ? 'Direct student attendance marking, individual percentage tracking, and training schedules.'
                        : 'Online & Offline training offered to client colleges. View, search, export to Excel, or mark attendance.'}
                      {isAO && permittedColleges.length > 0 && (
                        <span style={{ display: 'inline-block', marginLeft: '0.5rem', color: 'var(--primary)', fontWeight: 600 }}>
                          (Mapped College: {permittedColleges.join(', ')})
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <TrainingTable
                  trainingDetails={isAO ? aoTrainingDetails : portalData.trainingDetails}
                  allColleges={isAO ? permittedColleges : allColleges}
                  collegeTrainings={portalData.collegeTrainings || []}
                  trainers={(portalData.users || [])
                    .filter((u) => u.role === 'trainer')
                    .map((u) => ({
                      id: u.id,
                      name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username,
                      expertise: u.department || ''
                    }))}
                  users={portalData.users || []}
                  currentUser={currentUser}
                  students={isAO ? aoStudents : (portalData.students || [])}
                  studentBatches={portalData.studentBatches || []}
                  onSaveTraining={handleSaveTraining}
                  onBulkSaveTraining={handleBulkSaveTraining}
                  onDeleteTraining={handleDeleteTraining}
                  onBulkDeleteTraining={handleBulkDeleteTraining}
                  isAdmin={false}
                  initialMode={undefined}
                  trainingSchedule={portalData.trainingSchedule}
                  trainingSchedules={portalData.trainingSchedules || []}
                  onSaveSchedule={handleSaveTrainingSchedule}
                  isPagePermitted={isPagePermitted}
                  isPageEditable={isPageEditable}
                  isPageActionAllowed={isPageActionAllowed}
                />
              </section>
            )}

            {/* PANEL: COLLEGE VISITS FOR FACULTY */}
            {activePanel === 'visits' && (
              <section className="faculty-panel">
                <div className="page-head">
                  <div>
                    <h2>College Visits</h2>
                    <p className="muted">
                      Inbound and outbound faculty visits to client colleges.
                    </p>
                  </div>
                </div>

                <CollegeVisits
                  collegeVisits={portalData.collegeVisits || []}
                  allColleges={allColleges}
                  onSaveVisit={handleSaveVisit}
                  onBulkSaveVisits={handleBulkSaveVisits}
                  onDeleteVisit={handleDeleteVisit}
                  onBulkDeleteVisits={handleBulkDeleteVisits}
                  isAdmin={false}
                  visitNotesList={portalData.visitNotesList || []}
                  visitDriveItems={portalData.visitDriveItems || []}
                  onDriveItemsChange={handleDriveItemsChange}
                  currentUser={currentUser}
                  onSaveNote={handleSaveVisitNote}
                  isPagePermitted={isPagePermitted}
                  isPageEditable={isPageEditable}
                  isPageActionAllowed={isPageActionAllowed}
                  dataLoaded={hasLoadedData}
                />
              </section>
            )}
          </div>
        </main>
      )}

      {/* EDIT SUBMISSION MODAL */}
      {editingReport && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingReport(null);
          }}
        >
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h3>Edit Submission</h3>
                <p className="muted small-text">
                  Modify submission date, activities, calendar status, or grievance details.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingReport(null)}
              >
                &times;
              </button>
            </div>

            <form className="stack-md mt-md" onSubmit={handleSaveModalEdit} noValidate>
              {/* Date Edit Field */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.8rem',
                  background: 'var(--primary-soft)',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(89, 69, 237, 0.2)'
                }}
              >
                <label style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                  Submission Date:
                </label>
                <input
                  type="date"
                  required
                  value={editDateDraft}
                  onChange={(e) => setEditDateDraft(e.target.value)}
                  style={{
                    padding: '0.4rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid #d1d5db',
                    fontSize: '0.9rem',
                    background: '#ffffff',
                    fontWeight: 600,
                    color: '#1f2937'
                  }}
                />
              </div>

              <div className="stack-md" style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: '0.4rem' }}>
                {editClientsDraft.map((client, idx) => (
                  <div key={client.name} className="card" style={{ padding: '0.8rem' }}>
                    <strong>{client.name}</strong>

                    {/* Year Activities */}
                    <div className="mt-md">
                      <span className="small-text muted">Year-wise Activities:</span>
                      {ACTIVITY_YEARS.map((y) => {
                        const yr = client.activityYears?.[y.key] || { status: '', remarks: '' };
                        return (
                          <div key={y.key} className="activity-year-box mt-md">
                            <div className="activity-year-header">
                              <span className="activity-year-label">{y.label}</span>
                              <div className="status-group">
                                <label className="choice-card">
                                  <input
                                    type="radio"
                                    name={`edit-act-${idx}-${y.key}`}
                                    value="not_initiated"
                                    checked={yr.status === 'not_initiated'}
                                    onChange={() => updateEditActStatus(idx, y.key, 'not_initiated')}
                                  />
                                  <span>Not Initiated</span>
                                </label>
                                <label className="choice-card">
                                  <input
                                    type="radio"
                                    name={`edit-act-${idx}-${y.key}`}
                                    value="ongoing"
                                    checked={yr.status === 'ongoing'}
                                    onChange={() => updateEditActStatus(idx, y.key, 'ongoing')}
                                  />
                                  <span style={{ color: '#d97706', fontWeight: 600 }}>Ongoing</span>
                                </label>
                                <label className="choice-card">
                                  <input
                                    type="radio"
                                    name={`edit-act-${idx}-${y.key}`}
                                    value="completed"
                                    checked={yr.status === 'completed'}
                                    onChange={() => updateEditActStatus(idx, y.key, 'completed')}
                                  />
                                  <span style={{ color: 'var(--success)', fontWeight: 600 }}>Completed</span>
                                </label>
                                <label className="choice-card">
                                  <input
                                    type="radio"
                                    name={`edit-act-${idx}-${y.key}`}
                                    value=""
                                    checked={!yr.status}
                                    onChange={() => updateEditActStatus(idx, y.key, '')}
                                  />
                                  <span className="muted">None / Skip</span>
                                </label>
                              </div>
                            </div>
                            <input
                              type="text"
                              className="mt-md"
                              placeholder={`General remarks for ${client.name} (${y.label}) - Optional`}
                              value={yr.remarks || ''}
                              onChange={(e) => updateEditActRemarks(idx, y.key, e.target.value)}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Calendar */}
                    <div className="mt-md">
                      <span className="small-text muted">Calendar Status:</span>
                      <div className="status-group mt-md">
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-cal-${idx}`}
                            value="not_initiated"
                            checked={client.calendarStatus === 'not_initiated'}
                            onChange={() => updateEditCalStatus(idx, 'not_initiated')}
                          />
                          <span>Not Initiated</span>
                        </label>
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-cal-${idx}`}
                            value="ongoing"
                            checked={client.calendarStatus === 'ongoing'}
                            onChange={() => updateEditCalStatus(idx, 'ongoing')}
                          />
                          <span style={{ color: '#d97706', fontWeight: 600 }}>Ongoing</span>
                        </label>
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-cal-${idx}`}
                            value="completed"
                            checked={client.calendarStatus === 'completed'}
                            onChange={() => updateEditCalStatus(idx, 'completed')}
                          />
                          <span style={{ color: 'var(--success)', fontWeight: 600 }}>Completed</span>
                        </label>
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-cal-${idx}`}
                            value=""
                            checked={!client.calendarStatus}
                            onChange={() => updateEditCalStatus(idx, '')}
                          />
                          <span className="muted">None / Skip</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        className="mt-md"
                        placeholder={`General remarks for ${client.name} (Calendar) - Optional`}
                        value={client.calendarRemarks || ''}
                        onChange={(e) => updateEditCalRemarks(idx, e.target.value)}
                      />
                    </div>

                    {/* Grievances */}
                    <div className="mt-md">
                      <span className="small-text muted">Grievance Status:</span>
                      <div className="status-group mt-md">
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-griev-${idx}`}
                            value="yes"
                            checked={client.grievanceStatus === 'yes'}
                            onChange={() => updateEditGrievStatus(idx, 'yes')}
                          />
                          <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Yes</span>
                        </label>
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-griev-${idx}`}
                            value="no"
                            checked={client.grievanceStatus === 'no'}
                            onChange={() => updateEditGrievStatus(idx, 'no')}
                          />
                          <span>No</span>
                        </label>
                        <label className="choice-card">
                          <input
                            type="radio"
                            name={`edit-griev-${idx}`}
                            value=""
                            checked={!client.grievanceStatus}
                            onChange={() => updateEditGrievStatus(idx, '')}
                          />
                          <span className="muted">Not Marked</span>
                        </label>
                      </div>
                      {client.grievanceStatus === 'yes' && (
                        <textarea
                          rows={2}
                          className="mt-md"
                          placeholder={`Grievance details for ${client.name} *`}
                          value={client.grievance || ''}
                          onChange={(e) => updateEditGrievText(idx, e.target.value)}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="submit-bar mt-md" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                {editError && <p className="error-text" role="alert">{editError}</p>}
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={isSavingEdit}
                  onClick={() => setEditingReport(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingEdit}>
                  {isSavingEdit ? 'Saving Changes...' : 'Save Changes to Sheet & MySQL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
