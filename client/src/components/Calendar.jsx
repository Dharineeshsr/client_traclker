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
  AlertCircle
} from 'lucide-react';
import {
  fetchCalendarEvents,
  saveCalendarEvent,
  deleteCalendarEvent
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
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [trainerFilter, setTrainerFilter] = useState('all');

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

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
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

  const openCreateModal = (dateKey) => {
    if (!canManage) return;
    const defaultDate = dateKey || formatDateKey(viewYear, viewMonth, 1);
    setEditingEvent(null);
    setFormError('');
    setForm({
      title: '',
      description: '',
      eventDate: defaultDate,
      endDate: defaultDate,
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'var(--bg-secondary)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }} onClick={handlePrevMonth} title="Previous Month">
              <ChevronLeft size={16} />
            </button>
            <span style={{ minWidth: '140px', textAlign: 'center', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem' }} onClick={handleNextMonth} title="Next Month">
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
        ) : (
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
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {dayEvents.length}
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
        )}
      </div>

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
