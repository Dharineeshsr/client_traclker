import React, { useState, useMemo, useEffect } from 'react';
import { fetchCalendarEvents } from '../services/api';
import {
  GraduationCap,
  Globe,
  MapPin,
  Calendar,
  Clock,
  Building,
  Users,
  Search,
  BookOpen,
  UserCheck,
  Award,
  Layers,
  Radio,
  Sparkles,
  ChevronRight
} from 'lucide-react';

export function TrainingDashboard({ trainingDetails = [], allColleges = [], students = [], trainingPrograms = [], users = [] }) {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'offline' | 'online'
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [trainerFilter, setTrainerFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [calendarEvents, setCalendarEvents] = useState([]);

  useEffect(() => {
    let active = true;
    fetchCalendarEvents()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setCalendarEvents(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Compute sessions happening "Live Today"
  const todayISO = useMemo(() => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
  }, []);

  const liveTodaySessions = useMemo(() => {
    const isEventActiveToday = (ev) => {
      const startStr = (ev.eventDate || ev.date || ev.startDate || '').slice(0, 10);
      if (!startStr) return false;
      const repeatDays = Math.max(1, Number(ev.repeatDays) || 1);
      if (repeatDays === 1) {
        return startStr === todayISO;
      }
      const parts = startStr.split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return false;
      const cur = new Date(parts[0], parts[1] - 1, parts[2]);
      let counted = 0;
      let safety = 0;
      while (counted < repeatDays && safety < 365) {
        const dayOfWeek = cur.getDay();
        const isSat = dayOfWeek === 6;
        const isSun = dayOfWeek === 0;
        if ((!isSat || ev.includeSaturday) && (!isSun || ev.includeSunday)) {
          const y = cur.getFullYear();
          const m = String(cur.getMonth() + 1).padStart(2, '0');
          const d = String(cur.getDate()).padStart(2, '0');
          if (`${y}-${m}-${d}` === todayISO) return true;
          counted += 1;
        }
        cur.setDate(cur.getDate() + 1);
        safety += 1;
      }
      return false;
    };

    return (calendarEvents || [])
      .filter((ev) => (ev.category || '').trim().toLowerCase() === 'training' && isEventActiveToday(ev))
      .map((ev) => ({
        id: `cal-${ev.id}`,
        training: ev.courseName || ev.title || 'Training Event',
        collegeName: ev.collegeName || '',
        trainer: ev.trainerName || '',
        trainingType: 'calendar',
        startDate: (ev.eventDate || ev.date || ev.startDate || '').slice(0, 10)
      }));
  }, [calendarEvents, todayISO]);

  // Total Trainers count: derived from users registered with role='trainer'
  const totalTrainersCount = useMemo(() => {
    const trainerUsers = (users || []).filter((u) => (u.role || '').toLowerCase() === 'trainer');
    if (trainerUsers.length > 0) return trainerUsers.length;

    // Fallback: unique trainers assigned in trainingDetails
    const set = new Set();
    trainingDetails.forEach((t) => {
      if (t.trainer && t.trainer.trim()) set.add(t.trainer.trim());
    });
    return set.size;
  }, [users, trainingDetails]);

  // Training Courses count: distinct courses from created trainings (trainingDetails)
  const distinctCourses = useMemo(() => {
    const set = new Set();
    trainingDetails.forEach((t) => {
      if (t.training && t.training.trim()) {
        set.add(t.training.trim());
      }
    });
    return Array.from(set).sort();
  }, [trainingDetails]);

  const onlineList = useMemo(
    () => trainingDetails.filter((t) => (t.trainingType || 'online') === 'online'),
    [trainingDetails]
  );

  const offlineList = useMemo(
    () => trainingDetails.filter((t) => t.trainingType === 'offline'),
    [trainingDetails]
  );

  // Colleges with at least 1 active training
  const activeTrainingColleges = useMemo(() => {
    const set = new Set();
    trainingDetails.forEach((t) => {
      if (t.collegeName && t.collegeName.trim()) {
        set.add(t.collegeName.trim());
      }
    });
    return Array.from(set).sort();
  }, [trainingDetails]);

  // Overall system colleges (from allColleges prop if provided, combined with any found in training details)
  const masterColleges = useMemo(() => {
    const set = new Set(allColleges);
    trainingDetails.forEach((t) => {
      if (t.collegeName && t.collegeName.trim()) {
        set.add(t.collegeName.trim());
      }
    });
    return Array.from(set).sort();
  }, [allColleges, trainingDetails]);

  const distinctYears = useMemo(() => {
    const set = new Set();
    trainingDetails.forEach((t) => {
      if (t.year && t.year.trim()) {
        set.add(t.year.trim());
      }
    });
    return Array.from(set).sort();
  }, [trainingDetails]);

  const distinctTrainers = useMemo(() => {
    const set = new Set();
    trainingDetails.forEach((t) => {
      if (t.trainer && t.trainer.trim()) {
        set.add(t.trainer.trim());
      }
    });
    return Array.from(set).sort();
  }, [trainingDetails]);

  // Helper to parse attendance JSON, array, or day-wise object
  const parseAttendance = (att) => {
    if (!att) return [];
    if (Array.isArray(att)) return att;
    if (typeof att === 'object') {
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
        if (parsed && typeof parsed === 'object') {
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

  // Helper to extract day-wise attendance map: { "YYYY-MM-DD": [...ids], ... }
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

  // Helper to expand startDate and endDate into ['YYYY-MM-DD', ...]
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

  // Compute unique attended students from Directory (count 1 per student regardless of multiple sessions attended)
  const computeUniqueTrainedCount = (trainings) => {
    const uniqueStudentIds = new Set();
    const studentsById = new Map();
    students.forEach((s) => {
      if ((s.status || 'active').toLowerCase() === 'inactive') return;
      studentsById.set(s.id, s);
      studentsById.set(String(s.id), s);
    });

    let attendedRecordFound = false;

    trainings.forEach((t) => {
      const att = parseAttendance(t.attendance);
      if (att && att.length > 0) {
        attendedRecordFound = true;
        att.forEach((id) => {
          // If students directory is available, check that the student exists in directory
          if (students.length > 0) {
            if (studentsById.has(id)) {
              uniqueStudentIds.add(String(id));
            }
          } else {
            uniqueStudentIds.add(String(id));
          }
        });
      }
    });

    // If attendance is recorded, return the count of distinct students from directory
    if (attendedRecordFound || uniqueStudentIds.size > 0) {
      return uniqueStudentIds.size;
    }

    // Fallback: if no attendance records are populated yet, sum the strength values
    return trainings.reduce((sum, item) => sum + parseStrength(item.strength), 0);
  };

  // Compute total student strength reached
  const parseStrength = (str) => {
    if (!str) return 0;
    const clean = String(str).replace(/[^0-9]/g, '');
    return parseInt(clean, 10) || 0;
  };

  const totalStrength = useMemo(() => {
    return computeUniqueTrainedCount(trainingDetails);
  }, [trainingDetails, students]);

  const onlineStrength = useMemo(() => {
    return computeUniqueTrainedCount(onlineList);
  }, [onlineList, students]);

  const offlineStrength = useMemo(() => {
    return computeUniqueTrainedCount(offlineList);
  }, [offlineList, students]);

  // Helper to parse training days from duration or start/end dates
  const parseTrainingDays = (item) => {
    // If startDate and endDate are present, calculate inclusive days
    if (item.startDate && item.endDate) {
      const s = new Date(item.startDate);
      const e = new Date(item.endDate);
      if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
        const diffMs = e.getTime() - s.getTime();
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
        if (diffDays > 0) return diffDays;
      }
    }
    // Check if duration contains explicit day count (e.g. "4 Days", "5 days", "10")
    if (item.duration) {
      const match = String(item.duration).match(/(\d+)\s*(?:day|days)?/i);
      if (match) {
        const val = parseInt(match[1], 10);
        // If it's a 4-digit number like 2026, it's a year/date string (e.g. 2026-11-14)
        if (val > 0 && val < 1000) {
          return val;
        }
      }
    }
    // Default single session = 1 day
    return 1;
  };

  // Total training days across all sessions (offline + online)
  const totalTrainingDays = useMemo(() => {
    return trainingDetails.reduce((sum, item) => sum + parseTrainingDays(item), 0);
  }, [trainingDetails]);

  const onlineTrainingDays = useMemo(() => {
    return onlineList.reduce((sum, item) => sum + parseTrainingDays(item), 0);
  }, [onlineList]);

  const offlineTrainingDays = useMemo(() => {
    return offlineList.reduce((sum, item) => sum + parseTrainingDays(item), 0);
  }, [offlineList]);

  // Cumulative Total Attendee-Days (irrespective of individual, sum of daily attendance/strength across all sessions)
  const computeTotalAttendees = (trainings) => {
    return trainings.reduce((sum, item) => {
      const isOff = item.trainingType === 'offline';
      const dateRange = isOff ? getTrainingDateRange(item.startDate, item.endDate) : [];
      const dayMap = parseDayWiseAttendance(item.attendance, dateRange[0] || '');
      const dayCounts = Object.values(dayMap).reduce(
        (dSum, arr) => dSum + (Array.isArray(arr) ? arr.length : 0),
        0
      );
      if (dayCounts > 0) {
        return sum + dayCounts;
      }
      const att = parseAttendance(item.attendance);
      if (att && att.length > 0) {
        return sum + att.length;
      }
      return sum + parseStrength(item.strength);
    }, 0);
  };

  const totalAttendeesCount = useMemo(() => {
    return computeTotalAttendees(trainingDetails);
  }, [trainingDetails]);

  const onlineAttendeesCount = useMemo(() => {
    return computeTotalAttendees(onlineList);
  }, [onlineList]);

  const offlineAttendeesCount = useMemo(() => {
    return computeTotalAttendees(offlineList);
  }, [offlineList]);

  // Filter based on tab and inputs
  const displayedList = useMemo(() => {
    let base = trainingDetails;
    if (activeTab === 'online') base = onlineList;
    if (activeTab === 'offline') base = offlineList;

    return base.filter((item) => {
      if (collegeFilter !== 'all' && item.collegeName !== collegeFilter) return false;
      if (yearFilter !== 'all' && item.year !== yearFilter) return false;
      if (trainerFilter !== 'all' && item.trainer !== trainerFilter) return false;

      if (dateFilter) {
        const startStr = /^\d{4}-\d{2}-\d{2}/.test((item.startDate || '').trim())
          ? item.startDate.trim().slice(0, 10)
          : /^\d{4}-\d{2}-\d{2}/.test((item.duration || '').trim())
          ? item.duration.trim().slice(0, 10)
          : '';
        const endStr = /^\d{4}-\d{2}-\d{2}/.test((item.endDate || '').trim())
          ? item.endDate.trim().slice(0, 10)
          : startStr;
        if (!startStr || dateFilter < startStr || dateFilter > endStr) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchCol = (item.collegeName || '').toLowerCase().includes(q);
        const matchTrain = (item.training || '').toLowerCase().includes(q);
        const matchTrainer = (item.trainer || '').toLowerCase().includes(q);
        const matchYear = (item.year || '').toLowerCase().includes(q);
        const matchDuration = (item.duration || '').toLowerCase().includes(q);
        if (!matchCol && !matchTrain && !matchTrainer && !matchYear && !matchDuration) {
          return false;
        }
      }

      return true;
    });
  }, [trainingDetails, onlineList, offlineList, activeTab, collegeFilter, yearFilter, trainerFilter, dateFilter, search]);

  return (
    <div className="training-dashboard-container">
      {/* =========================================================================
          LIVE TODAY SESSIONS BANNER
      ========================================================================= */}
      <div
        style={{
          background: liveTodaySessions.length > 0
            ? 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #31104b 100%)'
            : 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          padding: '1.1rem 1.4rem',
          borderRadius: '12px',
          marginBottom: '1.25rem',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.8rem', marginBottom: liveTodaySessions.length > 0 ? '0.9rem' : '0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                background: liveTodaySessions.length > 0 ? '#ef4444' : '#475569',
                color: '#ffffff',
                fontSize: '0.75rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}
            >
              <Radio size={12} className={liveTodaySessions.length > 0 ? 'pulse-icon' : ''} />
              {liveTodaySessions.length > 0 ? 'LIVE TODAY' : 'NO SESSIONS TODAY'}
            </span>
            <span style={{ fontSize: '0.95rem', fontWeight: 600, color: '#e2e8f0' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
            </span>
          </div>
          <span style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
            <strong>{liveTodaySessions.length}</strong> {liveTodaySessions.length === 1 ? 'batch' : 'batches'} active today
          </span>
        </div>

        {liveTodaySessions.length === 0 ? (
          <div style={{ padding: '0.4rem 0', color: '#94a3b8', fontSize: '0.88rem' }}>
            No training sessions scheduled for today ({todayISO}). Check the table below for upcoming programs.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '0.75rem',
              marginTop: '0.4rem'
            }}
          >
            {liveTodaySessions.map((t) => (
              <div
                key={t.id}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '8px',
                  padding: '0.75rem 0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f8fafc' }}>
                    {t.training || 'Training Session'}
                  </span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.45rem',
                      borderRadius: '4px',
                      background: t.trainingType === 'offline' ? '#10b981' : '#3b82f6',
                      color: '#ffffff',
                      textTransform: 'uppercase'
                    }}
                  >
                    {t.trainingType || 'online'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.84rem' }}>
                  <Building size={13} style={{ color: '#93c5fd' }} />
                  <strong>{t.collegeName}</strong>
                  {t.year && <span>({t.year})</span>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#fbbf24', fontSize: '0.84rem', fontWeight: 600, marginTop: '2px' }}>
                  <Clock size={13} />
                  <span>{t.time || 'Timing: Full Day (9:30 AM - 4:30 PM)'}</span>
                </div>

                {t.trainer && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.8rem', marginTop: '1px' }}>
                    <UserCheck size={12} style={{ color: '#a78bfa' }} />
                    <span>Trainer: <strong>{t.trainer}</strong></span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top Summary / KPI Metric Grid: 3 cards per row */}
      <div className="kpi-grid-3x2" style={{ marginBottom: '1.25rem' }}>
        {/* Row 1, Card 1: Total Colleges (Active with Training vs Registered) */}
        <div className="kpi-glass-card kpi-card-blue">
          <div className="kpi-top">
            <span className="kpi-label">Total Colleges</span>
            <div className="kpi-icon-wrap" style={{ background: '#e0e7ff', color: '#4338ca' }}>
              <Building size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#312e81' }}>{activeTrainingColleges.length}</div>
          <div className="kpi-footer">
            <span>Covered (of <strong>{masterColleges.length}</strong> registered)</span>
          </div>
        </div>

        {/* Row 1, Card 2: Training Courses Count (Fetched from created trainings) */}
        <div className="kpi-glass-card kpi-card-purple">
          <div className="kpi-top">
            <span className="kpi-label">Training Courses</span>
            <div className="kpi-icon-wrap" style={{ background: '#ede9fe', color: '#7c3aed' }}>
              <BookOpen size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#5b21b6' }}>{distinctCourses.length}</div>
          <div className="kpi-footer">
            <span>Distinct courses from created trainings</span>
          </div>
        </div>

        {/* Row 1, Card 3: Total Trainers Count (Fetched from Users) */}
        <div className="kpi-glass-card kpi-card-purple">
          <div className="kpi-top">
            <span className="kpi-label">Total Trainers</span>
            <div className="kpi-icon-wrap" style={{ background: '#fce7f3', color: '#db2777' }}>
              <UserCheck size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#831843' }}>{totalTrainersCount}</div>
          <div className="kpi-footer">
            <span>Registered trainer user accounts</span>
          </div>
        </div>

        {/* Row 2, Card 1: Students Trained (Unique Student Count from Directory) */}
        <div className="kpi-glass-card kpi-card-amber">
          <div className="kpi-top">
            <span className="kpi-label">Unique Students Trained</span>
            <div className="kpi-icon-wrap" style={{ background: '#fef3c7', color: '#b45309' }}>
              <Users size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#92400e' }}>{totalStrength.toLocaleString()}</div>
          <div className="kpi-footer">
            <span>{offlineStrength.toLocaleString()} Offline · {onlineStrength.toLocaleString()} Online (Directory count)</span>
          </div>
        </div>

        {/* Row 2, Card 2: Total Attendees Count (Irrespective of individual, cumulative daily present) */}
        <div className="kpi-glass-card kpi-card-amber">
          <div className="kpi-top">
            <span className="kpi-label">Total Attendees Count</span>
            <div className="kpi-icon-wrap" style={{ background: '#ffedd5', color: '#c2410c' }}>
              <Layers size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#9a3412' }}>{totalAttendeesCount.toLocaleString()}</div>
          <div className="kpi-footer">
            <span>{offlineAttendeesCount.toLocaleString()} Offline · {onlineAttendeesCount.toLocaleString()} Online (Daily presents)</span>
          </div>
        </div>

        {/* Row 2, Card 3: Total Trainings Count (Offline + Online) */}
        <div className="kpi-glass-card kpi-card-green">
          <div className="kpi-top">
            <span className="kpi-label">Total Trainings</span>
            <div className="kpi-icon-wrap" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <GraduationCap size={20} />
            </div>
          </div>
          <div className="kpi-number" style={{ color: '#15803d' }}>{trainingDetails.length}</div>
          <div className="kpi-footer">
            <span><strong>{offlineList.length}</strong> Offline · <strong>{onlineList.length}</strong> Online</span>
          </div>
        </div>
      </div>

      {/* Main Content Card with Table & Filter Tools */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            paddingBottom: '1rem',
            borderBottom: '1px solid var(--border)'
          }}
        >
          {/* Row 1: Mode Pill Toggle Tabs */}
          <div>
            <div style={{ display: 'inline-flex', gap: '0.4rem', background: 'var(--surface-alt)', padding: '4px', borderRadius: '8px' }}>
              <button
                type="button"
                className={`training-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
                onClick={() => setActiveTab('all')}
                style={{ padding: '6px 14px', borderRadius: '6px', fontSize: '0.875rem' }}
              >
                All Programs ({trainingDetails.length})
              </button>
              <button
                type="button"
                className={`training-tab-btn ${activeTab === 'offline' ? 'active' : ''}`}
                onClick={() => setActiveTab('offline')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <MapPin size={15} />
                Offline ({offlineList.length})
              </button>
              <button
                type="button"
                className={`training-tab-btn ${activeTab === 'online' ? 'active' : ''}`}
                onClick={() => setActiveTab('online')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <Globe size={15} />
                Online ({onlineList.length})
              </button>
            </div>
          </div>

          {/* Row 2: Search Bar & Dropdown Filters in Horizontal Line Below */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '220px' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: '11px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted)',
                  pointerEvents: 'none'
                }}
              />
              <input
                type="text"
                placeholder="Search college, course, trainer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  paddingLeft: '34px',
                  paddingRight: '12px',
                  height: '38px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  fontSize: '0.875rem',
                  width: '100%',
                  background: 'var(--surface)'
                }}
              />
            </div>

            <select
              value={collegeFilter}
              onChange={(e) => setCollegeFilter(e.target.value)}
              style={{
                width: 'auto',
                flex: '0 1 auto',
                minWidth: '160px',
                height: '38px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                padding: '0 12px',
                fontSize: '0.875rem',
                background: 'var(--surface)'
              }}
            >
              <option value="all">All Colleges ({masterColleges.length})</option>
              {masterColleges.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              style={{
                width: 'auto',
                flex: '0 1 auto',
                minWidth: '130px',
                height: '38px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                padding: '0 12px',
                fontSize: '0.875rem',
                background: 'var(--surface)'
              }}
            >
              <option value="all">All Years</option>
              {distinctYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={trainerFilter}
              onChange={(e) => setTrainerFilter(e.target.value)}
              style={{
                width: 'auto',
                flex: '0 1 auto',
                minWidth: '150px',
                height: '38px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                padding: '0 12px',
                fontSize: '0.875rem',
                background: 'var(--surface)'
              }}
            >
              <option value="all">All Trainers ({distinctTrainers.length})</option>
              {distinctTrainers.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              title="Filter by session date"
              aria-label="Filter by date"
              style={{
                width: 'auto',
                flex: '0 1 auto',
                minWidth: '148px',
                height: '38px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '0.875rem',
                background: 'var(--surface)'
              }}
            />

            {(search || collegeFilter !== 'all' || yearFilter !== 'all' || trainerFilter !== 'all' || dateFilter) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSearch('');
                  setCollegeFilter('all');
                  setYearFilter('all');
                  setTrainerFilter('all');
                  setDateFilter('');
                }}
                style={{ fontSize: '0.825rem', height: '38px', padding: '0 14px' }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Training Records Table */}
        <div className="table-wrap mt-md">
          {displayedList.length === 0 ? (
            <div className="empty-state" style={{ padding: '3rem 1rem', textAlign: 'center' }}>
              <BookOpen size={36} style={{ color: 'var(--muted)', marginBottom: '0.5rem', opacity: 0.6 }} />
              <p style={{ fontWeight: 600 }}>No training records found</p>
              <p className="muted small-text">Try adjusting your filters or search terms.</p>
            </div>
          ) : (
            <table className="checklist-table">
              <thead>
                <tr>
                  <th style={{ width: '100px' }}>Type</th>
                  <th>College Name</th>
                  <th>Training Title</th>
                  <th>Duration / Schedule</th>
                  <th>Time</th>
                  <th style={{ width: '80px' }}>Year</th>
                  <th style={{ minWidth: '120px' }}>Strength</th>
                  <th>Trainer</th>
                </tr>
              </thead>
              <tbody>
                {displayedList.map((item) => {
                  const isOffline = item.trainingType === 'offline';
                  return (
                    <tr key={item.id}>
                      <td>
                        {isOffline ? (
                          <span
                            className="badge"
                            style={{
                              background: '#dcfce7',
                              color: '#15803d',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontWeight: 600
                            }}
                          >
                            <MapPin size={12} /> Offline
                          </span>
                        ) : (
                          <span
                            className="badge"
                            style={{
                              background: 'var(--primary-soft)',
                              color: 'var(--primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontWeight: 600
                            }}
                          >
                            <Globe size={12} /> Online
                          </span>
                        )}
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--text)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Building size={14} style={{ color: 'var(--muted)' }} />
                          {item.collegeName}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {item.training}
                      </td>
                      <td>
                        <div>{item.duration || '—'}</div>
                        {isOffline && (item.startDate || item.endDate) && (
                          <div className="muted small-text" style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                            <Calendar size={12} />
                            {item.startDate || '—'} to {item.endDate || '—'}
                          </div>
                        )}
                      </td>
                      <td>
                        {item.time ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={12} style={{ color: 'var(--muted)' }} />
                            <span>{item.time}</span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {item.year ? (
                          <>
                            <span className="badge badge-neutral">{item.year}</span>
                            {item.sem && (
                              <span className="badge badge-subtle" style={{ marginLeft: '4px', fontSize: '0.72rem' }}>
                                {item.sem}
                              </span>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {(() => {
                          if (isOffline) {
                            const dateRange = getTrainingDateRange(item.startDate, item.endDate);
                            const dayMap = parseDayWiseAttendance(item.attendance, dateRange[0] || '');
                            const dayMapKeys = Object.keys(dayMap)
                              .filter((k) => k !== 'default' && Array.isArray(dayMap[k]))
                              .sort();
                            const effectiveDates = dateRange.length > 0 ? dateRange : dayMapKeys;
                            const hasAnyDayAttendance = effectiveDates.some(
                              (d) => Array.isArray(dayMap[d]) && dayMap[d].length > 0
                            );

                            if (effectiveDates.length > 1 || (effectiveDates.length === 1 && hasAnyDayAttendance)) {
                              return (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                  {effectiveDates.map((d, dIdx) => {
                                    const dayCount = Array.isArray(dayMap[d]) ? dayMap[d].length : 0;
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
                                </div>
                              );
                            }
                          }
                          return <span style={{ fontWeight: 600 }}>{item.strength || '—'}</span>;
                        })()}
                      </td>
                      <td>
                        {item.trainer ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <UserCheck size={14} style={{ color: '#16a34a' }} />
                            <span>{item.trainer}</span>
                          </div>
                        ) : (
                          <span className="muted">—</span>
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
    </div>
  );
}
