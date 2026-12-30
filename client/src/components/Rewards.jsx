import React, { useEffect, useMemo, useState } from 'react';
import { authFetch } from '../services/api';
import {
  Award,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Search,
  Trash2,
  X
} from 'lucide-react';

const YEARS = [1, 2, 3, 4];

const formatDateValue = (val) => {
  if (!val) return '';
  return String(val).slice(0, 10);
};

const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getDateStatus = (dateStr, redeemed) => {
  if (redeemed) {
    return {
      key: 'redeemed',
      label: 'Redeemed',
      bg: '#dcfce7',
      color: '#15803d',
      border: '#86efac'
    };
  }
  if (!dateStr) return null;
  const [ty, tm, td] = getTodayStr().split('-').map(Number);
  const [dy, dm, dd] = dateStr.split('-').map(Number);
  if (!dy || !dm || !dd) return null;
  const today = new Date(ty, tm - 1, td);
  const target = new Date(dy, dm - 1, dd);
  const diffDays = Math.round((target - today) / 86400000);
  if (diffDays < 0) {
    return {
      key: 'overdue',
      label: 'Overdue',
      bg: '#fee2e2',
      color: '#b91c1c',
      border: '#fca5a5'
    };
  }
  if (diffDays >= 0) {
    return {
      key: 'upcoming',
      label: 'Upcoming',
      bg: '#dbeafe',
      color: '#1d4ed8',
      border: '#93c5fd'
    };
  }
  return null;
};

const getCalendarEventId = (clientName, year, type) => {
  const safeClient = clientName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 40);
  return `reward-${safeClient}-y${year}-${type.toLowerCase()}`;
};

export default function Rewards({ colleges = [], API_URL = '' }) {
  const [rewardsMap, setRewardsMap] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'scheduled' | 'pending'
  const [collapsedClients, setCollapsedClients] = useState({});
  const [singleIpMap, setSingleIpMap] = useState(() => {
    try {
      const saved = localStorage.getItem('rewards_single_ip_mode');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleSingleIp = (clientName, yr) => {
    const key = `${clientName}__${yr}`;
    const isCurrentlySingle = Boolean(singleIpMap[key]);
    const message = isCurrentlySingle
      ? `Switch ${clientName} (Year ${yr}) to separate IP1 & IP2 dates?`
      : `Switch ${clientName} (Year ${yr}) to a single IP date?`;
    if (!window.confirm(message)) return;

    setSingleIpMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('rewards_single_ip_mode', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [savingKey, setSavingKey] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [calendarKey, setCalendarKey] = useState('');
  const [calendarEventIds, setCalendarEventIds] = useState({});
  const [syncingAll, setSyncingAll] = useState(false);
  const [clearingDates, setClearingDates] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const fetchRewards = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const [rewardsRes, calRes] = await Promise.all([
          authFetch(`${API_URL}/api/rewards`),
          authFetch(`${API_URL}/api/calendar-events`).catch(() => null)
        ]);
        if (!rewardsRes.ok) throw new Error('Failed to load rewards');
        const data = await rewardsRes.json();
        if (!active) return;

        const map = {};
        const rMap = {};
        (data.rewards || []).forEach((row) => {
          const key = `${row.client_name}__${row.year}`;
          map[key] = {
            ip1_redemption_date: formatDateValue(row.ip1_redemption_date),
            ip2_redemption_date: formatDateValue(row.ip2_redemption_date),
            ip1_redeemed: Boolean(row.ip1_redeemed),
            ip2_redeemed: Boolean(row.ip2_redeemed)
          };
          if (row.remarks !== null && row.remarks !== undefined && row.remarks !== '') {
            rMap[row.client_name] = row.remarks;
          }
        });
        setRewardsMap(map);
        setRemarksMap(rMap);

        if (calRes && calRes.ok) {
          const calData = await calRes.json().catch(() => ({}));
          const ids = {};
          (calData.events || []).forEach((ev) => {
            if (ev && ev.id) ids[ev.id] = true;
          });
          setCalendarEventIds(ids);
        }
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Failed to load rewards');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRewards();
    return () => {
      active = false;
    };
  }, [API_URL]);

  const sortedColleges = useMemo(() => {
    const list = Array.isArray(colleges) ? [...colleges] : [];
    list.sort((a, b) => a.localeCompare(b));
    return list;
  }, [colleges]);

  const getClientDateCount = (clientName) => {
    let count = 0;
    YEARS.forEach((yr) => {
      const entry = rewardsMap[`${clientName}__${yr}`];
      if (entry?.ip1_redemption_date) count += 1;
      if (entry?.ip2_redemption_date) count += 1;
    });
    return count;
  };

  const stats = useMemo(() => {
    let totalDates = 0;
    let syncedCount = 0;
    sortedColleges.forEach((clientName) => {
      YEARS.forEach((yr) => {
        const entry = rewardsMap[`${clientName}__${yr}`];
        if (entry?.ip1_redemption_date) {
          totalDates += 1;
          if (calendarEventIds[getCalendarEventId(clientName, yr, 'IP1')]) {
            syncedCount += 1;
          }
        }
        if (entry?.ip2_redemption_date) {
          totalDates += 1;
          if (calendarEventIds[getCalendarEventId(clientName, yr, 'IP2')]) {
            syncedCount += 1;
          }
        }
      });
    });
    return {
      totalClients: sortedColleges.length,
      totalDates,
      syncedCount,
      unsyncedCount: totalDates - syncedCount
    };
  }, [sortedColleges, rewardsMap, calendarEventIds]);

  const hasUnsyncedDates = (clientName) => {
    return YEARS.some((yr) => {
      const entry = rewardsMap[`${clientName}__${yr}`];
      if (entry?.ip1_redemption_date && !calendarEventIds[getCalendarEventId(clientName, yr, 'IP1')]) {
        return true;
      }
      if (entry?.ip2_redemption_date && !calendarEventIds[getCalendarEventId(clientName, yr, 'IP2')]) {
        return true;
      }
      return false;
    });
  };

  const filteredColleges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedColleges.filter((c) => {
      if (q && !c.toLowerCase().includes(q)) return false;
      if (statusFilter === 'scheduled') return getClientDateCount(c) > 0;
      if (statusFilter === 'pending') return getClientDateCount(c) === 0;
      if (statusFilter === 'unsynced') return hasUnsyncedDates(c);
      return true;
    });
  }, [sortedColleges, searchQuery, statusFilter, rewardsMap, calendarEventIds]);

  const { upcomingItems, overdueItems, redeemedItems } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayStr = getTodayStr();
    const upcoming = [];
    const overdue = [];
    const redeemed = [];
    sortedColleges.forEach((clientName) => {
      if (q && !clientName.toLowerCase().includes(q)) return;
      YEARS.forEach((yr) => {
        const entry = rewardsMap[`${clientName}__${yr}`];
        if (!entry) return;
        const isSingleIp = Boolean(singleIpMap[`${clientName}__${yr}`]);
        const fields = isSingleIp
          ? [{ field: 'ip1_redemption_date', redeemedField: 'ip1_redeemed', type: 'IP1', displayType: 'IP' }]
          : [
              { field: 'ip1_redemption_date', redeemedField: 'ip1_redeemed', type: 'IP1', displayType: 'IP1' },
              { field: 'ip2_redemption_date', redeemedField: 'ip2_redeemed', type: 'IP2', displayType: 'IP2' }
            ];
        fields.forEach(({ field, redeemedField, type, displayType }) => {
          const dateVal = entry[field];
          if (!dateVal) return;
          const item = {
            clientName,
            year: yr,
            type,
            displayType,
            field,
            redeemedField,
            dateVal,
            redeemed: Boolean(entry[redeemedField]),
            isSynced: Boolean(calendarEventIds[getCalendarEventId(clientName, yr, type)])
          };
          if (item.redeemed) {
            redeemed.push(item);
          } else if (dateVal < todayStr) {
            overdue.push(item);
          } else {
            upcoming.push(item);
          }
        });
      });
    });
    const byDate = (a, b) => a.dateVal.localeCompare(b.dateVal) || a.clientName.localeCompare(b.clientName);
    upcoming.sort(byDate);
    overdue.sort(byDate);
    redeemed.sort(byDate);
    return { upcomingItems: upcoming, overdueItems: overdue, redeemedItems: redeemed };
  }, [sortedColleges, searchQuery, rewardsMap, calendarEventIds]);

  const toggleCollapse = (clientName) => {
    setCollapsedClients((prev) => ({
      ...prev,
      [clientName]: !prev[clientName]
    }));
  };

  const handleRemarksSave = async (clientName, value) => {
    const cellKey = `${clientName}__remarks`;
    setSavingKey(cellKey);
    setSavedKey('');
    setErrorMsg('');

    try {
      const res = await authFetch(`${API_URL}/api/rewards/remarks`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: clientName,
          remarks: value
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save remarks');
      }
      setSavedKey(cellKey);
      setTimeout(() => {
        setSavedKey((curr) => (curr === cellKey ? '' : curr));
      }, 2000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save remarks');
    } finally {
      setSavingKey((curr) => (curr === cellKey ? '' : curr));
    }
  };

  const handleDateChange = async (clientName, year, field, value) => {
    const key = `${clientName}__${year}`;
    const prevEntry = rewardsMap[key] || {
      ip1_redemption_date: '',
      ip2_redemption_date: '',
      ip1_redeemed: false,
      ip2_redeemed: false
    };
    const label = field === 'ip1_redemption_date' ? 'IP1 Date' : 'IP2 Date';
    const confirmed = window.confirm(
      `Are you sure you want to update ${clientName} (Year ${year}) ${label} to ${value || 'empty'}?`
    );
    if (!confirmed) return;

    const updatedEntry = {
      ...prevEntry,
      [field]: value
    };

    setRewardsMap((prev) => ({
      ...prev,
      [key]: updatedEntry
    }));

    const cellKey = `${key}__${field}`;
    setSavingKey(cellKey);
    setSavedKey('');
    setErrorMsg('');

    try {
      const res = await authFetch(`${API_URL}/api/rewards`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: clientName,
          year,
          ip1_redemption_date: updatedEntry.ip1_redemption_date || null,
          ip2_redemption_date: updatedEntry.ip2_redemption_date || null,
          ip1_redeemed: Boolean(updatedEntry.ip1_redeemed),
          ip2_redeemed: Boolean(updatedEntry.ip2_redeemed)
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save reward date');
      }
      setSavedKey(cellKey);
      setTimeout(() => {
        setSavedKey((curr) => (curr === cellKey ? '' : curr));
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save reward date');
      setRewardsMap((prev) => ({
        ...prev,
        [key]: prevEntry
      }));
    } finally {
      setSavingKey((curr) => (curr === cellKey ? '' : curr));
    }
  };

  const handleToggleRedeemed = async (clientName, year, redeemedField) => {
    const key = `${clientName}__${year}`;
    const prevEntry = rewardsMap[key] || {
      ip1_redemption_date: '',
      ip2_redemption_date: '',
      ip1_redeemed: false,
      ip2_redeemed: false
    };
    const updatedEntry = {
      ...prevEntry,
      [redeemedField]: !prevEntry[redeemedField]
    };

    setRewardsMap((prev) => ({
      ...prev,
      [key]: updatedEntry
    }));

    const cellKey = `${key}__${redeemedField}`;
    setSavingKey(cellKey);
    setErrorMsg('');

    try {
      const res = await authFetch(`${API_URL}/api/rewards`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: clientName,
          year,
          ip1_redemption_date: updatedEntry.ip1_redemption_date || null,
          ip2_redemption_date: updatedEntry.ip2_redemption_date || null,
          ip1_redeemed: Boolean(updatedEntry.ip1_redeemed),
          ip2_redeemed: Boolean(updatedEntry.ip2_redeemed)
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update redemption status');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update redemption status');
      setRewardsMap((prev) => ({
        ...prev,
        [key]: prevEntry
      }));
    } finally {
      setSavingKey((curr) => (curr === cellKey ? '' : curr));
    }
  };

  const getOneWeekPriorDate = (dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 7);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const syncRewardEventToCalendar = async (clientName, year, type, dateValue, id) => {
    const res = await authFetch(`${API_URL}/api/calendar-events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        title: `${clientName} - Year ${year} ${type} Redemption`,
        description: `Rewards ${type} redemption date for ${clientName} (Year ${year})`,
        eventDate: dateValue,
        priority: 'high',
        category: 'General'
      })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to add event to calendar');
    }

    const reminderDate = getOneWeekPriorDate(dateValue);
    if (reminderDate) {
      const remRes = await authFetch(`${API_URL}/api/calendar-events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `${id}__reminder`,
          title: `Reminder: ${clientName} - Year ${year} ${type} Redemption`,
          description: `1-week reminder for ${clientName} (Year ${year}) ${type} redemption on ${dateValue}`,
          eventDate: reminderDate,
          priority: 'high',
          category: 'General'
        })
      });
      if (!remRes.ok) {
        const errData = await remRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to add 1-week reminder to calendar');
      }
    }
  };

  const handleAddToCalendar = async (clientName, year, type, dateValue) => {
    if (!dateValue) return;
    const cellKey = `${clientName}__${year}__${type}`;
    const id = getCalendarEventId(clientName, year, type);
    setCalendarKey(cellKey);
    setErrorMsg('');

    try {
      await syncRewardEventToCalendar(clientName, year, type, dateValue, id);
      setCalendarEventIds((prev) => ({ ...prev, [id]: true }));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to add event to calendar');
    } finally {
      setCalendarKey((curr) => (curr === cellKey ? '' : curr));
    }
  };

  const handleClearAllDates = async () => {
    if (!window.confirm('Clear all IP1 and IP2 redemption dates across all colleges and years? This action cannot be undone.')) {
      return;
    }
    setClearingDates(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`${API_URL}/api/rewards/clear-dates`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to clear all dates');
      }
      setRewardsMap((prev) => {
        const next = {};
        Object.keys(prev).forEach((k) => {
          next[k] = {
            ...prev[k],
            ip1_redemption_date: '',
            ip2_redemption_date: ''
          };
        });
        return next;
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to clear all dates');
    } finally {
      setClearingDates(false);
    }
  };

  const handleSyncAll = async () => {
    if (syncingAll || stats.unsyncedCount === 0) return;
    setSyncingAll(true);
    setErrorMsg('');
    try {
      const tasks = [];
      sortedColleges.forEach((clientName) => {
        YEARS.forEach((yr) => {
          const entry = rewardsMap[`${clientName}__${yr}`];
          if (!entry) return;
          [
            { field: 'ip1_redemption_date', type: 'IP1' },
            { field: 'ip2_redemption_date', type: 'IP2' }
          ].forEach(({ field, type }) => {
            const dateValue = entry[field];
            if (!dateValue) return;
            const id = getCalendarEventId(clientName, yr, type);
            if (!calendarEventIds[id]) {
              tasks.push({ clientName, yr, type, dateValue, id });
            }
          });
        });
      });

      for (const task of tasks) {
        await syncRewardEventToCalendar(task.clientName, task.yr, task.type, task.dateValue, task.id);
        setCalendarEventIds((prev) => ({ ...prev, [task.id]: true }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to sync all events');
    } finally {
      setSyncingAll(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Top Header & Controls */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '1.15rem 1.35rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'inset 0 0 0 1px rgba(217, 119, 6, 0.15)'
              }}
            >
              <Award size={22} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontWeight: 700,
                  fontSize: '1.08rem',
                  color: '#0f172a',
                  letterSpacing: '-0.01em'
                }}
              >
                Client IP1 &amp; IP2 Redemption Dates
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                Manage 4-year redemption schedules and sync milestones to your calendar.
              </p>
            </div>
          </div>

          {/* Summary Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '999px',
                background: '#f1f5f9',
                color: '#334155',
                fontSize: '0.78rem',
                fontWeight: 600
              }}
            >
              {stats.totalClients} Clients
            </span>
            <span
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '999px',
                background: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '0.78rem',
                fontWeight: 600
              }}
            >
              {stats.totalDates} Dates Set
            </span>
            <span
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '999px',
                background: '#f0fdf4',
                color: '#15803d',
                fontSize: '0.78rem',
                fontWeight: 600
              }}
            >
              {stats.syncedCount} Synced to Calendar
            </span>
            {stats.unsyncedCount > 0 && (
              <>
                <span
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    background: '#fef3c7',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                    fontSize: '0.78rem',
                    fontWeight: 600
                  }}
                >
                  {stats.unsyncedCount} not synced
                </span>
                <button
                  type="button"
                  disabled={syncingAll}
                  onClick={handleSyncAll}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    background: '#0f172a',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: syncingAll ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    opacity: syncingAll ? 0.7 : 1
                  }}
                >
                  {syncingAll ? <Loader2 size={12} className="spin" /> : <CalendarPlus size={12} />}
                  {syncingAll ? 'Syncing...' : 'Sync all'}
                </button>
                <button
                  type="button"
                  disabled={clearingDates}
                  onClick={handleClearAllDates}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    background: '#fef2f2',
                    color: '#dc2626',
                    border: '1px solid #fecaca',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: clearingDates ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    opacity: clearingDates ? 0.7 : 1
                  }}
                >
                  {clearingDates ? <Loader2 size={12} className="spin" /> : <Trash2 size={12} />}
                  {clearingDates ? 'Clearing...' : 'Clear all dates'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid #f1f5f9'
          }}
        >
          <div
            style={{
              position: 'relative',
              flex: '1 1 260px',
              maxWidth: '380px'
            }}
          >
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                pointerEvents: 'none'
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client name..."
              style={{
                width: '100%',
                padding: '0.5rem 2rem 0.5rem 2.2rem',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                color: '#0f172a',
                background: '#f8fafc',
                outline: 'none'
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: '0.55rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex'
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: '3px',
              borderRadius: '9px',
              gap: '2px'
            }}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'table', label: 'Table' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'redeemed', label: 'Redeemed' },
              { id: 'upcoming', label: 'Upcoming' }
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  style={{
                    padding: '0.36rem 0.8rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: active ? '#ffffff' : 'transparent',
                    color: active ? '#0f172a' : '#64748b',
                    boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: '10px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '0.85rem',
            fontWeight: 500
          }}
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div
          style={{
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.6rem'
          }}
        >
          <Loader2 size={24} className="spin" />
          <span style={{ fontSize: '0.9rem' }}>Loading rewards schedule...</span>
        </div>
      ) : statusFilter === 'table' ? (
        filteredColleges.length === 0 ? (
          <div
            style={{
              padding: '3rem 1.5rem',
              textAlign: 'center',
              color: '#64748b',
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              fontSize: '0.9rem'
            }}
          >
            No matching colleges found.
          </div>
        ) : (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              overflowX: 'auto',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)'
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.84rem',
                textAlign: 'left'
              }}
            >
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#334155' }}>
                    College
                  </th>
                  {YEARS.map((yr) => (
                    <th
                      key={yr}
                      style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#334155' }}
                    >
                      Year {yr}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredColleges.map((clientName, idx) => (
                  <tr
                    key={clientName}
                    style={{
                      borderTop: idx === 0 ? 'none' : '1px solid #f1f5f9',
                      background: idx % 2 === 0 ? '#ffffff' : '#fcfcfd'
                    }}
                  >
                    <td
                      style={{
                        padding: '0.75rem 1rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {clientName}
                    </td>
                    {YEARS.map((yr) => {
                      const key = `${clientName}__${yr}`;
                      const entry = rewardsMap[key] || {};
                      const isSingleIp = Boolean(singleIpMap[key]);
                      const ip1 = entry.ip1_redemption_date || '-';
                      const ip2 = entry.ip2_redemption_date || '-';
                      const ip1Status = getDateStatus(entry.ip1_redemption_date, entry.ip1_redeemed);
                      const ip2Status = getDateStatus(entry.ip2_redemption_date, entry.ip2_redeemed);

                      const renderStatusBadge = (status) =>
                        status ? (
                          <span
                            style={{
                              marginLeft: '6px',
                              fontSize: '0.68rem',
                              fontWeight: 600,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: status.bg,
                              color: status.color,
                              border: `1px solid ${status.border}`
                            }}
                          >
                            {status.label}
                          </span>
                        ) : null;

                      return (
                        <td
                          key={yr}
                          style={{
                            padding: '0.75rem 1rem',
                            color: '#475569',
                            verticalAlign: 'top',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {isSingleIp ? (
                            <div>
                              <span style={{ fontWeight: 600, color: '#64748b' }}>IP: </span>
                              {ip1}
                              {renderStatusBadge(ip1Status)}
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div>
                                <span style={{ fontWeight: 600, color: '#64748b' }}>IP1: </span>
                                {ip1}
                                {renderStatusBadge(ip1Status)}
                              </div>
                              <div>
                                <span style={{ fontWeight: 600, color: '#64748b' }}>IP2: </span>
                                {ip2}
                                {renderStatusBadge(ip2Status)}
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : statusFilter === 'upcoming' || statusFilter === 'overdue' || statusFilter === 'redeemed' ? (
        (statusFilter === 'overdue'
          ? overdueItems
          : statusFilter === 'redeemed'
            ? redeemedItems
            : upcomingItems
        ).length === 0 ? (
          <div
            style={{
              padding: '3rem 1.5rem',
              textAlign: 'center',
              color: '#64748b',
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              fontSize: '0.9rem'
            }}
          >
            {statusFilter === 'overdue'
              ? 'No overdue redemption dates found.'
              : statusFilter === 'redeemed'
                ? 'No redeemed redemption dates found.'
                : 'No upcoming redemption dates found.'}
          </div>
        ) : (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)'
            }}
          >
            {(statusFilter === 'overdue'
              ? overdueItems
              : statusFilter === 'redeemed'
                ? redeemedItems
                : upcomingItems
            ).map((item, idx) => {
              const status = getDateStatus(item.dateVal, item.redeemed);
              const isCalLoading = calendarKey === `${item.clientName}__${item.year}__${item.type}`;
              return (
                <div
                  key={`${item.clientName}-${item.year}-${item.type}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.85rem 1.25rem',
                    borderTop: idx === 0 ? 'none' : '1px solid #f1f5f9',
                    background: item.redeemed ? '#f8fafc' : '#ffffff'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: '#0f172a',
                        background: '#f1f5f9',
                        padding: '0.25rem 0.55rem',
                        borderRadius: '6px'
                      }}
                    >
                      {item.dateVal}
                    </span>
                    {status && (
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.55rem',
                          borderRadius: '999px',
                          background: status.bg,
                          color: status.color,
                          border: `1px solid ${status.border}`
                        }}
                      >
                        {status.label}
                      </span>
                    )}
                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>
                      {item.clientName}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                      Year {item.year} • {item.type}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleRedeemed(item.clientName, item.year, item.redeemedField)
                      }
                      style={{
                        padding: '0.32rem 0.65rem',
                        borderRadius: '7px',
                        border: item.redeemed ? '1px solid #86efac' : '1px solid #cbd5e1',
                        background: item.redeemed ? '#dcfce7' : '#ffffff',
                        color: item.redeemed ? '#15803d' : '#334155',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <CheckCircle2 size={13} />
                      {item.redeemed ? 'Redeemed ✓' : 'Mark Redeemed'}
                    </button>
                    <button
                      type="button"
                      title={
                        item.isSynced
                          ? 'Synced to Calendar (click to re-sync)'
                          : `Sync ${item.type} Date to Calendar`
                      }
                      disabled={isCalLoading}
                      onClick={() =>
                        handleAddToCalendar(item.clientName, item.year, item.type, item.dateVal)
                      }
                      style={{
                        padding: '0.32rem 0.65rem',
                        borderRadius: '7px',
                        border: item.isSynced ? '1px solid #86efac' : '1px solid #cbd5e1',
                        background: item.isSynced ? '#dcfce7' : '#ffffff',
                        color: item.isSynced ? '#15803d' : '#334155',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      {isCalLoading ? (
                        <Loader2 size={13} className="spin" />
                      ) : item.isSynced ? (
                        <CalendarCheck size={13} />
                      ) : (
                        <CalendarPlus size={13} />
                      )}
                      {item.isSynced ? 'Synced ✓' : 'Sync'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredColleges.length === 0 ? (
        <div
          style={{
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            fontSize: '0.9rem'
          }}
        >
          No clients match your current filter.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredColleges.map((clientName) => {
            const dateCount = getClientDateCount(clientName);
            const isCollapsed = Boolean(collapsedClients[clientName]);
            const remarksCellKey = `${clientName}__remarks`;

            return (
              <div
                key={clientName}
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
                  overflow: 'hidden'
                }}
              >
                {/* Client Card Header */}
                <div
                  onClick={() => toggleCollapse(clientName)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCollapse(clientName);
                    }
                  }}
                  style={{
                    padding: '0.9rem 1.25rem',
                    background: '#f8fafc',
                    borderBottom: isCollapsed ? 'none' : '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '0.96rem',
                        color: '#0f172a',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {clientName}
                    </span>
                    <span
                      style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        background: dateCount > 0 ? '#dbeafe' : '#f1f5f9',
                        color: dateCount > 0 ? '#1e40af' : '#64748b',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {dateCount}/8 dates
                    </span>
                  </div>

                  <div style={{ color: '#64748b', display: 'flex', alignItems: 'center' }}>
                    {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                  </div>
                </div>

                {/* Client Card Body */}
                {!isCollapsed && (
                  <div
                    style={{
                      padding: '1.1rem 1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}
                  >
                    {/* 4-Year Grid */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                        gap: '0.85rem'
                      }}
                    >
                      {YEARS.map((yr) => {
                        const key = `${clientName}__${yr}`;
                        const entry = rewardsMap[key] || {
                          ip1_redemption_date: '',
                          ip2_redemption_date: ''
                        };

                        return (
                          <div
                            key={yr}
                            style={{
                              borderRadius: '10px',
                              border: '1px solid #e2e8f0',
                              background: '#fcfcfd',
                              padding: '0.8rem 0.9rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.65rem'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: '#334155',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                borderBottom: '1px solid #f1f5f9',
                                paddingBottom: '0.35rem'
                              }}
                            >
                              <span>Year {yr}</span>
                              <button
                                type="button"
                                onClick={() => toggleSingleIp(clientName, yr)}
                                title={
                                  singleIpMap[key]
                                    ? 'Switch to separate IP1 & IP2 dates'
                                    : 'Switch to a single IP date'
                                }
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 600,
                                  textTransform: 'none',
                                  letterSpacing: 'normal',
                                  padding: '0.15rem 0.45rem',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  background: singleIpMap[key] ? '#eff6ff' : '#ffffff',
                                  color: singleIpMap[key] ? '#1d4ed8' : '#64748b',
                                  cursor: 'pointer'
                                }}
                              >
                                {singleIpMap[key] ? 'Single IP' : 'IP1 / IP2'}
                              </button>
                            </div>

                            {(singleIpMap[key]
                              ? [{ field: 'ip1_redemption_date', redeemedField: 'ip1_redeemed', label: 'IP Date', type: 'IP1' }]
                              : [
                                  { field: 'ip1_redemption_date', redeemedField: 'ip1_redeemed', label: 'IP1 Date', type: 'IP1' },
                                  { field: 'ip2_redemption_date', redeemedField: 'ip2_redeemed', label: 'IP2 Date', type: 'IP2' }
                                ]
                            ).map(({ field, redeemedField, label, type }) => {
                              const cellKey = `${key}__${field}`;
                              const dateVal = entry[field] || '';
                              const isRedeemed = Boolean(entry[redeemedField]);
                              const status = getDateStatus(dateVal, isRedeemed);
                              const calId = getCalendarEventId(clientName, yr, type);
                              const isAdded = Boolean(calendarEventIds[calId]);
                              const isCalLoading = calendarKey === `${clientName}__${yr}__${type}`;

                              return (
                                <div
                                  key={field}
                                  style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
                                >
                                  <span
                                    style={{
                                      fontSize: '0.74rem',
                                      fontWeight: 600,
                                      color: '#64748b',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '4px'
                                    }}
                                  >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                      <span>{label}</span>
                                      {status && (
                                        <span
                                          style={{
                                            fontSize: '0.66rem',
                                            fontWeight: 700,
                                            padding: '0.1rem 0.42rem',
                                            borderRadius: '999px',
                                            background: status.bg,
                                            color: status.color,
                                            border: `1px solid ${status.border}`
                                          }}
                                        >
                                          {status.label}
                                        </span>
                                      )}
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      {savingKey === cellKey && <Loader2 size={12} className="spin" />}
                                      {savedKey === cellKey && <CheckCircle2 size={12} color="#16a34a" />}
                                    </span>
                                  </span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                    <input
                                      type="date"
                                      value={dateVal}
                                      onChange={(e) =>
                                        handleDateChange(clientName, yr, field, e.target.value)
                                      }
                                      style={{
                                        flex: 1,
                                        minWidth: 0,
                                        padding: '0.38rem 0.5rem',
                                        borderRadius: '7px',
                                        border: status?.key === 'overdue'
                                          ? '1px solid #fca5a5'
                                          : '1px solid #cbd5e1',
                                        fontSize: '0.8rem',
                                        color: '#0f172a',
                                        background: status?.key === 'overdue' ? '#fef2f2' : '#ffffff'
                                      }}
                                    />
                                    {dateVal && (
                                      <button
                                        type="button"
                                        title={
                                          isAdded
                                            ? 'Synced to Calendar (click to re-sync)'
                                            : `Sync ${type} Date to Calendar`
                                        }
                                        disabled={isCalLoading}
                                        onClick={() =>
                                          handleAddToCalendar(clientName, yr, type, dateVal)
                                        }
                                        style={{
                                          padding: '0.38rem 0.5rem',
                                          borderRadius: '7px',
                                          border: isAdded ? '1px solid #86efac' : '1px solid #cbd5e1',
                                          background: isAdded ? '#dcfce7' : '#ffffff',
                                          color: isAdded ? '#15803d' : '#334155',
                                          fontSize: '0.72rem',
                                          fontWeight: 600,
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px',
                                          whiteSpace: 'nowrap'
                                        }}
                                      >
                                        {isCalLoading ? (
                                          <Loader2 size={13} className="spin" />
                                        ) : isAdded ? (
                                          <CalendarCheck size={13} />
                                        ) : (
                                          <CalendarPlus size={13} />
                                        )}
                                        <span>{isAdded ? 'Synced ✓' : 'Sync'}</span>
                                      </button>
                                    )}
                                  </div>
                                  {dateVal && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleRedeemed(clientName, yr, redeemedField)
                                      }
                                      style={{
                                        alignSelf: 'flex-start',
                                        marginTop: '2px',
                                        padding: '0.18rem 0.5rem',
                                        borderRadius: '6px',
                                        border: isRedeemed ? '1px solid #86efac' : '1px solid #e2e8f0',
                                        background: isRedeemed ? '#dcfce7' : '#f8fafc',
                                        color: isRedeemed ? '#15803d' : '#475569',
                                        fontSize: '0.7rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px'
                                      }}
                                    >
                                      <CheckCircle2 size={11} />
                                      {isRedeemed ? 'Redeemed ✓' : 'Mark Redeemed'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>

                    {/* Remarks Section */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem',
                        paddingTop: '0.25rem'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: '#475569'
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <MessageSquare size={13} />
                          Remarks
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {savingKey === remarksCellKey && (
                            <>
                              <Loader2 size={12} className="spin" />
                              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Saving...</span>
                            </>
                          )}
                          {savedKey === remarksCellKey && (
                            <>
                              <CheckCircle2 size={12} color="#16a34a" />
                              <span style={{ fontSize: '0.72rem', color: '#16a34a' }}>Saved</span>
                            </>
                          )}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={remarksMap[clientName] || ''}
                        placeholder="Add notes or remarks for this client (auto-saves on blur)..."
                        onChange={(e) =>
                          setRemarksMap((prev) => ({
                            ...prev,
                            [clientName]: e.target.value
                          }))
                        }
                        onBlur={(e) => handleRemarksSave(clientName, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.75rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.83rem',
                          color: '#0f172a',
                          background: '#f8fafc',
                          resize: 'vertical',
                          outline: 'none',
                          fontFamily: 'inherit'
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
