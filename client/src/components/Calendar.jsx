import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Trash2,
  Edit3,
  Clock,
  Flag,
  Repeat,
  CheckCircle2,
  AlertCircle,
  FileText,
  Users,
  MapPin,
  Award,
  RefreshCw
} from 'lucide-react';
import {
  fetchCalendarEvents,
  saveCalendarEvent,
  deleteCalendarEvent,
  clearAllCalendarEvents,
  fetchCalendarTodaySummary
} from '../services/api';

const PRIORITY_CONFIG = {
  low: { label: 'Low', color: '#0369a1', bg: '#e0f2fe', border: '#bae6fd' },
  high: { label: 'High', color: '#c2410c', bg: '#ffedd5', border: '#fed7aa' }
};

const CATEGORIES = ['General', 'Training'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function formatDateKey(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseYMD(ymd) {
  if (!ymd) return null;
  const parts = String(ymd).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDaysToDate(dateObj, days) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

const DAY_START_HOUR = 6;
const DAY_END_HOUR = 22;
const HOUR_HEIGHT = 56;

function timeToMinutes(hhmm) {
  if (!hhmm || !String(hhmm).includes(':')) return null;
  const [h, m] = String(hhmm).split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function formatTime12(hhmm) {
  const mins = timeToMinutes(hhmm);
  if (mins === null) return '';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function Calendar({
  currentUser,
  users = [],
  clients = [],
  trainingPrograms = [],
  canManage = false,
  showToast
}) {
  const trainerUsers = useMemo(() => {
    return (users || [])
      .filter((u) => String(u.role || '').toLowerCase() === 'trainer')
      .map((u) => u.name || u.username || u.email)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [users]);

  const collegeOptions = useMemo(() => {
    return (clients || [])
      .map((c) => (typeof c === 'string' ? c : c?.clientName || c?.client_name || c?.name || c?.collegeName || ''))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [clients]);

  const courseOptions = useMemo(() => {
    return (trainingPrograms || [])
      .map((p) => (typeof p === 'string' ? p : p?.name || p?.courseName || p?.title || p?.skill || ''))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [trainingPrograms]);

  const today = new Date();
  const [viewMode, setViewMode] = useState('month');
  const [listGroupBy, setListGroupBy] = useState('date');
  const [selectedDate, setSelectedDate] = useState(
    formatDateKey(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [trainerFilter, setTrainerFilter] = useState('all');

  // Today Summary state
  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const [summaryDate, setSummaryDate] = useState(todayKey);
  const [summaryData, setSummaryData] = useState(null);
  const [summaryCallHistory, setSummaryCallHistory] = useState([]);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');

  const loadTodaySummary = async (targetDate = summaryDate) => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const [data, callsRes] = await Promise.all([
        fetchCalendarTodaySummary(targetDate),
        fetch('/api/call-history').then((r) => (r.ok ? r.json() : [])).catch(() => [])
      ]);
      setSummaryData(data);
      const allCalls = Array.isArray(callsRes) ? callsRes : (callsRes?.calls || callsRes?.data || []);
      const dayCalls = allCalls.filter((c) => {
        const d = (c.callDate || c.date || c.createdAt || '').slice(0, 10);
        return d === targetDate;
      });
      setSummaryCallHistory(dayCalls);
    } catch (err) {
      setSummaryError(err.message || 'Failed to load summary');
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'summary') {
      loadTodaySummary(summaryDate);
    }
  }, [viewMode, summaryDate]);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    eventDate: formatDateKey(today.getFullYear(), today.getMonth(), today.getDate()),
    endDate: formatDateKey(today.getFullYear(), today.getMonth(), today.getDate()),
    startTime: '',
    endTime: '',
    includeSaturday: true,
    includeSunday: true,
    priority: 'low',
    category: 'General',
    trainerName: '',
    collegeName: '',
    courseName: ''
  });

  // View-only detail modal for non-managers or quick preview
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const list = await fetchCalendarEvents();
      setEvents(Array.isArray(list) ? list : []);
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to load calendar events', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handlePrev = () => {
    if (viewMode === 'day' || viewMode === 'week') {
      const d = parseYMD(selectedDate) || new Date(viewYear, viewMonth, 1);
      const prev = addDaysToDate(d, viewMode === 'week' ? -7 : -1);
      setSelectedDate(formatDateKey(prev.getFullYear(), prev.getMonth(), prev.getDate()));
      setViewYear(prev.getFullYear());
      setViewMonth(prev.getMonth());
      return;
    }
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'day' || viewMode === 'week') {
      const d = parseYMD(selectedDate) || new Date(viewYear, viewMonth, 1);
      const next = addDaysToDate(d, viewMode === 'week' ? 7 : 1);
      setSelectedDate(formatDateKey(next.getFullYear(), next.getMonth(), next.getDate()));
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
      return;
    }
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(formatDateKey(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  // Expand events into a map of { 'YYYY-MM-DD': [event, ...] }
  const eventsByDate = useMemo(() => {
    const map = {};
    const filtered = events.filter((ev) => {
      if (priorityFilter !== 'all' && ev.priority !== priorityFilter) return false;
      if (collegeFilter !== 'all' && (ev.collegeName || '') !== collegeFilter) return false;
      if (courseFilter !== 'all' && (ev.courseName || '') !== courseFilter) return false;
      if (trainerFilter !== 'all' && (ev.trainerName || '') !== trainerFilter) return false;
      return true;
    });

    for (const ev of filtered) {
      const start = parseYMD(ev.eventDate);
      if (!start) continue;
      const totalDays = Math.max(1, Number(ev.repeatDays) || 1);

      for (let offset = 0; offset < totalDays; offset++) {
        const d = addDaysToDate(start, offset);
        const dayOfWeek = d.getDay(); // 0 = Sun, 6 = Sat
        if (dayOfWeek === 6 && !ev.includeSaturday) continue;
        if (dayOfWeek === 0 && !ev.includeSunday) continue;

        const key = formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
        if (!map[key]) map[key] = [];
        map[key].push({
          ...ev,
          _dayIndex: offset + 1,
          _totalDays: totalDays
        });
      }
    }
    return map;
  }, [events, priorityFilter, collegeFilter, courseFilter, trainerFilter]);

  // Build calendar grid cells for current viewMonth & viewYear
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ type: 'empty', key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = formatDateKey(viewYear, viewMonth, day);
      cells.push({
        type: 'day',
        day,
        dateKey,
        key: dateKey,
        isToday:
          day === today.getDate() &&
          viewMonth === today.getMonth() &&
          viewYear === today.getFullYear()
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ type: 'empty', key: `empty-end-${cells.length}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const openCreateModal = (dateKey, startTime = '', endTime = '') => {
    if (!canManage) return;
    const defaultDate = dateKey || (viewMode === 'day' ? selectedDate : formatDateKey(viewYear, viewMonth, 1));
    setEditingEvent(null);
    setFormError('');
    setForm({
      title: '',
      description: '',
      eventDate: defaultDate,
      endDate: defaultDate,
      startTime,
      endTime,
      includeSaturday: true,
      includeSunday: true,
      priority: 'low',
      category: 'General',
      trainerName: '',
      collegeName: '',
      courseName: ''
    });
    setIsModalOpen(true);
  };

  const openEditModal = (ev) => {
    setSelectedEvent(null);
    if (!canManage) {
      setSelectedEvent(ev);
      return;
    }
    const startStr = ev.eventDate || formatDateKey(viewYear, viewMonth, 1);
    const startObj = parseYMD(startStr);
    const days = Math.max(1, Number(ev.repeatDays) || 1);
    const endObj = startObj ? addDaysToDate(startObj, days - 1) : null;
    const endStr = endObj
      ? formatDateKey(endObj.getFullYear(), endObj.getMonth(), endObj.getDate())
      : startStr;

    setEditingEvent(ev);
    setFormError('');
    setForm({
      title: ev.title || '',
      description: ev.description || '',
      eventDate: startStr,
      endDate: endStr,
      startTime: ev.startTime || '',
      endTime: ev.endTime || '',
      includeSaturday: ev.includeSaturday !== false,
      includeSunday: ev.includeSunday !== false,
      priority: ev.priority === 'high' ? 'high' : 'low',
      category: ev.category === 'Training' ? 'Training' : 'General',
      trainerName: ev.trainerName || '',
      collegeName: ev.collegeName || '',
      courseName: ev.courseName || ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError('Event title is required.');
      return;
    }
    if (!form.eventDate) {
      setFormError('Start date is required.');
      return;
    }
    const startObj = parseYMD(form.eventDate);
    const endObj = parseYMD(form.endDate || form.eventDate);
    if (startObj && endObj && endObj < startObj) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }
    if (form.startTime && form.endTime) {
      const sMin = timeToMinutes(form.startTime);
      const eMin = timeToMinutes(form.endTime);
      if (sMin !== null && eMin !== null && eMin <= sMin) {
        setFormError('End time must be after start time.');
        return;
      }
    }
    const diffDays = startObj && endObj
      ? Math.round((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : 1;
    const repeatDays = Math.max(1, Math.min(365, diffDays));

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        id: editingEvent?.id,
        title: form.title.trim(),
        description: form.description.trim(),
        eventDate: form.eventDate,
        startTime: form.startTime || '',
        endTime: form.endTime || '',
        repeatDays,
        includeSaturday: form.includeSaturday,
        includeSunday: form.includeSunday,
        priority: form.priority,
        category: form.category,
        trainerName: form.category === 'Training' ? form.trainerName : '',
        collegeName: form.category === 'Training' ? form.collegeName : '',
        courseName: form.category === 'Training' ? form.courseName : '',
        createdBy: currentUser?.name || currentUser?.username || '',
        createdByRole: currentUser?.role || ''
      };
      await saveCalendarEvent(payload);
      await loadEvents();
      setIsModalOpen(false);
      if (showToast) {
        showToast(editingEvent ? '✓ Calendar event updated!' : '✓ Calendar event logged!');
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';

  const handleDelete = async (id) => {
    if (!canManage || !id) return;
    if (!window.confirm('Delete this calendar event?')) return;
    try {
      await deleteCalendarEvent(id);
      await loadEvents();
      setIsModalOpen(false);
      setSelectedEvent(null);
      if (showToast) showToast('✓ Calendar event deleted.');
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to delete event', 'error');
    }
  };

  const handleClearAllTasks = async () => {
    if (!isAdmin) return;
    if (!window.confirm('Clear all calendar tasks/events? This action cannot be undone.')) return;
    try {
      await clearAllCalendarEvents();
      await loadEvents();
      setIsModalOpen(false);
      setSelectedEvent(null);
      if (showToast) showToast('✓ All calendar tasks cleared.');
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to clear all tasks', 'error');
    }
  };

  const handleClearDates = () => {
    if (!isAdmin) return;
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayKey);
    setSummaryDate(todayKey);
    if (showToast) showToast('✓ Calendar dates reset to today.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Bar */}
      <div className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: 'rgba(79, 70, 229, 0.1)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <CalendarIcon size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Monthly Calendar
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Daily events, schedules &amp; priority tasks
            </p>
          </div>
        </div>

        {/* Month Navigation & Actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          {isAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <button
                type="button"
                className="btn btn-danger"
                style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                onClick={handleClearAllTasks}
              >
                <Trash2 size={14} />
                <span>Clear all tasks</span>
              </button>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', background: 'var(--bg-secondary)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <button
              type="button"
              className={`btn ${viewMode === 'month' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
              onClick={() => setViewMode('month')}
            >
              Month
            </button>
            <button
              type="button"
              className={`btn ${viewMode === 'week' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
              onClick={() => setViewMode('week')}
            >
              Week
            </button>
            <button
              type="button"
              className={`btn ${viewMode === 'day' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
              onClick={() => setViewMode('day')}
            >
              Day
            </button>
            <button
              type="button"
              className={`btn ${viewMode === 'summary' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
              onClick={() => setViewMode('summary')}
            >
              Daily Summary
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'var(--bg-secondary)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }} onClick={handlePrev} title={viewMode === 'day' ? 'Previous Day' : viewMode === 'week' ? 'Previous Week' : 'Previous Month'}>
              <ChevronLeft size={16} />
            </button>
            <span style={{ minWidth: '150px', textAlign: 'center', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
              {viewMode === 'day'
                ? (() => {
                    const d = parseYMD(selectedDate) || today;
                    return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
                  })()
                : viewMode === 'week'
                ? (() => {
                    const d = parseYMD(selectedDate) || today;
                    const dow = d.getDay();
                    const mon = addDaysToDate(d, dow === 0 ? -6 : 1 - dow);
                    const sat = addDaysToDate(mon, 5);
                    return `${mon.getDate()} ${MONTHS[mon.getMonth()].slice(0, 3)} – ${sat.getDate()} ${MONTHS[sat.getMonth()].slice(0, 3)} ${sat.getFullYear()}`;
                  })()
                : `${MONTHS[viewMonth]} ${viewYear}`}
            </span>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }} onClick={handleNext} title={viewMode === 'day' ? 'Next Day' : viewMode === 'week' ? 'Next Week' : 'Next Month'}>
              <ChevronRight size={16} />
            </button>
          </div>

          <button type="button" className="btn btn-secondary" onClick={handleToday}>
            Today
          </button>

          <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: '0.5rem', overflowX: 'auto' }}>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontWeight: 600
              }}
            >
              <option value="all">All Priorities</option>
              <option value="high">High Only</option>
              <option value="low">Low Only</option>
            </select>

            <select
              value={collegeFilter}
              onChange={(e) => setCollegeFilter(e.target.value)}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontWeight: 600,
                maxWidth: '170px'
              }}
            >
              <option value="all">All Clients</option>
              {collegeOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontWeight: 600,
                maxWidth: '170px'
              }}
            >
              <option value="all">All Skills / Courses</option>
              {courseOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={trainerFilter}
              onChange={(e) => setTrainerFilter(e.target.value)}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontWeight: 600,
                maxWidth: '160px'
              }}
            >
              <option value="all">All Trainers</option>
              {trainerUsers.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            {(priorityFilter !== 'all' || collegeFilter !== 'all' || courseFilter !== 'all' || trainerFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setPriorityFilter('all');
                  setCollegeFilter('all');
                  setCourseFilter('all');
                  setTrainerFilter('all');
                }}
                style={{ padding: '0.45rem 0.75rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}
                title="Reset all calendar filters"
              >
                Clear Filters
              </button>
            )}
          </div>

          {canManage && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openCreateModal(formatDateKey(viewYear, viewMonth, today.getMonth() === viewMonth && today.getFullYear() === viewYear ? today.getDate() : 1))}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Plus size={16} />
              <span>Log Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="card" style={{ padding: '1rem', overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading calendar events...
          </div>
        ) : viewMode === 'month' ? (
          <div style={{ minWidth: '720px' }}>
            {/* Weekday Headers */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              borderBottom: '2px solid var(--border)',
              marginBottom: '0.25rem'
            }}>
              {WEEKDAYS.map((dayName, idx) => (
                <div
                  key={dayName}
                  style={{
                    padding: '0.6rem 0.5rem',
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: (idx === 0 || idx === 6) ? '#dc2626' : 'var(--text-secondary)'
                  }}
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Day Boxes */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              borderTop: '1px solid var(--border)',
              borderLeft: '1px solid var(--border)'
            }}>
              {calendarCells.map((cell) => {
                if (cell.type === 'empty') {
                  return (
                    <div
                      key={cell.key}
                      style={{
                        minHeight: '115px',
                        background: 'var(--bg-secondary)',
                        opacity: 0.45,
                        borderRight: '1px solid var(--border)',
                        borderBottom: '1px solid var(--border)'
                      }}
                    />
                  );
                }

                const dayEvents = eventsByDate[cell.dateKey] || [];
                return (
                  <div
                    key={cell.key}
                    onClick={() => canManage && openCreateModal(cell.dateKey)}
                    style={{
                      minHeight: '115px',
                      padding: '0.45rem',
                      background: cell.isToday ? 'rgba(79, 70, 229, 0.05)' : 'var(--bg-primary)',
                      borderRight: '1px solid var(--border)',
                      borderBottom: '1px solid var(--border)',
                      cursor: canManage ? 'pointer' : 'default',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.3rem',
                      transition: 'background 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{
                        fontSize: '0.85rem',
                        fontWeight: cell.isToday ? 800 : 600,
                        color: cell.isToday ? '#ffffff' : 'var(--text-primary)',
                        background: cell.isToday ? 'var(--primary)' : 'transparent',
                        width: cell.isToday ? '24px' : 'auto',
                        height: cell.isToday ? '24px' : 'auto',
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 && (
                        <span style={{
                          fontSize: '0.68rem',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                          background: 'var(--bg-muted, #f1f5f9)',
                          border: '1px solid var(--border, #e2e8f0)',
                          padding: '0.08rem 0.4rem',
                          borderRadius: '999px'
                        }}>
                          {dayEvents.length} {dayEvents.length === 1 ? 'task' : 'tasks'}
                        </span>
                      )}
                    </div>

                    {/* Events inside day box */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', overflowY: 'auto', maxHeight: '85px' }}>
                      {dayEvents.map((ev) => {
                        const p = PRIORITY_CONFIG[ev.priority] || PRIORITY_CONFIG.low;
                        return (
                          <button
                            key={`${ev.id}-${cell.dateKey}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (canManage) {
                                openEditModal(ev);
                              } else {
                                setSelectedEvent(ev);
                              }
                            }}
                            title={`${ev.title} (${p.label} Priority)`}
                            style={{
                              textAlign: 'left',
                              padding: '0.22rem 0.4rem',
                              borderRadius: '5px',
                              background: p.bg,
                              color: p.color,
                              border: `1px solid ${p.border}`,
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              lineHeight: 1.25,
                              flexShrink: 0,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: 'block',
                              width: '100%'
                            }}
                          >
                            {ev.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Day View (Table layout) */}
      {!loading && viewMode === 'day' && (() => {
        const dayEvents = [...(eventsByDate[selectedDate] || [])].sort((a, b) =>
          (a.startTime || '').localeCompare(b.startTime || '')
        );
        const dObj = parseYMD(selectedDate);
        const fullWeekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const formattedDate = dObj
          ? `${dObj.getDate()} ${MONTHS[dObj.getMonth()].slice(0, 3)} ${dObj.getFullYear()}`
          : selectedDate;
        const weekdayName = dObj ? fullWeekdays[dObj.getDay()] : '';

        return (
          <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '10px', background: '#ffffff' }}>
            <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>Date / Day</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>Time</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>College &amp; Batch</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>Programme / Topic</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>Trainer</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>Priority</th>
                </tr>
              </thead>
              <tbody>
                {dayEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                      No sessions scheduled for {formattedDate}.
                    </td>
                  </tr>
                ) : (
                  dayEvents.map((ev) => {
                    const pCfg = PRIORITY_CONFIG[ev.priority] || PRIORITY_CONFIG.low;
                    return (
                      <tr
                        key={`${ev.id}-${ev._dayIndex || 1}`}
                        onClick={() => openEditModal(ev)}
                        style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
                      >
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formattedDate}</div>
                          {weekdayName && <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{weekdayName}</div>}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                          {ev.startTime ? `${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}` : 'All Day'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{ev.collegeName || '—'}</div>
                          {(ev.batch || ev.category) && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              {ev.batch || ev.category}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{ev.courseName || ev.title}</div>
                          {ev.courseName && ev.title && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{ev.title}</div>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', verticalAlign: 'top' }}>
                          {ev.trainerName || '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', verticalAlign: 'top' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.22rem 0.65rem',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: pCfg.bg,
                            color: pCfg.color
                          }}>
                            {pCfg.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        );
      })()}

      {/* Weekly Timetable View (days as rows, time slots as columns) */}
      {!loading && viewMode === 'week' && (() => {
        const anchor = parseYMD(selectedDate) || today;
        const dow = anchor.getDay();
        const monday = addDaysToDate(anchor, dow === 0 ? -6 : 1 - dow);
        const days = Array.from({ length: 6 }, (_, i) => {
          const d = addDaysToDate(monday, i);
          return {
            dateObj: d,
            key: formatDateKey(d.getFullYear(), d.getMonth(), d.getDate()),
            label: WEEKDAYS[d.getDay()],
            dateStr: `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`
          };
        });
        const slots = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

        return (
          <div style={{ background: '#ffffff', border: '1px solid var(--border)', borderRadius: '12px', overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed' }}>
                <thead>
                  <tr>
                    <th style={{ position: 'sticky', left: 0, zIndex: 2, width: '140px', textAlign: 'left', padding: '0.75rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', borderRight: '1px solid var(--border)', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                      Day / Time
                    </th>
                    {slots.map((slot, idx) => {
                      const next = slots[idx + 1] || '17:00';
                      return (
                        <th key={slot} style={{ padding: '0.75rem 0.4rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', borderRight: '1px solid var(--border)', fontSize: '0.72rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                          {formatTime12(slot)}–{formatTime12(next)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => {
                    const dayEvs = eventsByDate[day.key] || [];
                    return (
                      <tr key={day.key}>
                        <td style={{ position: 'sticky', left: 0, zIndex: 1, background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', borderRight: '1px solid var(--border)', padding: '0.65rem 0.75rem', verticalAlign: 'top', fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                          <div>{day.label}</div>
                          <div style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--text-secondary)' }}>{day.dateStr}</div>
                        </td>
                        {slots.map((slot, idx) => {
                          const next = slots[idx + 1] || '17:00';
                          const matches = dayEvs.filter((ev) => {
                            const s = ev.startTime || '09:00';
                            const e = ev.endTime || '17:00';
                            return s < next && e > slot;
                          });
                          return (
                            <td key={slot} style={{ borderBottom: '1px solid var(--border)', borderRight: '1px solid var(--border)', padding: '0.4rem', verticalAlign: 'top', minHeight: '96px', height: '96px' }}>
                              {matches.length === 0 ? (
                                <div style={{ color: 'var(--text-muted, #cbd5e1)', textAlign: 'center', paddingTop: '1.5rem', fontSize: '0.75rem' }}>—</div>
                              ) : (
                                matches.map((ev) => {
                                  const pCfg = PRIORITY_CONFIG[ev.priority] || PRIORITY_CONFIG.low;
                                  return (
                                    <div
                                      key={`${ev.id}-${ev._dayIndex || 1}`}
                                      onClick={() => openEditModal(ev)}
                                      style={{
                                        background: pCfg.bg,
                                        borderLeft: `3px solid ${pCfg.color}`,
                                        borderRadius: '6px',
                                        padding: '0.35rem 0.45rem',
                                        marginBottom: '0.35rem',
                                        fontSize: '0.72rem',
                                        lineHeight: 1.35,
                                        cursor: 'pointer',
                                        overflowWrap: 'anywhere'
                                      }}
                                    >
                                      <div style={{ fontWeight: 700, color: pCfg.color }}>{ev.collegeName || ev.title}</div>
                                      {ev.courseName && <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{ev.courseName}</div>}
                                      <div style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                                        {ev.startTime ? `${formatTime12(ev.startTime)}${ev.endTime ? `–${formatTime12(ev.endTime)}` : ''}` : 'All Day'}
                                      </div>
                                      {ev.trainerName && <div style={{ color: 'var(--text-secondary)' }}>Trainer: {ev.trainerName}</div>}
                                      {ev.title && ev.collegeName && <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>{ev.title}</div>}
                                    </div>
                                  );
                                })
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

      {/* Today Summary View */}
      {!loading && viewMode === 'summary' && (() => {
        const dayCalendarWorks = eventsByDate[summaryDate] || [];
        const acgReports = summaryData?.acgReports || [];
        const grievanceResolutions = summaryData?.grievanceResolutions || [];
        const enteredClients = summaryData?.enteredClients || [];
        const collegeVisits = summaryData?.collegeVisits || [];
        const redemptions = summaryData?.redemptions || [];

        const statCards = [
          {
            label: 'ACG Details Logged',
            value: acgReports.length + grievanceResolutions.length,
            sub: `${acgReports.length} report(s) · ${grievanceResolutions.length} grievance(s)`,
            icon: FileText,
            color: '#2563eb',
            bg: '#eff6ff',
            border: '#bfdbfe'
          },
          {
            label: 'Entered Clients',
            value: enteredClients.length,
            sub: 'New clients added',
            icon: Users,
            color: '#059669',
            bg: '#ecfdf5',
            border: '#a7f3d0'
          },
          {
            label: 'Calendar Works',
            value: dayCalendarWorks.length,
            sub: 'Scheduled events',
            icon: CalendarIcon,
            color: '#7c3aed',
            bg: '#f5f3ff',
            border: '#ddd6fe'
          },
          {
            label: 'College Visits',
            value: collegeVisits.length,
            sub: 'Active visits',
            icon: MapPin,
            color: '#d97706',
            bg: '#fffbeb',
            border: '#fde68a'
          },
          {
            label: 'Redemptions',
            value: redemptions.length,
            sub: 'Reward redemptions',
            icon: Award,
            color: '#db2777',
            bg: '#fdf2f8',
            border: '#fbcfe8'
          }
        ];

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
            {/* Summary Controls */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.75rem 1rem', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Daily Activity Summary — {summaryDate}
                </h3>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Consolidated report of ACG logs, entered clients, calendar works, college visits, and redemptions.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="date"
                  value={summaryDate}
                  onChange={(e) => setSummaryDate(e.target.value || todayKey)}
                  style={{ padding: '0.38rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.38rem 0.7rem', fontSize: '0.82rem' }}
                  onClick={() => setSummaryDate(todayKey)}
                >
                  Today
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '0.38rem 0.7rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={() => loadTodaySummary(summaryDate)}
                  disabled={summaryLoading}
                >
                  <RefreshCw size={14} />
                  {summaryLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>
            </div>

            {summaryError && (
              <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.88rem' }}>
                {summaryError}
              </div>
            )}

            {/* Stat Cards removed */}

            {/* 1. ACG Details Logged */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <FileText size={16} color="#2563eb" /> ACG Details Logged ({acgReports.length} reports, {grievanceResolutions.length} grievance updates)
              </h4>
              {acgReports.length === 0 && grievanceResolutions.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>No ACG details logged for {summaryDate}.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {acgReports.length > 0 && (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', minWidth: '680px', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                            <th style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}>Client</th>
                            <th style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}>Faculty</th>
                            <th style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}>Activities (Y1–Y4)</th>
                            <th style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}>Calendar</th>
                            <th style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}>Grievance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {acgReports.map((row, idx) => (
                            <tr key={`${row.reportId}-${row.clientName}-${idx}`} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '0.5rem 0.65rem', fontWeight: 600 }}>{row.clientName}</td>
                              <td style={{ padding: '0.5rem 0.65rem' }}>{row.facultyName || row.facultyId}</td>
                              <td style={{ padding: '0.5rem 0.65rem' }}>
                                {[
                                  row.actY1Status && `Y1: ${row.actY1Status}`,
                                  row.actY2Status && `Y2: ${row.actY2Status}`,
                                  row.actY3Status && `Y3: ${row.actY3Status}`,
                                  row.actY4Status && `Y4: ${row.actY4Status}`
                                ].filter(Boolean).join(' | ') || '—'}
                              </td>
                              <td style={{ padding: '0.5rem 0.65rem' }}>
                                {row.calendarStatus || '—'}{row.calendarRemarks ? ` (${row.calendarRemarks})` : ''}
                              </td>
                              <td style={{ padding: '0.5rem 0.65rem' }}>
                                {row.grievanceStatus || '—'}{row.grievance ? ` (${row.grievance})` : ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {grievanceResolutions.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Grievance Resolutions:</div>
                      {grievanceResolutions.map((g) => (
                        <div key={g.id} style={{ padding: '0.5rem 0.75rem', borderRadius: '6px', background: 'var(--bg-secondary)', fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span><strong>{g.clientName}</strong> — Status: <strong>{g.status}</strong>{g.remarks ? ` · ${g.remarks}` : ''}</span>
                          <span style={{ color: 'var(--text-secondary)' }}>By {g.updatedBy || 'System'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Entered Clients moved below Redemptions */}

            {/* 3. Calendar Works removed */}

            {/* 4. College Visits (Inbound, Outbound, Call History) */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MapPin size={16} color="#d97706" /> College Visits &amp; Call History ({collegeVisits.length + summaryCallHistory.length})
              </h4>

              {(() => {
                const inboundVisits = collegeVisits.filter((v) => (v.visitType || '').toLowerCase() === 'inbound');
                const outboundVisits = collegeVisits.filter((v) => (v.visitType || '').toLowerCase() === 'outbound');
                const otherVisits = collegeVisits.filter((v) => {
                  const t = (v.visitType || '').toLowerCase();
                  return t !== 'inbound' && t !== 'outbound';
                });

                const renderVisitGroup = (title, items, emptyText) => (
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                      {title} ({items.length})
                    </div>
                    {items.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{emptyText}</p>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.6rem' }}>
                        {items.map((v) => (
                          <div key={v.id} style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{v.collegeName}</div>
                            <div style={{ color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                              {v.visitType || 'Visit'} · {v.startDate}{v.endDate && v.endDate !== v.startDate ? ` to ${v.endDate}` : ''}
                              {v.training ? ` · ${v.training}` : ''}
                            </div>
                            {v.details && <div style={{ marginTop: '0.25rem', color: 'var(--text-primary)' }}>{v.details}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );

                return (
                  <>
                    {renderVisitGroup('Inbound Visits', inboundVisits, `No inbound visits on ${summaryDate}.`)}
                    {renderVisitGroup('Outbound Visits', outboundVisits, `No outbound visits on ${summaryDate}.`)}
                    {otherVisits.length > 0 && renderVisitGroup('Other Visits', otherVisits, '')}
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                        Call History ({summaryCallHistory.length})
                      </div>
                      {summaryCallHistory.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No call history logged on {summaryDate}.</p>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.6rem' }}>
                          {summaryCallHistory.map((c) => (
                            <div key={c.id} style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
                              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{c.collegeName || 'Client Call'}</div>
                              <div style={{ color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                                {c.spocName ? `${c.spocName} · ` : ''}{c.outcome || c.status || 'Logged'}
                              </div>
                              {(c.notes || c.remarks) && (
                                <div style={{ marginTop: '0.25rem', color: 'var(--text-primary)' }}>{c.notes || c.remarks}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* 5. Redemptions */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Award size={16} color="#db2777" /> Redemptions ({redemptions.length})
              </h4>
              {redemptions.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>No redemptions recorded on {summaryDate}.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {redemptions.map((r, idx) => (
                    <div key={`${r.clientName}-${r.year}-${idx}`} style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: '#fdf2f8', border: '1px solid #fbcfe8', fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span>
                        <strong>{r.clientName}</strong> (Year {r.year})
                        {r.ip1Redeemed ? ' · IP1 Redeemed' : ''}
                        {r.ip2Redeemed ? ' · IP2 Redeemed' : ''}
                      </span>
                      <span style={{ color: '#9d174d' }}>{r.remarks || 'Redeemed'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Entered Clients */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Users size={16} color="#059669" /> Entered Clients ({enteredClients.length})
              </h4>
              {enteredClients.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>No new clients entered on {summaryDate}.</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {enteredClients.map((c) => (
                    <span key={c.id} style={{ padding: '0.35rem 0.75rem', borderRadius: '999px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.82rem', fontWeight: 600 }}>
                      {c.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Grouped Schedule Views (Date-wise, College-wise, Trainer-wise, Programme-wise) */}
      {!loading && viewMode === 'list' && (() => {
        const allRows = Object.entries(eventsByDate)
          .flatMap(([dateKey, list]) => list.map((ev) => ({ ...ev, _dateKey: dateKey })))
          .sort((a, b) => (a._dateKey + (a.startTime || '')).localeCompare(b._dateKey + (b.startTime || '')));

        const groupTabs = [
          { id: 'date', label: 'Date-wise' },
          { id: 'college', label: 'College-wise' },
          { id: 'trainer', label: 'Trainer-wise' },
          { id: 'program', label: 'Programme-wise' }
        ];

        const getGroupKey = (ev) => {
          if (listGroupBy === 'college') return ev.collegeName || 'Unassigned College';
          if (listGroupBy === 'trainer') return ev.trainerName || 'Unassigned Trainer';
          if (listGroupBy === 'program') return ev.courseName || 'General';
          return ev._dateKey;
        };

        const renderTable = (rows) => (
          <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--bg-card)' }}>
            <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Date / Day</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Time</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>College</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Programme / Title</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Trainer</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem 0.75rem', fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Priority</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((ev) => {
                  const dObj = parseYMD(ev._dateKey);
                  const pCfg = PRIORITY_CONFIG[ev.priority] || PRIORITY_CONFIG.low;
                  return (
                    <tr
                      key={`${ev.id}-${ev._dateKey}`}
                      onClick={() => openEditModal(ev)}
                      style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
                    >
                      <td style={{ padding: '0.65rem 0.75rem', fontSize: '0.82rem' }}>
                        <div style={{ fontWeight: 700 }}>{ev._dateKey}</div>
                        {dObj && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{WEEKDAYS[dObj.getDay()]}</div>}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontSize: '0.82rem', fontWeight: 600 }}>
                        {ev.startTime ? `${formatTime12(ev.startTime)}${ev.endTime ? `–${formatTime12(ev.endTime)}` : ''}` : 'All Day'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontSize: '0.82rem', fontWeight: 600 }}>{ev.collegeName || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem', fontSize: '0.82rem' }}>
                        <div style={{ fontWeight: 700 }}>{ev.courseName || ev.title}</div>
                        {ev.courseName && ev.title && <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{ev.title}</div>}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontSize: '0.82rem' }}>{ev.trainerName || '—'}</td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span style={{ display: 'inline-block', padding: '0.2rem 0.55rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: pCfg.bg, color: pCfg.color }}>
                          {pCfg.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

        const groups = listGroupBy === 'date' ? null : [...new Set(allRows.map(getGroupKey))].sort();

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              {groupTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn ${listGroupBy === t.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
                  onClick={() => setListGroupBy(t.id)}
                >
                  {t.label}
                </button>
              ))}
              <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {allRows.length} session(s)
              </span>
            </div>

            {allRows.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px' }}>
                No sessions match the selected filters.
              </div>
            ) : listGroupBy === 'date' ? (
              renderTable(allRows)
            ) : (
              groups.map((g) => {
                const gRows = allRows.filter((ev) => getGroupKey(ev) === g);
                return (
                  <div key={g} style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.85rem', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderBottom: 0, borderRadius: '8px 8px 0 0', fontWeight: 700, fontSize: '0.88rem' }}>
                      <span>{g}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{gRows.length} session(s)</span>
                    </div>
                    {renderTable(gRows)}
                  </div>
                );
              })
            )}
          </div>
        );
      })()}

      {/* Create / Edit Event Modal (Admin / Coordinator) */}
      {isModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '520px', padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
                {editingEvent ? 'Edit Calendar Event' : 'Log Calendar Event'}
              </h3>
              <button type="button" className="btn btn-secondary" style={{ padding: '0.3rem' }} onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                background: '#fee2e2',
                color: '#b91c1c',
                fontSize: '0.85rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  Event Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Campus Placement Drive, Faculty Training..."
                  required
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={form.eventDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        eventDate: nextStart,
                        endDate: prev.endDate && prev.endDate < nextStart ? nextStart : prev.endDate
                      }));
                    }}
                    required
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    End Date *
                  </label>
                  <input
                    type="date"
                    min={form.eventDate}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    required
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    Start Time (optional)
                  </label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    End Time (optional)
                  </label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  />
                </div>
              </div>

              {/* Weekend display options */}
              <div style={{
                padding: '0.75rem',
                borderRadius: '8px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1.25rem',
                alignItems: 'center'
              }}>
                <span style={{ fontSize: '0.83rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Weekend Display:
                </span>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.includeSaturday}
                    onChange={(e) => setForm({ ...form, includeSaturday: e.target.checked })}
                  />
                  <span>Show on Saturday</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.includeSunday}
                    onChange={(e) => setForm({ ...form, includeSunday: e.target.checked })}
                  />
                  <span>Show on Sunday</span>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    Task Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  >
                    <option value="low">Low</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setForm({
                        ...form,
                        category: nextCat,
                        trainerName: nextCat === 'Training' ? form.trainerName : '',
                        collegeName: nextCat === 'Training' ? form.collegeName : '',
                        courseName: nextCat === 'Training' ? form.courseName : ''
                      });
                    }}
                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              {form.category === 'Training' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                      Client Name
                    </label>
                    <select
                      value={form.collegeName}
                      onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                      style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                    >
                      <option value="">-- Select Client --</option>
                      {collegeOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                        Course / Skill Name
                      </label>
                      <select
                        value={form.courseName}
                        onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                        style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                      >
                        <option value="">-- Select Course / Skill --</option>
                        {courseOptions.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                        Trainer Name
                      </label>
                      <select
                        value={form.trainerName}
                        onChange={(e) => setForm({ ...form, trainerName: e.target.value })}
                        style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}
                      >
                        <option value="">-- Select Trainer --</option>
                        {trainerUsers.map((name) => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional details, location, or instructions..."
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border)', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                {editingEvent ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDelete(editingEvent.id)}
                    style={{ background: '#fee2e2', color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                ) : <div />}

                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : (editingEvent ? 'Update Event' : 'Save Event')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Read-only Event Detail Modal */}
      {selectedEvent && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '440px', padding: '1.5rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>{selectedEvent.title}</h3>
              <button type="button" className="btn btn-secondary" style={{ padding: '0.3rem' }} onClick={() => setSelectedEvent(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              <div><strong>Start Date:</strong> {selectedEvent.eventDate}</div>
              <div>
                <strong>End Date:</strong>{' '}
                {(() => {
                  const s = parseYMD(selectedEvent.eventDate);
                  if (!s) return selectedEvent.eventDate;
                  const e = addDaysToDate(s, Math.max(1, Number(selectedEvent.repeatDays) || 1) - 1);
                  return formatDateKey(e.getFullYear(), e.getMonth(), e.getDate());
                })()}
              </div>
              <div><strong>Priority:</strong> {(PRIORITY_CONFIG[selectedEvent.priority] || PRIORITY_CONFIG.low).label}</div>
              <div><strong>Category:</strong> {selectedEvent.category || 'General'}</div>
              {selectedEvent.category === 'Training' && selectedEvent.collegeName && (
                <div><strong>Client:</strong> {selectedEvent.collegeName}</div>
              )}
              {selectedEvent.category === 'Training' && selectedEvent.courseName && (
                <div><strong>Course / Skill:</strong> {selectedEvent.courseName}</div>
              )}
              {selectedEvent.category === 'Training' && selectedEvent.trainerName && (
                <div><strong>Trainer:</strong> {selectedEvent.trainerName}</div>
              )}
              <div><strong>Weekends:</strong> Sat: {selectedEvent.includeSaturday ? 'Yes' : 'No'}, Sun: {selectedEvent.includeSunday ? 'Yes' : 'No'}</div>
              {selectedEvent.description && (
                <div style={{ marginTop: '0.4rem', padding: '0.65rem', background: 'var(--bg-secondary)', borderRadius: '8px', color: 'var(--text-primary)' }}>
                  {selectedEvent.description}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
