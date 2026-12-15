import React, { useState, useEffect } from 'react';

const ACTIVITY_YEARS = [
  { key: 'y1', label: '1st Year' },
  { key: 'y2', label: '2nd Year' },
  { key: 'y3', label: '3rd Year' },
  { key: 'y4', label: '4th Year' }
];

export function DailyChecklist({ clients = [], initialReport = null, reportDate, onReportDateChange, onSave, isAdmin = false, canEdit = true }) {
  const [draftClients, setDraftClients] = useState([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  return (
    <form className="stack-lg" onSubmit={handleSubmit} noValidate>
      <fieldset disabled={!canEdit} style={{ border: 'none', padding: 0, margin: 0, display: 'contents' }}>
      {/* TASK 1: CLIENT ACTIVITIES (Merged Header & Task 1) */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border)', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ margin: '0 0 0.2rem 0', fontSize: '1.1rem', fontWeight: 700 }}>
              {isAdmin ? 'Log Daily Tasks for Colleges' : 'Complete All 3 Tasks (Activities, Calendar, Grievances)'}
              {!canEdit && (
                <span className="badge" style={{ marginLeft: '0.5rem', background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                  👁️ View Only
                </span>
              )}
            </h3>
            <p className="muted small-text" style={{ margin: 0 }}>
              {isAdmin
                ? 'Select report date and complete activities, calendar & grievances.'
                : 'Fill status updates for your assigned colleges.'}
            </p>
          </div>
          {onReportDateChange && (
            <div className="field inline-date" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label style={{ fontWeight: 600, fontSize: '0.88rem' }}>Report Date:</label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => onReportDateChange(e.target.value)}
                style={{ padding: '0.4rem 0.65rem', borderRadius: '6px' }}
              />
            </div>
          )}
        </div>

        <div>
          <span className="step-tag">Task 1 of 3</span>
          <h3 style={{ marginTop: '0.35rem' }}>Client Activities</h3>
          <p className="muted small-text">
            Check &amp; update whether each assigned client's activities are completed or not (1st, 2nd, 3rd, 4th year).
          </p>
        </div>

        <div className="table-wrap mt-md">
          <table className="checklist-table">
            <thead>
              <tr>
                <th style={{ width: '160px' }}>Client</th>
                <th>Year-wise Activity Status (1st, 2nd, 3rd &amp; 4th Year)</th>
              </tr>
            </thead>
            <tbody>
              {draftClients.map((client, idx) => (
                <tr key={client.name}>
                  <td className="col-client" style={{ verticalAlign: 'top', paddingTop: '1rem' }}>
                    <strong>{client.name}</strong>
                  </td>
                  <td>
                    {ACTIVITY_YEARS.map((y) => {
                      const yrData = client.activityYears[y.key] || { status: '', remarks: '' };
                      return (
                        <div key={y.key} className="activity-year-box">
                          <div className="activity-year-header">
                            <span className="activity-year-label">{y.label}</span>
                            <div className="status-group">
                              <label className="choice-card">
                                <input
                                  type="radio"
                                  name={`actYearStatus-${idx}-${y.key}`}
                                  value="not_initiated"
                                  checked={yrData.status === 'not_initiated'}
                                  onChange={() => updateYearStatus(idx, y.key, 'not_initiated')}
                                />
                                <span>Not Initiated</span>
                              </label>
                              <label className="choice-card">
                                <input
                                  type="radio"
                                  name={`actYearStatus-${idx}-${y.key}`}
                                  value="ongoing"
                                  checked={yrData.status === 'ongoing'}
                                  onChange={() => updateYearStatus(idx, y.key, 'ongoing')}
                                />
                                <span style={{ color: '#d97706', fontWeight: 600 }}>Ongoing</span>
                              </label>
                              <label className="choice-card">
                                <input
                                  type="radio"
                                  name={`actYearStatus-${idx}-${y.key}`}
                                  value="completed"
                                  checked={yrData.status === 'completed'}
                                  onChange={() => updateYearStatus(idx, y.key, 'completed')}
                                />
                                <span style={{ color: 'var(--success)', fontWeight: 600 }}>Completed</span>
                              </label>
                              <label className="choice-card">
                                <input
                                  type="radio"
                                  name={`actYearStatus-${idx}-${y.key}`}
                                  value=""
                                  checked={!yrData.status}
                                  onChange={() => updateYearStatus(idx, y.key, '')}
                                />
                                <span className="muted">None / Skip</span>
                              </label>
                            </div>
                          </div>
                          <div style={{ marginTop: '0.4rem' }}>
                            <input
                              type="text"
                              placeholder={`General remarks for ${client.name} (${y.label}) - Optional`}
                              value={yrData.remarks || ''}
                              onChange={(e) => updateYearRemarks(idx, y.key, e.target.value)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* TASK 2: CALENDAR */}
      <section className="card">
        <span className="step-tag">Task 2 of 3</span>
        <h3>Calendar</h3>
        <p className="muted small-text">
          Check &amp; update whether each client's calendar is completed or not. Remarks are mandatory if Not Completed.
        </p>

        <div className="table-wrap mt-md">
          <table className="checklist-table">
            <thead>
              <tr>
                <th style={{ width: '160px' }}>Client</th>
                <th>Calendar Completion Status &amp; Remarks</th>
              </tr>
            </thead>
            <tbody>
              {draftClients.map((client, idx) => (
                <tr key={client.name}>
                  <td className="col-client" style={{ verticalAlign: 'top', paddingTop: '1rem' }}>
                    <strong>{client.name}</strong>
                  </td>
                  <td>
                    <div className="status-group">
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`calStatus-${idx}`}
                          value="not_initiated"
                          checked={client.calendarStatus === 'not_initiated'}
                          onChange={() => updateCalendarStatus(idx, 'not_initiated')}
                        />
                        <span>Not Initiated</span>
                      </label>
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`calStatus-${idx}`}
                          value="ongoing"
                          checked={client.calendarStatus === 'ongoing'}
                          onChange={() => updateCalendarStatus(idx, 'ongoing')}
                        />
                        <span style={{ color: '#d97706', fontWeight: 600 }}>Ongoing</span>
                      </label>
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`calStatus-${idx}`}
                          value="completed"
                          checked={client.calendarStatus === 'completed'}
                          onChange={() => updateCalendarStatus(idx, 'completed')}
                        />
                        <span style={{ color: 'var(--success)', fontWeight: 600 }}>Completed</span>
                      </label>
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`calStatus-${idx}`}
                          value=""
                          checked={!client.calendarStatus}
                          onChange={() => updateCalendarStatus(idx, '')}
                        />
                        <span className="muted">None / Skip</span>
                      </label>
                    </div>
                    <div style={{ marginTop: '0.4rem' }}>
                      <input
                        type="text"
                        placeholder={`General remarks for ${client.name} (Calendar) - Optional`}
                        value={client.calendarRemarks || ''}
                        onChange={(e) => updateCalendarRemarks(idx, e.target.value)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* TASK 3: GRIEVANCES */}
      <section className="card">
        <span className="step-tag">Task 3 of 3</span>
        <h3>Grievances</h3>
        <p className="muted small-text">
          Select Yes or No for grievances. If Yes, typing grievance details is mandatory.
        </p>

        <div className="table-wrap mt-md">
          <table className="checklist-table">
            <thead>
              <tr>
                <th style={{ width: '160px' }}>Client</th>
                <th>Grievances</th>
              </tr>
            </thead>
            <tbody>
              {draftClients.map((client, idx) => (
                <tr key={client.name}>
                  <td className="col-client" style={{ verticalAlign: 'top', paddingTop: '1rem' }}>
                    <strong>{client.name}</strong>
                  </td>
                  <td>
                    <div className="status-group">
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`grievStatus-${idx}`}
                          value="yes"
                          checked={client.grievanceStatus === 'yes'}
                          onChange={() => updateGrievanceStatus(idx, 'yes')}
                        />
                        <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Yes</span>
                      </label>
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`grievStatus-${idx}`}
                          value="no"
                          checked={client.grievanceStatus === 'no'}
                          onChange={() => updateGrievanceStatus(idx, 'no')}
                        />
                        <span>No</span>
                      </label>
                      <label className="choice-card">
                        <input
                          type="radio"
                          name={`grievStatus-${idx}`}
                          value=""
                          checked={!client.grievanceStatus}
                          onChange={() => updateGrievanceStatus(idx, '')}
                        />
                        <span className="muted">None / Skip</span>
                      </label>
                    </div>
                    {client.grievanceStatus === 'yes' && (
                      <div style={{ marginTop: '0.35rem' }}>
                        <textarea
                          rows={2}
                          placeholder={`Grievance details for ${client.name} *`}
                          value={client.grievance}
                          onChange={(e) => updateGrievanceText(idx, e.target.value)}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </fieldset>

      {canEdit && (
        <div className="submit-bar" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          {error && <p className="error-text" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : isAdmin ? 'Save & Submit (Admin)' : 'Save & Submit Update'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={isSubmitting}>
            Reset Form
          </button>
        </div>
      )}
    </form>
  );
}
