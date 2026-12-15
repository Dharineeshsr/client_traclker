import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, FileSpreadsheet, Globe, MapPin, Trash2, Plus, CheckSquare, Square, Edit, X, Users, UserCheck, CalendarCheck, BarChart3, Filter, Search, Clock, History, CheckCircle2, FileText, CalendarDays, Check, ChevronDown, ChevronUp, Bell, CheckCircle, XCircle } from 'lucide-react';
import { TrainingScheduleEditor } from './TrainingScheduleEditor';

export const SEMESTERS_BY_YEAR = {
  'First Year': ['Sem 1', 'Sem 2'],
  'Second Year': ['Sem 3', 'Sem 4'],
  'Third Year': ['Sem 5', 'Sem 6'],
  'Fourth Year': ['Sem 7', 'Sem 8'],
  '1st Year': ['Sem 1', 'Sem 2'],
  '2nd Year': ['Sem 3', 'Sem 4'],
  '3rd Year': ['Sem 5', 'Sem 6'],
  '4th Year': ['Sem 7', 'Sem 8'],
  '1': ['Sem 1', 'Sem 2'],
  '2': ['Sem 3', 'Sem 4'],
  '3': ['Sem 5', 'Sem 6'],
  '4': ['Sem 7', 'Sem 8']
};

export const getSemestersForYear = (yr) => {
  if (!yr) return [];
  const trimmed = String(yr).trim();
  if (SEMESTERS_BY_YEAR[trimmed]) return SEMESTERS_BY_YEAR[trimmed];
  const lower = trimmed.toLowerCase();
  if (lower.includes('first') || lower.includes('1')) return ['Sem 1', 'Sem 2'];
  if (lower.includes('second') || lower.includes('2')) return ['Sem 3', 'Sem 4'];
  if (lower.includes('third') || lower.includes('3')) return ['Sem 5', 'Sem 6'];
  if (lower.includes('fourth') || lower.includes('4')) return ['Sem 7', 'Sem 8'];
  return [];
};

export function TrainingTable({
  trainingDetails = [],
  allColleges = [],
  collegeTrainings = [],
  trainers = [],
  users = [],
  currentUser = null,
  students = [],
  studentBatches = [],
  onSaveTraining,
  onBulkSaveTraining,
  onDeleteTraining,
  onBulkDeleteTraining,
  isAdmin = false,
  initialMode = null,
  trainingSchedule = null,
  trainingSchedules = [],
  onSaveSchedule = null,
  isPagePermitted = () => true,
  isPageEditable = () => true,
  isPageActionAllowed = null
}) {
  const checkAction = (pageId, action) =>
    isAdmin || (isPageActionAllowed ? isPageActionAllowed(pageId, action) : isPageEditable(pageId));

  const canEditSchedule = checkAction('training_schedule', 'update') || checkAction('training_schedule', 'create');
  const canCreateOnline = checkAction('training_online', 'create');
  const canUpdateOnline = checkAction('training_online', 'update');
  const canDeleteOnline = checkAction('training_online', 'delete');
  const canEditOnline = canCreateOnline || canUpdateOnline || canDeleteOnline;
  const canCreateOffline = checkAction('training_offline', 'create');
  const canUpdateOffline = checkAction('training_offline', 'update');
  const canDeleteOffline = checkAction('training_offline', 'delete');
  const canEditOffline = canCreateOffline || canUpdateOffline || canDeleteOffline;
  const canEditMarkAttendance = checkAction('training_mark', 'create') || checkAction('training_mark', 'update');
  const isAttendanceModule = initialMode === 'attendance' || initialMode === 'attendance-module';
  const [attendanceTab, setAttendanceTab] = useState('mark'); // 'mark' | 'summary'
  const [attendanceTypeFilter, setAttendanceTypeFilter] = useState('all'); // 'all' | 'online' | 'offline'
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState('all'); // 'all' | 'zero' | 'marked'
  const [attendanceCollegeFilter, setAttendanceCollegeFilter] = useState('');
  const [attendanceSearchQuery, setAttendanceSearchQuery] = useState('');

  // Filters for "training attendance" overview / summary tab
  const [reportCollege, setReportCollege] = useState('');
  const [reportYear, setReportYear] = useState('');
  const [reportSem, setReportSem] = useState('');
  const [reportBatch, setReportBatch] = useState('');
  const [reportDept, setReportDept] = useState('');
  const [reportTraining, setReportTraining] = useState('');
  const [reportTrainingType, setReportTrainingType] = useState('ALL'); // 'ALL' | 'online' | 'offline'
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [reportPctValue, setReportPctValue] = useState(''); // e.g. "75"
  const [reportPctOperator, setReportPctOperator] = useState('>='); // '>=' | '<=' | '='

  // Attendance modal state: { trainingId: string, item: object, attendanceMap: { [studentId]: boolean } }
  const [attendanceModal, setAttendanceModal] = useState(null);
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceDeptFilter, setAttendanceDeptFilter] = useState('ALL');
  const [summaryPage, setSummaryPage] = useState(1);
  const [summaryPageSize, setSummaryPageSize] = useState(50);

  // Determine default mode based on permissions if initialMode is not given or not permitted
  const getDefaultPermittedMode = () => {
    if (isAttendanceModule) return 'attendance';
    if (initialMode && isPagePermitted(`training_${initialMode}`)) return initialMode;
    if (isPagePermitted('training_schedule')) return 'schedule';
    if (isPagePermitted('training_online')) return 'online';
    if (isPagePermitted('training_offline')) return 'offline';
    if (isPagePermitted('training_mark')) return 'attendance';
    if (isPagePermitted('training_summary')) return 'summary';
    return 'online';
  };

  const [mode, setMode] = useState(getDefaultPermittedMode); // 'schedule' | 'online' | 'offline' | 'attendance' | 'summary'

  useEffect(() => {
    if (initialMode) {
      if (initialMode === 'attendance' || initialMode === 'attendance-module') {
        setMode('attendance');
      } else {
        setMode(initialMode);
      }
    } else {
      setMode((prev) => {
        // If current mode is not permitted, switch to first permitted
        const currentPermKey = prev === 'attendance' ? 'training_mark' : (prev === 'summary' ? 'training_summary' : `training_${prev}`);
        if (!isPagePermitted(currentPermKey)) {
          return getDefaultPermittedMode();
        }
        return prev;
      });
    }
  }, [initialMode, isPagePermitted]);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingItem, setEditingItem] = useState(null);

  // Form fields
  const [duration, setDuration] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [time, setTime] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [year, setYear] = useState('');
  const [sem, setSem] = useState('');
  const [training, setTraining] = useState('');
  const [strength, setStrength] = useState('');
  const [trainer, setTrainer] = useState('');
  // Assigned AO (Attendance Officer) & Timeline for Add form
  const [assignedAoId, setAssignedAoId] = useState('');
  const [assignedAoName, setAssignedAoName] = useState('');
  const [attendanceDeadlineDate, setAttendanceDeadlineDate] = useState('');
  const [attendanceEndDate, setAttendanceEndDate] = useState('');
  const [attendanceStartTime, setAttendanceStartTime] = useState('');
  const [attendanceEndTime, setAttendanceEndTime] = useState('');
  const [attendanceDeadlineTime, setAttendanceDeadlineTime] = useState('');
  const [isTimingCommitted, setIsTimingCommitted] = useState(false); // only true after user clicks "Assign" inside the drawer
  const [assignAttendanceOpen, setAssignAttendanceOpen] = useState(false);

  // Selected attendance student IDs for the creation form: Set or Array
  const [formAttendance, setFormAttendance] = useState([]);
  const [formAttendanceOpen, setFormAttendanceOpen] = useState(false);
  const [formAttendanceSearch, setFormAttendanceSearch] = useState('');
  const [formAttendanceDept, setFormAttendanceDept] = useState('ALL');

  // Safe parser for JSON fields
  const parseJsonField = (val, defaultVal = []) => {
    if (!val) return defaultVal;
    if (typeof val === 'object') return val;
    try {
      return JSON.parse(val);
    } catch {
      return defaultVal;
    }
  };

  // Calculate duration in days between two YYYY-MM-DD dates
  const calculateDaysDuration = (startStr, endStr) => {
    if (!startStr || !endStr) return '';
    try {
      const d1 = new Date(startStr);
      const d2 = new Date(endStr);
      const diffMs = d2 - d1;
      if (isNaN(diffMs)) return '';
      const days = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
      if (days <= 0) return '';
      return days === 1 ? '1 Day' : `${days} Days`;
    } catch (e) {
      return '';
    }
  };

  // Helper to expand a startDate and endDate range into an array of date strings ['YYYY-MM-DD', ...]
  const getTrainingDateRange = (startDateStr, endDateStr) => {
    const start = (startDateStr || '').trim().slice(0, 10);
    const end = (endDateStr || '').trim().slice(0, 10);
    if (!start && !end) return [];
    if (!end || start === end) return [start || end];
    if (!start) return [end];
    try {
      const dates = [];
      const current = new Date(`${start}T00:00:00Z`);
      const endDt = new Date(`${end}T00:00:00Z`);
      if (isNaN(current.getTime()) || isNaN(endDt.getTime())) return [start];
      // Cap at 60 days to prevent runaway loops if date input is invalid
      let count = 0;
      while (current <= endDt && count < 60) {
        dates.push(current.toISOString().split('T')[0]);
        current.setUTCDate(current.getUTCDate() + 1);
        count++;
      }
      return dates.length > 0 ? dates : [start];
    } catch (e) {
      return [start];
    }
  };

  // Auto-calculate offline duration when startDate or endDate changes in creation form
  useEffect(() => {
    if (mode === 'offline') {
      const autoDur = calculateDaysDuration(startDate, endDate);
      if (autoDur) {
        setDuration(autoDur);
      }
    }
  }, [mode, startDate, endDate]);

  // Assign Attendance Modal for existing row
  const [rowAssignModal, setRowAssignModal] = useState(null);

  // Extension request modal for AO: { training: object, frozenOptions: array }
  const [extensionModal, setExtensionModal] = useState(null);
  const [extensionTargetDates, setExtensionTargetDates] = useState([]);
  const [extensionReason, setExtensionReason] = useState('');
  const [extensionRequestedTime, setExtensionRequestedTime] = useState('');

  // Review Extension Modal for coordinator/admin: { training: object, request: object }
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNewDate, setReviewNewDate] = useState('');
  const [reviewNewStartTime, setReviewNewStartTime] = useState('');
  const [reviewNewEndTime, setReviewNewEndTime] = useState('');
  const [isExtensionsExpanded, setIsExtensionsExpanded] = useState(false);

  // User role check
  const isAOUser = ((currentUser?.role || '').toLowerCase() === 'ao');
  const canManageTiming = !isAOUser; // Admins and Co-ordinators can approve/assign timing

  // All available AO (Attendance Officer) users
  const aoUsers = useMemo(() => {
    return (users || []).filter((u) => (u.role || '').toLowerCase() === 'ao');
  }, [users]);

  // All required fields checked before Assign Timing becomes visible:
  // Date, Time (for online: startTime/endTime, for offline: duration or start/end dates), College Name, Year, Semester (if applicable), Training Name, Strength, Trainer Name
  const isReadyToAssignTiming = useMemo(() => {
    const hasCollege = !!(collegeName || '').trim();
    const hasYear = !!(year || '').trim();
    const sems = getSemestersForYear(year);
    const hasSem = sems.length === 0 || !!(sem || '').trim();
    const hasTraining = !!(training || '').trim();
    const hasStrength = !!(strength || '').trim();
    const hasTrainer = !!(trainer || '').trim();

    if (!hasCollege || !hasYear || !hasSem || !hasTraining || !hasStrength || !hasTrainer) {
      return false;
    }

    if (mode === 'online') {
      const hasDate = !!(duration || '').trim();
      const hasTime = !!(startTime && endTime) || !!(time || '').trim();
      return hasDate && hasTime;
    } else {
      // offline: duration or start/end dates
      const hasDate = !!(duration || '').trim() || !!(startDate && endDate);
      return hasDate;
    }
  }, [mode, collegeName, year, sem, training, strength, trainer, duration, startTime, endTime, time, startDate, endDate]);

  // AO users mapped to the currently selected college
  const mappedAOsForSelectedCollege = useMemo(() => {
    if (!collegeName) return [];
    return aoUsers.filter((ao) => {
      const cls = (ao.clients || []).map((c) => c.trim().toLowerCase());
      return cls.includes(collegeName.trim().toLowerCase());
    });
  }, [aoUsers, collegeName]);

  // Mapped trainings for currently selected college
  const mappedTrainingsForCollege = useMemo(() => {
    if (!collegeName) return [];
    const list = collegeTrainings
      .filter((ct) => (ct.collegeName || '').trim().toLowerCase() === collegeName.trim().toLowerCase())
      .map((ct) => ct.trainingName);
    return Array.from(new Set(list)).sort();
  }, [collegeName, collegeTrainings]);

  // When college changes, if mapped trainings exist, set default or let user choose
  useEffect(() => {
    if (collegeName && mappedTrainingsForCollege.length > 0) {
      if (!training || !mappedTrainingsForCollege.includes(training)) {
        setTraining(mappedTrainingsForCollege[0]);
      }
    }
  }, [collegeName, mappedTrainingsForCollege]);

  // Helper to process bulk attendance from Excel / CSV file
  // Accepts a File and an array of target student objects { id, registerNo, studentName, ... }
  // Calls onMatchedIds([ matchedIds... ], stats)
  const processAttendanceFile = (file, availableStudents, onMatchedIds) => {
    if (!file || !availableStudents || availableStudents.length === 0) {
      alert('Please select a valid file and ensure students are registered for this college & year.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (!json || json.length === 0) {
          alert('Uploaded file is empty.');
          return;
        }

        // Collect all identifiers (Register numbers, Student names, or status)
        // Normalize strings
        const clean = (val) => String(val || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

        // Map existing students by clean register_no and clean student_name
        const regMap = new Map();
        const nameMap = new Map();
        availableStudents.forEach((s) => {
          if (s.registerNo) regMap.set(clean(s.registerNo), s.id);
          if (s.studentName) nameMap.set(clean(s.studentName), s.id);
        });

        const matchedIds = new Set();
        let totalRowsRead = 0;

        // Inspect header or treat entire sheet
        // Check if any row has 'present', 'p', 'yes', '1' or simply matches register numbers
        json.forEach((row, rowIdx) => {
          if (!Array.isArray(row) || row.length === 0) return;
          totalRowsRead++;

          // Look at every cell in the row
          let rowMatchedStudentId = null;
          let rowStatusPresent = null; // null = unspecified, true = marked present, false = marked absent

          row.forEach((cell) => {
            const strVal = String(cell || '').trim();
            const cleanedCell = clean(strVal);
            if (!cleanedCell) return;

            // Check if cell is an explicit attendance status
            const lower = strVal.toLowerCase();
            if (['p', 'present', 'yes', 'y', '1', 'attended'].includes(lower)) {
              rowStatusPresent = true;
            } else if (['a', 'absent', 'no', 'n', '0'].includes(lower)) {
              rowStatusPresent = false;
            }

            // Check if cell matches a known register number
            if (regMap.has(cleanedCell)) {
              rowMatchedStudentId = regMap.get(cleanedCell);
            } else if (nameMap.has(cleanedCell)) {
              rowMatchedStudentId = nameMap.get(cleanedCell);
            }
          });

          // If a student was identified in this row:
          // If status is explicitly 'absent', do not mark present.
          // Otherwise, if student appears in the list (or is marked present), mark them!
          if (rowMatchedStudentId) {
            if (rowStatusPresent !== false) {
              matchedIds.add(rowMatchedStudentId);
            }
          }
        });

        if (matchedIds.size === 0) {
          alert(
            `No matching students found in the file.\n` +
            `Ensure the file has a column with Register Numbers or Student Names matching the registered students.`
          );
        } else {
          onMatchedIds(Array.from(matchedIds));
          alert(`Successfully marked ${matchedIds.size} student(s) present from file!`);
        }
      } catch (err) {
        console.error('Error parsing attendance file:', err);
        alert('Failed to read attendance file. Please upload a valid .xlsx or .csv.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Helper to download sample Excel template for attendance
  const downloadAttendanceTemplate = (studentsList, colName, yr) => {
    const workbook = XLSX.utils.book_new();
    const rows = (studentsList && studentsList.length > 0)
      ? studentsList.map((s) => ({
        'Register No': s.registerNo || '',
        'Student Name': s.studentName || '',
        'Department': s.department || '',
        'Attendance (Present/Absent)': 'Absent'
      }))
      : [
        { 'Register No': '821725243001', 'Student Name': 'SAMPLE STUDENT', 'Department': 'CSE', 'Attendance (Present/Absent)': 'Absent' }
      ];

    const worksheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');
    const safeCol = (colName || 'College').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeYr = (yr || 'Year').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(workbook, `Attendance_Template_${safeCol}_${safeYr}.xlsx`);
  };
  const parseAttendance = (att) => {
    if (!att) return [];
    if (Array.isArray(att)) return att;
    if (typeof att === 'object') {
      // If day-wise attendance map { "YYYY-MM-DD": [ids...] } or { days: { ... } }
      const days = att.days || att;
      const allIds = new Set();
      Object.values(days).forEach((v) => {
        if (Array.isArray(v)) v.forEach((id) => allIds.add(id));
      });
      return Array.from(allIds);
    }
    if (typeof att === 'string') {
      try {
        const parsed = JSON.parse(att);
        if (Array.isArray(parsed)) return parsed;
        if (typeof parsed === 'object' && parsed !== null) {
          const days = parsed.days || parsed;
          const allIds = new Set();
          Object.values(days).forEach((v) => {
            if (Array.isArray(v)) v.forEach((id) => allIds.add(id));
          });
          return Array.from(allIds);
        }
        return [];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  // Helper to extract day-wise map from attendance field: { "2026-11-24": [...ids], ... }
  const parseDayWiseAttendance = (att, defaultDate = '') => {
    let parsedObj = null;
    if (att && typeof att === 'object' && !Array.isArray(att)) {
      parsedObj = att.days || att;
    } else if (typeof att === 'string') {
      try {
        const json = JSON.parse(att);
        if (json && typeof json === 'object' && !Array.isArray(json)) {
          parsedObj = json.days || json;
        } else if (Array.isArray(json)) {
          parsedObj = defaultDate ? { [defaultDate]: json } : { default: json };
        }
      } catch (e) {
        parsedObj = {};
      }
    } else if (Array.isArray(att)) {
      parsedObj = defaultDate ? { [defaultDate]: att } : { default: att };
    }
    return parsedObj || {};
  };

  const visibleStudents = useMemo(
    () => (students || []).filter((s) => (s.status || 'active').toLowerCase() !== 'inactive'),
    [students]
  );

  // Shared helper: matches active students for a training's college, year, and optional semester,
  // while preserving non-inactive student IDs already recorded in attendance (even after promotion/graduation).
  const matchStudentsForTraining = (allStudents, colVal, yrVal, semVal = '', recordedIds = null) => {
    if (!colVal || !yrVal) return [];
    const norm = (s) => (s || '').trim().toLowerCase();
    const selCol = norm(colVal);
    const selYr = norm(yrVal);
    const selSem = norm(semVal);

    const activeYearMatches = (allStudents || []).filter((s) => {
      const st = norm(s.status || 'active');
      const isGraduatedOrInactive = st === 'inactive' || st === 'graduated' || norm(s.year) === 'graduated';
      if (isGraduatedOrInactive) return false;
      const matchCol = norm(s.collegeName) === selCol;
      const sYr = norm(s.year);
      const matchYr = sYr === selYr ||
        (selYr.includes('first') && (sYr === '1' || sYr.includes('first') || sYr.includes('1st'))) ||
        (selYr.includes('second') && (sYr === '2' || sYr.includes('second') || sYr.includes('2nd'))) ||
        (selYr.includes('third') && (sYr === '3' || sYr.includes('third') || sYr.includes('3rd'))) ||
        (selYr.includes('fourth') && (sYr === '4' || sYr.includes('fourth') || sYr.includes('4th')));
      return matchCol && matchYr;
    });

    let scoped = activeYearMatches;
    if (selSem) {
      const semFiltered = activeYearMatches.filter((s) => norm(s.sem) === selSem);
      if (semFiltered.length > 0) {
        scoped = semFiltered;
      }
    }

    if (recordedIds && recordedIds.size > 0) {
      const seen = new Set(scoped.map((s) => String(s.id)));
      const extras = (allStudents || []).filter(
        (s) =>
          (s.status || 'active').toLowerCase() !== 'inactive' &&
          recordedIds.has(String(s.id)) &&
          !seen.has(String(s.id))
      );
      if (extras.length > 0) {
        return [...scoped, ...extras];
      }
    }

    return scoped;
  };

  // Matching students for the ADD FORM based on selected College Name, Year, and Semester
  const formMatchingStudents = useMemo(() => {
    return matchStudentsForTraining(visibleStudents, collegeName, year, sem);
  }, [visibleStudents, collegeName, year, sem]);

  // Distinct departments for formMatchingStudents
  const formDepartments = useMemo(() => {
    const set = new Set();
    formMatchingStudents.forEach((s) => {
      if (s.department && s.department.trim()) set.add(s.department.trim());
    });
    return Array.from(set).sort();
  }, [formMatchingStudents]);

  // Filtered students for form attendance picker
  const filteredFormStudents = useMemo(() => {
    let list = formMatchingStudents;
    if (formAttendanceDept !== 'ALL') {
      list = list.filter((s) => (s.department || '').trim().toLowerCase() === formAttendanceDept.toLowerCase());
    }
    if (formAttendanceSearch.trim()) {
      const q = formAttendanceSearch.trim().toLowerCase();
      list = list.filter(
        (s) =>
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.registerNo || '').toLowerCase().includes(q) ||
          (s.department || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [formMatchingStudents, formAttendanceDept, formAttendanceSearch]);

  // Auto-update strength when formAttendance changes (if students are available)
  useEffect(() => {
    if (formMatchingStudents.length > 0) {
      setStrength(String(formAttendance.length));
    }
  }, [formAttendance, formMatchingStudents.length]);

  // Reset or initialize form attendance when college or year changes:
  // Initially keep all students ABSENT (empty array). Staff can mark present manually or via bulk upload.
  useEffect(() => {
    setFormAttendance([]);
    if (formMatchingStudents.length > 0) {
      setStrength('0');
    }
  }, [collegeName, year, formMatchingStudents.length]);

  // Attendance for edit modal
  const [editingAttendance, setEditingAttendance] = useState([]);
  const [editingAttendanceOpen, setEditingAttendanceOpen] = useState(false);
  const [editingAttendanceSearch, setEditingAttendanceSearch] = useState('');
  const [editingAttendanceDept, setEditingAttendanceDept] = useState('ALL');

  const editMatchingStudents = useMemo(() => {
    if (!editingItem || !editingItem.collegeName || !editingItem.year) return [];
    const recordedSet = new Set((editingAttendance || []).map(String));
    return matchStudentsForTraining(
      visibleStudents,
      editingItem.collegeName,
      editingItem.year,
      editingItem.sem || '',
      recordedSet
    );
  }, [visibleStudents, editingItem?.collegeName, editingItem?.year, editingItem?.sem, editingAttendance]);

  const editDepartments = useMemo(() => {
    const set = new Set();
    editMatchingStudents.forEach((s) => {
      if (s.department && s.department.trim()) set.add(s.department.trim());
    });
    return Array.from(set).sort();
  }, [editMatchingStudents]);

  const filteredEditStudents = useMemo(() => {
    let list = editMatchingStudents;
    if (editingAttendanceDept !== 'ALL') {
      list = list.filter((s) => (s.department || '').trim().toLowerCase() === editingAttendanceDept.toLowerCase());
    }
    if (editingAttendanceSearch.trim()) {
      const q = editingAttendanceSearch.trim().toLowerCase();
      list = list.filter(
        (s) =>
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.registerNo || '').toLowerCase().includes(q) ||
          (s.department || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [editMatchingStudents, editingAttendanceDept, editingAttendanceSearch]);

  // When editingItem changes, initialize editingAttendance
  useEffect(() => {
    if (editingItem) {
      const existing = parseAttendance(editingItem.attendance);
      if (existing.length > 0) {
        setEditingAttendance(existing);
      } else {
        // Initially keep absent unless previously marked
        setEditingAttendance([]);
      }
    }
  }, [editingItem?.id]);
  // =========================================================================
  // TRAINING ATTENDANCE SUMMARY & INDIVIDUAL MATRIX
  // Calculates total days/sessions from number of training entries for each college/training/year
  // =========================================================================
  const normStr = (s) => (s || '').trim().toLowerCase();

  // Distinct values for Attendance Overview filters
  const attendanceFilterOptions = useMemo(() => {
    const colleges = new Set();
    const years = new Set();
    const batches = new Set();
    const depts = new Set();
    const trainings = new Set();

    (visibleStudents || []).forEach((s) => {
      if (s.collegeName) colleges.add(s.collegeName.trim());
      if (s.year) years.add(s.year.trim());
      if (s.batch) batches.add(s.batch.trim());
      if (s.department) depts.add(s.department.trim());
    });
    (studentBatches || []).forEach((b) => {
      if (b?.name) batches.add(String(b.name).trim());
    });
    (allColleges || []).forEach((c) => colleges.add(c.trim()));
    (trainingDetails || []).forEach((t) => {
      if (t.collegeName) colleges.add(t.collegeName.trim());
      if (t.year) years.add(t.year.trim());
      if (t.training) trainings.add(t.training.trim());
    });

    return {
      colleges: Array.from(colleges).sort(),
      years: Array.from(years).sort(),
      batches: Array.from(batches).sort((a, b) => a.localeCompare(b)),
      depts: Array.from(depts).sort(),
      trainings: Array.from(trainings).sort()
    };
  }, [visibleStudents, studentBatches, allColleges, trainingDetails]);

  // Aggregate student attendance records across matching trainings (optimized: only computed when viewing Attendance Summary tab)
  const isSummaryActive = mode === 'summary' || (isAttendanceModule && attendanceTab === 'summary');

  const studentAttendanceSummary = useMemo(() => {
    if (!isSummaryActive) {
      return {
        studentsSummary: [],
        matchingTrainings: [],
        allRowsBeforePctFilter: []
      };
    }

    // 1. Filter relevant students (never include inactive students)
    // Note: when filtering by Batch, keep upgraded/graduated students of that batch even if reportYear points to an earlier year
    let targetStudents = visibleStudents || [];
    if (reportCollege) {
      targetStudents = targetStudents.filter((s) => normStr(s.collegeName) === normStr(reportCollege));
    }
    if (reportBatch) {
      targetStudents = targetStudents.filter((s) => normStr(s.batch) === normStr(reportBatch));
    }
    if (reportYear && !reportBatch) {
      targetStudents = targetStudents.filter((s) => normStr(s.year) === normStr(reportYear));
    }
    if (reportDept) {
      targetStudents = targetStudents.filter((s) => normStr(s.department) === normStr(reportDept));
    }
    if (reportSearch.trim()) {
      const q = reportSearch.trim().toLowerCase();
      targetStudents = targetStudents.filter(
        (s) =>
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.registerNo || '').toLowerCase().includes(q) ||
          (s.collegeName || '').toLowerCase().includes(q) ||
          (s.department || '').toLowerCase().includes(q) ||
          (s.batch || '').toLowerCase().includes(q)
      );
    }

    // 2. Identify relevant training sessions based on reportCollege, reportYear, reportTraining, reportTrainingType, and Date range
    let matchingTrainings = trainingDetails || [];
    if (reportCollege) {
      matchingTrainings = matchingTrainings.filter((t) => normStr(t.collegeName) === normStr(reportCollege));
    }
    if (reportYear) {
      matchingTrainings = matchingTrainings.filter((t) => normStr(t.year) === normStr(reportYear));
    }
    if (reportSem) {
      matchingTrainings = matchingTrainings.filter((t) => normStr(t.sem) === normStr(reportSem));
    }
    if (reportTraining) {
      matchingTrainings = matchingTrainings.filter((t) => normStr(t.training) === normStr(reportTraining));
    }
    // Filter by Training Type: Online, Offline, or Total (ALL)
    if (reportTrainingType && reportTrainingType !== 'ALL') {
      matchingTrainings = matchingTrainings.filter(
        (t) => (t.trainingType || 'online').toLowerCase() === reportTrainingType.toLowerCase()
      );
    }
    // Filter by Date Range (checks startDate, duration if formatted as date, or endDate)
    if (reportStartDate) {
      matchingTrainings = matchingTrainings.filter((t) => {
        const sessionDate = t.startDate || t.duration || '';
        const sessionEnd = t.endDate || sessionDate;
        return sessionEnd >= reportStartDate;
      });
    }
    if (reportEndDate) {
      matchingTrainings = matchingTrainings.filter((t) => {
        const sessionDate = t.startDate || t.duration || '';
        return sessionDate <= reportEndDate;
      });
    }

    // Sort sessions chronologically/by createdAt
    matchingTrainings = [...matchingTrainings].sort((a, b) => {
      const dateA = a.startDate || a.duration || a.createdAt || '';
      const dateB = b.startDate || b.duration || b.createdAt || '';
      return dateA.localeCompare(dateB);
    });

    // Map student ID -> normalized batch name so historical sessions know which batch(es) attended them
    const studentBatchById = new Map();
    (visibleStudents || []).forEach((s) => {
      const b = normStr(s.batch);
      if (b) studentBatchById.set(String(s.id), b);
    });

    const matchesYearName = (sYrRaw, tYrNormalized, tYrRaw) => {
      if (!tYrRaw) return true;
      const sYr = normStr(sYrRaw);
      if (tYrNormalized === sYr) return true;
      return (
        (sYr.includes('first') && (tYrNormalized === '1' || tYrNormalized.includes('first') || tYrNormalized.includes('1st'))) ||
        (sYr.includes('second') && (tYrNormalized === '2' || tYrNormalized.includes('second') || tYrNormalized.includes('2nd'))) ||
        (sYr.includes('third') && (tYrNormalized === '3' || tYrNormalized.includes('third') || tYrNormalized.includes('3rd'))) ||
        (sYr.includes('fourth') && (tYrNormalized === '4' || tYrNormalized.includes('fourth') || tYrNormalized.includes('4th')))
      );
    };

    // Precompute attendance lookup sets & day maps per training session to avoid re-parsing inside student loops
    let precomputedTrainings = matchingTrainings.map((t) => {
      const isOffline = (t.trainingType || 'online') === 'offline';
      const dateRange = isOffline ? getTrainingDateRange(t.startDate, t.endDate) : [];
      const isMulti = isOffline && dateRange.length > 1;
      const batchesWithAttendance = new Set();

      if (isMulti) {
        const rawMap = parseDayWiseAttendance(t.attendance, dateRange[0]);
        const daySets = {};
        dateRange.forEach((d) => {
          const idSet = new Set((rawMap[d] || []).map(String));
          daySets[d] = idSet;
          idSet.forEach((id) => {
            const b = studentBatchById.get(id);
            if (b) batchesWithAttendance.add(b);
          });
        });
        return {
          training: t,
          isMulti: true,
          dateRange,
          daySets,
          rawMap,
          batchesWithAttendance,
          tCol: normStr(t.collegeName),
          tYr: normStr(t.year)
        };
      } else {
        const attList = parseAttendance(t.attendance);
        const attSet = new Set(attList.map(String));
        attSet.forEach((id) => {
          const b = studentBatchById.get(id);
          if (b) batchesWithAttendance.add(b);
        });
        return {
          training: t,
          isMulti: false,
          attSet,
          batchesWithAttendance,
          tCol: normStr(t.collegeName),
          tYr: normStr(t.year)
        };
      }
    });

    // When a specific Batch is selected, keep sessions where this batch participated OR unmarked sessions matching the batch cohort's current college/year
    if (reportBatch) {
      const normReportBatch = normStr(reportBatch);
      precomputedTrainings = precomputedTrainings.filter((pt) => {
        if (pt.batchesWithAttendance.has(normReportBatch)) return true;
        if (pt.batchesWithAttendance.size === 0) {
          return targetStudents.some((s) => normStr(s.collegeName) === pt.tCol && matchesYearName(s.year, pt.tYr, pt.training.year));
        }
        return false;
      });
      matchingTrainings = precomputedTrainings.map((pt) => pt.training);
    }

    // 3. Collect all student IDs already recorded in matching sessions so promoted/graduated students remain visible in historical summaries
    const recordedAttIds = new Set();
    precomputedTrainings.forEach((pt) => {
      if (pt.isMulti) {
        Object.values(pt.daySets).forEach((s) => s.forEach((id) => recordedAttIds.add(id)));
      } else if (pt.attSet) {
        pt.attSet.forEach((id) => recordedAttIds.add(id));
      }
    });

    if (reportYear) {
      const seenTarget = new Set(targetStudents.map((s) => String(s.id)));
      const historicalExtras = (visibleStudents || []).filter((s) => {
        if (seenTarget.has(String(s.id))) return false;
        if (!recordedAttIds.has(String(s.id))) return false;
        if (reportCollege && normStr(s.collegeName) !== normStr(reportCollege)) return false;
        if (reportBatch && normStr(s.batch) !== normStr(reportBatch)) return false;
        if (reportDept && normStr(s.department) !== normStr(reportDept)) return false;
        if (reportSearch.trim()) {
          const q = reportSearch.trim().toLowerCase();
          return (
            (s.studentName || '').toLowerCase().includes(q) ||
            (s.registerNo || '').toLowerCase().includes(q) ||
            (s.collegeName || '').toLowerCase().includes(q) ||
            (s.department || '').toLowerCase().includes(q) ||
            (s.batch || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
      if (historicalExtras.length > 0) {
        targetStudents = [...targetStudents, ...historicalExtras];
      }
    }

    // 4. For each student, compute attendance across applicable sessions using O(1) set checks
    const rows = targetStudents.map((s) => {
      const sCol = normStr(s.collegeName);
      const sBatch = normStr(s.batch);
      const sidStr = String(s.id);

      const applicableTrainings = [];
      let totalDays = 0;
      let presentDays = 0;
      const sessionAttendance = {};

      precomputedTrainings.forEach((pt) => {
        const colMatch = pt.tCol === sCol;
        const yrMatch = matchesYearName(s.year, pt.tYr, pt.training.year);
        const batchSessionMatch = Boolean(sBatch && pt.batchesWithAttendance.has(sBatch));
        const hasRecordedInPt = pt.isMulti
          ? Object.values(pt.daySets).some((set) => set.has(sidStr))
          : (pt.attSet && pt.attSet.has(sidStr));

        if (!hasRecordedInPt && (!colMatch || (!yrMatch && !batchSessionMatch))) return;

        applicableTrainings.push(pt.training);

        if (pt.isMulti) {
          let attendedInSession = 0;
          pt.dateRange.forEach((d) => {
            totalDays++;
            if (pt.daySets[d] && pt.daySets[d].has(sidStr)) {
              presentDays++;
              attendedInSession++;
            }
          });

          sessionAttendance[pt.training.id] = {
            isMultiDay: true,
            attendedDays: attendedInSession,
            totalSessionDays: pt.dateRange.length,
            dayMap: pt.rawMap
          };
        } else {
          totalDays++;
          const isPresent = pt.attSet.has(sidStr);
          sessionAttendance[pt.training.id] = isPresent;
          if (isPresent) presentDays++;
        }
      });

      const percentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

      return {
        student: s,
        applicableTrainings,
        totalDays,
        presentDays,
        absentDays: totalDays - presentDays,
        percentage,
        sessionAttendance
      };
    });

    // 4. Apply numeric attendance percentage filter if entered
    let filteredSummary = rows;
    if (reportPctValue.trim() !== '') {
      const targetPct = parseFloat(reportPctValue.trim());
      if (!isNaN(targetPct)) {
        filteredSummary = rows.filter((r) => {
          if (reportPctOperator === '>=') return r.percentage >= targetPct;
          if (reportPctOperator === '<=') return r.percentage <= targetPct;
          if (reportPctOperator === '=') return r.percentage === targetPct;
          return true;
        });
      }
    }

    return {
      studentsSummary: filteredSummary,
      matchingTrainings,
      allRowsBeforePctFilter: rows
    };
  }, [isSummaryActive, visibleStudents, trainingDetails, reportCollege, reportYear, reportSem, reportBatch, reportDept, reportTraining, reportTrainingType, reportStartDate, reportEndDate, reportSearch, reportPctValue, reportPctOperator]);

  // Helper to format date display for training session columns:
  // For offline training: displays "Start Date - End Date" (or Start Date if End Date is same/empty)
  // For online training: displays session Date (duration)
  const getTrainingSessionDateLabel = (t, idx) => {
    const isOffline = (t.trainingType || '').toLowerCase() === 'offline' || t.startDate;
    if (isOffline) {
      if (t.startDate && t.endDate && t.startDate !== t.endDate) {
        return `${t.startDate} to ${t.endDate}`;
      }
      return t.startDate || t.endDate || (t.duration ? `(${t.duration})` : `Day ${idx + 1}`);
    }
    return t.duration || t.startDate || `Day ${idx + 1}`;
  };

  // Export Attendance Matrix to Excel
  const handleExportAttendanceMatrix = () => {
    const { studentsSummary, matchingTrainings } = studentAttendanceSummary;
    if (studentsSummary.length === 0) {
      alert('No attendance data available to export.');
      return;
    }

    const data = studentsSummary.map(({ student, totalDays, presentDays, absentDays, percentage, sessionAttendance }) => {
      const row = {
        'Register No': student.registerNo || '',
        'Student Name': student.studentName || '',
        'College Name': student.collegeName || '',
        'Year': student.year || '',
        'Semester': student.sem || '',
        'Batch': student.batch || '',
        'Department': student.department || '',
        'Total Training Days': totalDays,
        'Days Attended': presentDays,
        'Days Absent': absentDays,
        'Attendance %': `${percentage}%`
      };

      // Add individual training session columns
      matchingTrainings.forEach((t, idx) => {
        const dateSub = getTrainingSessionDateLabel(t, idx);
        const colHeader = `${t.training} (${dateSub})`;
        const sessData = sessionAttendance[t.id];
        if (sessData && typeof sessData === 'object' && sessData.isMultiDay) {
          row[colHeader] = `${sessData.attendedDays || 0}/${sessData.totalSessionDays || 1} Days`;
        } else {
          row[colHeader] = sessData === undefined ? '—' : sessData ? 'Present' : 'Absent';
        }
      });

      return row;
    });

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Training Attendance');
    const dateStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Training_Attendance_Report_${dateStr}.xlsx`);
  };

  const onlineRows = (trainingDetails || []).filter((t) => (t.trainingType || 'online') === 'online');
  const offlineRows = (trainingDetails || []).filter((t) => t.trainingType === 'offline');
  const currentList = mode === 'online' ? onlineRows : offlineRows;

  // Pending extension requests across all trainings (for Admin & Coordinator quick review)
  const pendingExtensionRequests = useMemo(() => {
    const list = [];
    (trainingDetails || []).forEach((t) => {
      const reqs = parseJsonField(t.extensionRequests, []);
      reqs.forEach((r) => {
        if (r.status === 'pending') {
          list.push({ training: t, request: r });
        }
      });
    });
    return list;
  }, [trainingDetails]);

  // Filtered training sessions for the dedicated "Mark Attendance" sub-tab
  const markAttendanceSessions = useMemo(() => {
    let list = trainingDetails || [];
    if (attendanceTypeFilter !== 'all') {
      list = list.filter((t) => (t.trainingType || 'online').toLowerCase() === attendanceTypeFilter.toLowerCase());
    }
    if (attendanceStatusFilter === 'zero') {
      list = list.filter((t) => {
        const attList = parseAttendance(t.attendance);
        return !attList || attList.length === 0;
      });
    } else if (attendanceStatusFilter === 'marked') {
      list = list.filter((t) => {
        const attList = parseAttendance(t.attendance);
        return attList && attList.length > 0;
      });
    } else if (attendanceStatusFilter === 'pending-extensions') {
      list = list.filter((t) => {
        const reqs = parseJsonField(t.extensionRequests, []);
        return reqs.some((r) => r.status === 'pending');
      });
    }
    if (attendanceCollegeFilter) {
      list = list.filter((t) => (t.collegeName || '').trim().toLowerCase() === attendanceCollegeFilter.trim().toLowerCase());
    }
    if (attendanceSearchQuery.trim()) {
      const q = attendanceSearchQuery.trim().toLowerCase();
      list = list.filter((t) =>
        (t.collegeName || '').toLowerCase().includes(q) ||
        (t.training || '').toLowerCase().includes(q) ||
        (t.trainer || '').toLowerCase().includes(q) ||
        (t.year || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [trainingDetails, attendanceTypeFilter, attendanceStatusFilter, attendanceCollegeFilter, attendanceSearchQuery]);

  // Clear selection whenever mode changes or list changes
  const handleModeChange = (newMode) => {
    setMode(newMode);
    setSelectedIds([]);
    setEditingItem(null);
  };

  const getTodayLocalISO = () => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
  };

  // Helper to build a local timestamp (ms) from a YYYY-MM-DD date and optional time range string
  const buildDeadlineTimestamp = (dateStr, timeRangeStr = '') => {
    let targetTimeStr = '23:59';
    if (timeRangeStr) {
      const parts = String(timeRangeStr).split('-');
      const endPart = (parts.length >= 2 ? parts[1] : parts[0]).trim();
      if (endPart) targetTimeStr = endPart;
    }

    let hours = 23;
    let minutes = 59;
    const isPM = /pm/i.test(targetTimeStr);
    const isAM = /am/i.test(targetTimeStr);
    const cleanTime = targetTimeStr.replace(/[^\d:]/g, '');
    const [hStr, mStr] = cleanTime.split(':');
    if (hStr) {
      let h = parseInt(hStr, 10);
      const m = mStr ? parseInt(mStr, 10) : 0;
      if (isPM && h < 12) h += 12;
      if (isAM && h === 12) h = 0;
      hours = h;
      minutes = m;
    }

    const [y, mon, d] = String(dateStr).split('-').map((n) => parseInt(n, 10));
    return new Date(y, mon - 1, d, hours, minutes, 59, 999).getTime();
  };

  // Helper to convert date + time strings to comparison timestamp (for online or un-ranged sessions)
  const checkIsTimingExpired = (t) => {
    const deadlineDate = t.attendanceEndDate || t.attendanceDeadlineDate;
    const deadlineTime = t.attendanceDeadlineTime;
    // If no timing set, it's not locked
    if (!deadlineDate && !deadlineTime) return false;

    const targetDateStr = deadlineDate || getTodayLocalISO();
    try {
      return Date.now() > buildDeadlineTimestamp(targetDateStr, deadlineTime);
    } catch (err) {
      return false;
    }
  };

  // Per-day freeze/extension status for an offline training day ('YYYY-MM-DD')
  const requestTargetsOfflineDay = (r, dayDateStr) => {
    if (!r) return false;
    if (Array.isArray(r.targetDates) && r.targetDates.length > 0) {
      return r.targetDates.includes(dayDateStr);
    }
    return r.targetDate === dayDateStr || r.targetDate === 'ALL';
  };

  const getOfflineDayStatus = (t, dayDateStr) => {
    const extRequests = parseJsonField(t?.extensionRequests, []);
    const pendingExtension = extRequests.find((r) => r.status === 'pending' && requestTargetsOfflineDay(r, dayDateStr)) || null;
    const nowMs = Date.now();

    // Check if there is an active accepted extension specifically for this offline day
    const acceptedForDay = extRequests.filter((r) => r.status === 'accepted' && requestTargetsOfflineDay(r, dayDateStr));
    for (let i = acceptedForDay.length - 1; i >= 0; i--) {
      const ext = acceptedForDay[i];
      const extDate = ext.extendedDate || getTodayLocalISO();
      try {
        if (nowMs <= buildDeadlineTimestamp(extDate, ext.newTiming || '')) {
          return {
            status: 'extended',
            isLockedForAO: false,
            isFrozen: false,
            isUpcoming: false,
            isExtended: true,
            activeExtension: ext,
            pendingExtension
          };
        }
      } catch (e) { }
    }

    const todayStr = getTodayLocalISO();
    if (dayDateStr > todayStr) {
      return {
        status: 'upcoming',
        isLockedForAO: true,
        isFrozen: false,
        isUpcoming: true,
        isExtended: false,
        activeExtension: null,
        pendingExtension
      };
    }

    try {
      const cutoffTs = buildDeadlineTimestamp(dayDateStr, t?.attendanceDeadlineTime || '');
      if (nowMs > cutoffTs) {
        return {
          status: 'frozen',
          isLockedForAO: true,
          isFrozen: true,
          isUpcoming: false,
          isExtended: false,
          activeExtension: null,
          pendingExtension
        };
      }
    } catch (e) { }

    return {
      status: 'active',
      isLockedForAO: false,
      isFrozen: false,
      isUpcoming: false,
      isExtended: false,
      activeExtension: null,
      pendingExtension
    };
  };

  // Summary of per-day lock states across an offline training's date range
  const getOfflineLockSummary = (t) => {
    const isOffline = (t?.trainingType || 'online') === 'offline';
    const dateRange = isOffline ? getTrainingDateRange(t.startDate, t.endDate) : [];
    if (!isOffline || dateRange.length === 0) return null;

    const dayStatuses = dateRange.map((d, idx) => ({
      date: d,
      dayNumber: idx + 1,
      dayLabel: `Day ${idx + 1}`,
      ...getOfflineDayStatus(t, d)
    }));
    const frozenDays = dayStatuses.filter((d) => d.isFrozen);
    const activeDays = dayStatuses.filter((d) => !d.isLockedForAO);
    const upcomingDays = dayStatuses.filter((d) => d.isUpcoming);
    const frozenWithoutPending = frozenDays.filter((d) => !d.pendingExtension);

    return {
      dateRange,
      dayStatuses,
      frozenDays,
      activeDays,
      upcomingDays,
      frozenWithoutPending,
      anyOpen: activeDays.length > 0,
      allFrozen: frozenDays.length === dateRange.length,
      allUpcoming: upcomingDays.length === dateRange.length
    };
  };

  // Helper to format requested offline day(s) for display
  const formatExtensionDaysDisplay = (req) => {
    if (!req) return '';
    if (req.daySummary) return req.daySummary;
    if (req.targetDate === 'ALL') return req.dayLabel || 'All Frozen Days';
    if (req.dayLabel && req.targetDate && req.targetDate !== 'MULTI') {
      return `${req.dayLabel} (${req.targetDate})`;
    }
    return req.dayLabel || req.targetDate || '';
  };

  // Helper to open Extension Request modal for a training (and optional specific offline day)
  const openExtensionModal = (training, preferredDate = '') => {
    const summary = getOfflineLockSummary(training);
    const frozenOptions = summary ? summary.frozenWithoutPending : [];
    const initialDates = preferredDate
      ? [preferredDate]
      : frozenOptions.map((o) => o.date);
    setExtensionTargetDates(initialDates);
    setExtensionReason('');
    setExtensionRequestedTime('');
    setExtensionModal({ training, frozenOptions });
  };

  // Helper to parse "09:30 AM - 04:30 PM" or "09:30 - 16:30" into startTime & endTime
  const parseTimeRange = (timeStr) => {
    if (!timeStr) return { start: '', end: '' };
    const parts = timeStr.split('-');
    if (parts.length >= 2) {
      return { start: parts[0].trim(), end: parts.slice(1).join('-').trim() };
    }
    return { start: timeStr.trim(), end: '' };
  };

  // Convert 24-hr time input (e.g. "09:30", "14:15") to 12-hr format with AM/PM for clean display
  const formatTime12Hr = (time24) => {
    if (!time24) return '';
    if (time24.includes('AM') || time24.includes('PM')) return time24;
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr || '00';
    if (isNaN(h)) return time24;
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    const formattedH = h < 10 ? `0${h}` : `${h}`;
    return `${formattedH}:${m} ${ampm}`;
  };

  const handleOpenEdit = (item) => {
    const parsed = parseTimeRange(item.time || '');
    const parsedAoTime = parseTimeRange(item.attendanceDeadlineTime || '');
    setEditingItem({
      id: item.id,
      trainingType: item.trainingType || mode,
      duration: item.duration || '',
      startDate: item.startDate || '',
      endDate: item.endDate || '',
      time: item.time || '',
      startTime: parsed.start,
      endTime: parsed.end,
      collegeName: item.collegeName || '',
      year: item.year || '',
      training: item.training || '',
      strength: item.strength || '',
      trainer: item.trainer || '',
      assignedAoId: item.assignedAoId || '',
      assignedAoName: item.assignedAoName || '',
      attendanceDeadlineDate: item.attendanceDeadlineDate || '',
      attendanceDeadlineTime: item.attendanceDeadlineTime || '',
      attendanceStartTime: parsedAoTime.start,
      attendanceEndTime: parsedAoTime.end,
      attendance: item.attendance || null
    });
  };

  const handleUpdateItem = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editingItem.collegeName.trim() || !editingItem.training.trim()) {
      alert('Please fill College Name and Training.');
      return;
    }

    // Determine final strength: from editingAttendance if students match, or strength field
    const finalStrength = editMatchingStudents.length > 0
      ? String(editingAttendance.length)
      : (editingItem.strength || '0').trim();

    // In online mode: build time from startTime and endTime clocks if set; in offline mode: no time needed
    let finalTime = '';
    if (editingItem.trainingType === 'online') {
      if (editingItem.startTime && editingItem.endTime) {
        finalTime = `${formatTime12Hr(editingItem.startTime)} - ${formatTime12Hr(editingItem.endTime)}`;
      } else if (editingItem.startTime) {
        finalTime = formatTime12Hr(editingItem.startTime);
      } else {
        finalTime = (editingItem.time || '').trim();
      }
    }

    // Build AO deadline time from clocks if available
    let finalAoTime = (editingItem.attendanceDeadlineTime || '').trim();
    if (editingItem.attendanceStartTime && editingItem.attendanceEndTime) {
      finalAoTime = `${formatTime12Hr(editingItem.attendanceStartTime)} - ${formatTime12Hr(editingItem.attendanceEndTime)}`;
    } else if (editingItem.attendanceStartTime) {
      finalAoTime = formatTime12Hr(editingItem.attendanceStartTime);
    }

    const currentHistory = parseJsonField(editingItem.timingHistory, []);
    const updatedHistory = [...currentHistory];
    if (finalAoTime && finalAoTime !== (editingItem.attendanceDeadlineTime || '')) {
      updatedHistory.push({
        assignedDate: editingItem.attendanceDeadlineDate || '',
        timing: finalAoTime,
        assignedBy: currentUser?.name || currentUser?.username || 'Co-ordinator',
        assignedAt: new Date().toISOString()
      });
    }

    onSaveTraining({
      ...editingItem,
      duration: editingItem.duration.trim(),
      startDate: editingItem.trainingType === 'offline' ? editingItem.startDate : '',
      endDate: editingItem.trainingType === 'offline' ? editingItem.endDate : '',
      time: finalTime,
      collegeName: editingItem.collegeName.trim(),
      year: editingItem.year.trim(),
      sem: (editingItem.sem || '').trim(),
      training: editingItem.training.trim(),
      strength: finalStrength,
      trainer: editingItem.trainer.trim(),
      assignedAoId: editingItem.assignedAoId || '',
      assignedAoName: editingItem.assignedAoName || '',
      attendanceDeadlineDate: editingItem.attendanceDeadlineDate || '',
      attendanceDeadlineTime: finalAoTime,
      timingHistory: updatedHistory,
      extensionRequests: parseJsonField(editingItem.extensionRequests, []),
      attendance: editingAttendance
    });

    setEditingItem(null);
  };

  const filteredList = currentList.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (t.collegeName || '').toLowerCase().includes(q) ||
      (t.training || '').toLowerCase().includes(q) ||
      (t.year || '').toLowerCase().includes(q) ||
      (t.sem || '').toLowerCase().includes(q) ||
      (t.duration || '').toLowerCase().includes(q) ||
      (t.trainer || '').toLowerCase().includes(q)
    );
  });

  const allFilteredSelected =
    filteredList.length > 0 && filteredList.every((t) => selectedIds.includes(t.id));

  const handleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIdSet = new Set(filteredList.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const newSelected = new Set([...selectedIds, ...filteredList.map((t) => t.id)]);
      setSelectedIds(Array.from(newSelected));
    }
  };

  const handleToggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (
      window.confirm(
        `Are you sure you want to delete ${selectedIds.length} selected ${mode === 'online' ? 'online' : 'offline'} training record(s)?`
      )
    ) {
      if (onBulkDeleteTraining) {
        onBulkDeleteTraining(selectedIds);
      } else if (onDeleteTraining) {
        selectedIds.forEach((id) => onDeleteTraining(id));
      }
      setSelectedIds([]);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!collegeName.trim() || !training.trim()) return;

    // Calculate strength from attendance if students exist for this college and year
    const finalStrength = formMatchingStudents.length > 0
      ? String(formAttendance.length)
      : (strength || '0').trim();

    // Construct final time for online training: Clock pickers (Start Time & End Time)
    // For offline training: no time needed (blank)
    let finalTime = '';
    if (mode === 'online') {
      if (startTime && endTime) {
        finalTime = `${formatTime12Hr(startTime)} - ${formatTime12Hr(endTime)}`;
      } else if (startTime) {
        finalTime = formatTime12Hr(startTime);
      } else {
        finalTime = time.trim();
      }
    }

    // Construct AO deadline time from clocks if available (only if user explicitly assigned it)
    let finalAoTime = isTimingCommitted ? attendanceDeadlineTime.trim() : '';
    if (isTimingCommitted) {
      if (attendanceStartTime && attendanceEndTime) {
        finalAoTime = `${formatTime12Hr(attendanceStartTime)} - ${formatTime12Hr(attendanceEndTime)}`;
      } else if (attendanceStartTime) {
        finalAoTime = formatTime12Hr(attendanceStartTime);
      }
    }

    const finalAoDate = isTimingCommitted ? (attendanceDeadlineDate || (mode === 'online' ? duration : startDate) || '') : '';
    const finalAoEndDate = isTimingCommitted ? (attendanceEndDate || finalAoDate) : '';

    const initialHistory = finalAoTime ? [{
      assignedDate: finalAoDate,
      assignedEndDate: finalAoEndDate,
      timing: finalAoTime,
      assignedBy: currentUser?.name || currentUser?.username || 'Admin',
      assignedAt: new Date().toISOString()
    }] : [];

    const newRow = {
      id: `tr-${Date.now()}`,
      trainingType: mode,
      duration: duration.trim(),
      startDate: mode === 'offline' ? startDate : '',
      endDate: mode === 'offline' ? endDate : '',
      time: finalTime,
      collegeName: collegeName.trim(),
      year: year.trim(),
      sem: sem.trim(),
      training: training.trim(),
      strength: finalStrength,
      trainer: trainer.trim(),
      assignedAoId: assignedAoId || '',
      assignedAoName: assignedAoName || '',
      attendanceDeadlineDate: finalAoDate,
      attendanceEndDate: finalAoEndDate,
      attendanceDeadlineTime: finalAoTime,
      timingHistory: initialHistory,
      extensionRequests: [],
      attendance: formAttendance
    };

    onSaveTraining(newRow);

    // Reset inputs
    setDuration('');
    setStartDate('');
    setEndDate('');
    setTime('');
    setStartTime('');
    setEndTime('');
    setCollegeName('');
    setYear('');
    setSem('');
    setTraining('');
    setStrength('');
    setTrainer('');
    setAssignedAoId('');
    setAssignedAoName('');
    setAttendanceDeadlineDate('');
    setAttendanceEndDate('');
    setAttendanceStartTime('');
    setAttendanceEndTime('');
    setAttendanceDeadlineTime('');
    setIsTimingCommitted(false);
    setAssignAttendanceOpen(false);
    setFormAttendance([]);
  };

  const handleExportExcel = () => {
    const workbook = XLSX.utils.book_new();
    const dateStr = new Date().toISOString().split('T')[0];

    if (mode === 'online') {
      const onlineData = onlineRows.map((t) => ({
        Date: t.duration,
        Time: t.time,
        'College Name': t.collegeName,
        Year: t.year,
        Semester: t.sem || '',
        Training: t.training,
        Strength: t.strength,
        Trainer: t.trainer || ''
      }));
      const wsOnline = XLSX.utils.json_to_sheet(onlineData);
      XLSX.utils.book_append_sheet(workbook, wsOnline, 'Online Training');
      XLSX.writeFile(workbook, `Online_Training_${dateStr}.xlsx`);
    } else {
      const offlineData = offlineRows.map((t) => ({
        Duration: t.duration,
        'Start Date': t.startDate || '',
        'End Date': t.endDate || '',
        Time: t.time,
        'College Name': t.collegeName,
        Year: t.year,
        Semester: t.sem || '',
        Training: t.training,
        Strength: t.strength,
        Trainer: t.trainer || ''
      }));
      const wsOffline = XLSX.utils.json_to_sheet(offlineData);
      XLSX.utils.book_append_sheet(workbook, wsOffline, 'Offline Training');
      XLSX.writeFile(workbook, `Offline_Training_${dateStr}.xlsx`);
    }
  };

  const handleDownloadSample = () => {
    const workbook = XLSX.utils.book_new();

    if (mode === 'online') {
      const sampleOnline = [
        {
          Date: '2026-11-14',
          Time: '09:30 AM - 04:30 PM',
          'College Name': 'NPR',
          Year: 'Third Year',
          Semester: 'Sem 5',
          Training: 'Full Stack Web Development',
          Strength: '120',
          Trainer: 'John Doe'
        },
        {
          Date: '2026-11-15',
          Time: '10:00 AM - 04:00 PM',
          'College Name': 'AVS',
          Year: 'Second Year',
          Semester: 'Sem 3',
          Training: 'Python & Machine Learning',
          Strength: '95',
          Trainer: 'Jane Smith'
        }
      ];
      const wsOnline = XLSX.utils.json_to_sheet(sampleOnline);
      XLSX.utils.book_append_sheet(workbook, wsOnline, 'Online Training');
      XLSX.writeFile(workbook, 'Online_Training_Sample_Template.xlsx');
    } else {
      const sampleOffline = [
        {
          Duration: '4 Days',
          'Start Date': '2026-11-14',
          'End Date': '2026-11-18',
          Time: '09:30 AM - 04:30 PM',
          'College Name': 'IFET',
          Year: 'Third Year',
          Semester: 'Sem 5',
          Training: 'Embedded Systems & IoT',
          Strength: '80',
          Trainer: 'Alex Johnson'
        }
      ];
      const wsOffline = XLSX.utils.json_to_sheet(sampleOffline);
      XLSX.utils.book_append_sheet(workbook, wsOffline, 'Offline Training');
      XLSX.writeFile(workbook, 'Offline_Training_Sample_Template.xlsx');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const imported = [];

        workbook.SheetNames.forEach((sheetName) => {
          const lower = sheetName.toLowerCase();
          const sheetMode = lower.includes('offline') ? 'offline' : lower.includes('online') ? 'online' : mode;
          const worksheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

          rows.forEach((row) => {
            const dur = row['Date'] || row['date'] || row['Duration'] || row['duration'] || '';
            const tm = row['Time'] || row['time'] || '';
            const cName = row['College Name'] || row['College'] || row['collegeName'] || '';
            const yr = row['Year'] || row['year'] || '';
            const semVal = row['Semester'] || row['semester'] || row['Sem'] || row['sem'] || '';
            const tr = row['Training'] || row['training'] || '';
            const st = row['Strength'] || row['strength'] || '';
            const trainerVal = row['Trainer'] || row['trainer'] || '';
            const sDate = row['Start Date'] || row['StartDate'] || row['start_date'] || '';
            const eDate = row['End Date'] || row['EndDate'] || row['end_date'] || '';

            let resType = sheetMode;
            if (String(row['Type'] || '').toLowerCase().includes('offline') || sDate || eDate) {
              resType = 'offline';
            }

            if (cName || tr) {
              imported.push({
                id: `tr-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                trainingType: resType,
                duration: String(dur),
                startDate: String(sDate),
                endDate: String(eDate),
                time: String(tm),
                collegeName: String(cName),
                year: String(yr),
                sem: String(semVal),
                training: String(tr),
                strength: String(st),
                trainer: String(trainerVal)
              });
            }
          });
        });

        if (imported.length > 0) {
          onBulkSaveTraining(imported);
        } else {
          alert('No training rows found in file.');
        }
      } catch (err) {
        alert('Failed to parse Excel file: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  return (
    <div>
      {/* Sub-mode Navigation:
          - If rendered as dedicated Training Attendance page (isAttendanceModule): Show "Mark Attendance" & "Attendance Summary"
          - Otherwise (Training Details page): Show "Online Training" & "Offline Training"
      */}
      {isAttendanceModule ? (
        <div className="tabs inline-tabs mb-lg" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isPagePermitted('training_mark') && (
            <button
              type="button"
              className={`training-tab-btn ${attendanceTab === 'mark' ? 'active' : ''}`}
              onClick={() => setAttendanceTab('mark')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: attendanceTab === 'mark' ? 'var(--primary)' : '#f3f4f6',
                color: attendanceTab === 'mark' ? '#ffffff' : '#374151'
              }}
            >
              <UserCheck size={16} />
              <span>Mark Attendance</span>
              <span className="badge-count" style={{ background: attendanceTab === 'mark' ? 'rgba(255,255,255,0.25)' : undefined }}>
                {trainingDetails.length} Sessions
              </span>
            </button>
          )}
          {isPagePermitted('training_summary') && (
            <button
              type="button"
              className={`training-tab-btn ${attendanceTab === 'summary' ? 'active' : ''}`}
              onClick={() => setAttendanceTab('summary')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: attendanceTab === 'summary' ? 'var(--primary)' : '#f3f4f6',
                color: attendanceTab === 'summary' ? '#ffffff' : '#374151'
              }}
            >
              <BarChart3 size={16} />
              <span>Attendance Summary</span>
              <span className="badge-count" style={{ background: attendanceTab === 'summary' ? 'rgba(255,255,255,0.25)' : undefined }}>
                {visibleStudents.length} Students
              </span>
            </button>
          )}
        </div>
      ) : (
        <div className="tabs inline-tabs mb-lg" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isPagePermitted('training_schedule') && (
            <button
              type="button"
              className={`training-tab-btn ${mode === 'schedule' ? 'active' : ''}`}
              onClick={() => handleModeChange('schedule')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <FileText size={15} />
              <span>Training Schedule</span>
              <span className="badge-count" style={{ background: mode === 'schedule' ? 'rgba(255,255,255,0.25)' : undefined }}>
                Doc
              </span>
            </button>
          )}
          {isPagePermitted('training_online') && (
            <button
              type="button"
              className={`training-tab-btn ${mode === 'online' ? 'active' : ''}`}
              onClick={() => handleModeChange('online')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Globe size={15} />
              <span>Online Training</span>
              <span className="badge-count">{onlineRows.length}</span>
            </button>
          )}
          {isPagePermitted('training_offline') && (
            <button
              type="button"
              className={`training-tab-btn ${mode === 'offline' ? 'active' : ''}`}
              onClick={() => handleModeChange('offline')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <MapPin size={15} />
              <span>Offline Training</span>
              <span className="badge-count">{offlineRows.length}</span>
            </button>
          )}
          {isPagePermitted('training_mark') && (
            <button
              type="button"
              className={`training-tab-btn ${mode === 'attendance' ? 'active' : ''}`}
              onClick={() => {
                setAttendanceTab('mark');
                handleModeChange('attendance');
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <CheckCircle2 size={15} />
              <span>Mark Attendance</span>
              <span className="badge-count">{trainingDetails.length}</span>
            </button>
          )}
          {isPagePermitted('training_summary') && (
            <button
              type="button"
              className={`training-tab-btn ${mode === 'summary' ? 'active' : ''}`}
              onClick={() => {
                setAttendanceTab('summary');
                handleModeChange('summary');
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <BarChart3 size={15} />
              <span>Attendance Summary</span>
              <span className="badge-count">{visibleStudents.length} Students</span>
            </button>
          )}
        </div>
      )}

      {/* =========================================================================
          VIEW MODE 0: TRAINING SCHEDULE (GOOGLE DOC / NOTEPAD STYLE EDITOR)
      ========================================================================= */}
      {mode === 'schedule' && (
        <div className="card mb-lg" style={{ padding: '1.25rem' }}>
          <TrainingScheduleEditor
            allColleges={allColleges}
            trainingSchedules={trainingSchedules}
            initialSchedule={trainingSchedule}
            currentUser={currentUser}
            onSaveSchedule={onSaveSchedule}
            canEdit={canEditSchedule}
          />
        </div>
      )}

      {/* =========================================================================
          VIEW MODE 1 & 2: ONLINE / OFFLINE TRAINING DATA TABLE
      ========================================================================= */}
      {(mode === 'online' || mode === 'offline') && (() => {
        const canCreateCurrentMode = mode === 'online' ? canCreateOnline : canCreateOffline;
        const canUpdateCurrentMode = mode === 'online' ? canUpdateOnline : canUpdateOffline;
        const canDeleteCurrentMode = mode === 'online' ? canDeleteOnline : canDeleteOffline;
        const canEditCurrentMode = canCreateCurrentMode || canUpdateCurrentMode || canDeleteCurrentMode;
        return (
          <>
            {/* Action filters separately scoped under active training mode (Online / Offline) */}
            <div
              className="card-head"
              style={{
                marginBottom: '1rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.6rem'
              }}
            >
              <div>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>{mode === 'online' ? 'Online Training' : 'Offline Training'}</span>
                  {!canEditCurrentMode && (
                    <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                      👁️ View Only
                    </span>
                  )}
                </h3>
                <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                  {mode === 'online'
                    ? 'Date, Time, College Name, Year, Training, Strength, Trainer'
                    : 'Duration, Start Date, End Date, Time, College Name, Year, Training, Strength, Trainer'}
                </p>
              </div>

              <div className="filters" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {canCreateCurrentMode && (
                  <label
                    className="btn btn-primary btn-sm"
                    style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    title={`Import Excel rows specifically as ${mode === 'online' ? 'Online' : 'Offline'} training`}
                  >
                    <Upload size={14} />
                    <span>Import Excel (.xlsx / .csv)</span>
                    <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
                  </label>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={handleExportExcel}
                  title={`Export only ${mode === 'online' ? 'Online' : 'Offline'} training records`}
                >
                  <Download size={14} />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={handleDownloadSample}
                  title={`Download sample template for ${mode === 'online' ? 'Online' : 'Offline'} training`}
                >
                  <FileSpreadsheet size={14} />
                  <span>Sample Template</span>
                </button>
              </div>
            </div>

            {/* Add Form Card */}
            {canCreateCurrentMode && (
              <div className="card mb-lg">
                <h3>Add {mode === 'online' ? 'Online' : 'Offline'} Training Entry</h3>
                <p className="muted small-text">
                  {mode === 'offline'
                    ? 'Duration, Start Date, End Date, College Name, Year, Training, Strength, Trainer (Offline does not require time)'
                    : 'Date, Start Time, End Time, College Name, Year, Training, Strength, Trainer'}
                </p>
                <form
                  className="mt-md"
                  onSubmit={handleAdd}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                    gap: '0.85rem 1rem',
                    alignItems: 'end'
                  }}
                >
                  {mode === 'online' ? (
                    <div className="field">
                      <label>Date</label>
                      <input
                        type="date"
                        required
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="field">
                        <label>Start Date</label>
                        <input
                          type="date"
                          required
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>End Date</label>
                        <input
                          type="date"
                          required
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>Duration (Auto)</label>
                        <input
                          type="text"
                          placeholder="Auto calculated"
                          required
                          value={duration}
                          readOnly
                          style={{
                            backgroundColor: '#f8fafc',
                            fontWeight: 600,
                            color: '#0f172a'
                          }}
                          title="Automatically calculated from Start Date to End Date"
                        />
                      </div>
                    </>
                  )}
                  {mode === 'online' && (
                    <>
                      <div className="field">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} style={{ color: 'var(--primary)' }} />
                          <span>Start Time</span>
                        </label>
                        <input
                          type="time"
                          required
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          style={{ cursor: 'pointer' }}
                        />
                      </div>
                      <div className="field">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} style={{ color: 'var(--primary)' }} />
                          <span>End Time</span>
                        </label>
                        <input
                          type="time"
                          required
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          style={{ cursor: 'pointer' }}
                        />
                      </div>
                    </>
                  )}
                  <div className="field">
                    <label>College Name</label>
                    <select
                      required
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db',
                        fontSize: '0.9rem',
                        background: '#ffffff'
                      }}
                    >
                      <option value="" disabled>-- Select Registered Client --</option>
                      {allColleges.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Year</label>
                    <select
                      required
                      value={year}
                      onChange={(e) => {
                        const nextYear = e.target.value;
                        setYear(nextYear);
                        const sems = getSemestersForYear(nextYear);
                        if (sems.length > 0 && !sems.includes(sem)) {
                          setSem(sems[0]);
                        } else if (sems.length === 0) {
                          setSem('');
                        }
                      }}
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db',
                        fontSize: '0.9rem',
                        background: '#ffffff'
                      }}
                    >
                      <option value="" disabled>-- Select Year --</option>
                      <option value="First Year">First Year</option>
                      <option value="Second Year">Second Year</option>
                      <option value="Third Year">Third Year</option>
                      <option value="Fourth Year">Fourth Year</option>
                    </select>
                  </div>
                  {year && getSemestersForYear(year).length > 0 && (
                    <div className="field">
                      <label>Semester</label>
                      <select
                        required
                        value={sem}
                        onChange={(e) => setSem(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.45rem 0.6rem',
                          borderRadius: '6px',
                          border: '1px solid #d1d5db',
                          fontSize: '0.9rem',
                          background: '#ffffff'
                        }}
                      >
                        <option value="" disabled>-- Select Sem --</option>
                        {getSemestersForYear(year).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="field">
                    <label>Training {mappedTrainingsForCollege.length > 0 ? '(Mapped)' : ''}</label>
                    {mappedTrainingsForCollege.length > 0 ? (
                      <select
                        required
                        value={training}
                        onChange={(e) => setTraining(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.45rem 0.6rem',
                          borderRadius: '6px',
                          border: '1.5px solid var(--primary)',
                          fontSize: '0.9rem',
                          background: 'var(--primary-soft)',
                          fontWeight: 600,
                          color: 'var(--primary)'
                        }}
                      >
                        {mappedTrainingsForCollege.map((tName) => (
                          <option key={tName} value={tName}>
                            {tName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder={collegeName ? "Enter training (no mapped trainings)" : "Select college first or enter training"}
                        required
                        value={training}
                        onChange={(e) => setTraining(e.target.value)}
                      />
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="field-strength">
                      Strength
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        placeholder={formMatchingStudents.length > 0 ? "Calculated from attendance" : "Optional (auto from attendance)"}
                        value={strength}
                        onChange={(e) => setStrength(e.target.value)}
                        readOnly={formMatchingStudents.length > 0}
                        style={{
                          backgroundColor: formMatchingStudents.length > 0 ? '#f0fdf4' : undefined,
                          borderColor: formMatchingStudents.length > 0 ? '#86efac' : undefined,
                          fontWeight: formMatchingStudents.length > 0 ? 700 : undefined,
                          color: formMatchingStudents.length > 0 ? '#15803d' : undefined,
                          cursor: formMatchingStudents.length > 0 ? 'pointer' : undefined
                        }}
                        onClick={() => {
                          if (formMatchingStudents.length > 0) {
                            setAssignAttendanceOpen(true);
                          }
                        }}
                        title={formMatchingStudents.length > 0 ? "Click to configure timing window for AO" : "Enter strength"}
                      />
                      {formMatchingStudents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAssignAttendanceOpen(true)}
                          style={{
                            position: 'absolute',
                            right: '6px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: '#dcfce7',
                            border: '1px solid #86efac',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontSize: '0.75rem',
                            color: '#15803d',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '2px'
                          }}
                        >
                          <UserCheck size={12} />
                          <span>{formAttendance.length}/{formMatchingStudents.length}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="field">
                    <label>Trainer</label>
                    {trainers && trainers.length > 0 ? (
                      <select
                        value={trainer}
                        onChange={(e) => setTrainer(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.45rem 0.6rem',
                          borderRadius: '6px',
                          border: '1px solid #d1d5db',
                          fontSize: '0.9rem',
                          background: '#ffffff'
                        }}
                      >
                        <option value="">-- Select Trainer --</option>
                        {trainers.map((t) => (
                          <option key={t.id || t.name} value={t.name}>
                            {t.name}{t.expertise ? ` (${t.expertise})` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Enter trainer name..."
                        value={trainer}
                        onChange={(e) => setTrainer(e.target.value)}
                      />
                    )}
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.6rem', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', paddingTop: '0.25rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setAssignAttendanceOpen(!assignAttendanceOpen)}
                      style={{
                        height: '38px',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        borderColor: isTimingCommitted ? '#86efac' : undefined,
                        background: isTimingCommitted ? '#f0fdf4' : undefined,
                        color: isTimingCommitted ? '#15803d' : undefined,
                        fontWeight: 600
                      }}
                      title="Configure attendance timing window (Start Date, Start Time, End Date, End Time)"
                    >
                      <Clock size={15} />
                      <span>
                        {assignAttendanceOpen
                          ? 'Close Assign Timing'
                          : isTimingCommitted
                            ? '✓ Timing Assigned'
                            : 'Assign Timing'}
                      </span>
                    </button>
                    <button type="submit" className="btn btn-primary" style={{ height: '38px', whiteSpace: 'nowrap' }}>
                      + Add Training
                    </button>
                  </div>
                </form>

                {/* Assign Attendance Drawer/Card for Add Form */}
                {assignAttendanceOpen && (
                  <div
                    style={{
                      marginTop: '1.2rem',
                      padding: '1.2rem',
                      backgroundColor: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.6rem' }}>
                      <div>
                        <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#1e293b' }}>
                          <Clock size={18} className="text-primary" />
                          <span>Assign Timing for Attendance</span>
                        </h4>
                        <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                          Set the attendance date and timing window for <strong>{collegeName}</strong>. This session will be automatically available to all Attendance Officers (AO) mapped to {collegeName} to mark attendance within this window.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setAssignAttendanceOpen(false)}
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem', marginBottom: '1rem', background: '#ffffff', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', alignItems: 'flex-end' }}>
                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                          Start Date <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={attendanceDeadlineDate || (mode === 'online' ? duration : startDate) || ''}
                          onChange={(e) => setAttendanceDeadlineDate(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.9rem'
                          }}
                        />
                      </div>

                      <div className="field">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, fontSize: '0.85rem' }}>
                          <Clock size={13} style={{ color: 'var(--primary)' }} />
                          <span>Start Time <span style={{ color: '#ef4444' }}>*</span></span>
                        </label>
                        <input
                          type="time"
                          required
                          value={attendanceStartTime}
                          onChange={(e) => setAttendanceStartTime(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        />
                      </div>

                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                          End Date <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={attendanceEndDate || attendanceDeadlineDate || (mode === 'online' ? duration : endDate || startDate) || ''}
                          onChange={(e) => setAttendanceEndDate(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.9rem'
                          }}
                        />
                      </div>

                      <div className="field">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, fontSize: '0.85rem' }}>
                          <Clock size={13} style={{ color: 'var(--primary)' }} />
                          <span>End Time <span style={{ color: '#ef4444' }}>*</span></span>
                        </label>
                        <input
                          type="time"
                          required
                          value={attendanceEndTime}
                          onChange={(e) => setAttendanceEndTime(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        />
                      </div>

                      {/* Assign Confirmation Button */}
                      <div style={{ display: 'flex', alignItems: 'center', height: '38px' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            const chosenStartDate = attendanceDeadlineDate || (mode === 'online' ? duration : startDate) || '';
                            const chosenEndDate = attendanceEndDate || chosenStartDate;

                            if (!chosenStartDate) {
                              alert('Start Date is mandatory. Please select Start Date.');
                              return;
                            }
                            if (!attendanceStartTime) {
                              alert('Start Time is mandatory. Please select Start Time.');
                              return;
                            }
                            if (!chosenEndDate) {
                              alert('End Date is mandatory. Please select End Date.');
                              return;
                            }
                            if (!attendanceEndTime) {
                              alert('End Time is mandatory. Please select End Time.');
                              return;
                            }

                            setAttendanceDeadlineDate(chosenStartDate);
                            setAttendanceEndDate(chosenEndDate);
                            setIsTimingCommitted(true);
                            setAssignAttendanceOpen(false);
                          }}
                          style={{
                            height: '38px',
                            width: '100%',
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <Check size={15} />
                          <span>Assign</span>
                        </button>
                      </div>
                    </div>

                    {/* Information about mapped AOs & Timing */}
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ fontSize: '0.85rem', color: '#166534' }}>
                        {collegeName ? (
                          <>
                            <strong>Mapped AOs for {collegeName}:</strong>{' '}
                            {mappedAOsForSelectedCollege.length > 0 ? (
                              <span>
                                {mappedAOsForSelectedCollege.map((a) => a.name || a.username).join(', ')} (Automatically assigned)
                              </span>
                            ) : (
                              <span style={{ color: '#854d0e' }}>
                                No specific AO mapped to {collegeName} yet. All AOs with access to this college can mark attendance.
                              </span>
                            )}
                          </>
                        ) : (
                          <span>Select college name to view specifically mapped Attendance Officers.</span>
                        )}
                        {(attendanceStartTime || attendanceEndTime || attendanceDeadlineDate || attendanceEndDate) && (
                          <div style={{ marginTop: '0.2rem', fontWeight: 600 }}>
                            Timing Window:{' '}
                            {attendanceDeadlineDate ? `${attendanceDeadlineDate} ` : ''}
                            {attendanceStartTime ? formatTime12Hr(attendanceStartTime) : ''}
                            {attendanceEndDate || attendanceEndTime ? ' to ' : ''}
                            {attendanceEndDate ? `${attendanceEndDate} ` : ''}
                            {attendanceEndTime ? formatTime12Hr(attendanceEndTime) : ''}
                          </div>
                        )}
                      </div>
                      {(attendanceStartTime || attendanceEndTime || attendanceDeadlineDate || attendanceEndDate || isTimingCommitted) && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: '#166534', fontSize: '0.75rem' }}
                          onClick={() => {
                            setAttendanceDeadlineDate('');
                            setAttendanceEndDate('');
                            setAttendanceStartTime('');
                            setAttendanceEndTime('');
                            setAttendanceDeadlineTime('');
                            setIsTimingCommitted(false);
                          }}
                        >
                          Clear Timing
                        </button>
                      )}
                    </div>

                    {/* Direct Mark Option as well */}
                    <div style={{ marginTop: '0.8rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                        <strong style={{ fontSize: '0.88rem', color: '#334155' }}>
                          Direct Student Checklist ({collegeName || 'Select College'} - {year || 'All Years'})
                        </strong>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setFormAttendanceOpen(!formAttendanceOpen)}
                          style={{ fontSize: '0.78rem' }}
                        >
                          {formAttendanceOpen ? 'Hide Student List' : 'Direct Mark Here'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Embedded / Expandable Attendance Checklist for Add Form */}
                {formAttendanceOpen && (
                  <div
                    style={{
                      marginTop: '1.2rem',
                      padding: '1rem',
                      backgroundColor: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.8rem' }}>
                      <div>
                        <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#1e293b' }}>
                          <Users size={16} className="text-primary" />
                          <span>Student Attendance Checklist ({collegeName} - {year || 'All Years'})</span>
                        </h4>
                        <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                          Select students who attended. Total selected updates <strong>Strength</strong> automatically ({formAttendance.length} / {formMatchingStudents.length} present).
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label
                          className="btn btn-primary btn-sm"
                          style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
                          title="Upload Excel or CSV with register numbers or names to mark attendance"
                        >
                          <Upload size={13} />
                          <span>Bulk Upload</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                processAttendanceFile(f, formMatchingStudents, (ids) => {
                                  setFormAttendance(ids);
                                });
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
                          onClick={() => downloadAttendanceTemplate(formMatchingStudents, collegeName, year)}
                          title="Download pre-filled student list to mark attendance offline"
                        >
                          <Download size={13} />
                          <span>Template</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setFormAttendance(formMatchingStudents.map((s) => s.id))}
                          title="Mark all as present"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setFormAttendance([])}
                          title="Clear all selections"
                        >
                          Clear All
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setFormAttendanceOpen(false)}
                          style={{ padding: '0.2rem 0.5rem' }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Sub-filters for Attendance: Dept & Search */}
                    <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginBottom: '0.85rem', alignItems: 'center' }}>
                      <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                        <Search
                          size={18}
                          style={{
                            position: 'absolute',
                            left: '12px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: '#64748b',
                            pointerEvents: 'none'
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Search student name / reg no..."
                          value={formAttendanceSearch}
                          onChange={(e) => setFormAttendanceSearch(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.62rem 0.85rem 0.62rem 2.4rem',
                            borderRadius: '8px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.95rem',
                            fontWeight: 500,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                            outline: 'none'
                          }}
                          onFocus={(e) => {
                            e.target.style.borderColor = 'var(--primary, #3b82f6)';
                            e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.15)';
                          }}
                          onBlur={(e) => {
                            e.target.style.borderColor = '#cbd5e1';
                            e.target.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
                          }}
                        />
                        {formAttendanceSearch && (
                          <button
                            type="button"
                            onClick={() => setFormAttendanceSearch('')}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'transparent',
                              border: 'none',
                              color: '#94a3b8',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px'
                            }}
                          >
                            <X size={16} />
                          </button>
                        )}
                      </div>
                      {formDepartments.length > 0 && (
                        <select
                          value={formAttendanceDept}
                          onChange={(e) => setFormAttendanceDept(e.target.value)}
                          style={{
                            padding: '0.62rem 0.65rem',
                            borderRadius: '8px',
                            border: '1.5px solid #cbd5e1',
                            fontSize: '0.85rem',
                            fontWeight: 500,
                            background: '#ffffff',
                            width: '135px',
                            flexShrink: 0,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                            cursor: 'pointer'
                          }}
                        >
                          <option value="ALL">All Departments ({formDepartments.length})</option>
                          {formDepartments.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {formMatchingStudents.length === 0 ? (
                      <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.9rem', background: '#fff', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
                        No students found for <strong>{collegeName || 'selected college'}</strong> in <strong>{year || 'selected year'}</strong>.
                        <br />
                        <span className="small-text muted">You can add students under <em>Manage Clients &rarr; Student Directory</em> or enter strength manually.</span>
                      </div>
                    ) : filteredFormStudents.length === 0 ? (
                      <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                        No students match your filter/search.
                      </div>
                    ) : (
                      <div style={{ maxHeight: '280px', overflowY: 'auto', background: '#fff', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <table className="checklist-table" style={{ margin: 0, fontSize: '0.85rem' }}>
                          <thead>
                            <tr style={{ position: 'sticky', top: 0, background: '#f1f5f9', zIndex: 1 }}>
                              <th style={{ width: '40px', textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  checked={filteredFormStudents.length > 0 && filteredFormStudents.every((s) => formAttendance.includes(s.id))}
                                  onChange={() => {
                                    const filteredIds = filteredFormStudents.map((s) => s.id);
                                    const allIn = filteredIds.every((id) => formAttendance.includes(id));
                                    if (allIn) {
                                      setFormAttendance((prev) => prev.filter((id) => !filteredIds.includes(id)));
                                    } else {
                                      setFormAttendance((prev) => Array.from(new Set([...prev, ...filteredIds])));
                                    }
                                  }}
                                  style={{ cursor: 'pointer' }}
                                />
                              </th>
                              <th>Register No</th>
                              <th>Student Name</th>
                              <th>Department</th>
                              <th>Year</th>
                              <th style={{ width: '80px', textAlign: 'center' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredFormStudents.map((s) => {
                              const isAttending = formAttendance.includes(s.id);
                              return (
                                <tr
                                  key={s.id}
                                  onClick={() => {
                                    setFormAttendance((prev) =>
                                      isAttending ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                    );
                                  }}
                                  style={{
                                    cursor: 'pointer',
                                    backgroundColor: isAttending ? '#f0fdf4' : undefined
                                  }}
                                >
                                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      checked={isAttending}
                                      onChange={() => {
                                        setFormAttendance((prev) =>
                                          isAttending ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                        );
                                      }}
                                      style={{ cursor: 'pointer' }}
                                    />
                                  </td>
                                  <td style={{ fontFamily: 'monospace', color: '#475569' }}>{s.registerNo || '—'}</td>
                                  <td style={{ fontWeight: 600 }}>{s.studentName}</td>
                                  <td><span className="badge badge-subtle">{s.department || '—'}</span></td>
                                  <td>{s.year}</td>
                                  <td style={{ textAlign: 'center' }}>
                                    <span
                                      style={{
                                        display: 'inline-block',
                                        padding: '2px 8px',
                                        borderRadius: '12px',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        backgroundColor: isAttending ? '#dcfce7' : '#fee2e2',
                                        color: isAttending ? '#15803d' : '#b91c1c'
                                      }}
                                    >
                                      {isAttending ? 'Present' : 'Absent'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Directory Table */}
            <div className="card">
              <div className="card-head wrap">
                <div>
                  <h3>{mode === 'online' ? 'Online' : 'Offline'} Training Directory</h3>
                  <p className="muted small-text">Search and view entries.</p>
                </div>
                <div className="filters" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  {canDeleteCurrentMode && selectedIds.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={handleBulkDelete}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      title={`Delete ${selectedIds.length} selected record(s)`}
                    >
                      <Trash2 size={14} />
                      <span>Delete Selected ({selectedIds.length})</span>
                    </button>
                  )}
                  <input
                    type="text"
                    placeholder="Search college, training, year..."
                    style={{ maxWidth: '260px' }}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <span className="count-pill">{filteredList.length} Entries</span>
                </div>
              </div>

              <div className="table-wrap mt-md">
                {filteredList.length === 0 ? (
                  <div className="empty-state">No training records found.</div>
                ) : (
                  <table className="checklist-table">
                    <thead>
                      <tr>
                        {canDeleteCurrentMode && (
                          <th style={{ width: '40px', textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={allFilteredSelected}
                              onChange={handleSelectAll}
                              title={allFilteredSelected ? 'Deselect all' : 'Select all'}
                              style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                            />
                          </th>
                        )}
                        <th>College Name</th>
                        <th>{mode === 'online' ? 'Date' : 'Duration'}</th>
                        {mode === 'offline' && <th>Dates (Start - End)</th>}
                        {mode === 'online' && <th>Time</th>}
                        <th>Year / Sem</th>
                        <th>Training</th>
                        <th>Strength</th>
                        <th>Trainer</th>
                        {(canUpdateCurrentMode || canDeleteCurrentMode) && <th style={{ width: '130px', textAlign: 'right' }}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredList.map((t) => {
                        const isChecked = selectedIds.includes(t.id);
                        return (
                          <tr
                            key={t.id}
                            style={{
                              backgroundColor: isChecked ? 'rgba(59, 130, 246, 0.08)' : undefined
                            }}
                          >
                            {canDeleteCurrentMode && (
                              <td style={{ textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleToggleRow(t.id)}
                                  style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                />
                              </td>
                            )}
                            <td style={{ fontWeight: 700 }}>{t.collegeName}</td>
                            <td>{t.duration}</td>
                            {mode === 'offline' && (
                              <td>
                                <span className="muted small-text">
                                  {t.startDate || '—'} to {t.endDate || '—'}
                                </span>
                              </td>
                            )}
                            {mode === 'online' && <td>{t.time || '—'}</td>}
                            <td>
                              <span style={{ fontWeight: 600 }}>{t.year || '—'}</span>
                              {t.sem && (
                                <span className="badge badge-subtle" style={{ marginLeft: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                                  {t.sem}
                                </span>
                              )}
                            </td>
                            <td>{t.training}</td>
                            <td>
                              {(() => {
                                const attList = parseAttendance(t.attendance);
                                const hasAttendance = attList && attList.length > 0;
                                const isOff = (t.trainingType || 'online') === 'offline';
                                const dateRange = isOff ? getTrainingDateRange(t.startDate, t.endDate) : [];
                                const isMultiDay = isOff && dateRange.length > 1;
                                const dayMap = isMultiDay ? parseDayWiseAttendance(t.attendance, dateRange[0]) : null;

                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                    {isMultiDay ? (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                        {dateRange.map((d, dIdx) => {
                                          const dayCount = (dayMap && dayMap[d] && Array.isArray(dayMap[d])) ? dayMap[d].length : 0;
                                          const shortDate = d.length >= 10 ? d.slice(5) : d; // MM-DD
                                          return (
                                            <span
                                              key={d}
                                              className="badge"
                                              style={{
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                padding: '2px 6px',
                                                background: dayCount > 0 ? '#dcfce7' : '#f1f5f9',
                                                color: dayCount > 0 ? '#15803d' : '#64748b',
                                                border: dayCount > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0'
                                              }}
                                              title={`Day ${dIdx + 1} (${d}): ${dayCount} present`}
                                            >
                                              D{dIdx + 1}: {dayCount}
                                            </span>
                                          );
                                        })}
                                        <span
                                          style={{
                                            fontSize: '0.75rem',
                                            color: '#64748b',
                                            fontWeight: 600,
                                            marginLeft: '2px'
                                          }}
                                          title="Total Unique Students Present"
                                        >
                                          ({attList.length} total)
                                        </span>
                                      </div>
                                    ) : (
                                      <span
                                        style={{
                                          fontWeight: 700,
                                          color: hasAttendance ? '#15803d' : '#1e293b',
                                          fontSize: '0.95rem'
                                        }}
                                        title={hasAttendance ? `${attList.length} students present` : `Strength: ${t.strength || '0'}`}
                                      >
                                        {hasAttendance ? attList.length : (t.strength || '0')}
                                      </span>
                                    )}

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      {t.attendanceDeadlineTime && (
                                        <span
                                          className="badge"
                                          style={{ background: '#ecfdf5', color: '#065f46', fontSize: '0.7rem', padding: '1px 5px', fontWeight: 600 }}
                                          title={`Attendance Window: ${t.attendanceDeadlineDate || ''} ${t.attendanceDeadlineTime}`}
                                        >
                                          Timing: {t.attendanceDeadlineTime}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        style={{
                                          padding: '2px 5px',
                                          fontSize: '0.72rem',
                                          color: 'var(--primary)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '2px',
                                          border: '1px solid #e0e7ff',
                                          borderRadius: '4px',
                                          background: '#eef2ff'
                                        }}
                                        onClick={() => {
                                          const parsedAo = parseTimeRange(t.attendanceDeadlineTime || '');
                                          setRowAssignModal({
                                            training: t,
                                            assignedAoId: t.assignedAoId || '',
                                            assignedAoName: t.assignedAoName || '',
                                            attendanceDeadlineDate: t.attendanceDeadlineDate || '',
                                            attendanceStartTime: parsedAo.start,
                                            attendanceEndTime: parsedAo.end,
                                            attendanceDeadlineTime: t.attendanceDeadlineTime || ''
                                          });
                                        }}
                                        title="Assign timing window for Attendance Officers"
                                      >
                                        <Clock size={12} />
                                        <span>Assign Timing</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })()}
                            </td>
                            <td>{t.trainer || '—'}</td>
                            {(canUpdateCurrentMode || canDeleteCurrentMode) && (
                              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                {canUpdateCurrentMode && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    style={{ marginRight: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                    onClick={() => handleOpenEdit(t)}
                                    title="Edit training details"
                                  >
                                    <Edit size={13} />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {canDeleteCurrentMode && (
                                  <button
                                    type="button"
                                    className="btn btn-danger-ghost btn-sm"
                                    onClick={() => {
                                      if (window.confirm(`Delete training record for ${t.collegeName}?`)) {
                                        onDeleteTraining(t.id);
                                        setSelectedIds((prev) => prev.filter((i) => i !== t.id));
                                      }
                                    }}
                                  >
                                    Delete
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        );
      })()}

      {/* =========================================================================
          VIEW MODE 3: TRAINING ATTENDANCE (Mark Attendance & Attendance Summary)
      ========================================================================= */}
      {(mode === 'attendance' || mode === 'summary') && (
        <>
          {/* Sub-view A: Mark Attendance (Interactive sessions table with direct Attendance dialog) */}
          {(mode === 'attendance' && (!isAttendanceModule || attendanceTab === 'mark')) && (
            <div className="card" style={{ marginBottom: isAttendanceModule ? 0 : '1.5rem' }}>
              {/* Modern Alert & Review Panel for Pending Extension Requests */}
              {canEditMarkAttendance && canManageTiming && pendingExtensionRequests.length > 0 && (
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #fde68a',
                    borderLeft: '5px solid #f59e0b',
                    borderRadius: '10px',
                    marginBottom: '1.25rem',
                    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.08)',
                    overflow: 'hidden'
                  }}
                >
                  {/* Top Bar Summary */}
                  <div
                    style={{
                      padding: '0.85rem 1.15rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      background: 'linear-gradient(to right, #fffbeb, #ffffff)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '8px',
                          background: '#fef3c7',
                          color: '#d97706',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <Bell size={20} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: '#92400e', fontSize: '0.95rem' }}>
                            {pendingExtensionRequests.length === 1
                              ? '1 Extension Request Pending'
                              : `${pendingExtensionRequests.length} Extension Requests Pending`}
                          </span>
                          <span
                            style={{
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              padding: '2px 8px',
                              borderRadius: '12px'
                            }}
                          >
                            Action Required
                          </span>
                        </div>
                        <div style={{ color: '#78350f', fontSize: '0.8rem', marginTop: '2px' }}>
                          Attendance Officers have requested time extensions to mark attendance. Review each request below.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setIsExtensionsExpanded((prev) => !prev)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          padding: '0.42rem 0.85rem',
                          background: '#fef3c7',
                          color: '#92400e',
                          border: '1px solid #fde68a',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        <span>{isExtensionsExpanded ? 'Collapse' : 'Review Requests'} ({pendingExtensionRequests.length})</span>
                        {isExtensionsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>

                      <button
                        type="button"
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 500,
                          color: '#64748b',
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '6px',
                          padding: '0.42rem 0.75rem',
                          cursor: 'pointer'
                        }}
                        onClick={() => setAttendanceStatusFilter('pending-extensions')}
                      >
                        Filter Table
                      </button>
                    </div>
                  </div>

                  {/* Expandable Request List / Action Cards */}
                  {isExtensionsExpanded && (
                    <div style={{ borderTop: '1px solid #fde68a', background: '#fafafa', padding: '0.85rem 1.15rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0.85rem' }}>
                        {pendingExtensionRequests.map(({ training: item, request }, idx) => {
                          return (
                            <div
                              key={request.id || idx}
                              style={{
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                padding: '0.85rem',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: '0.65rem'
                              }}
                            >
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.35rem' }}>
                                  <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>
                                    {item.collegeName || 'College'}
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.72rem',
                                      fontWeight: 600,
                                      background: item.trainingType === 'offline' ? '#e0f2fe' : '#f0fdf4',
                                      color: item.trainingType === 'offline' ? '#0369a1' : '#15803d',
                                      padding: '2px 6px',
                                      borderRadius: '4px'
                                    }}
                                  >
                                    {(item.trainingType || 'online').toUpperCase()}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '0.25rem' }}>
                                  <strong>Training:</strong> {item.training || '—'} ({item.year || '—'})
                                </div>
                                {(request.daySummary || request.targetDate) && (
                                  <div style={{ fontSize: '0.8rem', color: '#92400e', fontWeight: 700, marginBottom: '0.25rem' }}>
                                    📅 Frozen Day(s): {formatExtensionDaysDisplay(request)}
                                  </div>
                                )}
                                <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '0.25rem' }}>
                                  <strong>Requested By:</strong> {request.requestedByName || 'Attendance Officer'}
                                </div>
                                <div
                                  style={{
                                    fontSize: '0.8rem',
                                    background: '#f8fafc',
                                    padding: '0.45rem 0.6rem',
                                    borderRadius: '5px',
                                    border: '1px solid #e2e8f0',
                                    color: '#334155',
                                    marginTop: '0.4rem'
                                  }}
                                >
                                  <span style={{ fontWeight: 600, color: '#64748b' }}>Reason: </span>
                                  {request.reason || 'No specific reason entered.'}
                                </div>
                                {request.proposedTiming && (
                                  <div style={{ fontSize: '0.78rem', color: '#0284c7', marginTop: '0.35rem', fontWeight: 600 }}>
                                    🕒 Requested Timing: {request.proposedTiming}
                                  </div>
                                )}
                              </div>

                              {/* Action Buttons for this specific request */}
                              <div
                                style={{
                                  display: 'flex',
                                  gap: '0.45rem',
                                  alignItems: 'center',
                                  borderTop: '1px solid #f1f5f9',
                                  paddingTop: '0.65rem'
                                }}
                              >
                                {/* Quick 1-click Approve (+1 Hour Extension) */}
                                <button
                                  type="button"
                                  title="Quickly grant +1 Hour from now"
                                  style={{
                                    flex: 1,
                                    background: '#10b981',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '5px',
                                    padding: '0.42rem 0.6rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.3rem'
                                  }}
                                  onClick={() => {
                                    const now = new Date();
                                    const end = new Date(now.getTime() + 60 * 60 * 1000);
                                    const formatTimeSimple = (d) => {
                                      let h = d.getHours();
                                      const m = d.getMinutes().toString().padStart(2, '0');
                                      const ampm = h >= 12 ? 'PM' : 'AM';
                                      h = h % 12 || 12;
                                      return `${h.toString().padStart(2, '0')}:${m} ${ampm}`;
                                    };
                                    const finalTiming = `${formatTimeSimple(now)} - ${formatTimeSimple(end)}`;
                                    const todayStr = getTodayLocalISO();

                                    const existingReqs = parseJsonField(item.extensionRequests, []);
                                    const updatedReqs = existingReqs.map((r) =>
                                      r.id === request.id
                                        ? {
                                          ...r,
                                          status: 'accepted',
                                          newTiming: finalTiming,
                                          extendedDate: todayStr,
                                          reviewedBy: currentUser?.name || currentUser?.username,
                                          reviewedAt: new Date().toISOString()
                                        }
                                        : r
                                    );

                                    const currentHist = parseJsonField(item.timingHistory, []);
                                    const updatedHist = [
                                      ...currentHist,
                                      {
                                        assignedDate: todayStr,
                                        targetDate: request.targetDate || '',
                                        dayLabel: request.dayLabel || '',
                                        timing: finalTiming,
                                        assignedBy: currentUser?.name || currentUser?.username || 'Co-ordinator',
                                        assignedAt: new Date().toISOString(),
                                        reason: `Quick approved +1hr${formatExtensionDaysDisplay(request) ? ` (${formatExtensionDaysDisplay(request)})` : ''} for AO: ${request.reason || 'Extension'}`
                                      }
                                    ];

                                    const payload = {
                                      ...item,
                                      extensionRequests: updatedReqs,
                                      timingHistory: updatedHist
                                    };
                                    if (!request.targetDate) {
                                      payload.attendanceDeadlineDate = todayStr;
                                      payload.attendanceDeadlineTime = finalTiming;
                                    }
                                    onSaveTraining(payload);
                                  }}
                                >
                                  <Check size={14} /> Quick Approve (+1h)
                                </button>

                                {/* Custom Timing Modal */}
                                <button
                                  type="button"
                                  style={{
                                    flex: 1,
                                    background: '#f8fafc',
                                    color: '#1e293b',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '5px',
                                    padding: '0.42rem 0.6rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                  }}
                                  onClick={() => {
                                    setReviewModal({
                                      training: item,
                                      request: request
                                    });
                                    setReviewNewDate(getTodayLocalISO());
                                    setReviewNewStartTime('');
                                    setReviewNewEndTime('');
                                  }}
                                >
                                  Custom Timing...
                                </button>

                                {/* Reject Request */}
                                <button
                                  type="button"
                                  title="Reject Extension Request"
                                  style={{
                                    background: '#fee2e2',
                                    color: '#b91c1c',
                                    border: '1px solid #fecaca',
                                    borderRadius: '5px',
                                    padding: '0.42rem 0.6rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                  }}
                                  onClick={() => {
                                    const existingReqs = parseJsonField(item.extensionRequests, []);
                                    const updatedReqs = existingReqs.map((r) =>
                                      r.id === request.id
                                        ? { ...r, status: 'rejected', reviewedBy: currentUser?.name || currentUser?.username, reviewedAt: new Date().toISOString() }
                                        : r
                                    );
                                    onSaveTraining({
                                      ...item,
                                      extensionRequests: updatedReqs
                                    });
                                  }}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div
                className="card-head wrap"
                style={{
                  marginBottom: '1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.6rem'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <UserCheck size={19} className="text-primary" />
                    <span>Mark Attendance</span>
                    {!canEditMarkAttendance && (
                      <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                        👁️ View Only
                      </span>
                    )}
                  </h3>
                  <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                    Select any training session below and click <strong>Attendance</strong> to view, mark, or upload student attendance.
                  </p>
                </div>

                <div className="filters" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={attendanceTypeFilter}
                    onChange={(e) => setAttendanceTypeFilter(e.target.value)}
                    style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.825rem' }}
                  >
                    <option value="all">All Types (Online &amp; Offline)</option>
                    <option value="online">Online Training</option>
                    <option value="offline">Offline Training</option>
                  </select>

                  <select
                    value={attendanceStatusFilter}
                    onChange={(e) => setAttendanceStatusFilter(e.target.value)}
                    style={{
                      padding: '0.4rem 0.6rem',
                      borderRadius: '6px',
                      border: attendanceStatusFilter === 'pending-extensions' ? '1.5px solid #d97706' : attendanceStatusFilter === 'zero' ? '1.5px solid #ef4444' : '1px solid #cbd5e1',
                      background: attendanceStatusFilter === 'pending-extensions' ? '#fef3c7' : attendanceStatusFilter === 'zero' ? '#fef2f2' : '#ffffff',
                      color: attendanceStatusFilter === 'pending-extensions' ? '#92400e' : attendanceStatusFilter === 'zero' ? '#b91c1c' : 'inherit',
                      fontWeight: (attendanceStatusFilter === 'zero' || attendanceStatusFilter === 'pending-extensions') ? 600 : 'normal',
                      fontSize: '0.825rem'
                    }}
                  >
                    <option value="all">All Attendance</option>
                    <option value="zero">⚠️ 0 Attendance (Not Marked)</option>
                    <option value="marked">✓ Attendance Marked (&gt; 0)</option>
                    {canManageTiming && pendingExtensionRequests.length > 0 && (
                      <option value="pending-extensions">🔔 Pending Extensions ({pendingExtensionRequests.length})</option>
                    )}
                  </select>

                  <select
                    value={attendanceCollegeFilter}
                    onChange={(e) => setAttendanceCollegeFilter(e.target.value)}
                    style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.825rem' }}
                  >
                    <option value="">All Colleges ({allColleges.length})</option>
                    {allColleges.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      placeholder="Search training / college..."
                      value={attendanceSearchQuery}
                      onChange={(e) => setAttendanceSearchQuery(e.target.value)}
                      style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.825rem', width: '200px' }}
                    />
                  </div>
                </div>
              </div>

              <div className="table-wrap">
                {markAttendanceSessions.length === 0 ? (
                  <div className="empty-state" style={{ padding: '2.5rem', textAlign: 'center' }}>
                    <UserCheck size={36} style={{ color: '#94a3b8', margin: '0 auto 0.5rem' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>No training sessions found matching filters.</p>
                    <p className="muted small-text">Training records scheduled for client colleges will appear here for attendance taking.</p>
                  </div>
                ) : (
                  <table className="checklist-table">
                    <thead>
                      <tr>
                        <th style={{ width: '45px' }}>#</th>
                        <th>Type</th>
                        <th>College Name</th>
                        <th>Training Program</th>
                        <th>Year / Sem</th>
                        <th>Date / Duration</th>
                        <th>Time</th>
                        <th>Trainer</th>
                        <th>Attendance Timing Window</th>
                        <th style={{ textAlign: 'center' }}>Attended / Strength</th>
                        <th style={{ textAlign: 'center' }}>Status &amp; Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {markAttendanceSessions.map((t, idx) => {
                        const existingAtt = parseAttendance(t.attendance);
                        const isOffline = (t.trainingType || 'online') === 'offline';
                        const dateDisplay = isOffline
                          ? (t.startDate && t.endDate ? `${t.startDate} - ${t.endDate}` : t.startDate || t.duration || '—')
                          : (t.duration || '—');

                        const offlineSummary = isOffline ? getOfflineLockSummary(t) : null;
                        const isTimingExpired = offlineSummary
                          ? offlineSummary.allFrozen
                          : checkIsTimingExpired(t);
                        const extRequests = parseJsonField(t.extensionRequests, []);
                        const pendingReq = extRequests.find((r) => r.status === 'pending');

                        // Can the current user mark attendance right now?
                        // For offline trainings with date range: each day freezes at the end of that day (unless extended).
                        // If user is Admin or Coordinator: they can always mark or reassign.
                        const isLockedForAO = isAOUser && (
                          offlineSummary
                            ? !offlineSummary.anyOpen
                            : isTimingExpired
                        );

                        // Get effective total batch strength from directory if active students are registered for this college & year
                        const matchedStudents = matchStudentsForTraining(visibleStudents, t.collegeName, t.year, t.sem || '');
                        const totalBatchStrength = matchedStudents.length > 0 ? matchedStudents.length : (parseInt(t.strength, 10) || 0);

                        return (
                          <tr key={t.id}>
                            <td style={{ color: '#94a3b8', fontSize: '0.82rem' }}>{idx + 1}</td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  background: isOffline ? '#fef3c7' : '#ede9fe',
                                  color: isOffline ? '#92400e' : '#6d28d9',
                                  fontSize: '0.725rem',
                                  fontWeight: 600
                                }}
                              >
                                {isOffline ? 'Offline' : 'Online'}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700, color: '#0f172a' }}>{t.collegeName}</td>
                            <td style={{ fontWeight: 600 }}>{t.training}</td>
                            <td>
                              <span className="badge badge-subtle">{t.year || 'All'}</span>
                              {t.sem && (
                                <span className="badge badge-subtle" style={{ marginLeft: '4px', fontSize: '0.72rem' }}>
                                  {t.sem}
                                </span>
                              )}
                            </td>
                            <td className="small-text">{dateDisplay}</td>
                            <td className="small-text">{t.time || '—'}</td>
                            <td>{t.trainer || '—'}</td>
                            <td>
                              {offlineSummary ? (
                                <div style={{ fontSize: '0.8rem', lineHeight: 1.35 }}>
                                  <div style={{ fontWeight: 600, color: offlineSummary.allFrozen ? '#b91c1c' : '#0f172a', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                    <Clock size={12} className={offlineSummary.allFrozen ? 'text-danger' : 'text-primary'} />
                                    <span>{t.attendanceDeadlineTime || 'End of each day (11:59 PM)'}</span>
                                    {offlineSummary.anyOpen ? (
                                      <span className="badge" style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.68rem', padding: '1px 4px' }}>
                                        Active
                                      </span>
                                    ) : offlineSummary.allUpcoming ? (
                                      <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.68rem', padding: '1px 4px' }}>
                                        Upcoming
                                      </span>
                                    ) : (
                                      <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: '0.68rem', padding: '1px 4px' }}>
                                        All Frozen
                                      </span>
                                    )}
                                  </div>
                                  {offlineSummary.frozenDays.length > 0 && offlineSummary.anyOpen && (
                                    <div className="muted small-text" style={{ fontSize: '0.71rem', color: '#b91c1c' }}>
                                      🔒 {offlineSummary.frozenDays.map((d) => `D${d.dayNumber}`).join(', ')} frozen
                                    </div>
                                  )}
                                </div>
                              ) : (t.attendanceDeadlineDate || t.attendanceDeadlineTime) ? (
                                <div style={{ fontSize: '0.8rem', lineHeight: 1.35 }}>
                                  <div style={{ fontWeight: 600, color: isTimingExpired ? '#b91c1c' : '#0f172a', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Clock size={12} className={isTimingExpired ? 'text-danger' : 'text-primary'} />
                                    <span>{t.attendanceDeadlineTime || 'Anytime'}</span>
                                    {isTimingExpired ? (
                                      <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: '0.68rem', padding: '1px 4px' }}>
                                        Expired
                                      </span>
                                    ) : (
                                      <span className="badge" style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.68rem', padding: '1px 4px' }}>
                                        Active
                                      </span>
                                    )}
                                  </div>
                                  {t.attendanceDeadlineDate && (
                                    <div className="muted small-text" style={{ fontSize: '0.725rem' }}>
                                      Date: {t.attendanceDeadlineDate}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  <span className="muted small-text">Open Timing</span>
                                </div>
                              )}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              {(() => {
                                const isOff = (t.trainingType || 'online') === 'offline';
                                const dateRange = isOff ? getTrainingDateRange(t.startDate, t.endDate) : [];
                                const isMultiDay = isOff && dateRange.length > 1;
                                const dayMap = isMultiDay ? parseDayWiseAttendance(t.attendance, dateRange[0]) : null;

                                if (isMultiDay) {
                                  return (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                      <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        Attended
                                      </span>
                                      <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                        {dateRange.map((d, dIdx) => {
                                          const dayCount = (dayMap && dayMap[d] && Array.isArray(dayMap[d])) ? dayMap[d].length : 0;
                                          const dayFrozen = offlineSummary?.dayStatuses[dIdx]?.isFrozen;
                                          return (
                                            <span
                                              key={d}
                                              className="badge"
                                              style={{
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                padding: '2px 6px',
                                                background: dayCount > 0 ? '#dcfce7' : '#f1f5f9',
                                                color: dayCount > 0 ? '#15803d' : '#64748b',
                                                border: dayCount > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0'
                                              }}
                                              title={`Day ${dIdx + 1} (${d}): ${dayCount} of ${totalBatchStrength} attended${dayFrozen ? ' (Frozen)' : ''}`}
                                            >
                                              {dayFrozen ? '🔒 ' : ''}D{dIdx + 1}: {dayCount}
                                            </span>
                                          );
                                        })}
                                      </div>
                                      <span
                                        style={{
                                          fontSize: '0.725rem',
                                          fontWeight: 600,
                                          color: '#64748b'
                                        }}
                                        title={`Batch strength: ${totalBatchStrength} students`}
                                      >
                                        Strength: {totalBatchStrength}
                                      </span>
                                    </div>
                                  );
                                }

                                return (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontWeight: 700,
                                      fontSize: '0.85rem',
                                      color: existingAtt.length > 0 ? '#16a34a' : '#64748b'
                                    }}
                                  >
                                    {existingAtt.length} / {totalBatchStrength}
                                  </span>
                                );
                              })()}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              {!canEditMarkAttendance ? (
                                <span className="badge" style={{ background: '#f1f5f9', color: '#64748b', fontSize: '0.74rem', padding: '3px 8px' }}>
                                  👁️ View Only
                                </span>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                                  {isLockedForAO ? (
                                    offlineSummary && offlineSummary.allUpcoming ? (
                                      <span
                                        className="badge"
                                        style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', fontSize: '0.74rem', padding: '3px 8px' }}
                                        title={`Attendance opens on ${offlineSummary.dateRange[0]}`}
                                      >
                                        🕒 Opens {offlineSummary.dateRange[0]}
                                      </span>
                                    ) : (
                                      <>
                                        <span
                                          className="badge"
                                          style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', fontSize: '0.75rem', padding: '3px 8px' }}
                                          title="Timing expired. You cannot submit attendance until a coordinator assigns an extension."
                                        >
                                          🔒 Timing Expired
                                        </span>

                                        {offlineSummary ? (
                                          offlineSummary.frozenWithoutPending.length === 0 ? (
                                            <span
                                              className="badge"
                                              style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.72rem', padding: '2px 6px' }}
                                            >
                                              ⏳ Extension Pending
                                            </span>
                                          ) : (
                                            <button
                                              type="button"
                                              className="btn btn-warning btn-sm"
                                              style={{
                                                fontSize: '0.76rem',
                                                padding: '0.3rem 0.6rem',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.3rem'
                                              }}
                                              onClick={() => openExtensionModal(t)}
                                            >
                                              <Clock size={13} />
                                              <span>Request Extension</span>
                                            </button>
                                          )
                                        ) : pendingReq ? (
                                          <span
                                            className="badge"
                                            style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.72rem', padding: '2px 6px' }}
                                            title={`Extension requested by ${pendingReq.requestedByName || 'AO'}: ${pendingReq.reason || 'No reason'}`}
                                          >
                                            ⏳ Extension Pending
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            className="btn btn-warning btn-sm"
                                            style={{
                                              fontSize: '0.76rem',
                                              padding: '0.3rem 0.6rem',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.3rem'
                                            }}
                                            onClick={() => openExtensionModal(t)}
                                          >
                                            <Clock size={13} />
                                            <span>Request Extension</span>
                                          </button>
                                        )}
                                      </>
                                    )
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          fontSize: '0.8rem',
                                          padding: '0.35rem 0.75rem'
                                        }}
                                        onClick={() => {
                                          const isOff = (t.trainingType || 'online') === 'offline';
                                          const range = isOff ? getTrainingDateRange(t.startDate, t.endDate) : [];
                                          const defaultD = range.length > 0 ? range[0] : (t.startDate || t.duration || '');
                                          const dayMap = parseDayWiseAttendance(t.attendance, defaultD);
                                          const firstOpenDay = isAOUser && offlineSummary?.activeDays?.length > 0
                                            ? offlineSummary.activeDays[0].date
                                            : null;
                                          const activeDay = firstOpenDay || (range.length > 0 ? range[0] : (defaultD || 'default'));
                                          const initialList = dayMap[activeDay] || (Array.isArray(t.attendance) ? t.attendance : []);

                                          setAttendanceModal({
                                            training: t,
                                            dayWiseMap: dayMap,
                                            selectedDate: activeDay,
                                            dateRange: range,
                                            attendanceList: initialList
                                          });
                                          setAttendanceSearch('');
                                          setAttendanceDeptFilter('ALL');
                                        }}
                                      >
                                        <UserCheck size={14} />
                                        <span>Mark Attendance</span>
                                      </button>

                                      {isAOUser && offlineSummary && offlineSummary.frozenWithoutPending.length > 0 && (
                                        <button
                                          type="button"
                                          className="btn btn-warning btn-sm"
                                          style={{
                                            fontSize: '0.73rem',
                                            padding: '2px 7px',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.25rem'
                                          }}
                                          onClick={() => openExtensionModal(t)}
                                          title={`Request extension for frozen day (${offlineSummary.frozenWithoutPending.map((d) => d.dayLabel).join(', ')})`}
                                        >
                                          <Clock size={12} />
                                          <span>Request Extension ({offlineSummary.frozenWithoutPending.map((d) => `D${d.dayNumber}`).join(', ')})</span>
                                        </button>
                                      )}
                                    </>
                                  )}

                                  {/* Coordinator / Admin View for Pending Extension Requests */}
                                  {canManageTiming && pendingReq && (
                                    <div style={{ marginTop: '2px' }}>
                                      <button
                                        type="button"
                                        className="btn btn-warning btn-sm"
                                        style={{
                                          fontSize: '0.74rem',
                                          padding: '2px 6px',
                                          background: '#fef08a',
                                          color: '#854d0e',
                                          border: '1px solid #fde047',
                                          fontWeight: 600,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '3px'
                                        }}
                                        onClick={() => {
                                          setReviewModal({
                                            training: t,
                                            request: pendingReq
                                          });
                                          setReviewNewDate(getTodayLocalISO());
                                          setReviewNewStartTime('');
                                          setReviewNewEndTime('');
                                        }}
                                        title="AO requested an extension. Click to accept and assign new timing."
                                      >
                                        <span>🔔 Review Extension{pendingReq.dayLabel ? ` (${pendingReq.dayLabel})` : ''}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* Sub-view B: Attendance Summary (Analytics, percentage evaluation & Student Matrix) */}
          {(mode === 'summary' || (isAttendanceModule && attendanceTab === 'summary')) && (
            <div className="card">
              <div
                className="card-head wrap"
                style={{
                  marginBottom: '1.25rem',
                  borderBottom: '1px solid #f3f4f6',
                  paddingBottom: '0.85rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <BarChart3 size={20} className="text-primary" />
                    <span>Attendance Summary &amp; Analytics Matrix</span>
                  </h3>
                  <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                    Comprehensive tracking: College-wise &bull; Year-wise &bull; Department-wise &bull; Training-wise &bull; Individual Student attendance percentages.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    onClick={handleExportAttendanceMatrix}
                    title="Export this attendance matrix to Excel"
                  >
                    <Download size={14} />
                    <span>Export Attendance Report</span>
                  </button>
                </div>
              </div>

              {/* Master Filters Toolbar for Training Attendance */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '0.85rem 1rem',
                  backgroundColor: '#f8fafc',
                  padding: '1rem',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '1.25rem',
                  alignItems: 'flex-end',
                  boxSizing: 'border-box'
                }}
              >
                {/* Filter 1: College-wise */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    1. College Wise
                  </label>
                  <select
                    value={reportCollege}
                    onChange={(e) => setReportCollege(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff'
                    }}
                  >
                    <option value="">All Colleges ({attendanceFilterOptions.colleges.length})</option>
                    {attendanceFilterOptions.colleges.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* Filter 2: Year-wise */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    2. Year Wise
                  </label>
                  <select
                    value={reportYear}
                    onChange={(e) => {
                      const val = e.target.value;
                      setReportYear(val);
                      setReportSem(''); // Reset semester when year changes
                    }}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff'
                    }}
                  >
                    <option value="">All Years</option>
                    <option value="First Year">First Year</option>
                    <option value="Second Year">Second Year</option>
                    <option value="Third Year">Third Year</option>
                    <option value="Fourth Year">Fourth Year</option>
                  </select>
                </div>

                {/* Filter 2b: Semester-wise */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    Semester
                  </label>
                  <select
                    value={reportSem}
                    onChange={(e) => setReportSem(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff'
                    }}
                  >
                    <option value="">All Semesters</option>
                    {(reportYear
                      ? getSemestersForYear(reportYear)
                      : ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8']
                    ).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* Filter 2c: Batch-wise (preserves historical old-semester attendance after upgrade) */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    Batch
                  </label>
                  <select
                    value={reportBatch}
                    onChange={(e) => setReportBatch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff',
                      fontWeight: reportBatch ? 700 : 'normal',
                      color: reportBatch ? 'var(--primary)' : 'inherit'
                    }}
                  >
                    <option value="">All Batches ({attendanceFilterOptions.batches.length})</option>
                    {attendanceFilterOptions.batches.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                {/* Filter 3: Dept-wise */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    3. Department Wise
                  </label>
                  <select
                    value={reportDept}
                    onChange={(e) => setReportDept(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff'
                    }}
                  >
                    <option value="">All Departments ({attendanceFilterOptions.depts.length})</option>
                    {attendanceFilterOptions.depts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                {/* Filter 4: Training Program-wise */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    4. Training Program
                  </label>
                  <select
                    value={reportTraining}
                    onChange={(e) => setReportTraining(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff'
                    }}
                  >
                    <option value="">All Training Programs ({attendanceFilterOptions.trainings.length})</option>
                    {attendanceFilterOptions.trainings.map((trName) => (
                      <option key={trName} value={trName}>{trName}</option>
                    ))}
                  </select>
                </div>

                {/* Filter 5: Training Mode (Online, Offline, or Total Training) */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    5. Mode (Online / Offline / Total)
                  </label>
                  <select
                    value={reportTrainingType}
                    onChange={(e) => setReportTrainingType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#fff',
                      fontWeight: reportTrainingType !== 'ALL' ? 700 : 'normal',
                      color: reportTrainingType !== 'ALL' ? 'var(--primary)' : 'inherit'
                    }}
                  >
                    <option value="ALL">Total Training (Online + Offline)</option>
                    <option value="online">Online Training Only</option>
                    <option value="offline">Offline Training Only</option>
                  </select>
                </div>

                {/* Filter 6: Date Range (From - To) */}
                <div className="field" style={{ margin: 0, minWidth: '220px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    6. Date Range (From - To)
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '0.35rem', alignItems: 'center' }}>
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={(e) => setReportStartDate(e.target.value)}
                      style={{
                        width: '100%',
                        minWidth: 0,
                        padding: '0.4rem 0.4rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.8rem',
                        background: '#fff',
                        cursor: 'pointer',
                        boxSizing: 'border-box'
                      }}
                      title="From date"
                    />
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>to</span>
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      style={{
                        width: '100%',
                        minWidth: 0,
                        padding: '0.4rem 0.4rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.8rem',
                        background: '#fff',
                        cursor: 'pointer',
                        boxSizing: 'border-box'
                      }}
                      title="To date"
                    />
                  </div>
                </div>

                {/* Filter 7: Numeric Attendance Percentage Input with Operator */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    7. Attendance % Filter
                  </label>
                  <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                    <select
                      value={reportPctOperator}
                      onChange={(e) => setReportPctOperator(e.target.value)}
                      style={{
                        width: '60px',
                        flexShrink: 0,
                        padding: '0.45rem 0.35rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                        background: '#fff',
                        fontWeight: 700,
                        color: 'var(--primary)'
                      }}
                      title="Filter condition: >= (Greater than or equal), <= (Less than or equal), = (Exact)"
                    >
                      <option value=">=">&ge;</option>
                      <option value="<=">&le;</option>
                      <option value="=">=</option>
                    </select>
                    <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="e.g. 75"
                        value={reportPctValue}
                        onChange={(e) => setReportPctValue(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.45rem 1.6rem 0.45rem 0.55rem',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.85rem',
                          background: '#fff',
                          fontWeight: reportPctValue !== '' ? 700 : 'normal',
                          color: reportPctValue !== '' ? 'var(--primary)' : 'inherit',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          right: '7px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          fontSize: '0.78rem',
                          color: '#94a3b8',
                          fontWeight: 600,
                          pointerEvents: 'none'
                        }}
                      >
                        %
                      </span>
                    </div>
                  </div>
                </div>

                {/* Filter 8: Individual Student Search */}
                <div className="field" style={{ margin: 0, minWidth: 0 }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem', display: 'block' }}>
                    8. Individual Student Search
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      placeholder="Student name or reg no..."
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        background: '#fff',
                        boxSizing: 'border-box'
                      }}
                    />
                    {reportSearch && (
                      <button
                        type="button"
                        onClick={() => setReportSearch('')}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer'
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Reset Filters Button */}
                {(reportCollege || reportYear || reportSem || reportBatch || reportDept || reportTraining || reportTrainingType !== 'ALL' || reportStartDate || reportEndDate || reportPctValue !== '' || reportSearch) && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setReportCollege('');
                      setReportYear('');
                      setReportSem('');
                      setReportBatch('');
                      setReportDept('');
                      setReportTraining('');
                      setReportTrainingType('ALL');
                      setReportStartDate('');
                      setReportEndDate('');
                      setReportPctValue('');
                      setReportPctOperator('>=');
                      setReportSearch('');
                    }}
                    style={{ height: '34px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                  >
                    Reset Filters
                  </button>
                )}
              </div>

              {/* Quick Metrics Cards */}
              {(() => {
                const { studentsSummary, matchingTrainings } = studentAttendanceSummary;
                const totalStudentsCount = studentsSummary.length;
                const totalTrainingSessions = matchingTrainings.length;
                const avgAttendance = totalStudentsCount > 0
                  ? Math.round(studentsSummary.reduce((sum, s) => sum + s.percentage, 0) / totalStudentsCount)
                  : 0;
                const highAttendanceCount = studentsSummary.filter((s) => s.percentage >= 75).length;

                return (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                      gap: '0.75rem',
                      marginBottom: '1.25rem'
                    }}
                  >
                    <div style={{ background: '#eff6ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                      <div className="small-text muted">Tracked Students</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1d4ed8' }}>
                        {totalStudentsCount}
                      </div>
                      <div className="small-text" style={{ color: '#60a5fa' }}>Individual records</div>
                    </div>

                    <div style={{ background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                      <div className="small-text muted">Total Training Days</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#15803d' }}>
                        {totalTrainingSessions} Days
                      </div>
                      <div className="small-text" style={{ color: '#4ade80' }}>Calculated from entries</div>
                    </div>

                    <div style={{ background: '#faf5ff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
                      <div className="small-text muted">Average Attendance</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#7e22ce' }}>
                        {avgAttendance}%
                      </div>
                      <div className="small-text" style={{ color: '#c084fc' }}>Overall cohort rate</div>
                    </div>

                    <div style={{ background: '#fffbeb', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #fde68a' }}>
                      <div className="small-text muted">Regular Attendees (&ge;75%)</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#b45309' }}>
                        {highAttendanceCount}
                      </div>
                      <div className="small-text" style={{ color: '#fbbf24' }}>Eligible / High attendance</div>
                    </div>
                  </div>
                );
              })()}

              {/* Student Matrix Table */}
              {(() => {
                const { studentsSummary, matchingTrainings } = studentAttendanceSummary;

                if (studentsSummary.length === 0) {
                  return (
                    <div style={{ padding: '2.5rem', textAlign: 'center', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                      <Users size={32} style={{ color: '#94a3b8', marginBottom: '0.5rem' }} />
                      <h4 style={{ margin: '0 0 0.35rem', color: '#475569' }}>No student attendance data found</h4>
                      <p className="muted small-text" style={{ maxWidth: '480px', margin: '0 auto' }}>
                        No students match the selected college, year, or department criteria. Ensure students are added under <strong>Manage Clients &rarr; Student Directory</strong> and that training sessions are recorded.
                      </p>
                    </div>
                  );
                }

                const totalRows = studentsSummary.length;
                const effectivePageSize = summaryPageSize === 'ALL' ? totalRows : Number(summaryPageSize);
                const totalPages = summaryPageSize === 'ALL' ? 1 : Math.ceil(totalRows / effectivePageSize);
                const validPage = Math.min(Math.max(summaryPage, 1), totalPages);
                const startIdx = (validPage - 1) * effectivePageSize;
                const endIdx = summaryPageSize === 'ALL' ? totalRows : Math.min(startIdx + effectivePageSize, totalRows);
                const paginatedRows = studentsSummary.slice(startIdx, endIdx);

                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        Showing <strong>{totalRows > 0 ? startIdx + 1 : 0}</strong> - <strong>{endIdx}</strong> of <strong>{totalRows}</strong> students
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', color: '#64748b' }}>
                          <span>Per page:</span>
                          <select
                            value={summaryPageSize}
                            onChange={(e) => {
                              setSummaryPageSize(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value));
                              setSummaryPage(1);
                            }}
                            style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.82rem', background: '#fff' }}
                          >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value={250}>250</option>
                            <option value="ALL">All ({totalRows})</option>
                          </select>
                        </div>

                        {totalPages > 1 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                              disabled={validPage <= 1}
                              onClick={() => setSummaryPage((p) => Math.max(1, p - 1))}
                            >
                              &larr; Prev
                            </button>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155', minWidth: '70px', textAlign: 'center' }}>
                              {validPage} / {totalPages}
                            </span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                              disabled={validPage >= totalPages}
                              onClick={() => setSummaryPage((p) => Math.min(totalPages, p + 1))}
                            >
                              Next &rarr;
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="table-wrap" style={{ border: '1px solid #e2e8f0', borderRadius: '8px', maxHeight: '560px', overflowY: 'auto' }}>
                      <table className="checklist-table" style={{ margin: 0, fontSize: '0.85rem' }}>
                        <thead>
                          <tr style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 2 }}>
                            <th style={{ width: '45px', textAlign: 'center' }}>#</th>
                            <th style={{ minWidth: '120px' }}>Register No</th>
                            <th style={{ minWidth: '160px' }}>Student Name</th>
                            <th>College</th>
                            <th>Year / Sem</th>
                            <th>Batch</th>
                            <th>Dept</th>
                            <th style={{ textAlign: 'center', background: '#f1f5f9' }} title="Total training sessions for this college/training">
                              Total Days
                            </th>
                            <th style={{ textAlign: 'center', background: '#dcfce7', color: '#166534' }}>
                              Present
                            </th>
                            <th style={{ textAlign: 'center', background: '#fee2e2', color: '#991b1b' }}>
                              Absent
                            </th>
                            <th style={{ textAlign: 'center', minWidth: '100px' }}>
                              Attendance %
                            </th>
                            {/* Individual training day session columns */}
                            {matchingTrainings.map((t, idx) => {
                              const dateSub = getTrainingSessionDateLabel(t, idx);
                              const isOffline = (t.trainingType || '').toLowerCase() === 'offline' || t.startDate;

                              return (
                                <th
                                  key={t.id}
                                  style={{
                                    textAlign: 'center',
                                    minWidth: isOffline ? '135px' : '110px',
                                    background: '#f8fafc',
                                    borderLeft: '1px solid #e2e8f0',
                                    fontSize: '0.78rem',
                                    padding: '0.5rem 0.6rem'
                                  }}
                                  title={`${t.training} - ${t.collegeName} [${t.trainingType || 'online'}] (${dateSub})`}
                                >
                                  <div style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {t.training}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 600, marginTop: '2px', lineHeight: 1.25 }}>
                                    {dateSub}
                                  </div>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedRows.map(({ student, applicableTrainings, totalDays, presentDays, absentDays, percentage, sessionAttendance }, rowRelIdx) => {
                            const sIdx = startIdx + rowRelIdx;
                            // Determine progress bar / badge color based on percentage
                            const badgeBg = percentage >= 75 ? '#dcfce7' : percentage >= 50 ? '#fef3c7' : '#fee2e2';
                            const badgeText = percentage >= 75 ? '#15803d' : percentage >= 50 ? '#b45309' : '#b91c1c';

                            return (
                              <tr key={student.id || sIdx}>
                                <td style={{ textAlign: 'center', color: '#64748b', fontSize: '0.78rem' }}>{sIdx + 1}</td>
                                <td style={{ fontFamily: 'monospace', fontWeight: 600, color: '#334155' }}>
                                  {student.registerNo || '—'}
                                </td>
                                <td style={{ fontWeight: 600 }}>{student.studentName}</td>
                                <td>
                                  <span className="badge badge-subtle">{student.collegeName}</span>
                                </td>
                                <td>
                                  {student.year}
                                  {student.sem ? <span className="muted small-text"> &middot; {student.sem}</span> : ''}
                                </td>
                                <td>
                                  <span className="muted small-text" style={{ fontWeight: student.batch ? 600 : 400 }}>
                                    {student.batch || '—'}
                                  </span>
                                </td>
                                <td>
                                  <span style={{ fontWeight: 600, color: '#475569' }}>{student.department || '—'}</span>
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 700, background: '#f8fafc' }}>
                                  {totalDays}
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 700, color: '#15803d', background: '#f0fdf4' }}>
                                  {presentDays}
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 600, color: '#b91c1c', background: '#fef2f2' }}>
                                  {absentDays}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                    <span
                                      style={{
                                        display: 'inline-block',
                                        padding: '2px 8px',
                                        borderRadius: '12px',
                                        fontSize: '0.75rem',
                                        fontWeight: 800,
                                        backgroundColor: badgeBg,
                                        color: badgeText
                                      }}
                                    >
                                      {percentage}%
                                    </span>
                                    <div style={{ width: '60px', height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                                      <div
                                        style={{
                                          height: '100%',
                                          width: `${percentage}%`,
                                          backgroundColor: percentage >= 75 ? '#22c55e' : percentage >= 50 ? '#eab308' : '#ef4444'
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>

                                {/* Individual training session cells */}
                                {matchingTrainings.map((t) => {
                                  const sessData = sessionAttendance[t.id];
                                  const isMulti = sessData && typeof sessData === 'object' && sessData.isMultiDay;

                                  if (isMulti) {
                                    const attended = sessData.attendedDays || 0;
                                    const totalSess = sessData.totalSessionDays || 1;
                                    const isAllPresent = attended === totalSess && totalSess > 0;
                                    const isPartial = attended > 0 && attended < totalSess;

                                    return (
                                      <td
                                        key={t.id}
                                        style={{
                                          textAlign: 'center',
                                          borderLeft: '1px solid #f1f5f9',
                                          backgroundColor: isAllPresent ? '#f0fdf4' : isPartial ? '#fefce8' : '#f8fafc'
                                        }}
                                      >
                                        <span
                                          style={{
                                            display: 'inline-block',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            backgroundColor: isAllPresent ? '#dcfce7' : isPartial ? '#fef08a' : '#fee2e2',
                                            color: isAllPresent ? '#15803d' : isPartial ? '#854d0e' : '#b91c1c'
                                          }}
                                          title={`Attended ${attended} of ${totalSess} days`}
                                        >
                                          {attended}/{totalSess}
                                        </span>
                                      </td>
                                    );
                                  }

                                  const isPresent = sessData;
                                  return (
                                    <td
                                      key={t.id}
                                      style={{
                                        textAlign: 'center',
                                        borderLeft: '1px solid #f1f5f9',
                                        backgroundColor: isPresent ? '#f0fdf4' : isPresent === false ? '#fff' : '#f8fafc'
                                      }}
                                    >
                                      {isPresent === undefined ? (
                                        <span style={{ color: '#cbd5e1' }}>—</span>
                                      ) : isPresent ? (
                                        <span
                                          style={{
                                            display: 'inline-block',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            backgroundColor: '#dcfce7',
                                            color: '#15803d'
                                          }}
                                        >
                                          P
                                        </span>
                                      ) : (
                                        <span
                                          style={{
                                            display: 'inline-block',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            backgroundColor: '#fee2e2',
                                            color: '#b91c1c'
                                          }}
                                        >
                                          A
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* Edit Training Modal */}
      {editingItem && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '640px' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Edit size={18} className="text-primary" />
                  <span>Edit {editingItem.trainingType === 'offline' ? 'Offline' : 'Online'} Training</span>
                </h3>
                <p className="muted small-text">Modify details for {editingItem.collegeName || 'record'}.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingItem(null)}
                style={{ padding: '0.2rem 0.5rem' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateItem} style={{ marginTop: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
                <div className="field">
                  <label>Training Type</label>
                  <select
                    value={editingItem.trainingType}
                    onChange={(e) => {
                      const newType = e.target.value;
                      const autoDur = newType === 'offline' ? calculateDaysDuration(editingItem.startDate, editingItem.endDate) : editingItem.duration;
                      setEditingItem({
                        ...editingItem,
                        trainingType: newType,
                        duration: autoDur || editingItem.duration
                      });
                    }}
                  >
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>

                {editingItem.trainingType === 'online' && (
                  <div className="field">
                    <label>Date</label>
                    <input
                      type="date"
                      required
                      value={editingItem.duration}
                      onChange={(e) => setEditingItem({ ...editingItem, duration: e.target.value })}
                    />
                  </div>
                )}

                {editingItem.trainingType === 'offline' && (
                  <>
                    <div className="field">
                      <label>Start Date</label>
                      <input
                        type="date"
                        required
                        value={editingItem.startDate}
                        onChange={(e) => {
                          const newStart = e.target.value;
                          const autoDur = calculateDaysDuration(newStart, editingItem.endDate);
                          setEditingItem({
                            ...editingItem,
                            startDate: newStart,
                            duration: autoDur || editingItem.duration
                          });
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>End Date</label>
                      <input
                        type="date"
                        required
                        value={editingItem.endDate}
                        onChange={(e) => {
                          const newEnd = e.target.value;
                          const autoDur = calculateDaysDuration(editingItem.startDate, newEnd);
                          setEditingItem({
                            ...editingItem,
                            endDate: newEnd,
                            duration: autoDur || editingItem.duration
                          });
                        }}
                      />
                    </div>
                    <div className="field">
                      <label>Duration (Auto)</label>
                      <input
                        type="text"
                        placeholder="Auto calculated"
                        required
                        value={editingItem.duration}
                        readOnly
                        style={{
                          backgroundColor: '#f8fafc',
                          fontWeight: 600,
                          color: '#0f172a'
                        }}
                        title="Automatically calculated from Start Date to End Date"
                      />
                    </div>
                  </>
                )}

                {editingItem.trainingType === 'online' && (
                  <>
                    <div className="field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={13} style={{ color: 'var(--primary)' }} />
                        <span>Start Time</span>
                      </label>
                      <input
                        type="time"
                        value={editingItem.startTime || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, startTime: e.target.value })}
                        style={{ cursor: 'pointer' }}
                      />
                    </div>
                    <div className="field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={13} style={{ color: 'var(--primary)' }} />
                        <span>End Time</span>
                      </label>
                      <input
                        type="time"
                        value={editingItem.endTime || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, endTime: e.target.value })}
                        style={{ cursor: 'pointer' }}
                      />
                    </div>
                  </>
                )}

                <div className="field">
                  <label>College Name</label>
                  <select
                    required
                    value={editingItem.collegeName}
                    onChange={(e) => setEditingItem({ ...editingItem, collegeName: e.target.value })}
                  >
                    <option value="" disabled>-- Select College --</option>
                    {allColleges.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Year</label>
                  <select
                    value={editingItem.year}
                    onChange={(e) => {
                      const nextYear = e.target.value;
                      const sems = getSemestersForYear(nextYear);
                      const nextSem = sems.length > 0 && !sems.includes(editingItem.sem) ? sems[0] : (sems.length === 0 ? '' : editingItem.sem);
                      setEditingItem({ ...editingItem, year: nextYear, sem: nextSem });
                    }}
                  >
                    <option value="">-- Select Year --</option>
                    <option value="First Year">First Year</option>
                    <option value="Second Year">Second Year</option>
                    <option value="Third Year">Third Year</option>
                    <option value="Fourth Year">Fourth Year</option>
                    {editingItem.year && !['First Year', 'Second Year', 'Third Year', 'Fourth Year'].includes(editingItem.year) && (
                      <option value={editingItem.year}>{editingItem.year}</option>
                    )}
                  </select>
                </div>

                {editingItem.year && getSemestersForYear(editingItem.year).length > 0 && (
                  <div className="field">
                    <label>Semester</label>
                    <select
                      value={editingItem.sem || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, sem: e.target.value })}
                    >
                      <option value="">-- Select Sem --</option>
                      {getSemestersForYear(editingItem.year).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="field">
                  <label>Training Name / Topic</label>
                  <input
                    type="text"
                    placeholder="e.g. Full Stack Web Development"
                    required
                    value={editingItem.training}
                    onChange={(e) => setEditingItem({ ...editingItem, training: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Strength</span>
                    {editMatchingStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditingAttendanceOpen(!editingAttendanceOpen)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          padding: 0,
                          textDecoration: 'underline'
                        }}
                      >
                        {editingAttendanceOpen ? 'Hide Attendance' : 'Edit Attendance'}
                      </button>
                    )}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      placeholder={editMatchingStudents.length > 0 ? "Calculated from attendance" : "Optional (auto from attendance)"}
                      value={editMatchingStudents.length > 0 ? String(editingAttendance.length) : editingItem.strength}
                      onChange={(e) => setEditingItem({ ...editingItem, strength: e.target.value })}
                      readOnly={editMatchingStudents.length > 0}
                      style={{
                        backgroundColor: editMatchingStudents.length > 0 ? '#f0fdf4' : undefined,
                        borderColor: editMatchingStudents.length > 0 ? '#86efac' : undefined,
                        fontWeight: editMatchingStudents.length > 0 ? 700 : undefined,
                        color: editMatchingStudents.length > 0 ? '#15803d' : undefined,
                        cursor: editMatchingStudents.length > 0 ? 'pointer' : undefined
                      }}
                      onClick={() => {
                        if (editMatchingStudents.length > 0) setEditingAttendanceOpen(true);
                      }}
                    />
                    {editMatchingStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditingAttendanceOpen(true)}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: '#dcfce7',
                          border: '1px solid #86efac',
                          borderRadius: '4px',
                          padding: '2px 6px',
                          fontSize: '0.75rem',
                          color: '#15803d',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '2px'
                        }}
                      >
                        <UserCheck size={12} />
                        <span>{editingAttendance.length}/{editMatchingStudents.length}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="field">
                  <label>Trainer</label>
                  {trainers && trainers.length > 0 ? (
                    <select
                      value={editingItem.trainer || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, trainer: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db',
                        fontSize: '0.9rem',
                        background: '#ffffff'
                      }}
                    >
                      <option value="">-- Select Trainer --</option>
                      {trainers.map((t) => (
                        <option key={t.id || t.name} value={t.name}>
                          {t.name}{t.expertise ? ` (${t.expertise})` : ''}
                        </option>
                      ))}
                      {editingItem.trainer && !trainers.some((t) => t.name === editingItem.trainer) && (
                        <option value={editingItem.trainer}>{editingItem.trainer}</option>
                      )}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Enter trainer name..."
                      value={editingItem.trainer}
                      onChange={(e) => setEditingItem({ ...editingItem, trainer: e.target.value })}
                    />
                  )}
                </div>
              </div>

              {/* Assign Attendance Section in Edit Modal */}
              <div
                style={{
                  marginTop: '1.2rem',
                  padding: '1rem',
                  backgroundColor: '#f1f5f9',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem' }}>
                  <Clock size={16} className="text-primary" />
                  <strong style={{ fontSize: '0.9rem', color: '#1e293b' }}>Assign Timing for Attendance ({editingItem.collegeName})</strong>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                  <div className="field">
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Attendance Date</label>
                    <input
                      type="date"
                      value={editingItem.attendanceDeadlineDate || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, attendanceDeadlineDate: e.target.value })}
                      style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                  <div className="field">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.8rem', fontWeight: 600 }}>
                      <Clock size={12} style={{ color: 'var(--primary)' }} />
                      <span>Start Time</span>
                    </label>
                    <input
                      type="time"
                      value={editingItem.attendanceStartTime || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, attendanceStartTime: e.target.value })}
                      style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', cursor: 'pointer' }}
                    />
                  </div>
                  <div className="field">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.8rem', fontWeight: 600 }}>
                      <Clock size={12} style={{ color: 'var(--primary)' }} />
                      <span>End Time</span>
                    </label>
                    <input
                      type="time"
                      value={editingItem.attendanceEndTime || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, attendanceEndTime: e.target.value })}
                      style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', cursor: 'pointer' }}
                    />
                  </div>
                </div>
              </div>

              {/* Attendance checklist section inside Edit Modal */}
              {editingAttendanceOpen && (
                <div
                  style={{
                    marginTop: '1.2rem',
                    padding: '0.9rem',
                    backgroundColor: '#f8fafc',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '8px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.6rem' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#1e293b' }}>
                        <Users size={15} className="text-primary" />
                        <span>Student Attendance ({editingItem.collegeName} - {editingItem.year || 'All Years'})</span>
                      </h4>
                      <p className="muted small-text" style={{ margin: '0.15rem 0 0' }}>
                        Check students present. Strength will be updated to <strong>{editingAttendance.length}</strong>.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <label
                        className="btn btn-primary btn-sm"
                        style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem', padding: '0.2rem 0.5rem' }}
                        title="Upload Excel or CSV to mark attendance"
                      >
                        <Upload size={12} />
                        <span>Bulk Upload</span>
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              processAttendanceFile(f, editMatchingStudents, (ids) => {
                                setEditingAttendance(ids);
                              });
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.74rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => downloadAttendanceTemplate(editMatchingStudents, editingItem.collegeName, editingItem.year)}
                      >
                        <Download size={12} />
                        <span>Template</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => setEditingAttendance(editMatchingStudents.map((s) => s.id))}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => setEditingAttendance([])}
                      >
                        Clear All
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '0.2rem 0.4rem' }}
                        onClick={() => setEditingAttendanceOpen(false)}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.65rem', marginBottom: '0.75rem', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <Search
                        size={18}
                        style={{
                          position: 'absolute',
                          left: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#64748b',
                          pointerEvents: 'none'
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Search name / reg no..."
                        value={editingAttendanceSearch}
                        onChange={(e) => setEditingAttendanceSearch(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.6rem 0.85rem 0.6rem 2.4rem',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.92rem',
                          fontWeight: 500,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                          outline: 'none'
                        }}
                        onFocus={(e) => {
                          e.target.style.borderColor = 'var(--primary, #3b82f6)';
                          e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.15)';
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = '#cbd5e1';
                          e.target.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
                        }}
                      />
                      {editingAttendanceSearch && (
                        <button
                          type="button"
                          onClick={() => setEditingAttendanceSearch('')}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'transparent',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            padding: '2px'
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    {editDepartments.length > 0 && (
                      <select
                        value={editingAttendanceDept}
                        onChange={(e) => setEditingAttendanceDept(e.target.value)}
                        style={{
                          padding: '0.6rem 0.65rem',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.85rem',
                          fontWeight: 500,
                          background: '#fff',
                          width: '135px',
                          flexShrink: 0,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                          cursor: 'pointer'
                        }}
                      >
                        <option value="ALL">All Depts</option>
                        {editDepartments.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    )}
                  </div>

                  {editMatchingStudents.length === 0 ? (
                    <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                      No students found for this college and year.
                    </div>
                  ) : filteredEditStudents.length === 0 ? (
                    <div style={{ padding: '0.75rem', textAlign: 'center', color: '#64748b', fontSize: '0.82rem' }}>
                      No students match search filter.
                    </div>
                  ) : (
                    <div style={{ maxHeight: '220px', overflowY: 'auto', background: '#fff', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <table className="checklist-table" style={{ margin: 0, fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ position: 'sticky', top: 0, background: '#f1f5f9', zIndex: 1 }}>
                            <th style={{ width: '35px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={filteredEditStudents.length > 0 && filteredEditStudents.every((s) => editingAttendance.includes(s.id))}
                                onChange={() => {
                                  const filteredIds = filteredEditStudents.map((s) => s.id);
                                  const allIn = filteredIds.every((id) => editingAttendance.includes(id));
                                  if (allIn) {
                                    setEditingAttendance((prev) => prev.filter((id) => !filteredIds.includes(id)));
                                  } else {
                                    setEditingAttendance((prev) => Array.from(new Set([...prev, ...filteredIds])));
                                  }
                                }}
                              />
                            </th>
                            <th>Reg No</th>
                            <th>Name</th>
                            <th>Dept</th>
                            <th style={{ width: '70px', textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEditStudents.map((s) => {
                            const isAttending = editingAttendance.includes(s.id);
                            return (
                              <tr
                                key={s.id}
                                onClick={() => {
                                  setEditingAttendance((prev) =>
                                    isAttending ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                  );
                                }}
                                style={{
                                  cursor: 'pointer',
                                  backgroundColor: isAttending ? '#f0fdf4' : undefined
                                }}
                              >
                                <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isAttending}
                                    onChange={() => {
                                      setEditingAttendance((prev) =>
                                        isAttending ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                      );
                                    }}
                                  />
                                </td>
                                <td style={{ fontFamily: 'monospace' }}>{s.registerNo || '—'}</td>
                                <td style={{ fontWeight: 600 }}>{s.studentName}</td>
                                <td>{s.department || '—'}</td>
                                <td style={{ textAlign: 'center' }}>
                                  <span
                                    style={{
                                      fontSize: '0.7rem',
                                      fontWeight: 700,
                                      padding: '1px 6px',
                                      borderRadius: '10px',
                                      backgroundColor: isAttending ? '#dcfce7' : '#fee2e2',
                                      color: isAttending ? '#15803d' : '#b91c1c'
                                    }}
                                  >
                                    {isAttending ? 'Present' : 'Absent'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.5rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditingItem(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Attendance Modal for direct marking */}
      {attendanceModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '820px', width: '95%' }}>
            {(() => {
              const tr = attendanceModal.training;
              const recordedIdsInModal = new Set();
              if (Array.isArray(attendanceModal.attendanceList)) {
                attendanceModal.attendanceList.forEach((id) => recordedIdsInModal.add(String(id)));
              }
              if (attendanceModal.dayWiseMap) {
                Object.values(attendanceModal.dayWiseMap).forEach((arr) => {
                  if (Array.isArray(arr)) arr.forEach((id) => recordedIdsInModal.add(String(id)));
                });
              }
              const rowStudents = matchStudentsForTraining(
                visibleStudents,
                tr.collegeName,
                tr.year,
                tr.sem || '',
                recordedIdsInModal
              );

              const depts = Array.from(new Set(rowStudents.map((s) => (s.department || '').trim()).filter(Boolean))).sort();

              let displayStudents = rowStudents;
              if (attendanceDeptFilter !== 'ALL') {
                displayStudents = displayStudents.filter(
                  (s) => (s.department || '').trim().toLowerCase() === attendanceDeptFilter.toLowerCase()
                );
              }
              if (attendanceSearch.trim()) {
                const q = attendanceSearch.trim().toLowerCase();
                displayStudents = displayStudents.filter(
                  (s) =>
                    (s.studentName || '').toLowerCase().includes(q) ||
                    (s.registerNo || '').toLowerCase().includes(q) ||
                    (s.department || '').toLowerCase().includes(q)
                );
              }

              const currentAttList = attendanceModal.attendanceList || [];
              const dateRange = attendanceModal.dateRange || [];
              const selectedDate = attendanceModal.selectedDate || (dateRange.length > 0 ? dateRange[0] : 'default');
              const dayWiseMap = attendanceModal.dayWiseMap || {};
              const isMultiDay = dateRange.length > 1;
              const isOfflineModal = (tr.trainingType || 'online') === 'offline';

              const selectedDayIdx = dateRange.indexOf(selectedDate);
              const selectedDayLabel = selectedDayIdx >= 0 ? `Day ${selectedDayIdx + 1}` : 'Day 1';
              const selectedDayStatus = (isAOUser && isOfflineModal && dateRange.length > 0 && selectedDate !== 'default')
                ? getOfflineDayStatus(tr, selectedDate)
                : { status: 'active', isLockedForAO: false, isFrozen: false, isUpcoming: false, isExtended: false, activeExtension: null, pendingExtension: null };
              const selectedDayIsLocked = selectedDayStatus.isLockedForAO;
              const hasAnyUnlockedDay = !isAOUser || !isOfflineModal || dateRange.length === 0
                || dateRange.some((dt) => !getOfflineDayStatus(tr, dt).isLockedForAO);

              const updateSelectedDayAttendance = (updatedList) => {
                if (selectedDayIsLocked) return;
                setAttendanceModal((prev) => {
                  const updatedMap = {
                    ...(prev.dayWiseMap || {}),
                    [prev.selectedDate || 'default']: updatedList
                  };
                  return { ...prev, attendanceList: updatedList, dayWiseMap: updatedMap };
                });
              };

              const handleSwitchDay = (newDate) => {
                // Save current day list into dayWiseMap (unless locked for AO), then load new date list
                const updatedMap = selectedDayIsLocked
                  ? { ...dayWiseMap }
                  : { ...dayWiseMap, [selectedDate]: currentAttList };
                const nextList = updatedMap[newDate] || [];
                setAttendanceModal((prev) => ({
                  ...prev,
                  dayWiseMap: updatedMap,
                  selectedDate: newDate,
                  attendanceList: nextList
                }));
              };

              const handleToggleStudent = (studentId) => {
                if (selectedDayIsLocked) return;
                setAttendanceModal((prev) => {
                  const list = prev.attendanceList || [];
                  const exists = list.includes(studentId);
                  const updated = exists ? list.filter((id) => id !== studentId) : [...list, studentId];
                  const updatedMap = {
                    ...(prev.dayWiseMap || {}),
                    [prev.selectedDate || 'default']: updated
                  };
                  return { ...prev, attendanceList: updated, dayWiseMap: updatedMap };
                });
              };

              const handleSaveModalAttendance = () => {
                if (!hasAnyUnlockedDay) {
                  setAttendanceModal(null);
                  return;
                }

                // Preserve originally saved data for any offline day that is locked for AO
                const savedDayMap = parseDayWiseAttendance(tr.attendance, dateRange[0] || '');
                const finalMap = {
                  ...dayWiseMap,
                  ...(selectedDayIsLocked ? {} : { [selectedDate]: currentAttList })
                };
                if (isAOUser && isOfflineModal && dateRange.length > 0) {
                  dateRange.forEach((dt) => {
                    if (getOfflineDayStatus(tr, dt).isLockedForAO) {
                      finalMap[dt] = savedDayMap[dt] || [];
                    }
                  });
                }

                let updatedPayload;
                let calculatedStrength;
                if (isMultiDay) {
                  // Save full day-wise map
                  updatedPayload = finalMap;
                  // Total unique students present across all days
                  const allPresentIds = new Set();
                  Object.values(finalMap).forEach((dayIds) => {
                    if (Array.isArray(dayIds)) dayIds.forEach((id) => allPresentIds.add(id));
                  });
                  calculatedStrength = String(allPresentIds.size);
                } else {
                  const singleList = selectedDayIsLocked ? (savedDayMap[selectedDate] || []) : currentAttList;
                  updatedPayload = singleList;
                  calculatedStrength = String(singleList.length);
                }

                onSaveTraining({
                  ...tr,
                  strength: calculatedStrength,
                  attendance: updatedPayload
                });
                setAttendanceModal(null);
              };

              return (
                <>
                  <div className="modal-head">
                    <div>
                      <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                        <Users size={18} className="text-primary" />
                        <span>Attendance: {tr.collegeName}</span>
                      </h3>
                      <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                        {tr.training} &bull; {tr.year} &bull; {mode === 'online' ? tr.duration : `${tr.startDate || ''} - ${tr.endDate || ''}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setAttendanceModal(null)}
                      style={{ padding: '0.2rem 0.5rem' }}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Multi-Day Selector for Offline Multi-Day Training */}
                  {isMultiDay && (
                    <div style={{ marginTop: '0.85rem', padding: '0.65rem 0.85rem', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                        <CalendarCheck size={15} style={{ color: '#2563eb' }} />
                        <strong style={{ fontSize: '0.82rem', color: '#1e3a8a' }}>Select Day / Date to Mark Attendance:</strong>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {dateRange.map((dt, dIdx) => {
                          const isActive = dt === selectedDate;
                          const dayPresents = (dayWiseMap[dt] || []).length;
                          const dtStatus = (isAOUser && isOfflineModal) ? getOfflineDayStatus(tr, dt) : null;
                          return (
                            <button
                              key={dt}
                              type="button"
                              onClick={() => handleSwitchDay(dt)}
                              className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-ghost'}`}
                              style={{
                                fontSize: '0.78rem',
                                padding: '0.35rem 0.65rem',
                                borderRadius: '6px',
                                border: isActive
                                  ? '1px solid var(--primary)'
                                  : dtStatus?.isFrozen
                                    ? '1px solid #fecaca'
                                    : '1px solid #cbd5e1',
                                background: isActive ? undefined : (dtStatus?.isFrozen ? '#fef2f2' : '#ffffff'),
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              {dtStatus?.isFrozen && <span title="Frozen after end of day">🔒</span>}
                              {dtStatus?.isUpcoming && <span title={`Opens on ${dt}`}>🕒</span>}
                              {dtStatus?.isExtended && <span title="Extended">🔓</span>}
                              <span>Day {dIdx + 1} ({dt})</span>
                              <span
                                className="badge"
                                style={{
                                  fontSize: '0.68rem',
                                  padding: '1px 5px',
                                  background: isActive ? 'rgba(255,255,255,0.25)' : (dayPresents > 0 ? '#dcfce7' : '#f1f5f9'),
                                  color: isActive ? '#ffffff' : (dayPresents > 0 ? '#15803d' : '#64748b')
                                }}
                              >
                                {dayPresents} Present
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Per-day freeze / upcoming / extended banner for AO on offline trainings */}
                  {isAOUser && isOfflineModal && dateRange.length > 0 && selectedDayStatus.isFrozen && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        padding: '0.65rem 0.85rem',
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ fontSize: '0.82rem', color: '#991b1b', fontWeight: 600 }}>
                        🔒 {selectedDayLabel} ({selectedDate}) attendance is frozen (day ended).
                      </div>
                      {selectedDayStatus.pendingExtension ? (
                        <span className="badge" style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.74rem', padding: '3px 8px' }}>
                          ⏳ Extension Pending for {selectedDayLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-warning btn-sm"
                          style={{ fontSize: '0.76rem', padding: '0.3rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          onClick={() => openExtensionModal(tr, selectedDate)}
                        >
                          <Clock size={13} />
                          <span>Request Extension for {selectedDayLabel}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {isAOUser && isOfflineModal && dateRange.length > 0 && selectedDayStatus.isUpcoming && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        padding: '0.65rem 0.85rem',
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        color: '#1e40af',
                        fontWeight: 600
                      }}
                    >
                      🕒 {selectedDayLabel} ({selectedDate}) has not started yet. Attendance opens on {selectedDate}.
                    </div>
                  )}

                  {isAOUser && isOfflineModal && dateRange.length > 0 && selectedDayStatus.isExtended && selectedDayStatus.activeExtension && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        padding: '0.6rem 0.85rem',
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        color: '#166534',
                        fontWeight: 600
                      }}
                    >
                      🔓 Extension active for {selectedDayLabel} ({selectedDate}) until {selectedDayStatus.activeExtension.extendedDate} ({selectedDayStatus.activeExtension.newTiming}).
                    </div>
                  )}

                  <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', background: '#f8fafc', padding: '0.65rem 0.9rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.9rem' }}>
                      Present: <strong style={{ color: '#15803d', fontSize: '1.05rem' }}>{currentAttList.length}</strong> / <strong>{rowStudents.length}</strong>
                      <span className="muted small-text" style={{ marginLeft: '0.5rem' }}>
                        (Updates Strength to {currentAttList.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <label
                        className="btn btn-primary btn-sm"
                        style={{
                          cursor: selectedDayIsLocked ? 'not-allowed' : 'pointer',
                          opacity: selectedDayIsLocked ? 0.5 : 1,
                          margin: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '0.78rem'
                        }}
                        title={selectedDayIsLocked ? 'This day is locked' : 'Upload Excel or CSV file to mark attendance'}
                      >
                        <Upload size={13} />
                        <span>Bulk Upload</span>
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          className="hidden"
                          disabled={selectedDayIsLocked}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              processAttendanceFile(f, rowStudents, (ids) => {
                                updateSelectedDayAttendance(ids);
                              });
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem' }}
                        onClick={() => downloadAttendanceTemplate(rowStudents, tr.collegeName, tr.year)}
                        title="Download student template to fill attendance offline"
                      >
                        <Download size={13} />
                        <span>Template</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: '0.78rem' }}
                        disabled={selectedDayIsLocked}
                        onClick={() => updateSelectedDayAttendance(rowStudents.map((s) => s.id))}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: '0.78rem' }}
                        disabled={selectedDayIsLocked}
                        onClick={() => updateSelectedDayAttendance([])}
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.65rem', marginTop: '0.85rem', marginBottom: '0.85rem', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <Search
                        size={18}
                        style={{
                          position: 'absolute',
                          left: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#64748b',
                          pointerEvents: 'none'
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Search student name or register no..."
                        value={attendanceSearch}
                        onChange={(e) => setAttendanceSearch(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem 0.65rem 2.4rem',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.95rem',
                          fontWeight: 500,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                          transition: 'border-color 0.2s, box-shadow 0.2s',
                          outline: 'none'
                        }}
                        onFocus={(e) => {
                          e.target.style.borderColor = 'var(--primary, #3b82f6)';
                          e.target.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.15)';
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = '#cbd5e1';
                          e.target.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
                        }}
                      />
                      {attendanceSearch && (
                        <button
                          type="button"
                          onClick={() => setAttendanceSearch('')}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'transparent',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            padding: '2px'
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    {depts.length > 0 && (
                      <select
                        value={attendanceDeptFilter}
                        onChange={(e) => setAttendanceDeptFilter(e.target.value)}
                        style={{
                          padding: '0.65rem 0.65rem',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '0.85rem',
                          fontWeight: 500,
                          background: '#fff',
                          width: '135px',
                          flexShrink: 0,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                          cursor: 'pointer'
                        }}
                      >
                        <option value="ALL">All Depts ({depts.length})</option>
                        {depts.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    )}
                  </div>

                  {rowStudents.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
                      <p style={{ margin: 0, fontWeight: 600 }}>No students registered for {tr.collegeName} in {tr.year || 'this year'}.</p>
                      <p className="small-text muted" style={{ marginTop: '0.4rem' }}>
                        Add students to this college under <strong>Manage Clients &rarr; Student Directory</strong> to enable student-wise attendance.
                      </p>
                    </div>
                  ) : displayStudents.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>
                      No students matching the search/department filter.
                    </div>
                  ) : (
                    <div style={{ maxHeight: '320px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                      <table className="checklist-table" style={{ margin: 0, fontSize: '0.85rem' }}>
                        <thead>
                          <tr style={{ position: 'sticky', top: 0, background: '#f1f5f9', zIndex: 1 }}>
                            <th style={{ width: '40px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                disabled={selectedDayIsLocked}
                                checked={displayStudents.length > 0 && displayStudents.every((s) => currentAttList.includes(s.id))}
                                onChange={() => {
                                  if (selectedDayIsLocked) return;
                                  const displayIds = displayStudents.map((s) => s.id);
                                  const allIn = displayIds.every((id) => currentAttList.includes(id));
                                  const updated = allIn
                                    ? currentAttList.filter((id) => !displayIds.includes(id))
                                    : Array.from(new Set([...currentAttList, ...displayIds]));
                                  updateSelectedDayAttendance(updated);
                                }}
                              />
                            </th>
                            <th>Register No</th>
                            <th>Student Name</th>
                            <th>Department</th>
                            <th>Year</th>
                            <th style={{ width: '80px', textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayStudents.map((s) => {
                            const isPresent = currentAttList.includes(s.id);
                            return (
                              <tr
                                key={s.id}
                                onClick={() => handleToggleStudent(s.id)}
                                style={{
                                  cursor: selectedDayIsLocked ? 'not-allowed' : 'pointer',
                                  opacity: selectedDayIsLocked ? 0.78 : 1,
                                  backgroundColor: isPresent ? '#f0fdf4' : undefined
                                }}
                              >
                                <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    disabled={selectedDayIsLocked}
                                    checked={isPresent}
                                    onChange={() => handleToggleStudent(s.id)}
                                  />
                                </td>
                                <td style={{ fontFamily: 'monospace' }}>{s.registerNo || '—'}</td>
                                <td style={{ fontWeight: 600 }}>{s.studentName}</td>
                                <td><span className="badge badge-subtle">{s.department || '—'}</span></td>
                                <td>{s.year}</td>
                                <td style={{ textAlign: 'center' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '2px 8px',
                                      borderRadius: '12px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      backgroundColor: isPresent ? '#dcfce7' : '#fee2e2',
                                      color: isPresent ? '#15803d' : '#b91c1c'
                                    }}
                                  >
                                    {isPresent ? 'Present' : 'Absent'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setAttendanceModal(null)}
                    >
                      {hasAnyUnlockedDay ? 'Cancel' : 'Close'}
                    </button>
                    {hasAnyUnlockedDay && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleSaveModalAttendance}
                      >
                        Save Attendance ({currentAttList.length} Present)
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Row Assign Timing Modal */}
      {rowAssignModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px', width: '90%' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                  <Clock size={18} className="text-primary" />
                  <span>Assign Timing for Attendance</span>
                </h3>
                <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                  {rowAssignModal.training?.collegeName} &bull; {rowAssignModal.training?.training}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setRowAssignModal(null)}
                style={{ padding: '0.2rem 0.5rem' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.65rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', color: '#166534' }}>
                This session is accessible to all Attendance Officers (AO) mapped to <strong>{rowAssignModal.training?.collegeName}</strong> to mark attendance within the configured timing window.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div className="field">
                  <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Start Date <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="date"
                    required
                    value={rowAssignModal.attendanceDeadlineDate || ''}
                    onChange={(e) => setRowAssignModal({ ...rowAssignModal, attendanceDeadlineDate: e.target.value })}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.85rem', fontWeight: 600 }}>
                    <Clock size={13} style={{ color: 'var(--primary)' }} />
                    <span>Start Time <span style={{ color: '#ef4444' }}>*</span></span>
                  </label>
                  <input
                    type="time"
                    required
                    value={rowAssignModal.attendanceStartTime || ''}
                    onChange={(e) => setRowAssignModal({ ...rowAssignModal, attendanceStartTime: e.target.value })}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div className="field">
                  <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>End Date <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="date"
                    required
                    value={rowAssignModal.attendanceEndDate || rowAssignModal.attendanceDeadlineDate || ''}
                    onChange={(e) => setRowAssignModal({ ...rowAssignModal, attendanceEndDate: e.target.value })}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.85rem', fontWeight: 600 }}>
                    <Clock size={13} style={{ color: 'var(--primary)' }} />
                    <span>End Time <span style={{ color: '#ef4444' }}>*</span></span>
                  </label>
                  <input
                    type="time"
                    required
                    value={rowAssignModal.attendanceEndTime || ''}
                    onChange={(e) => setRowAssignModal({ ...rowAssignModal, attendanceEndTime: e.target.value })}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setRowAssignModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const sDate = rowAssignModal.attendanceDeadlineDate || '';
                  const eDate = rowAssignModal.attendanceEndDate || sDate;
                  const sTime = rowAssignModal.attendanceStartTime || '';
                  const eTime = rowAssignModal.attendanceEndTime || '';

                  if (!sDate) {
                    alert('Start Date is mandatory.');
                    return;
                  }
                  if (!sTime) {
                    alert('Start Time is mandatory.');
                    return;
                  }
                  if (!eDate) {
                    alert('End Date is mandatory.');
                    return;
                  }
                  if (!eTime) {
                    alert('End Time is mandatory.');
                    return;
                  }

                  const finalModalAoTime = `${formatTime12Hr(sTime)} - ${formatTime12Hr(eTime)}`;
                  const currentHistory = parseJsonField(rowAssignModal.training?.timingHistory, []);
                  const updatedHistory = [...currentHistory];
                  updatedHistory.push({
                    assignedDate: sDate,
                    assignedEndDate: eDate,
                    timing: finalModalAoTime,
                    assignedBy: currentUser?.name || currentUser?.username || 'Co-ordinator',
                    assignedAt: new Date().toISOString()
                  });

                  onSaveTraining({
                    ...rowAssignModal.training,
                    assignedAoId: '',
                    assignedAoName: '',
                    attendanceDeadlineDate: sDate,
                    attendanceEndDate: eDate,
                    attendanceDeadlineTime: finalModalAoTime,
                    timingHistory: updatedHistory
                  });
                  setRowAssignModal(null);
                }}
              >
                Save Timing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extension Request Modal (for AO) */}
      {extensionModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '440px', width: '90%' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, color: '#92400e' }}>
                  <Clock size={18} />
                  <span>Request Attendance Extension</span>
                </h3>
                <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                  {extensionModal.training?.collegeName} &bull; {extensionModal.training?.training}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setExtensionModal(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ background: '#fef3c7', border: '1px solid #fde047', padding: '0.75rem', borderRadius: '6px', fontSize: '0.82rem', color: '#854d0e' }}>
                The assigned attendance timing for this session has expired. You can submit an extension request to the Co-ordinator or Admin to unlock attendance.
              </div>

              <div className="field">
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Reason for Extension</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Students were attending a college seminar; attendance could not be taken on time..."
                  value={extensionReason}
                  onChange={(e) => setExtensionReason(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              {extensionModal.frozenOptions && extensionModal.frozenOptions.length > 0 && (
                <div className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, margin: 0 }}>
                      Select Offline Day(s) to Unlock ({extensionTargetDates.length}/{extensionModal.frozenOptions.length})
                    </label>
                    {extensionModal.frozenOptions.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        style={{ fontSize: '0.75rem', padding: '2px 6px', color: 'var(--primary)', fontWeight: 600 }}
                        onClick={() => {
                          const allSelected = extensionTargetDates.length === extensionModal.frozenOptions.length;
                          setExtensionTargetDates(
                            allSelected ? [] : extensionModal.frozenOptions.map((o) => o.date)
                          );
                        }}
                      >
                        {extensionTargetDates.length === extensionModal.frozenOptions.length ? 'Clear All' : 'Select All'}
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '170px', overflowY: 'auto', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc' }}>
                    {extensionModal.frozenOptions.map((opt) => {
                      const isChecked = extensionTargetDates.includes(opt.date);
                      return (
                        <label
                          key={opt.date}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.55rem',
                            padding: '0.4rem 0.6rem',
                            borderRadius: '6px',
                            border: isChecked ? '1px solid #f59e0b' : '1px solid #e2e8f0',
                            background: isChecked ? '#fffbeb' : '#ffffff',
                            cursor: 'pointer',
                            fontSize: '0.84rem',
                            fontWeight: isChecked ? 600 : 500,
                            color: '#1e293b',
                            margin: 0
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setExtensionTargetDates((prev) =>
                                prev.includes(opt.date)
                                  ? prev.filter((d) => d !== opt.date)
                                  : [...prev, opt.date]
                              );
                            }}
                          />
                          <span>{opt.dayLabel} ({opt.date})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="field">
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Proposed New Timing (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Today until 07:00 PM"
                  value={extensionRequestedTime}
                  onChange={(e) => setExtensionRequestedTime(e.target.value)}
                  style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setExtensionModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-warning"
                disabled={!extensionReason.trim() || (extensionModal.frozenOptions?.length > 0 && extensionTargetDates.length === 0)}
                onClick={() => {
                  const existingReqs = parseJsonField(extensionModal.training?.extensionRequests, []);
                  const frozenOpts = extensionModal.frozenOptions || [];
                  const selectedOpts = frozenOpts.filter((o) => extensionTargetDates.includes(o.date));
                  const targetDates = selectedOpts.map((o) => o.date);
                  const dayLabel = selectedOpts.map((o) => o.dayLabel).join(', ');
                  const daySummary = selectedOpts.map((o) => `${o.dayLabel} (${o.date})`).join(', ');
                  const targetDate = targetDates.length === 1
                    ? targetDates[0]
                    : (targetDates.length > 1 ? 'MULTI' : '');

                  const newReq = {
                    id: `req-${Date.now()}`,
                    targetDate,
                    targetDates,
                    dayLabel,
                    daySummary,
                    requestedBy: currentUser?.id,
                    requestedByName: currentUser?.name || currentUser?.username || 'Attendance Officer',
                    requestedAt: new Date().toISOString(),
                    reason: extensionReason.trim(),
                    proposedTiming: extensionRequestedTime.trim(),
                    status: 'pending' // pending | accepted | rejected
                  };
                  const updatedReqs = [...existingReqs, newReq];
                  const updatedTraining = {
                    ...extensionModal.training,
                    extensionRequests: updatedReqs
                  };

                  onSaveTraining(updatedTraining);
                  setAttendanceModal((prev) =>
                    prev && prev.training?.id === extensionModal.training?.id
                      ? { ...prev, training: updatedTraining }
                      : prev
                  );
                  setExtensionModal(null);
                  alert('Extension request sent to Co-ordinator successfully.');
                }}
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Extension Request Modal (for Co-ordinator & Admin) */}
      {reviewModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px', width: '90%' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, color: '#1e293b' }}>
                  <Clock size={18} className="text-primary" />
                  <span>Review Attendance Extension</span>
                </h3>
                <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
                  {reviewModal.training?.collegeName} &bull; {reviewModal.training?.training}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setReviewModal(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.8rem', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                  <strong>Requested by:</strong> {reviewModal.request?.requestedByName || 'AO'}
                </div>
                {(reviewModal.request?.daySummary || reviewModal.request?.targetDate) && (
                  <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem', color: '#92400e', fontWeight: 700 }}>
                    <strong>Frozen Day(s):</strong> {formatExtensionDaysDisplay(reviewModal.request)}
                  </div>
                )}
                <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                  <strong>Reason:</strong> {reviewModal.request?.reason || '—'}
                </div>
                {reviewModal.request?.proposedTiming && (
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    <strong>Proposed Time:</strong> {reviewModal.request?.proposedTiming}
                  </div>
                )}
                <div className="muted small-text" style={{ fontSize: '0.72rem', marginTop: '0.25rem' }}>
                  Requested at: {reviewModal.request?.requestedAt ? new Date(reviewModal.request.requestedAt).toLocaleString() : '—'}
                </div>
              </div>

              <strong style={{ fontSize: '0.88rem', color: '#1e293b', marginTop: '0.4rem' }}>
                Assign New Timing Window:
              </strong>

              <div className="field">
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>New Attendance Date</label>
                <input
                  type="date"
                  value={reviewNewDate}
                  onChange={(e) => setReviewNewDate(e.target.value)}
                  style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div className="field">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.82rem', fontWeight: 600 }}>
                    <Clock size={12} style={{ color: 'var(--primary)' }} />
                    <span>Start Time</span>
                  </label>
                  <input
                    type="time"
                    value={reviewNewStartTime}
                    onChange={(e) => setReviewNewStartTime(e.target.value)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', cursor: 'pointer' }}
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.82rem', fontWeight: 600 }}>
                    <Clock size={12} style={{ color: 'var(--primary)' }} />
                    <span>End Time (Deadline)</span>
                  </label>
                  <input
                    type="time"
                    value={reviewNewEndTime}
                    onChange={(e) => setReviewNewEndTime(e.target.value)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => {
                  const existingReqs = parseJsonField(reviewModal.training?.extensionRequests, []);
                  const updatedReqs = existingReqs.map((r) =>
                    r.id === reviewModal.request?.id
                      ? { ...r, status: 'rejected', reviewedBy: currentUser?.name || currentUser?.username, reviewedAt: new Date().toISOString() }
                      : r
                  );
                  onSaveTraining({
                    ...reviewModal.training,
                    extensionRequests: updatedReqs
                  });
                  setReviewModal(null);
                }}
              >
                Reject Request
              </button>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setReviewModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    let finalNewTiming = '';
                    if (reviewNewStartTime && reviewNewEndTime) {
                      finalNewTiming = `${formatTime12Hr(reviewNewStartTime)} - ${formatTime12Hr(reviewNewEndTime)}`;
                    } else if (reviewNewStartTime) {
                      finalNewTiming = formatTime12Hr(reviewNewStartTime);
                    } else {
                      finalNewTiming = reviewModal.training?.attendanceDeadlineTime || 'Extended Timing';
                    }

                    const extDate = reviewNewDate || getTodayLocalISO();
                    const targetDate = reviewModal.request?.targetDate || '';
                    const dayLabel = reviewModal.request?.dayLabel || '';

                    // Update request status to accepted (with per-day extendedDate when targetDate is set)
                    const existingReqs = parseJsonField(reviewModal.training?.extensionRequests, []);
                    const updatedReqs = existingReqs.map((r) =>
                      r.id === reviewModal.request?.id
                        ? {
                          ...r,
                          status: 'accepted',
                          newTiming: finalNewTiming,
                          extendedDate: extDate,
                          reviewedBy: currentUser?.name || currentUser?.username,
                          reviewedAt: new Date().toISOString()
                        }
                        : r
                    );

                    // Append to timing history
                    const currentHist = parseJsonField(reviewModal.training?.timingHistory, []);
                    const updatedHist = [
                      ...currentHist,
                      {
                        assignedDate: extDate,
                        targetDate,
                        dayLabel,
                        timing: finalNewTiming,
                        assignedBy: currentUser?.name || currentUser?.username || 'Co-ordinator',
                        assignedAt: new Date().toISOString(),
                        reason: `Extension granted${formatExtensionDaysDisplay(reviewModal.request) ? ` for ${formatExtensionDaysDisplay(reviewModal.request)}` : ''}: ${reviewModal.request?.reason || 'AO request'}`
                      }
                    ];

                    const payload = {
                      ...reviewModal.training,
                      extensionRequests: updatedReqs,
                      timingHistory: updatedHist
                    };
                    if (!targetDate) {
                      payload.attendanceDeadlineDate = extDate;
                      payload.attendanceDeadlineTime = finalNewTiming;
                    }
                    onSaveTraining(payload);

                    setReviewModal(null);
                  }}
                >
                  Accept &amp; Assign New Timing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Extension Modal */}
    </div>
  );
}
