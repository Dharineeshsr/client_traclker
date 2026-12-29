import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, XCircle, MinusCircle, Building2, Calendar, Save, Check, Lock, Trash2 } from 'lucide-react';

function formatGrievanceTimestamp(isoStr) {
  if (!isoStr) return '';
  let normalized = String(isoStr).trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(normalized)) {
    normalized = normalized.replace(' ', 'T') + 'Z';
  }
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function AddressingGrievance({
  reports = [],
  users = [],
  resolutions = [],
  onSaveResolution,
  onDeleteGrievance,
  onBulkDeleteGrievances,
  currentUser = null,
  canEdit = true
}) {
  const [filterCollege, setFilterCollege] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'solved' | 'not_solved' | 'skipped'
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Map of existing resolutions by `clientName__reportDate`
  const resolutionMap = {};
  (resolutions || []).forEach((r) => {
    resolutionMap[`${r.clientName}__${r.reportDate}`] = r;
  });

  // Build a flat list of all grievances from all reports
  const allGrievanceItems = [];
  reports.forEach((rep) => {
    const faculty = (users || []).find((u) => u.id === rep.facultyId);
    const facultyName = faculty ? faculty.name : rep.facultyId;

    (rep.clients || []).forEach((c) => {
      const grievanceText = (c.grievance || '').trim();
      if (!grievanceText) return;

      const key = `${c.name}__${rep.date}`;
      const res = resolutionMap[key] || {};
      const isSaved = !!res.id || (res.status && res.status !== 'not_solved') || !!(res.remarks && res.remarks.trim());
      const status = res.status || 'not_solved'; // default to 'not_solved'
      const remarks = res.remarks || '';

      allGrievanceItems.push({
        id: `${rep.id}-${c.name}`,
        reportId: rep.id,
        date: rep.date,
        collegeName: c.name,
        facultyName,
        facultyDepartment: faculty ? faculty.department : '',
        grievance: grievanceText,
        status,
        remarks,
        isSaved,
        updatedAt: res.updatedAt || rep.updatedAt || '',
        updatedBy: res.updatedBy || ''
      });
    });
  });

  // Extract unique colleges and dates for filters
  const uniqueColleges = Array.from(new Set(allGrievanceItems.map((g) => g.collegeName))).sort();

  // Apply filters
  const filteredItems = allGrievanceItems.filter((item) => {
    if (filterCollege !== 'all' && item.collegeName !== filterCollege) return false;
    if (filterDate && item.date !== filterDate) return false;
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.collegeName.toLowerCase().includes(q) ||
        item.grievance.toLowerCase().includes(q) ||
        item.remarks.toLowerCase().includes(q) ||
        item.facultyName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Sort by date descending, then college name
  filteredItems.sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return a.collegeName.localeCompare(b.collegeName);
  });

  // Local state for pending remarks input and local pending status per item
  const [editingRemarks, setEditingRemarks] = useState({});
  const [pendingStatus, setPendingStatus] = useState({});
  const [lockedItemIds, setLockedItemIds] = useState({});
  const [savedSuccessId, setSavedSuccessId] = useState(null);

  const handleStatusChange = (item, newStatus) => {
    if (!canEdit) return;
    setPendingStatus((prev) => ({ ...prev, [item.id]: newStatus }));
  };

  const handleSaveEntry = (item) => {
    if (!canEdit) return;
    const chosenStatus = pendingStatus[item.id] || item.status || 'not_solved';
    const currentRemarks = editingRemarks[item.id] !== undefined ? editingRemarks[item.id] : item.remarks;
    onSaveResolution({
      clientName: item.collegeName,
      reportDate: item.date,
      status: chosenStatus,
      remarks: currentRemarks,
      updatedBy: currentUser ? currentUser.name : 'Admin'
    });
    setLockedItemIds((prev) => ({ ...prev, [item.id]: true }));
    setSavedSuccessId(item.id);
  };

  // Counts for summary pills
  const totalCount = allGrievanceItems.length;
  const solvedCount = allGrievanceItems.filter((g) => g.status === 'solved').length;
  const notSolvedCount = allGrievanceItems.filter((g) => g.status === 'not_solved').length;
  const skippedCount = allGrievanceItems.filter((g) => g.status === 'skipped').length;

  return (
    <div className="card">
      <div className="card-head wrap" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.2rem' }}>
        <div>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <AlertCircle size={18} style={{ color: '#ef4444' }} />
            <span>Addressing Grievances</span>
            {!canEdit && (
              <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                👁️ View Only
              </span>
            )}
          </h3>
          <p className="muted small-text" style={{ margin: '0.25rem 0 0' }}>
            College-wise and date-wise grievance tracking with Solved, Not Solved, and Skipped resolution controls.
          </p>
        </div>

        {/* Status Count Badges */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="badge badge-neutral" style={{ padding: '0.35rem 0.65rem' }}>Total: {totalCount}</span>
          <span className="badge badge-success" style={{ padding: '0.35rem 0.65rem' }}>Solved: {solvedCount}</span>
          <span className="badge badge-danger" style={{ padding: '0.35rem 0.65rem' }}>Not Solved: {notSolvedCount}</span>
          <span className="badge" style={{ padding: '0.35rem 0.65rem', background: '#e2e8f0', color: '#475569' }}>Skipped: {skippedCount}</span>
        </div>
      </div>

      {/* College-wise & Date-wise Filter Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.8rem',
          padding: '0.8rem',
          background: '#f8fafc',
          borderRadius: '8px',
          marginBottom: '1.2rem',
          border: '1px solid #e2e8f0'
        }}
      >
        <div className="field">
          <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Filter by College</label>
          <select
            value={filterCollege}
            onChange={(e) => setFilterCollege(e.target.value)}
            style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          >
            <option value="all">All Colleges ({uniqueColleges.length})</option>
            {uniqueColleges.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Filter by Date</label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          />
        </div>

        <div className="field">
          <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Filter by Status</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          >
            <option value="all">All Statuses</option>
            <option value="not_solved">Not Solved</option>
            <option value="solved">Solved</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>

        <div className="field">
          <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Search</label>
          <input
            type="text"
            placeholder="Search grievance or remarks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          />
        </div>
      </div>

      {/* Grievances List Table */}
      {canEdit && onBulkDeleteGrievances && selectedIds.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.6rem' }}>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              const selectedItems = filteredItems.filter((item) => selectedIds.includes(item.id));
              onBulkDeleteGrievances(selectedItems);
              setSelectedIds([]);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Trash2 size={13} />
            <span>Delete Selected ({selectedIds.length})</span>
          </button>
        </div>
      )}

      <div className="table-wrap">
        {filteredItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem', textAlign: 'center' }}>
            No grievances found matching the selected filters.
          </div>
        ) : (
          <table className="checklist-table">
            <thead>
              <tr>
                {canEdit && onBulkDeleteGrievances && (
                  <th style={{ width: '36px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all grievances"
                      checked={
                        filteredItems.length > 0 &&
                        filteredItems.every((item) => selectedIds.includes(item.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(filteredItems.map((item) => item.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                      style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                    />
                  </th>
                )}
                <th style={{ width: '110px' }}>Date</th>
                <th style={{ width: '140px' }}>College Name</th>
                <th style={{ width: '140px' }}>Reported By</th>
                <th style={{ minWidth: '220px' }}>Grievance Description</th>
                <th style={{ width: '220px' }}>Resolution Status</th>
                <th style={{ minWidth: '220px' }}>Resolution Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const currentRemarkVal =
                  editingRemarks[item.id] !== undefined ? editingRemarks[item.id] : item.remarks;
                const isItemLocked = !canEdit || !!lockedItemIds[item.id] || item.isSaved;
                const activeStatus = pendingStatus[item.id] || item.status;

                return (
                  <tr key={item.id} style={{ verticalAlign: 'top', background: isItemLocked ? '#fafafa' : 'transparent' }}>
                    {canEdit && onBulkDeleteGrievances && (
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Select grievance for ${item.collegeName}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((id) => id !== item.id)
                                : [...prev, item.id]
                            )
                          }
                          style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                        />
                      </td>
                    )}
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Calendar size={13} className="muted" />
                        {item.date}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--primary-color, #1e40af)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Building2 size={14} />
                        {item.collegeName}
                      </span>
                    </td>
                    <td>
                      <div>{item.facultyName}</div>
                      {item.facultyDepartment && (
                        <div className="muted small-text">{item.facultyDepartment}</div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'normal', wordBreak: 'break-word', color: '#b91c1c', fontWeight: 500 }}>
                      <div style={{ background: '#fef2f2', padding: '0.5rem 0.75rem', borderRadius: '6px', borderLeft: '3px solid #ef4444' }}>
                        {item.grievance}
                      </div>
                    </td>
                    <td>
                      {/* Solved / Not Solved / Skipped Radio Toggle Buttons */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'inline-flex', gap: '0.25rem', background: '#f1f5f9', padding: '0.2rem', borderRadius: '6px', opacity: isItemLocked ? 0.75 : 1 }}>
                          <button
                            type="button"
                            disabled={isItemLocked}
                            onClick={() => handleStatusChange(item, 'solved')}
                            style={{
                              flex: 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.25rem',
                              padding: '0.35rem 0.5rem',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              borderRadius: '4px',
                              border: 'none',
                              cursor: isItemLocked ? 'not-allowed' : 'pointer',
                              background: activeStatus === 'solved' ? '#10b981' : 'transparent',
                              color: activeStatus === 'solved' ? '#fff' : '#475569',
                              boxShadow: activeStatus === 'solved' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <CheckCircle2 size={13} />
                            <span>Solved</span>
                          </button>
                          <button
                            type="button"
                            disabled={isItemLocked}
                            onClick={() => handleStatusChange(item, 'not_solved')}
                            style={{
                              flex: 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.25rem',
                              padding: '0.35rem 0.5rem',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              borderRadius: '4px',
                              border: 'none',
                              cursor: isItemLocked ? 'not-allowed' : 'pointer',
                              background: activeStatus === 'not_solved' ? '#ef4444' : 'transparent',
                              color: activeStatus === 'not_solved' ? '#fff' : '#475569',
                              boxShadow: activeStatus === 'not_solved' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <XCircle size={13} />
                            <span>Not Solved</span>
                          </button>
                          <button
                            type="button"
                            disabled={isItemLocked}
                            onClick={() => handleStatusChange(item, 'skipped')}
                            style={{
                              flex: 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.25rem',
                              padding: '0.35rem 0.5rem',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              borderRadius: '4px',
                              border: 'none',
                              cursor: isItemLocked ? 'not-allowed' : 'pointer',
                              background: activeStatus === 'skipped' ? '#64748b' : 'transparent',
                              color: activeStatus === 'skipped' ? '#fff' : '#475569',
                              boxShadow: activeStatus === 'skipped' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <MinusCircle size={13} />
                            <span>Skipped</span>
                          </button>
                        </div>
                        {item.updatedBy && (
                          <span className="muted small-text" style={{ fontSize: '0.72rem' }}>
                            Updated by {item.updatedBy}
                            {item.updatedAt ? ` · ${formatGrievanceTimestamp(item.updatedAt)}` : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      {/* Remarks filling options for any label chosen */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <textarea
                          disabled={isItemLocked}
                          placeholder={
                            activeStatus === 'solved'
                              ? 'Enter remarks on how it was solved...'
                              : activeStatus === 'skipped'
                              ? 'Enter reason for skipping...'
                              : 'Enter remarks or action plan...'
                          }
                          rows={2}
                          value={currentRemarkVal}
                          onChange={(e) =>
                            setEditingRemarks({ ...editingRemarks, [item.id]: e.target.value })
                          }
                          style={{
                            width: '100%',
                            fontSize: '0.84rem',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            resize: isItemLocked ? 'none' : 'vertical',
                            boxSizing: 'border-box',
                            background: isItemLocked ? '#f1f5f9' : '#ffffff',
                            color: isItemLocked ? '#334155' : 'inherit',
                            cursor: isItemLocked ? 'not-allowed' : 'text'
                          }}
                        />
                        {!canEdit ? (
                          <span style={{ alignSelf: 'flex-end', fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                            View Only
                          </span>
                        ) : isItemLocked ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem' }}>
                            <div
                              style={{
                                fontSize: '0.75rem',
                                color: '#059669',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                fontWeight: 600,
                                padding: '0.2rem 0.4rem',
                                background: '#ecfdf5',
                                borderRadius: '4px',
                                border: '1px solid #a7f3d0'
                              }}
                            >
                              <Lock size={12} />
                              <span>Saved &amp; Locked</span>
                            </div>
                            {onDeleteGrievance && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onDeleteGrievance(item)}
                                title="Delete grievance"
                                style={{
                                  fontSize: '0.78rem',
                                  padding: '0.25rem 0.5rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  color: '#dc2626'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem' }}>
                            {onDeleteGrievance && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onDeleteGrievance(item)}
                                title="Delete grievance"
                                style={{
                                  fontSize: '0.78rem',
                                  padding: '0.3rem 0.55rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  color: '#dc2626'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSaveEntry(item)}
                              style={{
                                fontSize: '0.78rem',
                                padding: '0.3rem 0.75rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                borderRadius: '6px'
                              }}
                            >
                              {savedSuccessId === item.id ? (
                                <>
                                  <Check size={13} />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <Save size={13} />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          </div>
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
  );
}

