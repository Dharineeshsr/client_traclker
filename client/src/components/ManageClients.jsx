import React, { useState, useEffect } from 'react';
import { fetchClients, updateClient } from '../services/api';
import * as XLSX from 'xlsx';
import {
  Plus,
  Pencil,
  Trash2,
  Building2,
  GraduationCap,
  Link2,
  Check,
  X,
  BookOpen,
  CheckSquare,
  Square,
  Search,
  UserCheck,
  Users,
  Upload,
  Download,
  FileText,
  ArrowUpCircle,
  History,
  RotateCcw,
  Power
} from 'lucide-react';

const SEMESTERS_BY_YEAR = {
  'First Year': ['Sem 1', 'Sem 2'],
  'Second Year': ['Sem 3', 'Sem 4'],
  'Third Year': ['Sem 5', 'Sem 6'],
  'Fourth Year': ['Sem 7', 'Sem 8'],
  'Graduated': ['Completed']
};

const ALL_SEMS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'];

const getDefaultSemForYear = (yr) => {
  const list = SEMESTERS_BY_YEAR[yr];
  return list && list.length > 0 ? list[0] : '';
};

export function ManageClients({
  clients = [],
  trainingPrograms = [],
  collegeTrainings = [],
  trainers = [],
  students = [],
  studentPromotions = [],
  studentBatches = [],
  onAddBatch,
  onDeleteBatch,
  onAddClient,
  onDeleteClient,
  onAddTrainingProgram,
  onUpdateTrainingProgram,
  onDeleteTrainingProgram,
  onAddCollegeTraining,
  onBulkAddCollegeTrainings,
  onSyncCollegeTrainings,
  onUpdateCollegeTraining,
  onDeleteCollegeTraining,
  onAddStudent,
  onBulkAddStudents,
  onUpdateStudent,
  onDeleteStudent,
  onBulkDeleteStudents,
  onPromoteStudents,
  onToggleStudentsStatus
}) {
  const [activeTab, setActiveTab] = useState('clients'); // 'clients' | 'training-list' | 'map-trainings' | 'students'

  // Tab 1: Manage Clients state
  const [newClientName, setNewClientName] = useState('');
  const [editingClientIndex, setEditingClientIndex] = useState(null);
  const [editClientNameVal, setEditClientNameVal] = useState('');

  // Tab 2: Training List (Catalog) state
  const [newProgramName, setNewProgramName] = useState('');
  const [newProgramSyllabus, setNewProgramSyllabus] = useState({ name: '', url: '' });
  const [editingProgramId, setEditingProgramId] = useState(null);
  const [editProgramNameVal, setEditProgramNameVal] = useState('');
  const [editProgramSyllabus, setEditProgramSyllabus] = useState({ name: '', url: '' });
  const [searchProgram, setSearchProgram] = useState('');

  // Tab 3: Map Trainings state (Multiple selection allowed)
  const [mapCollege, setMapCollege] = useState(clients[0] || '');
  const [selectedProgramNames, setSelectedProgramNames] = useState([]);
  const [filterMapCollege, setFilterMapCollege] = useState('all');

  // Track draft mapped trainings for the active college so user can edit and click "Map" at the bottom
  const [draftMappedTrainings, setDraftMappedTrainings] = useState([]);
  const [isMapSaving, setIsMapSaving] = useState(false);

  // Sync draft mapped trainings when mapCollege or collegeTrainings updates
  React.useEffect(() => {
    const activeCollege = mapCollege || clients[0] || '';
    if (activeCollege) {
      const alreadyMapped = (collegeTrainings || [])
        .filter((m) => m.collegeName === activeCollege)
        .map((m) => m.trainingName);
      setDraftMappedTrainings(alreadyMapped);
    }
  }, [mapCollege, collegeTrainings, clients]);

  // Edit Mapped Training state
  const [editingMappingId, setEditingMappingId] = useState(null);
  const [editMappingCollege, setEditMappingCollege] = useState('');
  const [editMappingTrainingName, setEditMappingTrainingName] = useState('');

  // Tab 4: Manage Trainers state
  const [newTrainerName, setNewTrainerName] = useState('');
  const [newTrainerExpertise, setNewTrainerExpertise] = useState('');
  const [editingTrainerId, setEditingTrainerId] = useState(null);
  const [editTrainerNameVal, setEditTrainerNameVal] = useState('');
  const [editTrainerExpertiseVal, setEditTrainerExpertiseVal] = useState('');
  const [searchTrainer, setSearchTrainer] = useState('');

  // Tab 5: Student Directory (College -> Year -> Sem -> Dept -> Status -> Student Name)
  const [selectedStudentCollege, setSelectedStudentCollege] = useState(clients[0] || '');
  const [selectedStudentYear, setSelectedStudentYear] = useState('First Year');
  const [selectedStudentSem, setSelectedStudentSem] = useState('All');
  const [selectedStudentDept, setSelectedStudentDept] = useState('All');
  const [selectedStudentBatch, setSelectedStudentBatch] = useState('All');
  const [selectedStudentStatus, setSelectedStudentStatus] = useState('active'); // 'active' | 'inactive' | 'graduated' | 'all'
  const [searchStudent, setSearchStudent] = useState('');

  // Batch Management state
  const [showManageBatches, setShowManageBatches] = useState(false);
  const [newBatchInput, setNewBatchInput] = useState('');
  const [isSavingBatch, setIsSavingBatch] = useState(false);

  // Add Single Student state
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentDept, setNewStudentDept] = useState('CSE');
  const [newStudentRegNo, setNewStudentRegNo] = useState('');
  const [newStudentSem, setNewStudentSem] = useState('Sem 1');
  const [newStudentBatch, setNewStudentBatch] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');

  // Edit Student state
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [editStudentNameVal, setEditStudentNameVal] = useState('');
  const [editStudentDeptVal, setEditStudentDeptVal] = useState('');
  const [editStudentYearVal, setEditStudentYearVal] = useState('First Year');
  const [editStudentSemVal, setEditStudentSemVal] = useState('Sem 1');
  const [editStudentBatchVal, setEditStudentBatchVal] = useState('');
  const [editStudentStatusVal, setEditStudentStatusVal] = useState('active');
  const [editStudentRegNoVal, setEditStudentRegNoVal] = useState('');
  const [editStudentEmailVal, setEditStudentEmailVal] = useState('');
  const [editStudentPhoneVal, setEditStudentPhoneVal] = useState('');

  // Selected students for bulk delete / promote
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Upgrade / Promotion modal & history drawer
  const [promoteModal, setPromoteModal] = useState(null); // { mode: 'semester' | 'year' | 'set_sem' }
  const [promoteSemVal, setPromoteSemVal] = useState('Sem 2');
  const [promoteBatchVal, setPromoteBatchVal] = useState('');
  const [promoteNotes, setPromoteNotes] = useState('');
  const [isPromoting, setIsPromoting] = useState(false);
  const [showPromotionHistory, setShowPromotionHistory] = useState(false);

  // ---------------- Handlers for Tab 1: Clients ----------------
  const [clientSpocs, setClientSpocs] = useState({});
  const [newSpoc, setNewSpoc] = useState({ name: '', designation: '', email: '', phone: '', altPhone: '' });
  const [editingSpocClient, setEditingSpocClient] = useState(null);
  const [editSpocVal, setEditSpocVal] = useState({ name: '', designation: '', email: '', phone: '', altPhone: '' });

  useEffect(() => {
    let active = true;
    fetchClients()
      .then((res) => {
        if (!active || !res?.clients) return;
        const map = {};
        for (const c of res.clients) {
          if (c.spocName || c.spocDesignation || c.spocEmail || c.spocPhone || c.spocAltPhone) {
            map[c.name] = {
              name: c.spocName || '',
              designation: c.spocDesignation || '',
              email: c.spocEmail || '',
              phone: c.spocPhone || '',
              altPhone: c.spocAltPhone || ''
            };
          }
        }
        setClientSpocs(map);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleAddClientSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newClientName.trim();
    if (!trimmed) return;
    await onAddClient(trimmed);
    const hasSpoc = Object.values(newSpoc).some((v) => v.trim() !== '');
    if (hasSpoc) {
      const spocPayload = {
        name: newSpoc.name.trim(),
        designation: newSpoc.designation.trim(),
        email: newSpoc.email.trim(),
        phone: newSpoc.phone.trim(),
        altPhone: newSpoc.altPhone.trim()
      };
      setClientSpocs((prev) => ({ ...prev, [trimmed]: spocPayload }));
      await updateClient(trimmed, { spoc: spocPayload }).catch(() => {});
    }
    setNewClientName('');
    setNewSpoc({ name: '', designation: '', email: '', phone: '', altPhone: '' });
  };

  const startEditClient = (idx, name) => {
    setEditingClientIndex(idx);
    setEditClientNameVal(name);
  };

  const saveEditClient = async (oldName) => {
    const newName = editClientNameVal.trim();
    if (!newName || newName === oldName) {
      setEditingClientIndex(null);
      return;
    }
    await onDeleteClient(oldName);
    await onAddClient(newName);
    if (clientSpocs[oldName]) {
      const spocData = clientSpocs[oldName];
      setClientSpocs((prev) => {
        const next = { ...prev, [newName]: spocData };
        delete next[oldName];
        return next;
      });
      await updateClient(newName, { spoc: spocData }).catch(() => {});
    }
    setEditingClientIndex(null);
  };

  const startEditSpoc = (college) => {
    const existing = clientSpocs[college] || { name: '', designation: '', email: '', phone: '', altPhone: '' };
    setEditingSpocClient(college);
    setEditSpocVal({ ...existing });
  };

  const saveEditSpoc = async (college) => {
    const hasSpoc = Object.values(editSpocVal).some((v) => (v || '').trim() !== '');
    const spocPayload = {
      name: (editSpocVal.name || '').trim(),
      designation: (editSpocVal.designation || '').trim(),
      email: (editSpocVal.email || '').trim(),
      phone: (editSpocVal.phone || '').trim(),
      altPhone: (editSpocVal.altPhone || '').trim()
    };
    setClientSpocs((prev) => {
      const next = { ...prev };
      if (hasSpoc) {
        next[college] = spocPayload;
      } else {
        delete next[college];
      }
      return next;
    });
    setEditingSpocClient(null);
    await updateClient(college, { spoc: spocPayload }).catch(() => {});
  };

  // ---------------- Handlers for Tab 2: Training Programs List ----------------
  const handleAddProgramSubmit = (e) => {
    e.preventDefault();
    if (!newProgramName.trim()) return;
    if (onAddTrainingProgram) {
      onAddTrainingProgram(newProgramName.trim(), newProgramSyllabus.name || null, newProgramSyllabus.url || null);
    }
    setNewProgramName('');
    setNewProgramSyllabus({ name: '', url: '' });
  };

  const handleSyllabusFileChange = (e, isEdit = false) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target.result;
      if (isEdit) {
        setEditProgramSyllabus({ name: file.name, url: dataUrl });
      } else {
        setNewProgramSyllabus({ name: file.name, url: dataUrl });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startEditProgram = (prog) => {
    setEditingProgramId(prog.id);
    setEditProgramNameVal(prog.name);
    setEditProgramSyllabus({ name: prog.syllabusName || '', url: prog.syllabusUrl || '' });
  };

  const saveEditProgram = (prog) => {
    if (!editProgramNameVal.trim()) {
      setEditingProgramId(null);
      return;
    }
    if (onUpdateTrainingProgram) {
      onUpdateTrainingProgram(
        prog.id,
        editProgramNameVal.trim(),
        editProgramSyllabus.name || null,
        editProgramSyllabus.url || null
      );
    }
    setEditingProgramId(null);
  };

  const handleDeleteProgram = (prog) => {
    if (window.confirm(`Delete "${prog.name}" from the training list? Any existing college mappings for this training will also be removed.`)) {
      if (onDeleteTrainingProgram) {
        onDeleteTrainingProgram(prog.id, prog.name);
      }
    }
  };

  const filteredPrograms = trainingPrograms.filter((p) =>
    (p.name || '').toLowerCase().includes(searchProgram.toLowerCase().trim())
  );

  // ---------------- Handlers for Tab 3: Map Trainings ----------------
  const handleToggleTrainingMapping = (progName) => {
    setDraftMappedTrainings((prev) =>
      prev.includes(progName) ? prev.filter((name) => name !== progName) : [...prev, progName]
    );
  };

  const handleSelectAllTrainings = () => {
    setDraftMappedTrainings(trainingPrograms.map((p) => p.name));
  };

  const handleClearAllTrainings = () => {
    setDraftMappedTrainings([]);
  };

  const handleSaveMapTrainings = async () => {
    const activeCollege = mapCollege || clients[0];
    if (!activeCollege) {
      alert('Please select a client college first.');
      return;
    }

    setIsMapSaving(true);
    try {
      if (onSyncCollegeTrainings) {
        await onSyncCollegeTrainings(activeCollege, draftMappedTrainings);
      } else if (onBulkAddCollegeTrainings) {
        // Fallback: delete unselected and add selected
        const currentMappedObjs = (collegeTrainings || []).filter((m) => m.collegeName === activeCollege);
        for (const m of currentMappedObjs) {
          if (!draftMappedTrainings.includes(m.trainingName) && onDeleteCollegeTraining) {
            await onDeleteCollegeTraining(m.id, activeCollege, m.trainingName);
          }
        }
        const currentMappedNames = currentMappedObjs.map((m) => m.trainingName);
        const toAdd = draftMappedTrainings.filter((name) => !currentMappedNames.includes(name));
        if (toAdd.length > 0) {
          await onBulkAddCollegeTrainings(activeCollege, toAdd);
        }
      }
    } catch (err) {
      alert('Failed to save mapped trainings: ' + err.message);
    } finally {
      setIsMapSaving(false);
    }
  };

  // ---------------- Handlers for Tab 4: Manage Trainers ----------------
  const handleAddTrainerSubmit = (e) => {
    e.preventDefault();
    if (!newTrainerName.trim()) return;
    if (onAddTrainer) {
      onAddTrainer(newTrainerName.trim(), newTrainerExpertise.trim());
    }
    setNewTrainerName('');
    setNewTrainerExpertise('');
  };

  const startEditTrainer = (trainer) => {
    setEditingTrainerId(trainer.id);
    setEditTrainerNameVal(trainer.name);
    setEditTrainerExpertiseVal(trainer.expertise || '');
  };

  const saveEditTrainer = (trainer) => {
    if (!editTrainerNameVal.trim()) return;
    if (onUpdateTrainer) {
      onUpdateTrainer(trainer.id, editTrainerNameVal.trim(), editTrainerExpertiseVal.trim());
    }
    setEditingTrainerId(null);
  };

  const filteredTrainers = trainers.filter((t) => {
    if (!searchTrainer.trim()) return true;
    const q = searchTrainer.toLowerCase().trim();
    return (t.name || '').toLowerCase().includes(q) || (t.expertise || '').toLowerCase().includes(q);
  });

  // ---------------- Handlers for Tab 5: Student Directory ----------------
  const isAllColleges = selectedStudentCollege === 'ALL' || !selectedStudentCollege;
  const isAllYears = selectedStudentYear === 'ALL';
  const currentActiveCollege = isAllColleges ? (clients[0] || '') : selectedStudentCollege;
  const effectiveAddYear =
    selectedStudentYear === 'ALL' || selectedStudentYear === 'Graduated' ? 'First Year' : selectedStudentYear;

  const semOptionsForFilter =
    selectedStudentYear === 'ALL'
      ? ALL_SEMS
      : SEMESTERS_BY_YEAR[selectedStudentYear] || ALL_SEMS;

  const matchesStudentStatusFilter = (s) => {
    const st = (s.status || 'active').toLowerCase();
    const isGrad = st === 'graduated' || s.year === 'Graduated';
    if (selectedStudentStatus === 'active') return !isGrad && st !== 'inactive';
    if (selectedStudentStatus === 'inactive') return st === 'inactive';
    if (selectedStudentStatus === 'graduated') return isGrad;
    return true;
  };

  // Extract all distinct departments registered
  const availableDepts = Array.from(
    new Set(
      students
        .filter(
          (s) =>
            (isAllColleges || (s.collegeName || '').toLowerCase() === selectedStudentCollege.toLowerCase()) &&
            matchesStudentStatusFilter(s) &&
            (isAllYears ||
              (selectedStudentYear === 'Graduated'
                ? s.status === 'graduated' || s.year === 'Graduated'
                : (s.year || '') === selectedStudentYear)) &&
            (selectedStudentSem === 'All' || (s.sem || getDefaultSemForYear(s.year)) === selectedStudentSem)
        )
        .map((s) => s.department)
        .filter(Boolean)
    )
  ).sort();

  const batchOptions = Array.from(
    new Set([
      ...(studentBatches || []).map((b) => String(b.name || '').trim()).filter(Boolean),
      ...(students || []).map((s) => String(s.batch || '').trim()).filter(Boolean)
    ])
  ).sort((a, b) => a.localeCompare(b));

  const handleCreateBatchSubmit = async (e) => {
    e.preventDefault();
    const clean = newBatchInput.trim();
    if (!clean || !onAddBatch) return;
    setIsSavingBatch(true);
    try {
      const ok = await onAddBatch(clean);
      if (ok) {
        setNewBatchInput('');
        if (!newStudentBatch) setNewStudentBatch(clean);
      }
    } finally {
      setIsSavingBatch(false);
    }
  };

  // Filter students based on College -> Year -> Sem -> Batch -> Status -> Department -> Search
  const filteredStudents = students.filter((s) => {
    if (!isAllColleges && (s.collegeName || '').toLowerCase() !== selectedStudentCollege.toLowerCase()) return false;
    if (!matchesStudentStatusFilter(s)) return false;
    if (selectedStudentYear === 'Graduated') {
      if (s.status !== 'graduated' && s.year !== 'Graduated') return false;
    } else if (!isAllYears) {
      if (s.year !== selectedStudentYear) return false;
    }
    if (selectedStudentSem !== 'All') {
      const effectiveSem = s.sem || getDefaultSemForYear(s.year);
      if (effectiveSem !== selectedStudentSem) return false;
    }
    if (selectedStudentBatch === 'UNASSIGNED') {
      if ((s.batch || '').trim()) return false;
    } else if (selectedStudentBatch !== 'All') {
      if ((s.batch || '').trim() !== selectedStudentBatch) return false;
    }
    if (selectedStudentDept !== 'All' && s.department !== selectedStudentDept) return false;
    if (searchStudent.trim()) {
      const q = searchStudent.toLowerCase().trim();
      const matchName = (s.studentName || '').toLowerCase().includes(q);
      const matchReg = (s.registerNo || '').toLowerCase().includes(q);
      const matchDept = (s.department || '').toLowerCase().includes(q);
      const matchEmail = (s.email || '').toLowerCase().includes(q);
      const matchCol = (s.collegeName || '').toLowerCase().includes(q);
      const matchBatch = (s.batch || '').toLowerCase().includes(q);
      return matchName || matchReg || matchDept || matchEmail || matchCol || matchBatch;
    }
    return true;
  });

  const activeStudentsInScope = filteredStudents.filter((s) => (s.status || 'active') === 'active' && s.year !== 'Graduated');

  const handleAddStudentSubmit = (e) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentDept.trim()) {
      alert('Student Name and Department are required.');
      return;
    }
    if (onAddStudent) {
      onAddStudent({
        collegeName: currentActiveCollege,
        year: effectiveAddYear,
        sem: newStudentSem || getDefaultSemForYear(effectiveAddYear),
        batch: newStudentBatch.trim(),
        status: 'active',
        department: newStudentDept.trim().toUpperCase(),
        registerNo: newStudentRegNo.trim(),
        studentName: newStudentName.trim(),
        email: newStudentEmail.trim(),
        phone: newStudentPhone.trim()
      });
    }
    setNewStudentName('');
    setNewStudentRegNo('');
    setNewStudentEmail('');
    setNewStudentPhone('');
  };

  const startEditStudent = (s) => {
    setEditingStudentId(s.id);
    setEditStudentNameVal(s.studentName);
    setEditStudentDeptVal(s.department || '');
    setEditStudentYearVal(s.year || 'First Year');
    setEditStudentSemVal(s.sem || getDefaultSemForYear(s.year || 'First Year'));
    setEditStudentBatchVal(s.batch || '');
    setEditStudentStatusVal(s.status || 'active');
    setEditStudentRegNoVal(s.registerNo || '');
    setEditStudentEmailVal(s.email || '');
    setEditStudentPhoneVal(s.phone || '');
  };

  const saveEditStudent = (s) => {
    if (!editStudentNameVal.trim() || !editStudentDeptVal.trim()) {
      alert('Student Name and Department are required.');
      return;
    }
    if (onUpdateStudent) {
      onUpdateStudent(s.id, {
        collegeName: s.collegeName,
        year: editStudentYearVal,
        sem: editStudentSemVal,
        batch: editStudentBatchVal.trim(),
        status: editStudentYearVal === 'Graduated' ? 'graduated' : editStudentStatusVal,
        department: editStudentDeptVal.trim().toUpperCase(),
        registerNo: editStudentRegNoVal.trim(),
        studentName: editStudentNameVal.trim(),
        email: editStudentEmailVal.trim(),
        phone: editStudentPhoneVal.trim()
      });
    }
    setEditingStudentId(null);
  };

  const handleRestoreStudent = (s) => {
    if (!onUpdateStudent) return;
    onUpdateStudent(s.id, {
      ...s,
      year: s.year === 'Graduated' ? 'Fourth Year' : s.year,
      sem: s.sem === 'Completed' ? 'Sem 8' : (s.sem || 'Sem 8'),
      status: 'active'
    });
  };

  const openPromoteModal = (mode) => {
    setPromoteNotes('');
    setPromoteBatchVal('');
    if (mode === 'set_sem') {
      setPromoteSemVal(
        selectedStudentSem !== 'All'
          ? selectedStudentSem
          : getDefaultSemForYear(effectiveAddYear) || 'Sem 1'
      );
    }
    setPromoteModal({ mode });
  };

  const handleConfirmPromote = async () => {
    if (!promoteModal || !onPromoteStudents) return;
    setIsPromoting(true);
    try {
      const payload = {
        mode: promoteModal.mode,
        collegeName: selectedStudentCollege || 'ALL',
        targetYear: selectedStudentYear === 'ALL' || selectedStudentYear === 'Graduated' ? '' : selectedStudentYear,
        targetSem: selectedStudentSem === 'All' ? '' : selectedStudentSem,
        studentIds: selectedStudentIds.length > 0 ? selectedStudentIds : [],
        notes: promoteNotes.trim()
      };
      if (promoteModal.mode === 'set_sem') {
        payload.setSemValue = promoteSemVal;
        if (promoteBatchVal.trim()) {
          payload.setBatchValue = promoteBatchVal.trim();
        }
      }
      const res = await onPromoteStudents(payload);
      if (res && res.ok) {
        setPromoteModal(null);
        setSelectedStudentIds([]);
      }
    } finally {
      setIsPromoting(false);
    }
  };

  const handleToggleStatusScope = async (singleStudent = null) => {
    if (!onToggleStudentsStatus) return;
    if (singleStudent) {
      await onToggleStudentsStatus({
        studentIds: [singleStudent.id],
        notes: `Single toggle (${singleStudent.studentName})`
      });
      return;
    }

    const targetIds = selectedStudentIds.length > 0
      ? selectedStudentIds
      : filteredStudents.map((s) => s.id);
    if (targetIds.length === 0) return;

    const targetList = students.filter((s) => targetIds.includes(s.id));
    const activeCnt = targetList.filter((s) => (s.status || 'active').toLowerCase() !== 'inactive').length;
    const inactiveCnt = targetList.filter((s) => (s.status || 'active').toLowerCase() === 'inactive').length;

    const msg =
      activeCnt > 0 && inactiveCnt === 0
        ? `Make ${activeCnt} active student(s) INACTIVE? Inactive students will be hidden everywhere (Mark Attendance, Training forms, and Reports) until reactivated.`
        : inactiveCnt > 0 && activeCnt === 0
        ? `Make ${inactiveCnt} inactive student(s) ACTIVE again?`
        : `Toggle status for ${targetList.length} student(s) (${activeCnt} active → inactive, ${inactiveCnt} inactive → active)?`;

    if (!window.confirm(msg)) return;
    const res = await onToggleStudentsStatus({ studentIds: targetIds });
    if (res && res.ok) {
      setSelectedStudentIds([]);
    }
  };

  // Bulk Excel import for Students
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (data.length < 2) {
          alert('Excel file is empty or has no data rows.');
          return;
        }

        // Auto-detect header row
        const headers = data[0].map((h) => String(h || '').trim().toLowerCase());
        const nameIdx = headers.findIndex((h) => h.includes('name') || h.includes('student'));
        const regIdx = headers.findIndex((h) => h.includes('reg') || h.includes('roll'));
        const deptIdx = headers.findIndex((h) => h.includes('dept') || h.includes('department') || h.includes('branch'));
        const yearIdx = headers.findIndex((h) => h === 'year' || h.includes('academic year'));
        const semIdx = headers.findIndex((h) => h.includes('sem'));
        const batchIdx = headers.findIndex((h) => h.includes('batch'));
        const emailIdx = headers.findIndex((h) => h.includes('email') || h.includes('mail'));
        const phoneIdx = headers.findIndex((h) => h.includes('phone') || h.includes('mobile') || h.includes('contact'));

        const parsedList = [];
        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length === 0) continue;

          const sName = nameIdx !== -1 && row[nameIdx] ? String(row[nameIdx]).trim() : (row[0] ? String(row[0]).trim() : '');
          if (!sName) continue;

          const sDept = deptIdx !== -1 && row[deptIdx] ? String(row[deptIdx]).trim().toUpperCase() : (newStudentDept || 'CSE');
          const sYear = yearIdx !== -1 && row[yearIdx] ? String(row[yearIdx]).trim() : effectiveAddYear;
          const sSem = semIdx !== -1 && row[semIdx] ? String(row[semIdx]).trim() : (newStudentSem || getDefaultSemForYear(sYear));
          const sBatch = batchIdx !== -1 && row[batchIdx] ? String(row[batchIdx]).trim() : newStudentBatch.trim();
          const sReg = regIdx !== -1 && row[regIdx] ? String(row[regIdx]).trim() : '';
          const sEmail = emailIdx !== -1 && row[emailIdx] ? String(row[emailIdx]).trim() : '';
          const sPhone = phoneIdx !== -1 && row[phoneIdx] ? String(row[phoneIdx]).trim() : '';

          parsedList.push({
            collegeName: currentActiveCollege,
            year: sYear,
            sem: sSem,
            batch: sBatch,
            status: 'active',
            department: sDept,
            registerNo: sReg,
            studentName: sName,
            email: sEmail,
            phone: sPhone
          });
        }

        if (parsedList.length === 0) {
          alert('Could not find valid student records in this sheet.');
          return;
        }

        if (onBulkAddStudents) {
          onBulkAddStudents(parsedList);
        }
      } catch (err) {
        alert('Failed to parse Excel file: ' + err.message);
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const downloadStudentTemplate = () => {
    const sampleBatch = newStudentBatch || batchOptions[0] || '2025-2029';
    const ws = XLSX.utils.json_to_sheet([
      { 'Register No': '710021104001', 'Student Name': 'Aarav Kumar', 'Department': 'CSE', 'Semester': newStudentSem || 'Sem 1', 'Batch': sampleBatch, 'Email': 'aarav@example.com', 'Phone': '9876543210' },
      { 'Register No': '710021104002', 'Student Name': 'Diya Ramesh', 'Department': 'ECE', 'Semester': newStudentSem || 'Sem 1', 'Batch': sampleBatch, 'Email': 'diya@example.com', 'Phone': '9876543211' }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students_Template');
    XLSX.writeFile(wb, `Students_Template_${selectedStudentCollege === 'ALL' ? 'All_Colleges' : currentActiveCollege}_${effectiveAddYear}.xlsx`);
  };

  const handleExportStudents = () => {
    if (filteredStudents.length === 0) {
      alert('No student records to export.');
      return;
    }
    const exportData = filteredStudents.map((s, idx) => ({
      'S.No': idx + 1,
      'College Name': s.collegeName || '',
      'Academic Year': s.year || '',
      'Semester': s.sem || getDefaultSemForYear(s.year),
      'Batch': s.batch || '',
      'Status': s.status || 'active',
      'Department': s.department || '',
      'Register No': s.registerNo || '',
      'Student Name': s.studentName || '',
      'Email': s.email || '',
      'Phone': s.phone || ''
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    const collegeTag = selectedStudentCollege === 'ALL' ? 'All_Colleges' : (selectedStudentCollege || 'Students');
    const safeTitle = `Students_${collegeTag}_${selectedStudentYear}`.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeTitle);
    XLSX.writeFile(wb, `Students_Export_${collegeTag}_${selectedStudentYear.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const toggleSelectStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAllStudents = () => {
    if (selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map((s) => s.id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedStudentIds.length === 0) return;
    if (window.confirm(`Are you sure you want to delete ${selectedStudentIds.length} student(s)?`)) {
      if (onBulkDeleteStudents) {
        onBulkDeleteStudents(selectedStudentIds);
      }
      setSelectedStudentIds([]);
    }
  };

  return (
    <div className="stack-md">
      {/* 3 Main Sub-Navigation Tabs */}
      <div className="tabs inline-tabs" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`training-tab-btn ${activeTab === 'clients' ? 'active' : ''}`}
          onClick={() => setActiveTab('clients')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Building2 size={15} />
          <span>Manage Clients</span>
          <span className="badge-count">{clients.length}</span>
        </button>

        {/* Hidden: Training List & Map Trainings tabs
        <button
          type="button"
          className={`training-tab-btn ${activeTab === 'training-list' ? 'active' : ''}`}
          onClick={() => setActiveTab('training-list')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <BookOpen size={15} />
          <span>Training List</span>
          <span className="badge-count">{trainingPrograms.length}</span>
        </button>

        <button
          type="button"
          className={`training-tab-btn ${activeTab === 'map-trainings' ? 'active' : ''}`}
          onClick={() => setActiveTab('map-trainings')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Link2 size={15} />
          <span>Map Trainings</span>
          <span className="badge-count">{(collegeTrainings || []).length}</span>
        </button>
        */}

        {/* Hidden: Student Directory tab
        <button
          type="button"
          className={`training-tab-btn ${activeTab === 'students' ? 'active' : ''}`}
          onClick={() => setActiveTab('students')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Users size={15} />
          <span>Student Directory</span>
          <span className="badge-count">{(students || []).length}</span>
        </button>
        */}
      </div>

      {/* =========================================================================
          TAB 1: REGISTERED CLIENTS
      ========================================================================= */}
      {activeTab === 'clients' && (
        <div className="card">
          <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Client College Directory</h3>
              <p className="muted small-text">Add new colleges or modify existing client names across the system.</p>
            </div>
          </div>

          <form onSubmit={handleAddClientSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Enter new client name (e.g. SRM, CIT)..."
                required
                style={{ maxWidth: '320px' }}
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Plus size={14} />
                <span>Add New Client</span>
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="SPOC Name (optional)"
                value={newSpoc.name}
                onChange={(e) => setNewSpoc((p) => ({ ...p, name: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Designation"
                value={newSpoc.designation}
                onChange={(e) => setNewSpoc((p) => ({ ...p, designation: e.target.value }))}
              />
              <input
                type="email"
                placeholder="Mail ID"
                value={newSpoc.email}
                onChange={(e) => setNewSpoc((p) => ({ ...p, email: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Phone No."
                value={newSpoc.phone}
                onChange={(e) => setNewSpoc((p) => ({ ...p, phone: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Alter No."
                value={newSpoc.altPhone}
                onChange={(e) => setNewSpoc((p) => ({ ...p, altPhone: e.target.value }))}
              />
            </div>
          </form>

          <div className="table-wrap mt-md">
            {clients.length === 0 ? (
              <div className="empty-state">No clients available. Add one using the form above.</div>
            ) : (
              <table className="checklist-table">
                <thead>
                  <tr>
                    <th style={{ width: '50px' }}>#</th>
                    <th>Client Name</th>
                    <th>SPOC Details</th>
                    <th style={{ width: '230px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((college, idx) => {
                    const spoc = clientSpocs[college];
                    return (
                    <tr key={college}>
                      <td style={{ color: 'var(--muted)' }}>{idx + 1}</td>
                      <td>
                        {editingClientIndex === idx ? (
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            <input
                              type="text"
                              value={editClientNameVal}
                              onChange={(e) => setEditClientNameVal(e.target.value)}
                              style={{ maxWidth: '240px', padding: '0.35rem 0.55rem', fontSize: '0.88rem' }}
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEditClient(college)}>
                              Save
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingClientIndex(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ fontWeight: 600 }}>{college}</div>
                        )}
                      </td>
                      <td>
                        {editingSpocClient === college ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxWidth: '420px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                              <input
                                type="text"
                                placeholder="SPOC Name"
                                value={editSpocVal.name || ''}
                                onChange={(e) => setEditSpocVal((p) => ({ ...p, name: e.target.value }))}
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                              />
                              <input
                                type="text"
                                placeholder="Designation"
                                value={editSpocVal.designation || ''}
                                onChange={(e) => setEditSpocVal((p) => ({ ...p, designation: e.target.value }))}
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                              />
                              <input
                                type="email"
                                placeholder="Mail ID"
                                value={editSpocVal.email || ''}
                                onChange={(e) => setEditSpocVal((p) => ({ ...p, email: e.target.value }))}
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                              />
                              <input
                                type="text"
                                placeholder="Phone No."
                                value={editSpocVal.phone || ''}
                                onChange={(e) => setEditSpocVal((p) => ({ ...p, phone: e.target.value }))}
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                              />
                              <input
                                type="text"
                                placeholder="Alter No."
                                value={editSpocVal.altPhone || ''}
                                onChange={(e) => setEditSpocVal((p) => ({ ...p, altPhone: e.target.value }))}
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '0.35rem' }}>
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEditSpoc(college)}>
                                Save SPOC
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingSpocClient(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : spoc && (spoc.name || spoc.designation || spoc.email || spoc.phone || spoc.altPhone) ? (
                          <div style={{ fontSize: '0.83rem', lineHeight: 1.45 }}>
                            <div>
                              <strong>{spoc.name || '—'}</strong>
                              {spoc.designation ? <span className="muted"> ({spoc.designation})</span> : null}
                            </div>
                            {spoc.email && <div className="muted">{spoc.email}</div>}
                            {(spoc.phone || spoc.altPhone) && (
                              <div className="muted">
                                {spoc.phone || '—'}
                                {spoc.altPhone ? ` / Alt: ${spoc.altPhone}` : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="muted small-text">—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            onClick={() => startEditSpoc(college)}
                          >
                            <UserCheck size={12} />
                            <span>SPOC</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            onClick={() => startEditClient(idx, college)}
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            onClick={() => {
                              if (window.confirm(`Delete client "${college}"?`)) {
                                onDeleteClient(college);
                              }
                            }}
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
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

      {/* =========================================================================
          TAB 2: TRAINING LIST (CREATE / EDIT / DELETE)
      ========================================================================= */}
      {activeTab === 'training-list' && (
        <div className="card">
          <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Master Training Program Directory</h3>
              <p className="muted small-text">
                Create, edit, and delete training programs offered across colleges. These can then be mapped to any client colleges.
              </p>
            </div>
            <span className="count-pill">{trainingPrograms.length} Programs</span>
          </div>

          {/* Form to Add New Training Program */}
          <form
            onSubmit={handleAddProgramSubmit}
            style={{
              display: 'flex',
              gap: '0.6rem',
              flexWrap: 'wrap',
              alignItems: 'center',
              background: '#f8fafc',
              padding: '1rem',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              marginBottom: '1.2rem'
            }}
          >
            <input
              type="text"
              placeholder="Enter training course title (e.g. Full Stack Web Development)..."
              required
              style={{ flex: 1, minWidth: '240px', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              value={newProgramName}
              onChange={(e) => setNewProgramName(e.target.value)}
            />

            {/* Optional Syllabus Upload */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px dashed #94a3b8',
                  background: '#ffffff',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  color: '#475569'
                }}
              >
                <Upload size={14} />
                <span>{newProgramSyllabus.name ? newProgramSyllabus.name : 'Upload Syllabus (Optional)'}</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  style={{ display: 'none' }}
                  onChange={(e) => handleSyllabusFileChange(e, false)}
                />
              </label>
              {newProgramSyllabus.name && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setNewProgramSyllabus({ name: '', url: '' })}
                  title="Remove syllabus"
                  style={{ padding: '0.3rem' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', height: '38px' }}
            >
              <Plus size={15} />
              <span>Add Training to Catalog</span>
            </button>
          </form>

          {/* Filter & Search Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '0.8rem' }}>
            <div style={{ position: 'relative', minWidth: '260px' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                placeholder="Search training programs..."
                value={searchProgram}
                onChange={(e) => setSearchProgram(e.target.value)}
                style={{ width: '100%', padding: '0.4rem 0.6rem 0.4rem 2rem', fontSize: '0.88rem' }}
              />
            </div>
            <span className="muted small-text">{filteredPrograms.length} of {trainingPrograms.length} showing</span>
          </div>

          {/* Programs Table */}
          <div className="table-wrap">
            {filteredPrograms.length === 0 ? (
              <div className="empty-state">No training programs found. Add a new one using the form above.</div>
            ) : (
              <table className="checklist-table">
                <thead>
                  <tr>
                    <th style={{ width: '50px' }}>#</th>
                    <th>Training Program / Course Name</th>
                    <th style={{ width: '220px' }}>Syllabus</th>
                    <th style={{ width: '160px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPrograms.map((prog, idx) => {
                    const isEditing = editingProgramId === prog.id;

                    return (
                      <tr key={prog.id}>
                        <td style={{ color: 'var(--muted)' }}>{idx + 1}</td>
                        <td>
                          {isEditing ? (
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                              <input
                                type="text"
                                value={editProgramNameVal}
                                onChange={(e) => setEditProgramNameVal(e.target.value)}
                                style={{ width: '100%', maxWidth: '350px', padding: '0.35rem 0.55rem', fontSize: '0.88rem', border: '1.5px solid var(--primary)' }}
                              />
                            </div>
                          ) : (
                            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{prog.name}</div>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <label
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.25rem 0.5rem',
                                  borderRadius: '5px',
                                  border: '1px dashed #94a3b8',
                                  fontSize: '0.78rem',
                                  cursor: 'pointer',
                                  background: '#fff'
                                }}
                              >
                                <Upload size={12} />
                                <span>{editProgramSyllabus.name ? 'Change File' : 'Upload'}</span>
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx,.txt"
                                  style={{ display: 'none' }}
                                  onChange={(e) => handleSyllabusFileChange(e, true)}
                                />
                              </label>
                              {editProgramSyllabus.name && (
                                <span style={{ fontSize: '0.78rem', color: '#16a34a', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={editProgramSyllabus.name}>
                                  {editProgramSyllabus.name}
                                </span>
                              )}
                              {editProgramSyllabus.name && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: '0.2rem' }}
                                  onClick={() => setEditProgramSyllabus({ name: '', url: '' })}
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          ) : prog.syllabusUrl ? (
                            <a
                              href={prog.syllabusUrl}
                              download={prog.syllabusName || `${prog.name}_Syllabus.pdf`}
                              className="btn btn-ghost btn-sm"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                color: 'var(--primary)',
                                textDecoration: 'none',
                                padding: '0.25rem 0.55rem',
                                fontSize: '0.82rem'
                              }}
                            >
                              <FileText size={14} />
                              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {prog.syllabusName || 'Download Syllabus'}
                              </span>
                            </a>
                          ) : (
                            <span style={{ color: 'var(--muted)', fontSize: '0.82rem', fontStyle: 'italic' }}>None</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                  onClick={() => saveEditProgram(prog)}
                                >
                                  <Check size={12} />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => setEditingProgramId(null)}
                                >
                                  <X size={12} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                  onClick={() => startEditProgram(prog)}
                                >
                                  <Pencil size={12} />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                  onClick={() => handleDeleteProgram(prog)}
                                >
                                  <Trash2 size={12} />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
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

      {/* =========================================================================
          TAB 3: MAP TRAININGS (INTERACTIVE CHECKBOX TOGGLE)
      ========================================================================= */}
      {activeTab === 'map-trainings' && (() => {
        const activeCollege = mapCollege || clients[0] || '';
        const activeMappedCount = (collegeTrainings || []).filter((m) => m.collegeName === activeCollege).length;

        return (
          <div className="card">
            <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Map Trainings to Colleges</h3>
                <p className="muted small-text">
                  Select a client college and check or uncheck training programs to immediately map or unmap them.
                </p>
              </div>
              <span className="count-pill">
                {activeCollege ? `${activeCollege}: ${activeMappedCount} Mapped` : `${collegeTrainings.length} Total Mappings`}
              </span>
            </div>

            {/* College Selector & Interactive Grid */}
            <div
              style={{
                background: '#f8fafc',
                padding: '1.2rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0'
              }}
            >
              {/* College Selector */}
              <div style={{ marginBottom: '1.2rem', maxWidth: '380px' }}>
                <label style={{ fontWeight: 700, display: 'block', marginBottom: '0.35rem', color: '#1f2937' }}>
                  Select Client College:
                </label>
                <select
                  required
                  value={activeCollege}
                  onChange={(e) => setMapCollege(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.8rem',
                    borderRadius: '6px',
                    border: '1.5px solid var(--primary)',
                    background: '#ffffff',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: 'var(--primary)'
                  }}
                >
                  {clients.map((c) => {
                    const count = (collegeTrainings || []).filter((item) => item.collegeName === c).length;
                    return (
                      <option key={c} value={c}>
                        {c} ({count} mapped)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Action bar and interactive program list */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label style={{ fontWeight: 700, color: '#1f2937' }}>
                    Select Training Programs to Map ({draftMappedTrainings.length} of {trainingPrograms.length} selected):
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: '0.78rem', padding: '0.2rem 0.5rem' }}
                      onClick={handleSelectAllTrainings}
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: '0.78rem', padding: '0.2rem 0.5rem' }}
                      onClick={handleClearAllTrainings}
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {trainingPrograms.length === 0 ? (
                  <div className="card" style={{ padding: '1rem', textAlign: 'center', background: '#ffffff' }}>
                    <p className="muted small-text" style={{ margin: 0 }}>
                      No training programs in catalog yet. Please go to the <strong>"Training List"</strong> tab to create training courses first.
                    </p>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                        gap: '0.6rem',
                        background: '#ffffff',
                        padding: '0.8rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      {trainingPrograms.map((prog) => {
                        const isChecked = draftMappedTrainings.includes(prog.name);

                        return (
                          <label
                            key={prog.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.6rem',
                              padding: '0.6rem 0.8rem',
                              borderRadius: '6px',
                              border: isChecked ? '1.5px solid #16a34a' : '1px solid #e5e7eb',
                              background: isChecked ? '#f0fdf4' : '#ffffff',
                              cursor: 'pointer',
                              userSelect: 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1 }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleTrainingMapping(prog.name)}
                                style={{
                                  width: '16px',
                                  height: '16px',
                                  accentColor: '#16a34a',
                                  cursor: 'pointer'
                                }}
                              />
                              <span
                                style={{
                                  fontSize: '0.9rem',
                                  fontWeight: isChecked ? 600 : 500,
                                  color: isChecked ? '#15803d' : '#1f2937'
                                }}
                              >
                                {prog.name}
                              </span>
                            </div>

                            {isChecked && (
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  background: '#dcfce7',
                                  color: '#15803d',
                                  padding: '0.15rem 0.45rem',
                                  borderRadius: '4px'
                                }}
                              >
                                Selected
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {/* Bottom Save / Map Button */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: '0.8rem',
                        marginTop: '1.25rem',
                        paddingTop: '1rem',
                        borderTop: '1px solid #e2e8f0'
                      }}
                    >
                      <span className="muted small-text">
                        Assigns {draftMappedTrainings.length} selected program(s) to <strong>{activeCollege}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveMapTrainings}
                        disabled={isMapSaving}
                        className="btn btn-primary"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.55rem 1.4rem',
                          fontSize: '0.92rem',
                          fontWeight: 700,
                          borderRadius: '6px',
                          boxShadow: '0 2px 6px rgba(99, 102, 241, 0.25)'
                        }}
                      >
                        <Check size={16} />
                        <span>{isMapSaving ? 'Saving...' : 'Map'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* =========================================================================
          TAB 4: STUDENT DIRECTORY (College -> Year -> Dept -> Student Name)
      ========================================================================= */}
      {activeTab === 'students' && (
        <div className="card">
          <div className="card-head wrap" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Student Directory (Year &amp; Department-wise)</h3>
              <p className="muted small-text">
                Maintain student lists for client colleges classified by Academic Year and Department.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowManageBatches((p) => !p)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.8rem',
                  background: showManageBatches ? '#eef2ff' : '#ffffff',
                  border: showManageBatches ? '1px solid #818cf8' : '1px solid #cbd5e1',
                  color: showManageBatches ? '#4338ca' : '#334155',
                  fontWeight: 600
                }}
                title="Create or manage standardized student batches (e.g. 2025-2029)"
              >
                <Plus size={13} />
                <span>Manage Batches ({batchOptions.length})</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleExportStudents}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem' }}
                title="Export filtered student directory to Excel (.xlsx)"
              >
                <Download size={13} />
                <span>Export Excel</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={downloadStudentTemplate}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem' }}
                title="Download sample Excel template"
              >
                <Download size={13} />
                <span>Sample Excel</span>
              </button>
              <label
                className="btn btn-ghost btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', cursor: 'pointer', margin: 0 }}
                title="Upload Excel with columns: Register No, Student Name, Department, Email, Phone"
              >
                <Upload size={13} />
                <span>Import Excel</span>
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {/* Hierarchical Filter Navigation Bar */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
              background: '#f8fafc',
              padding: '0.9rem',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              marginBottom: '1.2rem',
              alignItems: 'center'
            }}
          >
            {/* 1. College Select */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>1. Select Client College:</label>
              <select
                value={selectedStudentCollege}
                onChange={(e) => {
                  setSelectedStudentCollege(e.target.value);
                  setSelectedStudentDept('All');
                }}
                style={{ width: '100%', fontSize: '0.88rem', fontWeight: 600, color: 'var(--primary)', padding: '0.45rem 0.6rem' }}
              >
                <option value="ALL">All Colleges</option>
                {clients.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Year Select */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>2. Academic Year:</label>
              <select
                value={selectedStudentYear}
                onChange={(e) => {
                  const nextYr = e.target.value;
                  setSelectedStudentYear(nextYr);
                  setSelectedStudentSem('All');
                  setSelectedStudentDept('All');
                  if (SEMESTERS_BY_YEAR[nextYr] && nextYr !== 'Graduated') {
                    setNewStudentSem(getDefaultSemForYear(nextYr));
                  }
                }}
                style={{ width: '100%', fontSize: '0.88rem', fontWeight: 600, padding: '0.45rem 0.6rem' }}
              >
                <option value="First Year">First Year</option>
                <option value="Second Year">Second Year</option>
                <option value="Third Year">Third Year</option>
                <option value="Fourth Year">Fourth Year</option>
                <option value="Graduated">Graduated / Alumni</option>
                <option value="ALL">All Years</option>
              </select>
            </div>

            {/* 3. Semester Filter */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>3. Semester:</label>
              <select
                value={selectedStudentSem}
                onChange={(e) => setSelectedStudentSem(e.target.value)}
                style={{ width: '100%', fontSize: '0.88rem', padding: '0.45rem 0.6rem' }}
              >
                <option value="All">All Semesters</option>
                {semOptionsForFilter.map((sm) => (
                  <option key={sm} value={sm}>
                    {sm}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Batch Filter */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>4. Batch:</label>
              <select
                value={selectedStudentBatch}
                onChange={(e) => {
                  setSelectedStudentBatch(e.target.value);
                  setSelectedStudentIds([]);
                }}
                style={{ width: '100%', fontSize: '0.88rem', padding: '0.45rem 0.6rem' }}
              >
                <option value="All">All Batches</option>
                <option value="UNASSIGNED">No Batch Assigned</option>
                {batchOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* 5. Dept Filter */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>5. Department Filter:</label>
              <select
                value={selectedStudentDept}
                onChange={(e) => setSelectedStudentDept(e.target.value)}
                style={{ width: '100%', fontSize: '0.88rem', padding: '0.45rem 0.6rem' }}
              >
                <option value="All">All Departments</option>
                {availableDepts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* 6. Status Filter */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>6. Status:</label>
              <select
                value={selectedStudentStatus}
                onChange={(e) => {
                  setSelectedStudentStatus(e.target.value);
                  setSelectedStudentIds([]);
                }}
                style={{ width: '100%', fontSize: '0.88rem', fontWeight: 600, padding: '0.45rem 0.6rem' }}
              >
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
                <option value="graduated">Graduated</option>
                <option value="all">All Statuses</option>
              </select>
            </div>

            {/* 6. Instant Search */}
            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Search In List:</label>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
                <input
                  type="text"
                  placeholder="Search name, reg no, batch..."
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  style={{ width: '100%', paddingLeft: '28px', fontSize: '0.85rem' }}
                />
              </div>
            </div>
          </div>

          {/* Year & Semester Promotion Bar */}
          {onPromoteStudents && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                padding: '0.8rem 1rem',
                background: 'linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)',
                borderRadius: '8px',
                border: '1px solid #c7d2fe',
                marginBottom: '1rem'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.88rem', color: '#312e81' }}>
                  <ArrowUpCircle size={16} style={{ color: '#4f46e5' }} />
                  <span>Year, Semester &amp; Status Controls</span>
                  <span style={{ fontWeight: 500, fontSize: '0.78rem', color: '#4338ca' }}>
                    ({selectedStudentIds.length > 0
                      ? `${selectedStudentIds.length} selected`
                      : `${selectedStudentCollege === 'ALL' ? 'All Colleges' : selectedStudentCollege} · ${selectedStudentYear === 'ALL' ? 'All Years' : selectedStudentYear}${selectedStudentSem !== 'All' ? ` · ${selectedStudentSem}` : ''} (${filteredStudents.length} shown)`})
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#475569', marginTop: '0.15rem' }}>
                  Inactive students are hidden everywhere (Mark Attendance, Training forms, Reports) and can be reactivated anytime via Status: Inactive.
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={activeStudentsInScope.length === 0 && selectedStudentIds.length === 0}
                  onClick={() => openPromoteModal('semester')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem' }}
                >
                  <ArrowUpCircle size={13} />
                  <span>Upgrade Semester (+1 Sem)</span>
                </button>
                {onToggleStudentsStatus && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={filteredStudents.length === 0 && selectedStudentIds.length === 0}
                    onClick={() => handleToggleStatusScope(null)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.8rem',
                      background: '#ffffff',
                      border: selectedStudentStatus === 'inactive' ? '1px solid #86efac' : '1px solid #fca5a5',
                      color: selectedStudentStatus === 'inactive' ? '#15803d' : '#b91c1c',
                      fontWeight: 600
                    }}
                    title="Click to switch Active students to Inactive, or Inactive students back to Active"
                  >
                    <Power size={13} />
                    <span>
                      {selectedStudentStatus === 'inactive'
                        ? 'Make Active'
                        : selectedStudentStatus === 'active'
                        ? 'Make Inactive'
                        : 'Make Active / Inactive'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={activeStudentsInScope.length === 0 && selectedStudentIds.length === 0}
                  onClick={() => openPromoteModal('set_sem')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', background: '#ffffff', border: '1px solid #cbd5e1' }}
                >
                  <span>Set Sem / Batch</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowPromotionHistory((p) => !p)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', background: showPromotionHistory ? '#e0e7ff' : '#ffffff', border: '1px solid #cbd5e1' }}
                >
                  <History size={13} />
                  <span>History ({studentPromotions.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* Manage Batches Drawer */}
          {showManageBatches && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #c7d2fe',
                borderRadius: '8px',
                padding: '0.9rem 1rem',
                marginBottom: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <div>
                  <strong style={{ fontSize: '0.9rem', color: '#1e293b' }}>Student Batches (Standardized Dropdown Format)</strong>
                  <div className="muted small-text">Create batches in a consistent format (e.g. 2024-2028, 2025-2029, 2026-2030) so staff pick from the dropdown instead of typing variations.</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowManageBatches(false)}>
                  <X size={14} />
                </button>
              </div>

              <form onSubmit={handleCreateBatchSubmit} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.75rem' }}>
                <input
                  type="text"
                  placeholder="Enter new batch (e.g. 2026-2030)"
                  value={newBatchInput}
                  onChange={(e) => setNewBatchInput(e.target.value)}
                  style={{ flex: '1 1 220px', maxWidth: '300px', fontSize: '0.86rem', padding: '0.42rem 0.65rem' }}
                  required
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={isSavingBatch || !newBatchInput.trim()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={14} />
                  <span>{isSavingBatch ? 'Creating...' : 'Create Batch'}</span>
                </button>
              </form>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {batchOptions.length === 0 ? (
                  <span className="muted small-text">No batches created yet.</span>
                ) : (
                  batchOptions.map((bName) => {
                    const savedRow = (studentBatches || []).find((sb) => sb.name === bName);
                    const studentCount = (students || []).filter((st) => (st.batch || '').trim() === bName).length;
                    return (
                      <span
                        key={bName}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          background: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          borderRadius: '999px',
                          padding: '0.24rem 0.65rem',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: '#1e293b'
                        }}
                      >
                        <span>{bName}</span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>({studentCount})</span>
                        {savedRow && onDeleteBatch && (
                          <button
                            type="button"
                            onClick={() => {
                              const warn = studentCount > 0
                                ? `Delete batch "${bName}" from saved options? (${studentCount} student(s) currently keep "${bName}" on their profile.)`
                                : `Delete batch "${bName}"?`;
                              if (window.confirm(warn)) {
                                onDeleteBatch(savedRow.id, bName);
                              }
                            }}
                            title={`Remove batch ${bName}`}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              cursor: 'pointer',
                              padding: 0,
                              display: 'inline-flex',
                              color: '#ef4444'
                            }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Promotion History Drawer */}
          {showPromotionHistory && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '0.85rem',
                marginBottom: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                <strong style={{ fontSize: '0.88rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <History size={15} className="text-primary" />
                  <span>Recent Student Year &amp; Semester Upgrades</span>
                </strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPromotionHistory(false)}>
                  <X size={14} />
                </button>
              </div>
              {studentPromotions.length === 0 ? (
                <div className="muted small-text">No upgrades recorded yet.</div>
              ) : (
                <div className="table-wrap" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                  <table className="checklist-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>College</th>
                        <th>Mode</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Students</th>
                        <th>By</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentPromotions.map((p) => (
                        <tr key={p.id}>
                          <td className="muted small-text">{p.createdAt ? String(p.createdAt).slice(0, 16).replace('T', ' ') : '—'}</td>
                          <td><strong>{p.collegeName}</strong></td>
                          <td><span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>{p.mode.replace('_', ' ')}</span></td>
                          <td>{p.fromYear}{p.fromSem ? ` · ${p.fromSem}` : ''}</td>
                          <td style={{ color: '#4338ca', fontWeight: 600 }}>{p.toYear}{p.toSem ? ` · ${p.toSem}` : ''}</td>
                          <td><strong>{p.studentCount}</strong></td>
                          <td>{p.promotedBy || 'Admin'}</td>
                          <td className="muted">{p.notes || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Quick Add Student Form */}
          <form
            onSubmit={handleAddStudentSubmit}
            style={{
              display: 'flex',
              gap: '0.5rem',
              flexWrap: 'wrap',
              alignItems: 'center',
              background: '#ffffff',
              padding: '0.85rem',
              borderRadius: '8px',
              border: '1.5px dashed #cbd5e1',
              marginBottom: '1.2rem'
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', width: '100%' }}>
              + Add New Student to <strong>{currentActiveCollege}</strong> &bull; <strong>{effectiveAddYear}</strong>:
            </div>
            <input
              type="text"
              placeholder="Student Name *"
              required
              style={{ flex: '1.4 1 160px', fontSize: '0.86rem' }}
              value={newStudentName}
              onChange={(e) => setNewStudentName(e.target.value)}
            />
            <input
              type="text"
              placeholder="Dept (e.g. CSE) *"
              required
              style={{ flex: '0.8 1 100px', fontSize: '0.86rem' }}
              value={newStudentDept}
              onChange={(e) => setNewStudentDept(e.target.value)}
            />
            <select
              value={newStudentSem}
              onChange={(e) => setNewStudentSem(e.target.value)}
              style={{ flex: '0.7 1 95px', fontSize: '0.86rem', padding: '0.45rem' }}
              title="Semester"
            >
              {(SEMESTERS_BY_YEAR[effectiveAddYear] || ALL_SEMS).map((sm) => (
                <option key={sm} value={sm}>{sm}</option>
              ))}
            </select>
            <select
              value={newStudentBatch}
              onChange={(e) => setNewStudentBatch(e.target.value)}
              style={{ flex: '0.95 1 135px', fontSize: '0.86rem', padding: '0.45rem' }}
              title="Student Batch (create new batches via Manage Batches)"
            >
              <option value="">-- Select Batch --</option>
              {batchOptions.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Register No (optional)"
              style={{ flex: '1 1 120px', fontSize: '0.86rem' }}
              value={newStudentRegNo}
              onChange={(e) => setNewStudentRegNo(e.target.value)}
            />
            <input
              type="email"
              placeholder="Email (optional)"
              style={{ flex: '1 1 140px', fontSize: '0.86rem' }}
              value={newStudentEmail}
              onChange={(e) => setNewStudentEmail(e.target.value)}
            />
            <input
              type="text"
              placeholder="Phone (optional)"
              style={{ flex: '0.9 1 110px', fontSize: '0.86rem' }}
              value={newStudentPhone}
              onChange={(e) => setNewStudentPhone(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', height: '36px' }}>
              <Plus size={14} />
              <span>Add Student</span>
            </button>
          </form>

          {/* Bulk action header */}
          {selectedStudentIds.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.55rem 0.9rem',
                background: '#fef2f2',
                borderRadius: '6px',
                border: '1px solid #fecaca',
                marginBottom: '0.8rem'
              }}
            >
              <span style={{ fontSize: '0.84rem', color: '#b91c1c', fontWeight: 600 }}>
                {selectedStudentIds.length} student(s) selected
              </span>
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={handleBulkDelete}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}
              >
                <Trash2 size={13} />
                <span>Delete Selected</span>
              </button>
            </div>
          )}

          {/* Students Data Table */}
          <div className="table-wrap">
            {filteredStudents.length === 0 ? (
              <div className="empty-state">
                No students found for <strong>{currentActiveCollege}</strong> &mdash; <strong>{selectedStudentYear}</strong>
                {selectedStudentDept !== 'All' ? ` (${selectedStudentDept})` : ''}.
                <div className="muted small-text" style={{ marginTop: '0.4rem' }}>
                  Use the quick form above or click "Import Excel" to upload a namelist.
                </div>
              </div>
            ) : (
              <table className="checklist-table">
                <thead>
                  <tr>
                    <th style={{ width: '38px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0}
                        onChange={toggleSelectAllStudents}
                        style={{ cursor: 'pointer' }}
                      />
                    </th>
                    <th style={{ width: '45px' }}>#</th>
                    {isAllColleges && <th style={{ width: '110px' }}>College</th>}
                    <th style={{ width: '125px' }}>Reg / Roll No</th>
                    <th>Student Name</th>
                    <th style={{ width: '165px' }}>Year &amp; Sem</th>
                    <th style={{ width: '95px' }}>Batch</th>
                    <th style={{ width: '95px' }}>Status</th>
                    <th style={{ width: '90px' }}>Dept</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th style={{ width: '140px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.id || idx}>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(s.id)}
                          onChange={() => toggleSelectStudent(s.id)}
                          style={{ cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ color: 'var(--muted)' }}>{idx + 1}</td>
                      {isAllColleges && (
                        <td style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.84rem' }}>
                          {s.collegeName || '—'}
                        </td>
                      )}
                      <td>
                        {editingStudentId === s.id ? (
                          <input
                            type="text"
                            value={editStudentRegNoVal}
                            onChange={(e) => setEditStudentRegNoVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.84rem', padding: '0.25rem 0.4rem' }}
                          />
                        ) : (
                          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#475569' }}>
                            {s.registerNo || '—'}
                          </span>
                        )}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <input
                            type="text"
                            value={editStudentNameVal}
                            onChange={(e) => setEditStudentNameVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.88rem', padding: '0.25rem 0.4rem' }}
                          />
                        ) : (
                          <strong style={{ color: '#1e293b' }}>{s.studentName}</strong>
                        )}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                            <select
                              value={editStudentYearVal}
                              onChange={(e) => {
                                const ny = e.target.value;
                                setEditStudentYearVal(ny);
                                setEditStudentSemVal(getDefaultSemForYear(ny));
                                if (ny === 'Graduated') setEditStudentStatusVal('graduated');
                                else setEditStudentStatusVal('active');
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.2rem' }}
                            >
                              <option value="First Year">1st Yr</option>
                              <option value="Second Year">2nd Yr</option>
                              <option value="Third Year">3rd Yr</option>
                              <option value="Fourth Year">4th Yr</option>
                              <option value="Graduated">Graduated</option>
                            </select>
                            <select
                              value={editStudentSemVal}
                              onChange={(e) => setEditStudentSemVal(e.target.value)}
                              style={{ fontSize: '0.78rem', padding: '0.2rem' }}
                            >
                              {(SEMESTERS_BY_YEAR[editStudentYearVal] || ALL_SEMS).map((sm) => (
                                <option key={sm} value={sm}>{sm}</option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                background: s.status === 'graduated' || s.year === 'Graduated' ? '#f1f5f9' : '#eef2ff',
                                color: s.status === 'graduated' || s.year === 'Graduated' ? '#475569' : '#4338ca',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.75rem',
                                fontWeight: 700
                              }}
                            >
                              {s.year} &middot; {s.sem || getDefaultSemForYear(s.year) || '—'}
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <select
                            value={editStudentBatchVal}
                            onChange={(e) => setEditStudentBatchVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.8rem', padding: '0.25rem 0.3rem' }}
                          >
                            <option value="">— No Batch —</option>
                            {Array.from(new Set([...batchOptions, editStudentBatchVal].filter(Boolean))).map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="muted small-text">{s.batch || '—'}</span>
                        )}
                      </td>
                      <td>
                        {(() => {
                          const stLower = (s.status || 'active').toLowerCase();
                          const isInactive = stLower === 'inactive';
                          const isGrad = stLower === 'graduated' || s.year === 'Graduated';
                          return (
                            <button
                              type="button"
                              onClick={() => handleToggleStatusScope(s)}
                              disabled={!onToggleStudentsStatus}
                              title={isInactive ? 'Click to make Active' : 'Click to make Inactive'}
                              style={{
                                border: 'none',
                                cursor: onToggleStudentsStatus ? 'pointer' : 'default',
                                padding: '0.18rem 0.55rem',
                                borderRadius: '999px',
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                background: isInactive ? '#fee2e2' : isGrad ? '#e2e8f0' : '#dcfce7',
                                color: isInactive ? '#b91c1c' : isGrad ? '#475569' : '#15803d'
                              }}
                            >
                              {isInactive ? 'Inactive' : isGrad ? 'Graduated' : 'Active'}
                            </button>
                          );
                        })()}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <input
                            type="text"
                            value={editStudentDeptVal}
                            onChange={(e) => setEditStudentDeptVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.84rem', padding: '0.25rem 0.4rem' }}
                          />
                        ) : (
                          <span
                            style={{
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              padding: '0.15rem 0.5rem',
                              borderRadius: '4px',
                              fontSize: '0.78rem',
                              fontWeight: 700
                            }}
                          >
                            {s.department}
                          </span>
                        )}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <input
                            type="email"
                            value={editStudentEmailVal}
                            onChange={(e) => setEditStudentEmailVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.84rem', padding: '0.25rem 0.4rem' }}
                          />
                        ) : (
                          <span className="muted small-text">{s.email || '—'}</span>
                        )}
                      </td>
                      <td>
                        {editingStudentId === s.id ? (
                          <input
                            type="text"
                            value={editStudentPhoneVal}
                            onChange={(e) => setEditStudentPhoneVal(e.target.value)}
                            style={{ width: '100%', fontSize: '0.84rem', padding: '0.25rem 0.4rem' }}
                          />
                        ) : (
                          <span className="muted small-text">{s.phone || '—'}</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
                          {editingStudentId === s.id ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => saveEditStudent(s)}
                                title="Save"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => setEditingStudentId(null)}
                                title="Cancel"
                              >
                                <X size={13} />
                              </button>
                            </>
                          ) : (
                            <>
                              {(s.status === 'graduated' || s.year === 'Graduated') && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: '#059669' }}
                                  onClick={() => handleRestoreStudent(s)}
                                  title="Restore to Active 4th Year"
                                >
                                  <RotateCcw size={12} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                onClick={() => startEditStudent(s)}
                              >
                                <Pencil size={12} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-ghost btn-sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                onClick={() => {
                                  if (window.confirm(`Delete student "${s.studentName}"?`)) {
                                    if (onDeleteStudent) {
                                      onDeleteStudent(s.id, s.studentName);
                                    }
                                  }
                                }}
                              >
                                <Trash2 size={12} />
                                <span>Delete</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Upgrade / Promotion Modal */}
          {promoteModal && (
            <div className="modal-backdrop">
              <div className="modal-card" style={{ maxWidth: '480px', width: '92%' }}>
                <div className="modal-head">
                  <div>
                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <ArrowUpCircle size={18} className="text-primary" />
                      <span>
                        {promoteModal.mode === 'semester'
                          ? 'Upgrade Students by 1 Semester'
                          : promoteModal.mode === 'year'
                          ? 'Upgrade Students by 1 Academic Year'
                          : 'Set Semester & Batch'}
                      </span>
                    </h3>
                    <p className="muted small-text" style={{ margin: '0.25rem 0 0' }}>
                      Scope:{' '}
                      <strong>
                        {selectedStudentIds.length > 0
                          ? `${selectedStudentIds.length} selected student(s)`
                          : `${selectedStudentCollege === 'ALL' ? 'All Colleges' : selectedStudentCollege} · ${selectedStudentYear === 'ALL' ? 'All Active Years' : selectedStudentYear}${selectedStudentSem !== 'All' ? ` · ${selectedStudentSem}` : ''} (${activeStudentsInScope.length} active)`}
                      </strong>
                    </p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPromoteModal(null)}>
                    <X size={16} />
                  </button>
                </div>

                <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {promoteModal.mode === 'semester' && (
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem', fontSize: '0.84rem', color: '#334155' }}>
                      <strong>How Semester Upgrade works:</strong>
                      <ul style={{ margin: '0.4rem 0 0 1.1rem', padding: 0, lineHeight: 1.6 }}>
                        <li>Sem 1 → Sem 2 (stays First Year)</li>
                        <li>Sem 2 → Sem 3 (upgrades First Year → Second Year)</li>
                        <li>Sem 3 → Sem 4 (stays Second Year)</li>
                        <li>Sem 4 → Sem 5 (upgrades Second Year → Third Year)</li>
                        <li>Sem 5 → Sem 6 (stays Third Year)</li>
                        <li>Sem 6 → Sem 7 (upgrades Third Year → Fourth Year)</li>
                        <li>Sem 7 → Sem 8 (stays Fourth Year)</li>
                        <li>Sem 8 → Graduated (archived, attendance preserved)</li>
                      </ul>
                    </div>
                  )}

                  {promoteModal.mode === 'year' && (
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem', fontSize: '0.84rem', color: '#334155' }}>
                      <strong>How Academic Year Upgrade works:</strong>
                      <ul style={{ margin: '0.4rem 0 0 1.1rem', padding: 0, lineHeight: 1.6 }}>
                        <li>Fourth Year → Graduated (archived, attendance preserved)</li>
                        <li>Third Year → Fourth Year (Sem 5/6 → Sem 7/8)</li>
                        <li>Second Year → Third Year (Sem 3/4 → Sem 5/6)</li>
                        <li>First Year → Second Year (Sem 1/2 → Sem 3/4)</li>
                      </ul>
                    </div>
                  )}

                  {promoteModal.mode === 'set_sem' && (
                    <>
                      <div className="field">
                        <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Target Semester (updates Year automatically)</label>
                        <select
                          value={promoteSemVal}
                          onChange={(e) => setPromoteSemVal(e.target.value)}
                          style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                        >
                          {ALL_SEMS.map((sm) => (
                            <option key={sm} value={sm}>
                              {sm} ({Number(sm.replace(/\D/g, '')) <= 2 ? 'First Year' : Number(sm.replace(/\D/g, '')) <= 4 ? 'Second Year' : Number(sm.replace(/\D/g, '')) <= 6 ? 'Third Year' : 'Fourth Year'})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Assign Batch (optional)</label>
                        <select
                          value={promoteBatchVal}
                          onChange={(e) => setPromoteBatchVal(e.target.value)}
                          style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                        >
                          <option value="">— Keep existing batch —</option>
                          {batchOptions.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div className="field">
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Promotion Notes (optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Even Semester 2026-27 promotion"
                      value={promoteNotes}
                      onChange={(e) => setPromoteNotes(e.target.value)}
                      style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setPromoteModal(null)} disabled={isPromoting}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleConfirmPromote}
                    disabled={isPromoting}
                  >
                    {isPromoting ? 'Upgrading...' : 'Confirm Upgrade'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
