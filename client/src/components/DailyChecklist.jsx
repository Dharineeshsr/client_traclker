import React, { useState, useEffect } from 'react';

const ACTIVITY_YEARS = [
  { key: 'y1', label: '1st Year' },
  { key: 'y2', label: '2nd Year' },
  { key: 'y3', label: '3rd Year' },
  { key: 'y4', label: '4th Year' }
];

const TASK_TABS = [
  { key: 'activities', step: '1', label: 'Activities' },
  { key: 'calendar', step: '2', label: 'Calendar' },
  { key: 'grievances', step: '3', label: 'Grievances' }
];

const STATUS_OPTIONS = [
  { value: 'not_initiated', label: 'Not Initiated', activeBg: '#f1f5f9', activeColor: '#334155', activeBorder: '#94a3b8' },
  { value: 'ongoing', label: 'Ongoing', activeBg: '#fef3c7', activeColor: '#b45309', activeBorder: '#f59e0b' },
  { value: 'completed', label: 'Completed', activeBg: '#dcfce7', activeColor: '#15803d', activeBorder: '#22c55e' }
];

const GRIEVANCE_OPTIONS = [
  { value: 'yes', label: 'Yes', activeBg: '#fee2e2', activeColor: '#b91c1c', activeBorder: '#ef4444' },
  { value: 'no', label: 'No', activeBg: '#dcfce7', activeColor: '#15803d', activeBorder: '#22c55e' }
];

function StatusPills({ options, value, onChange, disabled }) {
  const selected = options.find((opt) => opt.value === value);
  return (
    <select
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      style={{
        padding: '0.32rem 0.65rem',
        borderRadius: '8px',
        fontSize: '0.8rem',
        fontWeight: selected ? 600 : 500,
        border: `1px solid ${selected ? selected.activeBorder : '#cbd5e1'}`,
        background: selected ? selected.activeBg : '#ffffff',
        color: selected ? selected.activeColor : '#475569',
        cursor: disabled ? 'not-allowed' : 'pointer',
        outline: 'none',
        minWidth: '130px'
      }}
    >
      <option value="">Select...</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

const TABLE_WRAP_STYLE = {
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  overflowX: 'auto',
  background: '#ffffff',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
};

const TABLE_STYLE = {
  width: '100%',
  borderCollapse: 'collapse'
};

const TH_STYLE = {
  background: '#f8fafc',
  color: '#475569',
  fontSize: '0.75rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  padding: '0.75rem 1rem',
  textAlign: 'left',
  borderBottom: '1px solid #e2e8f0'
};

const TD_CLIENT_STYLE = {
  padding: '0.85rem 1rem',
  borderBottom: '1px solid #f1f5f9',
  color: '#0f172a',
  fontSize: '0.88rem'
};

const TD_CONTENT_STYLE = {
  padding: '0.85rem 1rem',
  borderBottom: '1px solid #f1f5f9'
};

export function DailyChecklist({ clients = [], initialReport = null, reportDate, onReportDateChange, onSave, isAdmin = false, canEdit = true }) {
  const [draftClients, setDraftClients] = useState([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTask, setActiveTask] = useState('activities');
  const [clientSearch, setClientSearch] = useState('');

  const resetForm = () => {
    const list = clients.map((clientName) => ({
      name: clientName,
      activityYears: {
        y1: { status: '', remarks: '' },
        y2: { status: '', remarks: '' },
        y3: { status: '', remarks: '' },
        y4: { status: '', remarks: '' }
      },
      calendarStatus: '',
      calendarRemarks: '',
      grievanceStatus: '',
      grievance: ''
    }));
    setDraftClients(list);
    setError('');
  };

  // Initialize draft items from clients and existing report (if any)
  useEffect(() => {
    const list = clients.map((clientName) => {
      const existing = (initialReport?.clients || []).find((c) => c.name === clientName);
      return {
        name: clientName,
        activityYears: {
          y1: { status: existing?.activityYears?.y1?.status || '', remarks: existing?.activityYears?.y1?.remarks || '' },
          y2: { status: existing?.activityYears?.y2?.status || '', remarks: existing?.activityYears?.y2?.remarks || '' },
          y3: { status: existing?.activityYears?.y3?.status || '', remarks: existing?.activityYears?.y3?.remarks || '' },
          y4: { status: existing?.activityYears?.y4?.status || '', remarks: existing?.activityYears?.y4?.remarks || '' }
        },
        calendarStatus: existing?.calendarStatus || '',
        calendarRemarks: existing?.calendarRemarks || '',
        grievanceStatus: existing?.grievanceStatus || (existing?.grievance ? 'yes' : ''),
        grievance: existing?.grievance || ''
      };
    });
    setDraftClients(list);
  }, [clients, initialReport]);

  const updateYearStatus = (clientIdx, yearKey, status) => {
    setDraftClients((prev) => {
      const next = [...prev];
      const cur = { ...next[clientIdx].activityYears[yearKey] };
      cur.status = status;
      next[clientIdx].activityYears = { ...next[clientIdx].activityYears, [yearKey]: cur };
      return next;
    });
  };

  const updateYearRemarks = (clientIdx, yearKey, remarks) => {
    setDraftClients((prev) => {
      const next = [...prev];
      next[clientIdx].activityYears[yearKey].remarks = remarks;
      return next;
    });
  };

  const updateCalendarStatus = (clientIdx, status) => {
    setDraftClients((prev) => {
      const next = [...prev];
      next[clientIdx].calendarStatus = status;
      return next;
    });
  };

  const updateCalendarRemarks = (clientIdx, remarks) => {
    setDraftClients((prev) => {
      const next = [...prev];
      next[clientIdx].calendarRemarks = remarks;
      return next;
    });
  };

  const updateGrievanceStatus = (clientIdx, status) => {
    setDraftClients((prev) => {
      const next = [...prev];
      next[clientIdx].grievanceStatus = status;
      if (status !== 'yes') next[clientIdx].grievance = '';
      return next;
    });
  };

  const updateGrievanceText = (clientIdx, text) => {
    setDraftClients((prev) => {
      const next = [...prev];
      next[clientIdx].grievance = text;
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setError('');

    for (const c of draftClients) {
      if (c.grievanceStatus === 'yes' && !c.grievance.trim()) {
        setError(`Please provide grievance details for ${c.name} or set status to No.`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await onSave({
        date: reportDate,
        clients: draftClients
      });
      if (result !== false) {
        resetForm();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (draftClients.length === 0) {
    return <div className="empty-state">No clients assigned yet.</div>;
  }

  const normalizedQuery = clientSearch.trim().toLowerCase();
  const filteredClients = draftClients
    .map((client, idx) => ({ client, idx }))
    .filter(({ client }) => !normalizedQuery || client.name.toLowerCase().includes(normalizedQuery));

  const activeTabIndex = TASK_TABS.findIndex((t) => t.key === activeTask);

  return (
    <form className="stack-lg" onSubmit={handleSubmit} noValidate>
      <section className="card">
        {/* Header + Report Date */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border)', marginBottom: '0.9rem' }}>
          <div>
            <span className="step-tag">Task 1 of 3</span>
            <h3 style={{ marginTop: '0.35rem' }}>Client Activities</h3>
            <p className="muted small-text">
              Check &amp; update whether each assigned client's activities are completed or not (1st, 2nd, 3rd, 4th year).
            </p>
          </div>
        </div>

        {/* Step-by-step Tabs + Client Search */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', background: '#f1f5f9', padding: '0.3rem', borderRadius: '10px' }}>
            {TASK_TABS.map((tab) => {
              const isActive = activeTask === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTask(tab.key)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: isActive ? '#ffffff' : 'transparent',
                    color: isActive ? 'var(--primary)' : '#475569',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.86rem',
                    boxShadow: isActive ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      background: isActive ? 'var(--primary)' : '#cbd5e1',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 700
                    }}
                  >
                    {tab.step}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 220px', maxWidth: '320px' }}>
            <input
              type="text"
              placeholder={`Search colleges (${draftClients.length})...`}
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.6rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '0.86rem',
                outline: 'none'
              }}
            />
            {clientSearch && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setClientSearch('')}
                style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem' }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <fieldset disabled={!canEdit} style={{ border: 'none', padding: 0, margin: 0, display: 'contents' }}>
          {activeTask === 'activities' && (
            <div>
              <p className="muted small-text" style={{ marginTop: 0 }}>
                Update each college&apos;s year-wise activity status (1st, 2nd, 3rd &amp; 4th Year). Remarks are optional.
              </p>
              <div className="table-wrap mt-md" style={TABLE_WRAP_STYLE}>
                <table className="checklist-table" style={TABLE_STYLE}>
                  <thead>
                    <tr>
                      <th style={{ ...TH_STYLE, width: '180px' }}>Client</th>
                      <th style={TH_STYLE}>Year-wise Activity Status (1st, 2nd, 3rd &amp; 4th Year)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                          No colleges match &ldquo;{clientSearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map(({ client, idx }, rowIdx) => (
                        <tr key={client.name} style={{ background: rowIdx % 2 === 1 ? '#fcfdff' : '#ffffff' }}>
                          <td className="col-client" style={{ ...TD_CLIENT_STYLE, verticalAlign: 'top', paddingTop: '1rem' }}>
                            <strong>{client.name}</strong>
                          </td>
                          <td style={{ ...TD_CONTENT_STYLE, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem' }}>
                            {ACTIVITY_YEARS.map((y) => {
                              const yrData = client.activityYears[y.key] || { status: '', remarks: '' };
                              return (
                                <div
                                  key={y.key}
                                  className="activity-year-box"
                                  style={{
                                    padding: '0.6rem 0.7rem',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px'
                                  }}
                                >
                                  <div className="activity-year-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <span className="activity-year-label">{y.label}</span>
                                    <StatusPills
                                      options={STATUS_OPTIONS}
                                      value={yrData.status}
                                      disabled={!canEdit}
                                      onChange={(val) => updateYearStatus(idx, y.key, val)}
                                    />
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="Optional remarks..."
                                    value={yrData.remarks || ''}
                                    disabled={!canEdit}
                                    onChange={(e) => updateYearRemarks(idx, y.key, e.target.value)}
                                    style={{
                                      width: '100%',
                                      marginTop: '0.45rem',
                                      padding: '0.35rem 0.55rem',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                      fontSize: '0.8rem',
                                      background: '#ffffff'
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTask === 'calendar' && (
            <div>
              <p className="muted small-text" style={{ marginTop: 0 }}>
                Update each college&apos;s calendar completion status. Remarks are optional.
              </p>
              <div className="table-wrap mt-md" style={TABLE_WRAP_STYLE}>
                <table className="checklist-table" style={TABLE_STYLE}>
                  <thead>
                    <tr>
                      <th style={{ ...TH_STYLE, width: '180px' }}>Client</th>
                      <th style={TH_STYLE}>Calendar Completion Status &amp; Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                          No colleges match &ldquo;{clientSearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map(({ client, idx }, rowIdx) => (
                        <tr key={client.name} style={{ background: rowIdx % 2 === 1 ? '#fcfdff' : '#ffffff' }}>
                          <td className="col-client" style={{ ...TD_CLIENT_STYLE, verticalAlign: 'middle' }}>
                            <strong>{client.name}</strong>
                          </td>
                          <td style={TD_CONTENT_STYLE}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                              <StatusPills
                                options={STATUS_OPTIONS}
                                value={client.calendarStatus}
                                disabled={!canEdit}
                                onChange={(val) => updateCalendarStatus(idx, val)}
                              />
                              <input
                                type="text"
                                style={{
                                  flex: '1 1 220px',
                                  minWidth: '180px',
                                  padding: '0.4rem 0.6rem',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.84rem',
                                  background: '#ffffff'
                                }}
                                placeholder={`Remarks for ${client.name} (optional)`}
                                value={client.calendarRemarks || ''}
                                onChange={(e) => updateCalendarRemarks(idx, e.target.value)}
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTask === 'grievances' && (
            <div>
              <p className="muted small-text" style={{ marginTop: 0 }}>
                Select Yes or No for grievances. If Yes, typing grievance details is mandatory.
              </p>
              <div className="table-wrap mt-md" style={TABLE_WRAP_STYLE}>
                <table className="checklist-table" style={TABLE_STYLE}>
                  <thead>
                    <tr>
                      <th style={{ ...TH_STYLE, width: '180px' }}>Client</th>
                      <th style={TH_STYLE}>Grievances</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                          No colleges match &ldquo;{clientSearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map(({ client, idx }, rowIdx) => (
                        <tr key={client.name} style={{ background: rowIdx % 2 === 1 ? '#fcfdff' : '#ffffff' }}>
                          <td className="col-client" style={{ ...TD_CLIENT_STYLE, verticalAlign: 'middle' }}>
                            <strong>{client.name}</strong>
                          </td>
                          <td style={TD_CONTENT_STYLE}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                              <StatusPills
                                options={GRIEVANCE_OPTIONS}
                                value={client.grievanceStatus}
                                disabled={!canEdit}
                                onChange={(val) => updateGrievanceStatus(idx, val)}
                              />
                              {client.grievanceStatus === 'yes' && (
                                <input
                                  type="text"
                                  style={{ flex: '1 1 220px', minWidth: '180px' }}
                                  placeholder={`Grievance details for ${client.name} *`}
                                  value={client.grievance}
                                  onChange={(e) => updateGrievanceText(idx, e.target.value)}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </fieldset>

        {/* Step Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={activeTabIndex <= 0}
            onClick={() => setActiveTask(TASK_TABS[activeTabIndex - 1].key)}
          >
            ← Previous Task
          </button>
          <span className="muted small-text">
            Task {activeTabIndex + 1} of {TASK_TABS.length}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={activeTabIndex >= TASK_TABS.length - 1}
            onClick={() => setActiveTask(TASK_TABS[activeTabIndex + 1].key)}
          >
            Next Task →
          </button>
        </div>
      </section>

      {
        canEdit && (
          <div className="submit-bar" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
            {error && <p className="error-text" role="alert">{error}</p>}
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={isSubmitting || activeTabIndex < TASK_TABS.length - 1}
              title={activeTabIndex < TASK_TABS.length - 1 ? 'Complete up to Task 3 to enable submission' : undefined}
            >
              {isSubmitting ? 'Saving...' : isAdmin ? 'Save & Submit (Admin)' : 'Save & Submit Update'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={isSubmitting}>
              Reset Form
            </button>
          </div>
        )
      }
    </form >
  );
}
