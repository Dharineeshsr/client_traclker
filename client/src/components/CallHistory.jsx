import React, { useState, useEffect, useMemo } from 'react';
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Plus,
  Search,
  Edit,
  Trash2,
  X,
  Calendar as CalendarIcon,
  Clock,
  Building,
  User
} from 'lucide-react';
import { fetchCallLogs, saveCallLog, deleteCallLog, bulkDeleteCallLogs } from '../services/api';

function getTodayISO() {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function CallHistory({
  allColleges = [],
  currentUser = null,
  canCreate = true,
  canUpdate = true,
  canDelete = true
}) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    callDate: getTodayISO(),
    callTime: '',
    clientName: '',
    contactPerson: '',
    phoneNumber: '',
    callType: 'Outbound',
    purpose: '',
    outcome: '',
    notes: ''
  });

  const clientOptions = useMemo(() => {
    return (allColleges || [])
      .map((c) => (typeof c === 'string' ? c : c?.clientName || c?.client_name || c?.name || c?.collegeName || ''))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [allColleges]);

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchCallLogs();
      setLogs(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Failed to load call logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      callDate: getTodayISO(),
      callTime: '',
      clientName: '',
      contactPerson: '',
      phoneNumber: '',
      callType: 'Outbound',
      purpose: '',
      outcome: '',
      notes: ''
    });
  };

  const handleOpenNew = () => {
    resetForm();
    setShowForm(true);
  };

  const handleEdit = (log) => {
    setEditingId(log.id);
    setForm({
      callDate: (log.callDate || getTodayISO()).slice(0, 10),
      callTime: log.callTime || '',
      clientName: log.clientName || '',
      contactPerson: log.contactPerson || '',
      phoneNumber: log.phoneNumber || '',
      callType: log.callType === 'Inbound' ? 'Inbound' : 'Outbound',
      purpose: log.purpose || '',
      outcome: log.outcome || '',
      notes: log.notes || ''
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.callDate || !form.clientName || !form.purpose.trim()) {
      setError('Date, Client Name, and Purpose are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await saveCallLog({
        ...(editingId ? { id: editingId } : {}),
        ...form,
        loggedBy: currentUser?.name || currentUser?.username || ''
      });
      setLogs((prev) => {
        const exists = prev.some((l) => l.id === saved.id);
        if (exists) {
          return prev.map((l) => (l.id === saved.id ? saved : l));
        }
        return [saved, ...prev];
      });
      setShowForm(false);
      resetForm();
    } catch (err) {
      setError(err.message || 'Failed to save call log');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (log) => {
    if (!window.confirm(`Delete call log for ${log.clientName} on ${log.callDate}?`)) return;
    try {
      await deleteCallLog(log.id);
      setSelectedIds((prev) => prev.filter((id) => id !== log.id));
      setLogs((prev) => prev.filter((l) => l.id !== log.id));
    } catch (err) {
      setError(err.message || 'Failed to delete call log');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected call log(s)?`)) return;
    try {
      await bulkDeleteCallLogs(selectedIds);
      setLogs((prev) => prev.filter((l) => !selectedIds.includes(l.id)));
      setSelectedIds([]);
    } catch (err) {
      setError(err.message || 'Failed to delete call logs');
    }
  };

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (clientFilter !== 'all' && (l.clientName || '') !== clientFilter) return false;
      if (typeFilter !== 'all' && (l.callType || 'Outbound') !== typeFilter) return false;
      if (dateFilter && (l.callDate || '').slice(0, 10) !== dateFilter) return false;
      if (q) {
        const hay = `${l.clientName || ''} ${l.contactPerson || ''} ${l.phoneNumber || ''} ${l.purpose || ''} ${l.outcome || ''} ${l.notes || ''} ${l.loggedBy || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, clientFilter, typeFilter, dateFilter]);

  return (
    <div className="stack-md">
      {/* Header & Filters */}
      <div
        className="card"
        style={{
          padding: '1rem 1.2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Phone size={18} className="text-primary" />
              <span>Day-to-Day Client Call History</span>
            </h3>
            <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
              Log daily calls with clients, contact person, purpose, outcome, and follow-up notes.
            </p>
          </div>
          {canCreate && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => (showForm ? setShowForm(false) : handleOpenNew())}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              {showForm ? <X size={15} /> : <Plus size={15} />}
              <span>{showForm ? 'Close Form' : 'Log Call'}</span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.75rem',
            alignItems: 'center'
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              placeholder="Search client, contact, purpose..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', paddingLeft: '2rem' }}
            />
          </div>
          <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
            <option value="all">All Clients</option>
            {clientOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All Call Types</option>
            <option value="Outbound">Outgoing</option>
            <option value="Inbound">Incoming</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            title="Filter by call date"
          />
        </div>
      </div>

      {error && (
        <div className="card" style={{ borderLeft: '4px solid #ef4444', color: '#b91c1c', padding: '0.75rem 1rem' }}>
          {error}
        </div>
      )}

      {/* Log / Edit Call Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="card"
          style={{
            padding: '1.15rem 1.25rem',
            borderLeft: '4px solid var(--primary)',
            background: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ margin: 0 }}>{editingId ? 'Edit Call Log' : 'Log New Client Call'}</h4>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowForm(false); resetForm(); }}>
              <X size={16} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
              gap: '0.85rem 1rem',
              alignItems: 'end'
            }}
          >
            <div className="field">
              <label>Call Date *</label>
              <input
                type="date"
                required
                value={form.callDate}
                onChange={(e) => setForm({ ...form, callDate: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Call Time</label>
              <input
                type="time"
                value={form.callTime}
                onChange={(e) => setForm({ ...form, callTime: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Client Name *</label>
              <select
                required
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              >
                <option value="">-- Select Client --</option>
                {clientOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Call Type</label>
              <select
                value={form.callType}
                onChange={(e) => setForm({ ...form, callType: e.target.value })}
              >
                <option value="Outbound">Outbound</option>
                <option value="Inbound">Inbound</option>
              </select>
            </div>

            <div className="field">
              <label>Contact Person</label>
              <input
                type="text"
                placeholder="e.g. Placement Officer / HOD"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Phone Number</label>
              <input
                type="text"
                placeholder="e.g. 9876543210"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </div>

            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label>Purpose of Call *</label>
              <input
                type="text"
                required
                placeholder="e.g. Schedule confirmation, Attendance follow-up, Billing..."
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              />
            </div>

            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Detailed Notes</label>
              <textarea
                rows={2}
                placeholder="Additional discussion points or remarks..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => { setShowForm(false); resetForm(); }}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Call Log' : 'Save Call Log'}
            </button>
          </div>
        </form>
      )}

      {/* Call Logs Table */}
      {selectedIds.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.6rem' }}>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={handleBulkDelete}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Trash2 size={13} />
            <span>Delete Selected ({selectedIds.length})</span>
          </button>
        </div>
      )}
      <div className="card" style={{ padding: '0.75rem 1rem', overflowX: 'auto' }}>
        {loading ? (
          <p className="muted" style={{ padding: '1rem 0' }}>Loading call history...</p>
        ) : filteredLogs.length === 0 ? (
          <p className="muted" style={{ padding: '1.5rem 0', textAlign: 'center' }}>
            No call logs found. Click <strong>Log Call</strong> to add your first entry.
          </p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '36px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    aria-label="Select all call logs"
                    checked={
                      filteredLogs.length > 0 &&
                      filteredLogs.every((l) => selectedIds.includes(l.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(filteredLogs.map((l) => l.id));
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                  />
                </th>
                <th>Date &amp; Time</th>
                <th>Type</th>
                <th>Client</th>
                <th>Contact</th>
                <th>Purpose</th>
                <th>Outcome / Notes</th>
                <th>Logged By</th>
                {(canUpdate || canDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      aria-label={`Select call log for ${log.clientName}`}
                      checked={selectedIds.includes(log.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(log.id)
                            ? prev.filter((id) => id !== log.id)
                            : [...prev, log.id]
                        )
                      }
                      style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                      <CalendarIcon size={13} className="text-muted" />
                      <span>{log.callDate}</span>
                    </div>
                    {log.callTime && (
                      <div className="small-text muted" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.15rem' }}>
                        <Clock size={12} />
                        <span>{log.callTime}</span>
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className="badge"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        background: log.callType === 'Inbound' ? '#dbeafe' : '#ede9fe',
                        color: log.callType === 'Inbound' ? '#1d4ed8' : '#6d28d9',
                        fontWeight: 600
                      }}
                    >
                      {log.callType === 'Inbound' ? <PhoneIncoming size={12} /> : <PhoneOutgoing size={12} />}
                      <span>{log.callType === 'Inbound' ? 'Incoming' : 'Outgoing'}</span>
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                      <Building size={13} className="text-muted" />
                      <span>{log.clientName}</span>
                    </div>
                  </td>
                  <td>
                    {log.contactPerson || log.phoneNumber ? (
                      <div>
                        {log.contactPerson && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: 500 }}>
                            <User size={12} className="text-muted" />
                            <span>{log.contactPerson}</span>
                          </div>
                        )}
                        {log.phoneNumber && (
                          <div className="small-text muted">{log.phoneNumber}</div>
                        )}
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td style={{ maxWidth: '220px' }}>{log.purpose}</td>
                  <td style={{ maxWidth: '260px' }}>
                    {log.outcome && <div style={{ fontWeight: 500 }}>{log.outcome}</div>}
                    {log.notes && <div className="small-text muted">{log.notes}</div>}
                    {!log.outcome && !log.notes && <span className="muted">—</span>}
                  </td>
                  <td className="small-text muted">{log.loggedBy || '—'}</td>
                  {(canUpdate || canDelete) && (
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {canUpdate && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleEdit(log)}
                          title="Edit call log"
                          style={{ marginRight: '0.25rem' }}
                        >
                          <Edit size={13} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleDelete(log)}
                          title="Delete call log"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
