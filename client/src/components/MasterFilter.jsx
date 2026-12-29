import React, { useState, useMemo, useEffect } from 'react';
import * as api from '../services/api';
import {
  Search,
  Building2,
  Users,
  GraduationCap,
  CalendarCheck,
  AlertTriangle,
  MapPin,
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  Clock,
  Briefcase,
  Layers,
  ChevronRight,
  Sparkles,
  Compass,
  FileSpreadsheet,
  Folder,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  Download,
  Eye,
  X,
  Paperclip
} from 'lucide-react';
import { STORAGE_KEY, INITIAL_TABLES } from './EasyNavigator';

export function MasterFilter({
  allColleges = [],
  users = [],
  reports = [],
  trainingDetails = [],
  collegeVisits = [],
  visitDriveItems = [],
  grievanceResolutions = [],
  navigatorTables = [],
  initialClient = '',
  showTrainingDetails = false
}) {
  const [selectedClient, setSelectedClient] = useState(initialClient || allColleges[0] || '');
  const norm = (s) => String(s || '').trim().toLowerCase();
  const [activeSection, setActiveSection] = useState('all'); // 'all' | 'acg' | 'trainings' | 'visits' | 'links'
  const [allCallHistory, setAllCallHistory] = useState([]);
  const [allRewards, setAllRewards] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/call-logs').then((r) => (r.ok ? r.json() : { logs: [] })).catch(() => ({ logs: [] })),
      fetch('/api/rewards').then((r) => (r.ok ? r.json() : { rewards: [] })).catch(() => ({ rewards: [] }))
    ]).then(([callData, rewardsData]) => {
      if (!active) return;
      const callList = Array.isArray(callData) ? callData : (callData?.logs || callData?.calls || callData?.data || []);
      setAllCallHistory(callList);
      setAllRewards(Array.isArray(rewardsData?.rewards) ? rewardsData.rewards : (Array.isArray(rewardsData) ? rewardsData : []));
    });
    return () => {
      active = false;
    };
  }, []);
  const [insightsFilterMode, setInsightsFilterMode] = useState('month');
  const [insightsFilterValue, setInsightsFilterValue] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [copiedId, setCopiedId] = useState('');
  const [fileUrlCache, setFileUrlCache] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Sync selectedClient when initialClient prop changes
  useEffect(() => {
    if (initialClient && allColleges.includes(initialClient)) {
      setSelectedClient(initialClient);
    }
  }, [initialClient, allColleges]);

  // Keep selectedClient valid if list loads or changes
  useEffect(() => {
    if ((!selectedClient || !allColleges.includes(selectedClient)) && allColleges.length > 0) {
      setSelectedClient(allColleges[0]);
    }
  }, [allColleges]);

  // Read navigator tables from prop, or fallback to EasyNavigator localStorage / INITIAL_TABLES
  const effectiveNavigatorTables = useMemo(() => {
    if (navigatorTables && navigatorTables.length > 0) return navigatorTables;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) { }
    return INITIAL_TABLES;
  }, [navigatorTables]);

  const handleCopy = (link, id) => {
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2500);
  };

  // Aggregate info for the chosen client
  const clientData = useMemo(() => {
    if (!selectedClient) return null;

    const norm = (s) => (s || '').trim().toLowerCase();
    const selNorm = norm(selectedClient);

    // 1. Assigned Co-ordinators
    const assignedFaculties = users.filter((u) => {
      if (u.role !== 'coordinator' && u.role !== 'faculty') return false;
      const cList = u.clients && u.clients.length > 0 ? u.clients : allColleges;
      return cList.some((c) => norm(c) === selNorm);
    });

    // 2. ACG Daily Checklist Submissions for this client
    const acgHistory = [];
    (reports || []).forEach((rep) => {
      const match = (rep.clients || []).find((c) => norm(c.name) === selNorm);
      if (match) {
        const faculty = users.find((u) => u.id === rep.facultyId);
        acgHistory.push({
          reportId: rep.id,
          date: rep.date,
          updatedAt: rep.updatedAt,
          facultyName: faculty ? faculty.name : (rep.facultyId === 'u-admin' ? 'System Admin' : rep.facultyId),
          facultyDept: faculty?.department || '',
          activityYears: match.activityYears || null,
          activityStatus: match.status || '',
          activityRemarks: match.remarks || '',
          calendarStatus: match.calendarStatus || '',
          calendarRemarks: match.calendarRemarks || '',
          grievanceStatus: match.grievanceStatus || (match.grievance ? 'yes' : 'no'),
          grievance: match.grievance || ''
        });
      }
    });
    acgHistory.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    // 3. Training Details (Online & Offline)
    const trainings = (trainingDetails || []).filter(
      (t) => norm(t.collegeName) === selNorm
    );
    trainings.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));

    const onlineTrainings = trainings.filter((t) => (t.trainingType || 'online') === 'online');
    const offlineTrainings = trainings.filter((t) => t.trainingType === 'offline');
    const totalStudentsTrained = trainings.reduce((sum, item) => {
      const n = parseInt(String(item.strength || '').replace(/[^0-9]/g, ''), 10) || 0;
      return sum + n;
    }, 0);

    // 4. College Visits (Our Faculty & Other Faculty)
    const visits = (collegeVisits || []).filter(
      (v) => norm(v.collegeName) === selNorm
    );
    visits.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));

    const ourFacultyVisits = visits.filter((v) => (v.visitType || 'our_faculty') === 'our_faculty');
    const otherFacultyVisits = visits.filter((v) => v.visitType === 'other_faculty');

    // 4B. College Visit Uploaded Documents (matching this college's folder or collegeName)
    const matchingFolderIds = new Set();
    const folderNameById = {};
    (visitDriveItems || []).forEach((it) => {
      if (it.itemType === 'folder') {
        folderNameById[it.id] = it.name;
        if (norm(it.name) === selNorm || norm(it.collegeName) === selNorm) {
          matchingFolderIds.add(it.id);
        }
      }
    });
    // Include any nested subfolders
    let addedSub = true;
    while (addedSub) {
      addedSub = false;
      (visitDriveItems || []).forEach((it) => {
        if (it.itemType === 'folder' && it.parentId && matchingFolderIds.has(it.parentId) && !matchingFolderIds.has(it.id)) {
          matchingFolderIds.add(it.id);
          addedSub = true;
        }
      });
    }

    const folderDocs = (visitDriveItems || [])
      .filter((it) => {
        if (it.itemType === 'folder') return false;
        return (it.parentId && matchingFolderIds.has(it.parentId)) || norm(it.collegeName) === selNorm;
      })
      .map((it) => ({
        ...it,
        folderLabel: it.parentId ? (folderNameById[it.parentId] || selectedClient) : selectedClient,
        source: 'folder'
      }));

    const visitRowDocs = visits
      .filter((v) => v.documentUrl || v.documentName)
      .map((v) => ({
        id: `visit-doc-${v.id}`,
        itemType: 'file',
        name: v.documentName || `${v.collegeName} Visit Attachment`,
        hint: v.training ? `Visit: ${v.training}` : 'Visit Attachment',
        fileSize: 'Attachment',
        fileUrl: v.documentUrl || '',
        mimeType: '',
        updatedAt: v.startDate || v.createdAt,
        folderLabel: `${v.collegeName} Visit`,
        source: 'visit'
      }));

    const collegeDocuments = [...folderDocs, ...visitRowDocs];

    // 5. Grievances & Resolutions
    const grievances = [];
    acgHistory.forEach((item) => {
      if (item.grievance && item.grievance.trim()) {
        const res = (grievanceResolutions || []).find(
          (r) => norm(r.clientName) === selNorm && r.reportDate === item.date
        );
        grievances.push({
          date: item.date,
          facultyName: item.facultyName,
          grievance: item.grievance,
          status: res?.status || 'not_solved',
          remarks: res?.remarks || '',
          updatedAt: res?.updatedAt || item.updatedAt || '',
          updatedBy: res?.updatedBy || ''
        });
      }
    });

    // 6. Easy Navigator Links / Sheets for this client
    const navigatorLinks = [];
    (effectiveNavigatorTables || []).forEach((tbl) => {
      (tbl.rows || []).forEach((r) => {
        if (norm(r.college) === selNorm) {
          navigatorLinks.push({
            tableTitle: tbl.title,
            link: r.link,
            id: `${tbl.id}-${r.id}`
          });
        }
      });
    });

    return {
      assignedFaculties,
      acgHistory,
      trainings,
      onlineTrainings,
      offlineTrainings,
      totalStudentsTrained,
      visits,
      ourFacultyVisits,
      otherFacultyVisits,
      collegeDocuments,
      grievances,
      navigatorLinks
    };
  }, [selectedClient, allColleges, users, reports, trainingDetails, collegeVisits, visitDriveItems, grievanceResolutions, effectiveNavigatorTables]);

  const resolveDocUrl = async (doc) => {
    if (doc.fileUrl) return doc.fileUrl;
    if (fileUrlCache[doc.id]) return fileUrlCache[doc.id];
    const res = await api.fetchVisitDriveItem(doc.id);
    const url = res?.item?.fileUrl || '';
    if (url) {
      setFileUrlCache((prev) => ({ ...prev, [doc.id]: url }));
    }
    return url;
  };

  const handleViewDoc = async (doc) => {
    if (doc.itemType === 'link' && doc.fileUrl) {
      window.open(doc.fileUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setPreviewDoc(doc);
    setPreviewUrl('');
    setPreviewLoading(true);
    try {
      const url = await resolveDocUrl(doc);
      setPreviewUrl(url);
    } catch (err) {
      alert('Failed to load document: ' + err.message);
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      const url = await resolveDocUrl(doc);
      if (!url) {
        alert('File is unavailable.');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Download failed: ' + err.message);
    }
  };

  const getDocVisual = (doc) => {
    const mime = (doc.mimeType || '').toLowerCase();
    const name = (doc.name || '').toLowerCase();
    if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) {
      return { Icon: ImageIcon, color: '#059669', bg: '#d1fae5' };
    }
    if (mime.includes('pdf') || name.endsWith('.pdf')) {
      return { Icon: FileText, color: '#dc2626', bg: '#fee2e2' };
    }
    if (mime.includes('sheet') || mime.includes('excel') || /\.(xlsx?|csv)$/.test(name)) {
      return { Icon: FileSpreadsheet, color: '#16a34a', bg: '#dcfce7' };
    }
    return { Icon: FileIcon, color: '#475569', bg: '#f1f5f9' };
  };

  return (
    <section className="master-filter-container">
      {/* Selector Bar */}
      <div className="card" style={{ marginBottom: '1.5rem', background: '#ffffff', borderRadius: '12px', boxShadow: '0 2px 10px rgba(89,69,237,0.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={22} style={{ color: 'var(--primary)' }} />
              Master Filter
            </h2>
            <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
              Select any client to view their complete consolidated records across the portal.
            </p>
          </div>

          {/* Active Client Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <label htmlFor="client-select-dropdown" style={{ fontWeight: 600, fontSize: '0.9rem', color: '#374151' }}>
              Active Client:
            </label>
            <select
              id="client-select-dropdown"
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              style={{
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: '1.5px solid var(--primary)',
                fontWeight: 600,
                fontSize: '0.95rem',
                background: 'var(--primary-soft)',
                color: 'var(--primary)',
                cursor: 'pointer'
              }}
            >
              {allColleges.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {!selectedClient ? (
        <div className="card empty-state" style={{ padding: '3rem', textAlign: 'center' }}>
          <Building2 size={40} style={{ color: '#9ca3af', marginBottom: '0.8rem' }} />
          <h3>No Client Selected</h3>
          <p className="muted">Please select or search for a client above to view their details.</p>
        </div>
      ) : !clientData ? (
        <div className="card empty-state">Loading client information...</div>
      ) : (
        <div className="stack-lg">
          {/* Client Header Overview Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(245, 243, 255, 0.95) 50%, rgba(237, 233, 254, 0.85) 100%)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1.5px solid rgba(196, 181, 253, 0.55)',
              borderRadius: '20px',
              padding: '1.6rem 2rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1.2rem',
              boxShadow: '0 10px 25px -5px rgba(109, 40, 217, 0.08), 0 4px 10px -2px rgba(15, 23, 42, 0.03)'
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  background: 'var(--primary-soft)',
                  color: 'var(--primary)',
                  border: '1px solid rgba(139, 92, 246, 0.25)',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '16px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  marginBottom: '0.5rem'
                }}
              >
                <Building2 size={13} />
                Client Profile
              </div>
              <h1 style={{ margin: 0, fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#1e1b4b' }}>
                {selectedClient}
              </h1>
              <p style={{ margin: '0.35rem 0 0', color: '#64748b', fontSize: '0.92rem' }}>
                Comprehensive profile report compiling ACG checklists, training sessions, visits, grievances &amp; cloud assets.
              </p>
              {(() => {
                let spoc = null;
                try {
                  const saved = localStorage.getItem('client_spocs_map');
                  if (saved) {
                    const map = JSON.parse(saved);
                    spoc = map[selectedClient] || Object.entries(map).find(([k]) => norm(k) === norm(selectedClient))?.[1] || null;
                  }
                } catch {
                  spoc = null;
                }
                if (!spoc || (!spoc.name && !spoc.designation && !spoc.email && !spoc.phone && !spoc.altPhone)) {
                  return null;
                }
                return (
                  <div
                    style={{
                      marginTop: '0.75rem',
                      display: 'inline-flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '0.65rem 1.1rem',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.85)',
                      border: '1px solid rgba(196, 181, 253, 0.55)',
                      fontSize: '0.84rem',
                      color: '#334155'
                    }}
                  >
                    <span style={{ fontWeight: 700, color: '#4338ca' }}>SPOC:</span>
                    {spoc.name && (
                      <span>
                        <strong>{spoc.name}</strong>
                        {spoc.designation ? ` (${spoc.designation})` : ''}
                      </span>
                    )}
                    {!spoc.name && spoc.designation && <span>{spoc.designation}</span>}
                    {spoc.email && <span>Mail: <strong>{spoc.email}</strong></span>}
                    {spoc.phone && <span>Phone: <strong>{spoc.phone}</strong></span>}
                    {spoc.altPhone && <span>Alt: <strong>{spoc.altPhone}</strong></span>}
                  </div>
                );
              })()}
            </div>

            {/* Quick Metrics Bar */}
            <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
              {showTrainingDetails && (
                <>
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.85)',
                      border: '1px solid rgba(196, 181, 253, 0.5)',
                      borderRadius: '14px',
                      padding: '0.75rem 1.15rem',
                      textAlign: 'center',
                      minWidth: '95px',
                      boxShadow: '0 2px 8px rgba(109, 40, 217, 0.05)'
                    }}
                  >
                    <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--primary)' }}>{clientData.trainings.length}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Trainings</div>
                  </div>
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.85)',
                      border: '1px solid rgba(196, 181, 253, 0.5)',
                      borderRadius: '14px',
                      padding: '0.75rem 1.15rem',
                      textAlign: 'center',
                      minWidth: '95px',
                      boxShadow: '0 2px 8px rgba(109, 40, 217, 0.05)'
                    }}
                  >
                    <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--primary)' }}>{clientData.totalStudentsTrained}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Students</div>
                  </div>
                </>
              )}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.85)',
                  border: '1px solid rgba(196, 181, 253, 0.5)',
                  borderRadius: '14px',
                  padding: '0.75rem 1.15rem',
                  textAlign: 'center',
                  minWidth: '95px',
                  boxShadow: '0 2px 8px rgba(109, 40, 217, 0.05)'
                }}
              >
                <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--primary)' }}>{clientData.visits.length}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Visits</div>
              </div>
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.85)',
                  border: '1px solid rgba(196, 181, 253, 0.5)',
                  borderRadius: '14px',
                  padding: '0.75rem 1.15rem',
                  textAlign: 'center',
                  minWidth: '95px',
                  boxShadow: '0 2px 8px rgba(109, 40, 217, 0.05)'
                }}
              >
                <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--primary)' }}>{clientData.acgHistory.length}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.03em' }}>Checklists</div>
              </div>
            </div>
          </div>

          {/* ORDER BASED ON SIDE MENU:
              1. ACG Dashboard (Summary KPI cards - already in banner)
              2. Training Dashboard (Training KPI Metrics)
              3. ACG Details (Daily Tracking History & Grievances)
              4. Training Details (Online & Offline Sessions)
              5. College Visits (Our Faculty & Other Faculty)
              6. Easy Navigator (Related Links for this client)
              7. Manage Clients (Client Information & Mapped Profiles)
              8. Manage Faculties (Assigned Faculties)
              9. Connected Google Sheet (Direct master sheet link)
          */}

          {/* 1 & 2: ACG & Training Consolidated Summary Badges (Top Banner Metrics already presented) */}

          {/* Merged Insights & Analysis Card for Selected College */}
          {(() => {
            const matchesInsightsFilter = (dateStr) => {
              if (!insightsFilterValue) return true;
              const raw = String(dateStr || '');
              return insightsFilterMode === 'month'
                ? raw.slice(0, 7) === insightsFilterValue
                : raw.slice(0, 10) === insightsFilterValue;
            };

            const filteredAcgHistory = clientData.acgHistory.filter((h) => matchesInsightsFilter(h.date));
            const acgTotal = filteredAcgHistory.length;
            const actCompleted = filteredAcgHistory.filter((h) => h.status === 'completed').length;
            const actOngoing = filteredAcgHistory.filter((h) => h.status === 'ongoing').length;
            const calCompleted = filteredAcgHistory.filter((h) => h.calendarStatus === 'completed').length;
            const calOngoing = filteredAcgHistory.filter((h) => h.calendarStatus === 'ongoing').length;
            const actPct = acgTotal ? Math.round((actCompleted / acgTotal) * 100) : 0;
            const actOngoingPct = acgTotal ? Math.round((actOngoing / acgTotal) * 100) : 0;
            const calPct = acgTotal ? Math.round((calCompleted / acgTotal) * 100) : 0;
            const calOngoingPct = acgTotal ? Math.round((calOngoing / acgTotal) * 100) : 0;

            const filteredOnlineTrainings = (clientData.onlineTrainings || []).filter((t) => matchesInsightsFilter(t.date || t.startDate || t.createdAt));
            const filteredOfflineTrainings = (clientData.offlineTrainings || []).filter((t) => matchesInsightsFilter(t.date || t.startDate || t.createdAt));
            const trOnline = filteredOnlineTrainings.length;
            const trOffline = filteredOfflineTrainings.length;
            const trTotal = trOnline + trOffline;

            const acgBars = [
              { label: 'Activity Completed', value: actCompleted, pct: actPct, color: 'linear-gradient(180deg, #10b981, #059669)' },
              { label: 'Activity Ongoing', value: actOngoing, pct: actOngoingPct, color: 'linear-gradient(180deg, #f59e0b, #d97706)' },
              { label: 'Calendar Completed', value: calCompleted, pct: calPct, color: 'linear-gradient(180deg, #3b82f6, #4f46e5)' },
              { label: 'Calendar Ongoing', value: calOngoing, pct: calOngoingPct, color: 'linear-gradient(180deg, #06b6d4, #0284c7)' }
            ];

            const inboundVisits = (clientData.ourFacultyVisits || []).filter((v) => matchesInsightsFilter(v.visitDate || v.date || v.createdAt)).length;
            const outboundVisits = (clientData.otherFacultyVisits || []).filter((v) => matchesInsightsFilter(v.visitDate || v.date || v.createdAt)).length;

            const maxTrMetric = Math.max(
              1,
              ...(showTrainingDetails ? [trOffline, trOnline] : []),
              inboundVisits,
              outboundVisits
            );
            const trBars = [
              ...(showTrainingDetails
                ? [
                    { label: 'Offline Training', value: trOffline, color: 'linear-gradient(180deg, #8b5cf6, #7c3aed)' },
                    { label: 'Online Training', value: trOnline, color: 'linear-gradient(180deg, #06b6d4, #0284c7)' }
                  ]
                : []),
              { label: 'Inbound Visit', value: inboundVisits, color: 'linear-gradient(180deg, #10b981, #059669)' },
              { label: 'Outbound Visit', value: outboundVisits, color: 'linear-gradient(180deg, #f97316, #ea580c)' }
            ];

            return (
              <div
                className="card"
                style={{
                  background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 55%, #f5f3ff 100%)',
                  borderRadius: '12px',
                  padding: '1rem 1.25rem',
                  border: '1px solid #e0e7ff',
                  marginBottom: '1.25rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.95rem', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#312e81' }}>
                    ACG &amp; {showTrainingDetails ? 'Training' : 'Visiting'} Insights
                  </h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        background: '#e0e7ff',
                        borderRadius: '7px',
                        padding: '2px'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (insightsFilterMode !== 'month') {
                            const now = new Date();
                            const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                            setInsightsFilterMode('month');
                            setInsightsFilterValue((prev) => (prev ? prev.slice(0, 7) : currentMonth));
                          }
                        }}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '5px',
                          border: 'none',
                          cursor: 'pointer',
                          background: insightsFilterMode === 'month' ? '#ffffff' : 'transparent',
                          color: insightsFilterMode === 'month' ? '#312e81' : '#4f46e5'
                        }}
                      >
                        Month
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (insightsFilterMode !== 'date') {
                            const now = new Date();
                            const currentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                            setInsightsFilterMode('date');
                            setInsightsFilterValue(currentDate);
                          }
                        }}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '5px',
                          border: 'none',
                          cursor: 'pointer',
                          background: insightsFilterMode === 'date' ? '#ffffff' : 'transparent',
                          color: insightsFilterMode === 'date' ? '#312e81' : '#4f46e5'
                        }}
                      >
                        Date
                      </button>
                    </div>
                    <input
                      type={insightsFilterMode}
                      value={insightsFilterValue}
                      onChange={(e) => setInsightsFilterValue(e.target.value)}
                      style={{ fontSize: '0.74rem', padding: '3px 7px', borderRadius: '6px', border: '1px solid #c7d2fe', background: '#fff' }}
                      title={`Filter insights by ${insightsFilterMode}`}
                    />
                    {insightsFilterValue && (
                      <button
                        type="button"
                        onClick={() => setInsightsFilterValue('')}
                        style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: '6px', border: '1px solid #c7d2fe', background: '#fff', cursor: 'pointer', fontWeight: 600 }}
                      >
                        All
                      </button>
                    )}
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#4f46e5', background: '#e0e7ff', padding: '2px 9px', borderRadius: '999px' }}>
                      {acgTotal} Logs
                    </span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#7c3aed', background: '#ede9fe', padding: '2px 9px', borderRadius: '999px' }}>
                      {showTrainingDetails ? `${trTotal} Sessions` : `${inboundVisits + outboundVisits} Visits`}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '1.25rem',
                    alignItems: 'end'
                  }}
                >
                  {/* ACG Bars */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '130px', paddingTop: '1rem', borderBottom: '2px solid #cbd5e1', gap: '0.75rem' }}>
                      {acgBars.map((b) => (
                        <div key={b.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.25rem' }}>
                            {b.pct}%
                          </span>
                          <div
                            title={`${b.label}: ${b.value}/${acgTotal} (${b.pct}%)`}
                            style={{
                              width: '34px',
                              height: `${Math.max(b.pct, 4)}%`,
                              background: b.color,
                              borderRadius: '6px 6px 0 0',
                              transition: 'height 0.35s ease'
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: '0.4rem', fontSize: '0.73rem', fontWeight: 700, color: '#475569' }}>
                      {acgBars.map((b) => (
                        <span key={b.label} style={{ flex: 1, textAlign: 'center' }}>{b.label}</span>
                      ))}
                    </div>
                  </div>

                  {/* Visiting / Training Bars */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '130px', paddingTop: '1rem', borderBottom: '2px solid #d8b4fe', gap: '0.5rem' }}>
                      {trBars.map((b) => {
                        const hPct = Math.round((b.value / maxTrMetric) * 100);
                        return (
                          <div key={b.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#3b0764', marginBottom: '0.25rem' }}>
                              {b.value}
                            </span>
                            <div
                              title={`${b.label}: ${b.value}`}
                              style={{
                                width: '30px',
                                height: `${Math.max(hPct, 4)}%`,
                                background: b.color,
                                borderRadius: '6px 6px 0 0',
                                transition: 'height 0.35s ease'
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: '0.4rem', fontSize: '0.73rem', fontWeight: 700, color: '#581c87' }}>
                      {trBars.map((b) => (
                        <span key={b.label} style={{ flex: 1, textAlign: 'center' }}>{b.label}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Side Menu 3: ACG Details (Daily ACG Tracking History & Reported Grievances) */}
          {(activeSection === 'all' || activeSection === 'acg') && (
            <>
              <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                      <CalendarCheck size={19} style={{ color: 'var(--primary)' }} />
                      ACG Details â€” Daily Tracking History ({clientData.acgHistory.length})
                    </h3>
                    <p className="muted small-text">Chronological history of 1st, 2nd, 3rd year activities, calendar &amp; status updates.</p>
                  </div>
                  <span className="count-pill">{clientData.acgHistory.length} Submissions</span>
                </div>

                {clientData.acgHistory.length === 0 ? (
                  <p className="muted small-text">No daily submissions recorded for this client yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table" style={{ fontSize: '0.86rem' }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Submitted By</th>
                          <th>1st Year Activity</th>
                          <th>2nd Year Activity</th>
                          <th>3rd Year Activity</th>
                          <th>4th Year Activity</th>
                          <th>Calendar</th>
                          <th>Grievance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientData.acgHistory.map((item, idx) => {
                          const y = item.activityYears || {};
                          const renderYear = (obj) => {
                            if (!obj || !obj.status) return <span className="muted">â€”</span>;
                            let badgeClass = 'badge-neutral';
                            let label = 'Not Initiated';
                            if (obj.status === 'completed') {
                              badgeClass = 'badge-success';
                              label = 'Completed';
                            } else if (obj.status === 'ongoing') {
                              badgeClass = 'badge-warning';
                              label = 'Ongoing';
                            } else if (obj.status === 'not_completed') {
                              badgeClass = 'badge-danger';
                              label = 'Not Completed';
                            }

                            return (
                              <div>
                                <span className={`badge ${badgeClass}`}>
                                  {label}
                                </span>
                                {obj.remarks && (
                                  <div className="muted small-text" style={{ marginTop: '0.2rem' }}>
                                    {obj.remarks}
                                  </div>
                                )}
                              </div>
                            );
                          };

                          return (
                            <tr key={idx}>
                              <td style={{ whiteSpace: 'nowrap' }}><strong>{item.date}</strong></td>
                              <td style={{ whiteSpace: 'nowrap' }}>{item.facultyName}</td>
                              <td style={{ minWidth: '120px' }}>{renderYear(y.y1)}</td>
                              <td style={{ minWidth: '120px' }}>{renderYear(y.y2)}</td>
                              <td style={{ minWidth: '120px' }}>{renderYear(y.y3)}</td>
                              <td style={{ minWidth: '120px' }}>{renderYear(y.y4)}</td>
                              <td style={{ minWidth: '125px' }}>
                                {item.calendarStatus ? (
                                  <div>
                                    <span className={`badge ${item.calendarStatus === 'completed'
                                        ? 'badge-success'
                                        : item.calendarStatus === 'ongoing'
                                          ? 'badge-warning'
                                          : item.calendarStatus === 'not_completed'
                                            ? 'badge-danger'
                                            : 'badge-neutral'
                                      }`}>
                                      {item.calendarStatus === 'completed'
                                        ? 'Completed'
                                        : item.calendarStatus === 'ongoing'
                                          ? 'Ongoing'
                                          : item.calendarStatus === 'not_completed'
                                            ? 'Not Completed'
                                            : 'Not Initiated'}
                                    </span>
                                    {item.calendarRemarks && (
                                      <div className="muted small-text" style={{ marginTop: '0.2rem' }}>
                                        {item.calendarRemarks}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="muted">â€”</span>
                                )}
                              </td>
                              <td>
                                {item.grievance ? (
                                  <div>
                                    <span className="badge badge-danger">Yes</span>
                                    <div className="muted small-text" style={{ marginTop: '0.2rem' }}>
                                      {item.grievance}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="badge badge-success">No</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* ACG Details Grievances */}
              <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                      <AlertTriangle size={19} style={{ color: '#eab308' }} />
                      ACG Grievances &amp; Resolutions ({clientData.grievances.length})
                    </h3>
                    <p className="muted small-text">Reported client grievances and their operational resolution status.</p>
                  </div>
                  <span className="count-pill">{clientData.grievances.length} Grievances</span>
                </div>

                {clientData.grievances.length === 0 ? (
                  <p className="muted small-text">No grievances recorded for this client.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table" style={{ fontSize: '0.88rem' }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Reported By</th>
                          <th>Grievance Issue</th>
                          <th>Resolution Status</th>
                          <th>Admin Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientData.grievances.map((g, idx) => (
                          <tr key={idx}>
                            <td style={{ whiteSpace: 'nowrap' }}><strong>{g.date}</strong></td>
                            <td style={{ whiteSpace: 'nowrap' }}>{g.facultyName}</td>
                            <td style={{ color: '#dc2626', fontWeight: 500, minWidth: '200px' }}>{g.grievance}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              {g.status === 'solved' ? (
                                <span className="badge badge-success">âœ“ Solved</span>
                              ) : g.status === 'skipped' ? (
                                <span className="badge badge-neutral">â€” Skipped</span>
                              ) : (
                                <span className="badge badge-danger">âœ— Not Solved</span>
                              )}
                            </td>
                            <td style={{ minWidth: '180px' }}>{g.remarks || 'â€”'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Side Menu 4: Training Details (Online & Offline) */}
          {showTrainingDetails && (activeSection === 'all' || activeSection === 'trainings') && (
            <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
              <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                    <GraduationCap size={19} style={{ color: 'var(--primary)' }} />
                    Training Details ({clientData.trainings.length})
                  </h3>
                  <p className="muted small-text">
                    Online ({clientData.onlineTrainings.length}) &amp; Offline ({clientData.offlineTrainings.length}) training sessions conducted for {selectedClient}.
                  </p>
                </div>
                <span className="badge badge-info">{clientData.totalStudentsTrained} Students Trained</span>
              </div>

              {clientData.trainings.length === 0 ? (
                <p className="muted small-text">No training programs recorded for this client yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table" style={{ fontSize: '0.88rem' }}>
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>Dates</th>
                        <th>Duration</th>
                        <th>Time</th>
                        <th>Year</th>
                        <th>Training / Topic</th>
                        <th>Strength</th>
                        <th>Trainer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clientData.trainings.map((t) => (
                        <tr key={t.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className={`badge ${t.trainingType === 'offline' ? 'badge-primary' : 'badge-info'}`}>
                              {t.trainingType === 'offline' ? 'Offline' : 'Online'}
                            </span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <strong>{t.startDate || (t.trainingType === 'online' ? t.duration : 'â€”')}</strong> {t.endDate && t.endDate !== t.startDate ? `to ${t.endDate}` : ''}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.duration || 'â€”'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.time || 'â€”'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.year || 'â€”'}</td>
                          <td style={{ fontWeight: 600, minWidth: '180px' }}>{t.training || 'â€”'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.strength || '0'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.trainer || 'â€”'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Side Menu 5: College Visits */}
          {(activeSection === 'all' || activeSection === 'visits') && (
            <>
              <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                      <MapPin size={19} style={{ color: 'var(--primary)' }} />
                      College Visits ({clientData.visits.length})
                    </h3>
                    <p className="muted small-text">
                      Inbound ({clientData.visits.filter((v) => (v.visitType || '').toLowerCase() === 'inbound').length}) &amp; Outbound ({clientData.visits.filter((v) => (v.visitType || '').toLowerCase() === 'outbound').length}) visits to {selectedClient}.
                    </p>
                  </div>
                  <span className="count-pill">{clientData.visits.length} Total Visits</span>
                </div>

                {clientData.visits.length === 0 ? (
                  <p className="muted small-text">No college visits recorded for this client yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table" style={{ fontSize: '0.88rem' }}>
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Dates</th>
                          <th>Duration</th>
                          <th>Purpose</th>
                          <th>Strength</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientData.visits.map((v) => (
                          <tr key={v.id}>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <span className={`badge ${v.visitType === 'other_faculty' ? 'badge-warning' : 'badge-success'}`}>
                                {v.visitType === 'other_faculty' ? 'Other Faculty' : 'Our Faculty'}
                              </span>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <strong>{v.startDate}</strong> {v.endDate && v.endDate !== v.startDate ? `to ${v.endDate}` : ''}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{v.duration || 'â€”'}</td>
                            <td style={{ fontWeight: 600, minWidth: '160px' }}>{v.training || 'â€”'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{v.strength || 'â€”'}</td>
                            <td style={{ minWidth: '200px' }}>{v.details || 'â€”'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Call History */}
              {(() => {
                const clientCalls = (allCallHistory || []).filter((c) => norm(c.clientName || c.collegeName) === norm(selectedClient));
                return (
                  <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                    <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                      <div>
                        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                          <MapPin size={19} style={{ color: 'var(--primary)' }} />
                          Call History ({clientCalls.length})
                        </h3>
                        <p className="muted small-text">
                          Logged client calls for {selectedClient}.
                        </p>
                      </div>
                      <span className="count-pill">{clientCalls.length} Calls</span>
                    </div>
                    {clientCalls.length === 0 ? (
                      <div className="empty-state">No call history recorded for {selectedClient}.</div>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table" style={{ fontSize: '0.88rem' }}>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>SPOC</th>
                              <th>Outcome / Status</th>
                              <th>Notes / Remarks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientCalls.map((c) => (
                              <tr key={c.id}>
                                <td style={{ whiteSpace: 'nowrap' }}>{(c.callDate || c.date || c.createdAt || '').slice(0, 10) || 'â€”'}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{c.contactPerson || c.spocName || '—'}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{c.outcome || c.status || 'Logged'}</td>
                                <td>{c.notes || c.remarks || 'â€”'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Rewards Dates */}
              {(() => {
                const clientRewards = (allRewards || []).filter((r) => norm(r.client_name || r.clientName) === norm(selectedClient));
                return (
                  <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                    <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                      <div>
                        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                          <CalendarCheck size={19} style={{ color: 'var(--primary)' }} />
                          Rewards Dates ({clientRewards.length})
                        </h3>
                        <p className="muted small-text">
                          IP1 &amp; IP2 redemption dates for {selectedClient}.
                        </p>
                      </div>
                      <span className="count-pill">{clientRewards.length} Years</span>
                    </div>
                    {clientRewards.length === 0 ? (
                      <div className="empty-state">No rewards dates configured for {selectedClient}.</div>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table" style={{ fontSize: '0.88rem' }}>
                          <thead>
                            <tr>
                              <th>Year</th>
                              <th>IP1 Date</th>
                              <th>IP2 Date</th>
                              <th>Remarks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientRewards.map((r, idx) => (
                              <tr key={`${r.client_name || r.clientName}-${r.year}-${idx}`}>
                                <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>Year {r.year}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>
                                  {(r.ip1_redemption_date || r.ip1Date || '').slice(0, 10) || '—'}
                                  {(r.ip1_redeemed ?? r.ip1Redeemed) ? ' (Redeemed)' : ''}
                                </td>
                                <td style={{ whiteSpace: 'nowrap' }}>
                                  {(r.ip2_redemption_date || r.ip2Date || '').slice(0, 10) || '—'}
                                  {(r.ip2_redeemed ?? r.ip2Redeemed) ? ' (Redeemed)' : ''}
                                </td>
                                <td>{r.remarks || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Side Menu 5B: College Visit Folder Documents */}
              <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                      <Folder size={19} style={{ color: 'var(--primary)' }} />
                      College Visit Documents â€” {selectedClient} Folder ({clientData.collegeDocuments.length})
                    </h3>
                    <p className="muted small-text">
                      Uploaded documents stored inside the <strong>{selectedClient}</strong> college folder and visit attachments.
                    </p>
                  </div>
                  <span className="count-pill">{clientData.collegeDocuments.length} Document(s)</span>
                </div>

                {clientData.collegeDocuments.length === 0 ? (
                  <div style={{ padding: '1.35rem', textAlign: 'center', background: '#f9fafb', borderRadius: '8px' }}>
                    <p className="muted small-text" style={{ margin: 0 }}>
                      No documents uploaded in the <strong>{selectedClient}</strong> folder yet.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {clientData.collegeDocuments.map((doc) => {
                      const { Icon, color, bg } = getDocVisual(doc);
                      return (
                        <div
                          key={doc.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            padding: '0.7rem 0.95rem',
                            borderRadius: '10px',
                            border: '1px solid #e5e7eb',
                            background: '#fafafa',
                            flexWrap: 'wrap'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flex: '1 1 240px', minWidth: 0 }}>
                            <span
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '8px',
                                background: bg,
                                color,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              <Icon size={17} />
                            </span>
                            <div style={{ overflow: 'hidden' }}>
                              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {doc.name}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#6b7280', display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '2px' }}>
                                <span style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                  <Paperclip size={11} />
                                  {doc.folderLabel}
                                </span>
                                {doc.hint && <span>&bull; {doc.hint}</span>}
                                {doc.fileSize && <span>&bull; {doc.fileSize}</span>}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => handleViewDoc(doc)}
                              style={{ border: '1px solid #e2e8f0', background: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <Eye size={13} />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => handleDownloadDoc(doc)}
                              style={{ border: '1px solid #e2e8f0', background: '#ffffff', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <Download size={13} />
                              <span>Download</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Side Menu 6: Easy Navigator (Links Related to this Particular Client) */}
          {(activeSection === 'all' || activeSection === 'links') && (
            <>
              <div className="card" style={{ background: '#ffffff', borderRadius: '12px' }}>
                <div className="card-head" style={{ marginBottom: '1rem', borderBottom: '1px solid #f3f4f6', paddingBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.15rem' }}>
                      <Compass size={19} style={{ color: 'var(--primary)' }} />
                      Easy Navigator Links ({clientData.navigatorLinks.length})
                    </h3>
                    <p className="muted small-text">
                      Planning sheets, calendars, reward portals &amp; student namelists configured specifically for {selectedClient}.
                    </p>
                  </div>
                  <span className="count-pill">{clientData.navigatorLinks.length} Active Links</span>
                </div>

                {clientData.navigatorLinks.length === 0 ? (
                  <div style={{ padding: '1.5rem', textAlign: 'center', background: '#f9fafb', borderRadius: '8px' }}>
                    <p className="muted small-text" style={{ margin: 0 }}>
                      No Easy Navigator links currently mapped for <strong>{selectedClient}</strong>.
                    </p>
                    <p className="muted small-text" style={{ margin: '0.3rem 0 0', fontSize: '0.8rem' }}>
                      Links added under the Easy Navigator panel with college name "{selectedClient}" will automatically appear here.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '0.85rem' }}>
                    {clientData.navigatorLinks.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          border: '1px solid #e5e7eb',
                          borderRadius: '10px',
                          padding: '0.9rem 1.1rem',
                          background: '#fafafa',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.8rem',
                          transition: 'border-color 0.15s, box-shadow 0.15s'
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1f2937' }}>
                            {item.tableTitle}
                          </div>
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              fontSize: '0.8rem',
                              color: 'var(--primary)',
                              textDecoration: 'none',
                              wordBreak: 'break-all',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              marginTop: '0.25rem'
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '240px' }}>
                              {item.link}
                            </span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleCopy(item.link, item.id)}
                          title="Copy link"
                          style={{ padding: '0.35rem 0.6rem' }}
                        >
                          {copiedId === item.id ? <Check size={14} style={{ color: '#10b981' }} /> : <Copy size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setPreviewDoc(null)}>
          <div className="modal-card" style={{ maxWidth: '820px', width: '94vw' }}>
            <div className="modal-head">
              <h3 style={{ margin: 0 }}>{previewDoc.name}</h3>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleDownloadDoc(previewDoc)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Download size={14} />
                  <span>Download</span>
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreviewDoc(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div style={{ marginTop: '0.9rem' }}>
              {previewLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
                  <Clock size={24} className="animate-spin" style={{ margin: '0 auto 0.4rem' }} />
                  <div>Loading document...</div>
                </div>
              ) : previewUrl && ((previewDoc.mimeType || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(previewDoc.name)) ? (
                <div style={{ textAlign: 'center', background: '#f8fafc', padding: '1rem', borderRadius: '8px' }}>
                  <img src={previewUrl} alt={previewDoc.name} style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain' }} />
                </div>
              ) : previewUrl && ((previewDoc.mimeType || '').includes('pdf') || previewDoc.name.toLowerCase().endsWith('.pdf') || previewUrl.startsWith('data:application/pdf')) ? (
                <iframe src={previewUrl} title={previewDoc.name} style={{ width: '100%', height: '65vh', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p className="muted">Preview is not available for this file type. Click Download to open it.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

