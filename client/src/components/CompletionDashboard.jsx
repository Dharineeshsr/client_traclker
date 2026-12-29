import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const ACTIVITY_YEARS = [
  { key: 'y1', label: '1st Year' },
  { key: 'y2', label: '2nd Year' },
  { key: 'y3', label: '3rd Year' },
  { key: 'y4', label: '4th Year' }
];

export function CompletionDashboard({ clients = [], reports = [], selectedDate }) {
  const [activePopup, setActivePopup] = useState(null);
  const [collegeFilter, setCollegeFilter] = useState('all');

  const dateReports = selectedDate
    ? reports.filter((r) => r.date === selectedDate)
    : reports;

  // Compute status for each client
  const items = clients.map((collegeName) => {
    let matchedClient = null;
    for (const r of dateReports) {
      const found = (r.clients || []).find((c) => c.name === collegeName);
      if (found) {
        matchedClient = found;
        break;
      }
    }

    if (!matchedClient) {
      return {
        name: collegeName,
        activityStatus: '',
        activityRemarks: '',
        activityYears: null,
        calendarStatus: '',
        calendarRemarks: '',
        grievance: '',
        grievanceStatus: ''
      };
    }

    const y = matchedClient.activityYears || {};
    const yStatuses = [y.y1?.status, y.y2?.status, y.y3?.status, y.y4?.status].filter(Boolean);
    let overallAct = matchedClient.status || '';
    if (yStatuses.length > 0) {
      const activeStatuses = yStatuses.filter((s) => s !== 'none' && s !== 'skip');
      if (activeStatuses.length === 0) {
        overallAct = 'none';
      } else if (activeStatuses.every((s) => s === 'completed')) {
        overallAct = 'completed';
      } else if (activeStatuses.some((s) => s === 'ongoing' || s === 'completed')) {
        overallAct = 'ongoing';
      } else {
        overallAct = 'not_initiated';
      }
    } else if (!overallAct) {
      overallAct = 'none';
    }

    return {
      name: collegeName,
      activityStatus: overallAct,
      activityRemarks: matchedClient.remarks || '',
      activityYears: matchedClient.activityYears || null,
      calendarStatus: matchedClient.calendarStatus === '' ? 'none' : (matchedClient.calendarStatus || 'not_initiated'),
      calendarRemarks: matchedClient.calendarRemarks || '',
      grievance: matchedClient.grievance || '',
      grievanceStatus: matchedClient.grievanceStatus
        ? matchedClient.grievanceStatus
        : (matchedClient.grievance ? 'yes' : '')
    };
  });

  if (items.length === 0) {
    return <div className="empty-state">No colleges found.</div>;
  }

  const filteredItems = items.filter(
    (i) => collegeFilter === 'all' || i.name === collegeFilter
  );

  const total = filteredItems.length;

  // Overall College Completion
  const collegeDoneColleges = filteredItems.filter(
    (i) => i.activityStatus === 'completed' && i.calendarStatus === 'completed'
  );
  const collegeOngoingColleges = filteredItems.filter(
    (i) => (i.activityStatus === 'ongoing' || i.calendarStatus === 'ongoing') &&
      !(i.activityStatus === 'completed' && i.calendarStatus === 'completed')
  );
  const collegeNotInitiatedColleges = filteredItems.filter(
    (i) => (i.activityStatus === 'not_initiated' || !i.activityStatus) &&
      (i.calendarStatus === 'not_initiated' || !i.calendarStatus)
  );
  const collegeNoneSkipColleges = filteredItems.filter(
    (i) =>
      (i.activityStatus === 'none' || i.activityStatus === 'skip' || i.calendarStatus === 'none' || i.calendarStatus === 'skip') &&
      !(i.activityStatus === 'completed' && i.calendarStatus === 'completed') &&
      !(i.activityStatus === 'ongoing' || i.calendarStatus === 'ongoing')
  );

  const collegePct = total ? Math.round((collegeDoneColleges.length / total) * 100) : 0;
  const circumference = 251.327;
  const dashOffset = (circumference * (1 - collegePct / 100)).toFixed(1);

  // Activities
  const actDoneColleges = filteredItems.filter((i) => i.activityStatus === 'completed');
  const actOngoingColleges = filteredItems.filter((i) => i.activityStatus === 'ongoing');
  const actNoneSkipColleges = filteredItems.filter(
    (i) => i.activityStatus === 'none' || i.activityStatus === 'skip'
  );
  const actNotInitiatedColleges = filteredItems.filter(
    (i) =>
      i.activityStatus !== 'completed' &&
      i.activityStatus !== 'ongoing' &&
      i.activityStatus !== 'none' &&
      i.activityStatus !== 'skip'
  );
  const actPct = total ? Math.round((actDoneColleges.length / total) * 100) : 0;
  const actDashOffset = (circumference * (1 - actPct / 100)).toFixed(1);

  // Calendar
  const calDoneColleges = filteredItems.filter((i) => i.calendarStatus === 'completed');
  const calOngoingColleges = filteredItems.filter((i) => i.calendarStatus === 'ongoing');
  const calNoneSkipColleges = filteredItems.filter(
    (i) => i.calendarStatus === 'none' || i.calendarStatus === 'skip'
  );
  const calNotInitiatedColleges = filteredItems.filter(
    (i) =>
      i.calendarStatus !== 'completed' &&
      i.calendarStatus !== 'ongoing' &&
      i.calendarStatus !== 'none' &&
      i.calendarStatus !== 'skip'
  );
  const calPct = total ? Math.round((calDoneColleges.length / total) * 100) : 0;
  const calDashOffset = (circumference * (1 - calPct / 100)).toFixed(1);

  // Grievance (Clean Resolution Rate: colleges with No Grievance or resolved)
  const grievYesColleges = filteredItems.filter(
    (i) => i.grievanceStatus === 'yes' || Boolean((i.grievance || '').trim())
  );
  const grievNoColleges = filteredItems.filter((i) => i.grievanceStatus === 'no');
  const grievNoneSkipColleges = filteredItems.filter(
    (i) =>
      i.grievanceStatus === 'none' ||
      i.grievanceStatus === 'skip' ||
      (i.activityYears && !i.grievanceStatus && !(i.grievance || '').trim())
  );
  const grievNotMarkedColleges = filteredItems.filter(
    (i) =>
      !i.activityYears &&
      !i.grievanceStatus &&
      !(i.grievance || '').trim()
  );
  const grievCleanPct = total ? Math.round((grievNoColleges.length / total) * 100) : 0;
  const grievDashOffset = (circumference * (1 - grievCleanPct / 100)).toFixed(1);

  const togglePopup = (popupId) => {
    setActivePopup((prev) => (prev === popupId ? null : popupId));
  };

  const renderCollegeListPopup = (title, collegeList, titleColor = 'var(--text)') => (
    <div className="incomplete-colleges-dropdown" style={{ marginTop: '0.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
        <strong style={{ fontSize: '0.8rem', color: titleColor }}>{title}:</strong>
        <span className="muted" style={{ fontSize: '0.75rem' }}>({collegeList.length})</span>
      </div>
      <ul className="incomplete-colleges-list">
        {collegeList.length === 0 ? (
          <li className="small-text muted">No colleges.</li>
        ) : (
          collegeList.map((col) => (
            <li key={col.name} className="incomplete-college-item" style={{ padding: '0.35rem 0.5rem' }}>
              <strong>{col.name}</strong>
            </li>
          ))
        )}
      </ul>
    </div>
  );

  return (
    <div>
      {/* Quick College Filter Pills */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.45rem',
          marginBottom: '1rem',
          padding: '0.5rem 0.75rem',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '10px',
        }}
      >
        <button
          type="button"
          onClick={() => setCollegeFilter('all')}
          style={{
            padding: '0.35rem 0.8rem',
            borderRadius: '999px',
            border: collegeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border)',
            background: collegeFilter === 'all' ? 'var(--primary)' : 'transparent',
            color: collegeFilter === 'all' ? '#ffffff' : 'var(--text)',
            fontSize: '0.82rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          All Clients ({items.length})
        </button>
        {clients.map((c) => {
          const active = collegeFilter === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCollegeFilter(c)}
              style={{
                padding: '0.35rem 0.8rem',
                borderRadius: '999px',
                border: active ? '1px solid var(--primary)' : '1px solid var(--border)',
                background: active ? 'var(--primary)' : 'transparent',
                color: active ? '#ffffff' : 'var(--text)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* 4 Summary Progress Cards */}
      <div className="progress-summary-grid">
        {/* Card 1: College Completion (Highlighted Cumulative Summary of Remaining 3) */}
        <div className="progress-card progress-card-highlight circular-summary-card">
          <div className="circular-chart-wrap">
            <svg
              width="86"
              height="86"
              viewBox="0 0 100 100"
              className="circular-chart"
              aria-label={`${collegePct}% college completion`}
            >
              <defs>
                <linearGradient id="ringGradOrange" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="40" stroke="#fde68a" strokeOpacity="0.45" strokeWidth="11" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="url(#ringGradOrange)"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="251.327"
                strokeDashoffset={dashOffset}
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.6s ease' }}
              />
              <text x="50" y="55" textAnchor="middle" fontSize="19" fontWeight="800" fill="#9a3412">
                {collegePct}%
              </text>
            </svg>
            <div className="circular-info" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '1rem', color: '#7c2d12', fontWeight: 800 }}>College Completion</strong>
                  <span className="cumulative-pill">Cumulative</span>
                </div>
                <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#ea580c' }}>
                  {collegeDoneColleges.length}/{total}
                </span>
              </div>
              <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#b45309' }}>
                Combined summary of Activities, Calendar &amp; Grievances
              </span>
              <span className="muted small-text">
                {collegeDoneColleges.length} of {total} fully completed
              </span>
              <div className="progress-meta" style={{ marginTop: '0.45rem', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                <span
                  className="badge badge-success badge-interactive"
                  onClick={() => togglePopup('overall-completed')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view completed colleges"
                >
                  <span>{collegeDoneColleges.length} Completed</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'overall-completed' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-warning badge-interactive"
                  onClick={() => togglePopup('overall-ongoing')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fef3c7', color: '#b45309' }}
                  title="Click to view ongoing colleges"
                >
                  <span>{collegeOngoingColleges.length} Ongoing</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'overall-ongoing' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-neutral badge-interactive"
                  onClick={() => togglePopup('overall-not_initiated')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view not initiated colleges"
                >
                  <span>{collegeNotInitiatedColleges.length} Not Initiated</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'overall-not_initiated' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
              </div>
              {activePopup === 'overall-completed' &&
                renderCollegeListPopup('Completed Colleges', collegeDoneColleges, 'var(--success)')}
              {activePopup === 'overall-ongoing' &&
                renderCollegeListPopup('Ongoing Colleges', collegeOngoingColleges, '#d97706')}
              {activePopup === 'overall-not_initiated' &&
                renderCollegeListPopup('Not Initiated Colleges', collegeNotInitiatedColleges, 'var(--muted)')}
            </div>
          </div>
        </div>

        {/* Card 2: Activities Status with Rose / Pink Gradient Ring */}
        <div className="progress-card circular-summary-card">
          <div className="circular-chart-wrap">
            <svg
              width="80"
              height="80"
              viewBox="0 0 100 100"
              className="circular-chart"
              aria-label={`${actPct}% activity completion`}
            >
              <defs>
                <linearGradient id="ringGradPink" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#f43f5e" />
                  <stop offset="100%" stop-color="#ec4899" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="11" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="url(#ringGradPink)"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="251.327"
                strokeDashoffset={actDashOffset}
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.6s ease' }}
              />
              <text x="50" y="55" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1e293b">
                {actPct}%
              </text>
            </svg>
            <div className="circular-info" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem', color: '#1e293b' }}>Activities Status</strong>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#e11d48' }}>
                  {actDoneColleges.length}/{total}
                </span>
              </div>
              <span className="muted small-text">
                {actDoneColleges.length} of {total} activities done
              </span>
              <div className="progress-meta" style={{ marginTop: '0.45rem', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                <span
                  className="badge badge-success badge-interactive"
                  onClick={() => togglePopup('act-completed')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view completed colleges"
                >
                  <span>{actDoneColleges.length} Completed</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'act-completed' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-warning badge-interactive"
                  onClick={() => togglePopup('act-ongoing')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fef3c7', color: '#b45309' }}
                  title="Click to view ongoing colleges"
                >
                  <span>{actOngoingColleges.length} Ongoing</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'act-ongoing' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-neutral badge-interactive"
                  onClick={() => togglePopup('act-not_initiated')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view not initiated colleges"
                >
                  <span>{actNotInitiatedColleges.length} Not Initiated</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'act-not_initiated' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
              </div>
              {activePopup === 'act-completed' &&
                renderCollegeListPopup('Completed Activity Colleges', actDoneColleges, 'var(--success)')}
              {activePopup === 'act-ongoing' &&
                renderCollegeListPopup('Ongoing Activity Colleges', actOngoingColleges, '#d97706')}
              {activePopup === 'act-not_initiated' &&
                renderCollegeListPopup('Not Initiated Activity Colleges', actNotInitiatedColleges, 'var(--muted)')}
            </div>
          </div>
        </div>

        {/* Card 3: Calendar Status with Vivid Blue / Cyan Gradient Ring */}
        <div className="progress-card circular-summary-card">
          <div className="circular-chart-wrap">
            <svg
              width="80"
              height="80"
              viewBox="0 0 100 100"
              className="circular-chart"
              aria-label={`${calPct}% calendar completion`}
            >
              <defs>
                <linearGradient id="ringGradBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#0284c7" />
                  <stop offset="100%" stop-color="#38bdf8" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="11" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="url(#ringGradBlue)"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="251.327"
                strokeDashoffset={calDashOffset}
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.6s ease' }}
              />
              <text x="50" y="55" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1e293b">
                {calPct}%
              </text>
            </svg>
            <div className="circular-info" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem', color: '#1e293b' }}>Calendar Status</strong>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0284c7' }}>
                  {calDoneColleges.length}/{total}
                </span>
              </div>
              <span className="muted small-text">
                {calDoneColleges.length} of {total} calendar items done
              </span>
              <div className="progress-meta" style={{ marginTop: '0.45rem', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                <span
                  className="badge badge-success badge-interactive"
                  onClick={() => togglePopup('cal-completed')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view completed colleges"
                >
                  <span>{calDoneColleges.length} Completed</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'cal-completed' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-warning badge-interactive"
                  onClick={() => togglePopup('cal-ongoing')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fef3c7', color: '#b45309' }}
                  title="Click to view ongoing colleges"
                >
                  <span>{calOngoingColleges.length} Ongoing</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'cal-ongoing' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-neutral badge-interactive"
                  onClick={() => togglePopup('cal-not_initiated')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view not initiated colleges"
                >
                  <span>{calNotInitiatedColleges.length} Not Initiated</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'cal-not_initiated' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
              </div>
              {activePopup === 'cal-completed' &&
                renderCollegeListPopup('Completed Calendar Colleges', calDoneColleges, 'var(--success)')}
              {activePopup === 'cal-ongoing' &&
                renderCollegeListPopup('Ongoing Calendar Colleges', calOngoingColleges, '#d97706')}
              {activePopup === 'cal-not_initiated' &&
                renderCollegeListPopup('Not Initiated Calendar Colleges', calNotInitiatedColleges, 'var(--muted)')}
            </div>
          </div>
        </div>

        {/* Card 4: Grievances Status with Violet / Purple Gradient Ring */}
        <div className="progress-card circular-summary-card">
          <div className="circular-chart-wrap">
            <svg
              width="80"
              height="80"
              viewBox="0 0 100 100"
              className="circular-chart"
              aria-label={`${grievCleanPct}% clean grievance rate`}
            >
              <defs>
                <linearGradient id="ringGradPurple" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#7c3aed" />
                  <stop offset="100%" stop-color="#a855f7" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="11" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="url(#ringGradPurple)"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="251.327"
                strokeDashoffset={grievDashOffset}
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.6s ease' }}
              />
              <text x="50" y="55" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1e293b">
                {grievCleanPct}%
              </text>
            </svg>
            <div className="circular-info" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem', color: '#1e293b' }}>Grievances Status</strong>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#7c3aed' }}>
                  {grievYesColleges.length > 0 ? `${grievYesColleges.length} Yes` : `${grievNoColleges.length} Clear`}
                </span>
              </div>
              <span className="muted small-text">
                {grievYesColleges.length} with issues
              </span>
              <div className="progress-meta" style={{ marginTop: '0.45rem', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                <span
                  className="badge badge-danger badge-interactive"
                  onClick={() => togglePopup('griev-yes')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view colleges with grievances"
                >
                  <span>{grievYesColleges.length} Yes</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'griev-yes' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-success badge-interactive"
                  onClick={() => togglePopup('griev-no')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view colleges with No grievance"
                >
                  <span>{grievNoColleges.length} No</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'griev-no' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
                <span
                  className="badge badge-neutral badge-interactive"
                  onClick={() => togglePopup('griev-not_marked')}
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  title="Click to view not marked colleges"
                >
                  <span>{grievNotMarkedColleges.length} Not Marked</span>
                  <ChevronDown size={13} style={{ transform: activePopup === 'griev-not_marked' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </span>
              </div>
              {activePopup === 'griev-yes' &&
                renderCollegeListPopup('Colleges with Grievances', grievYesColleges, 'var(--danger)')}
              {activePopup === 'griev-no' &&
                renderCollegeListPopup('Colleges with No Grievance', grievNoColleges, 'var(--success)')}
              {activePopup === 'griev-not_marked' &&
                renderCollegeListPopup('Not Marked Grievance Colleges', grievNotMarkedColleges, 'var(--muted)')}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed College Breakdown Section (Integrated full dashboard view) */}
      <div className="card" style={{ marginTop: '1.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '1rem' }}>
          <div>
            <strong style={{ fontSize: '1.05rem', color: '#1e1b4b' }}>Detailed College Breakdown</strong>
            <p className="small-text muted" style={{ margin: '0.15rem 0 0' }}>
              Full live breakdown of college activities, calendar status &amp; logged grievances.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="checklist-table">
            <thead>
              <tr>
                <th>College Name</th>
                <th>Activity</th>
                <th>Calendar</th>
                <th>Grievance</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                // Activity Column
                let actContent = <span className="badge badge-neutral">Not Initiated</span>;
                if (item.activityYears) {
                  actContent = (
                    <div className="activity-dashboard-pills">
                      {ACTIVITY_YEARS.map((y) => {
                        const yr = item.activityYears[y.key] || {};
                        let badge = <span className="badge badge-neutral">Not Initiated</span>;
                        if (yr.status === 'completed') {
                          badge = <span className="badge badge-success">Completed</span>;
                        } else if (yr.status === 'ongoing') {
                          badge = <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>Ongoing</span>;
                        } else if (yr.status === 'not_completed') {
                          badge = <span className="badge badge-danger">Not Completed</span>;
                        } else if (!yr.status || yr.status === 'none' || yr.status === 'skip') {
                          badge = <span className="badge badge-neutral" style={{ background: '#f1f5f9', color: '#475569' }}>None / Skip</span>;
                        }
                        return (
                          <div key={y.key} className="activity-year-dash-row">
                            <span className="activity-year-dash-label">{y.label}:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {badge}
                              {yr.remarks && <span className="small-text muted" style={{ fontStyle: 'italic' }}>— {yr.remarks}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                } else if (item.activityStatus === 'completed') {
                  actContent = <span className="badge badge-success">Completed</span>;
                } else if (item.activityStatus === 'ongoing') {
                  actContent = <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>Ongoing</span>;
                } else if (item.activityStatus === 'none' || item.activityStatus === 'skip') {
                  actContent = <span className="badge badge-neutral" style={{ background: '#f1f5f9', color: '#475569' }}>None / Skip</span>;
                } else {
                  actContent = <span className="badge badge-neutral">Not Initiated</span>;
                }

                // Calendar Column
                let calContent = <span className="badge badge-neutral">Not Initiated</span>;
                if (item.calendarStatus === 'completed') {
                  calContent = (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-success">Completed</span>
                      {item.calendarRemarks && <span className="small-text muted" style={{ fontStyle: 'italic' }}>— {item.calendarRemarks}</span>}
                    </div>
                  );
                } else if (item.calendarStatus === 'ongoing') {
                  calContent = (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>Ongoing</span>
                      {item.calendarRemarks && <span className="small-text muted" style={{ fontStyle: 'italic' }}>— {item.calendarRemarks}</span>}
                    </div>
                  );
                } else if (item.calendarStatus === 'none' || item.calendarStatus === 'skip') {
                  calContent = (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral" style={{ background: '#f1f5f9', color: '#475569' }}>None / Skip</span>
                      {item.calendarRemarks && <span className="small-text muted" style={{ fontStyle: 'italic' }}>— {item.calendarRemarks}</span>}
                    </div>
                  );
                } else {
                  calContent = (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral">Not Initiated</span>
                      {item.calendarRemarks && <span className="small-text muted" style={{ fontStyle: 'italic' }}>— {item.calendarRemarks}</span>}
                    </div>
                  );
                }

                // Grievance Column
                let grievContent = <span className="badge badge-neutral">Not Marked</span>;
                if (item.grievance || item.grievanceStatus === 'yes') {
                  grievContent = (
                    <>
                      <span className="badge badge-danger">Yes</span>
                      {item.grievance && (
                        <div className="small-text" style={{ marginTop: '0.3rem' }}>{item.grievance}</div>
                      )}
                    </>
                  );
                } else if (item.grievanceStatus === 'no') {
                  grievContent = <span className="badge badge-success">No</span>;
                } else if (item.grievanceStatus === 'none' || item.grievanceStatus === 'skip' || (item.activityYears && !item.grievanceStatus)) {
                  grievContent = <span className="badge badge-neutral" style={{ background: '#f1f5f9', color: '#475569' }}>None / Skip</span>;
                }

                return (
                  <tr key={item.name}>
                    <td className="col-client" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                      {item.name}
                    </td>
                    <td>{actContent}</td>
                    <td>{calContent}</td>
                    <td>{grievContent}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
