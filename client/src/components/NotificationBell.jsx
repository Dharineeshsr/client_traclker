import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  AlertCircle,
  UserCheck,
  Clock,
  CheckCircle2,
  XCircle,
  CheckCheck,
  X
} from 'lucide-react';

function parseSafeJson(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getNotifVisual(type) {
  switch (type) {
    case 'grievance':
      return { Icon: AlertCircle, color: '#dc2626', bg: '#fee2e2', label: 'Grievance' };
    case 'attendance':
      return { Icon: UserCheck, color: '#059669', bg: '#d1fae5', label: 'Attendance' };
    case 'extension_request':
      return { Icon: Clock, color: '#d97706', bg: '#fef3c7', label: 'Extension Req' };
    case 'extension_approved':
      return { Icon: CheckCircle2, color: '#15803d', bg: '#dcfce7', label: 'Approved' };
    case 'extension_rejected':
      return { Icon: XCircle, color: '#b91c1c', bg: '#fee2e2', label: 'Rejected' };
    default:
      return { Icon: Bell, color: '#5945ed', bg: '#ede9fe', label: 'Update' };
  }
}

export function NotificationBell({
  currentUser = null,
  serverNotifications = [],
  reports = [],
  grievanceResolutions = [],
  trainingDetails = [],
  users = [],
  onMarkRead = null,
  onNavigate = null
}) {
  const [open, setOpen] = useState(false);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unread'
  const containerRef = useRef(null);
  const panelRef = useRef(null);

  const userId = currentUser?.id || currentUser?.username || 'user';
  const role = (currentUser?.role || '').toLowerCase();
  const storageKey = `tracker_notif_read_${userId}`;

  const [localReadIds, setLocalReadIds] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      const inTrigger = containerRef.current && containerRef.current.contains(e.target);
      const inPanel = panelRef.current && panelRef.current.contains(e.target);
      if (!inTrigger && !inPanel) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const markLocalRead = (ids) => {
    setLocalReadIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids]));
      try {
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {
        // ignore storage quota errors
      }
      return merged;
    });
  };

  // Build unified notifications list (server DB notifications + derived fallback items)
  const notifications = useMemo(() => {
    const byId = new Map();

    // 1) Server-persisted notifications filtered by role/user
    (serverNotifications || []).forEach((n) => {
      const targetRoles = String(n.targetRoles || '')
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (!targetRoles.includes(role)) return;

      if (role === 'ao') {
        const aoClients = (currentUser?.clients || []).map((c) => c.trim().toLowerCase());
        const matchesUser = n.targetUserId && n.targetUserId === currentUser?.id;
        const matchesCollege =
          !n.targetUserId &&
          n.collegeName &&
          (aoClients.length === 0 || aoClients.includes(n.collegeName.trim().toLowerCase()));
        if (!matchesUser && !matchesCollege && n.targetUserId !== '') return;
      }

      const readByArr = parseSafeJson(n.readBy, []);
      const isRead =
        (Array.isArray(readByArr) && readByArr.includes(userId)) ||
        localReadIds.includes(n.id);

      byId.set(n.id, {
        ...n,
        isRead,
        fromServer: true
      });
    });

    // 2) Derived unresolved grievances (for Admin & Co-ordinator)
    if (role === 'admin' || role === 'coordinator') {
      const resMap = {};
      (grievanceResolutions || []).forEach((r) => {
        resMap[`${r.clientName}__${r.reportDate}`] = r;
      });

      (reports || []).forEach((rep) => {
        const fac = (users || []).find((u) => u.id === rep.facultyId);
        const facName = fac ? fac.name : rep.facultyId || 'Faculty';
        (rep.clients || []).forEach((c) => {
          const gText = (c.grievance || '').trim();
          if (!gText && c.grievanceStatus !== 'yes') return;

          const res = resMap[`${c.name}__${rep.date}`];
          if (res && (res.status === 'solved' || res.status === 'skipped')) return;

          const safeCol = String(c.name || '').replace(/[^a-zA-Z0-9_-]/g, '_');
          const id = `griev_${rep.id}_${safeCol}`;
          if (!byId.has(id)) {
            byId.set(id, {
              id,
              type: 'grievance',
              title: `Grievance Logged — ${c.name}`,
              message: `${gText || 'Grievance flagged'} (${rep.date}) • By ${facName}`,
              collegeName: c.name,
              linkPanel: 'acg',
              linkSubtab: 'grievance',
              createdAt: rep.updatedAt || rep.date,
              isRead: localReadIds.includes(id),
              fromServer: false
            });
          }
        });
      });

      // Pending extension requests for Admin & Co-ordinator
      (trainingDetails || []).forEach((tr) => {
        const reqs = parseSafeJson(tr.extensionRequests, []);
        if (!Array.isArray(reqs)) return;
        reqs.forEach((req) => {
          if (req.status !== 'pending') return;
          const id = `ext_req_${req.id}`;
          if (!byId.has(id)) {
            const reqName = req.requestedByName || req.requestedBy || 'Marking Officer';
            byId.set(id, {
              id,
              type: 'extension_request',
              title: `Extension Requested — ${tr.collegeName}`,
              message: `${reqName} requested extension for ${tr.training || 'Training'}`,
              collegeName: tr.collegeName,
              linkPanel: 'mark-attendance',
              linkSubtab: '',
              createdAt: req.requestedAt || tr.createdAt,
              isRead: localReadIds.includes(id),
              fromServer: false
            });
          }
        });
      });
    }

    // 3) Derived extension approvals/rejections for Marking Officer (AO)
    if (role === 'ao') {
      const aoClients = (currentUser?.clients || []).map((c) => c.trim().toLowerCase());
      (trainingDetails || []).forEach((tr) => {
        const matchesCollege =
          aoClients.length === 0 ||
          aoClients.includes((tr.collegeName || '').trim().toLowerCase()) ||
          tr.assignedAoId === currentUser?.id;
        if (!matchesCollege) return;

        const reqs = parseSafeJson(tr.extensionRequests, []);
        if (!Array.isArray(reqs)) return;
        reqs.forEach((req) => {
          if (req.status !== 'accepted' && req.status !== 'rejected') return;
          if (req.requestedBy && currentUser?.id && req.requestedBy !== currentUser.id) return;

          const id = `ext_dec_${req.id}_${req.status}`;
          if (!byId.has(id)) {
            const approved = req.status === 'accepted';
            byId.set(id, {
              id,
              type: approved ? 'extension_approved' : 'extension_rejected',
              title: `${approved ? 'Extension Approved' : 'Extension Rejected'} — ${tr.collegeName}`,
              message: approved
                ? `${tr.training || 'Training'}: New timing assigned (${req.newTiming || tr.attendanceDeadlineTime || 'Extended'}) by ${req.reviewedBy || 'Co-ordinator'}`
                : `${tr.training || 'Training'}: Extension request rejected by ${req.reviewedBy || 'Co-ordinator'}`,
              collegeName: tr.collegeName,
              linkPanel: 'mark-attendance',
              linkSubtab: '',
              createdAt: req.reviewedAt || req.requestedAt || tr.createdAt,
              isRead: localReadIds.includes(id),
              fromServer: false
            });
          }
        });
      });
    }

    return Array.from(byId.values()).sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return tb - ta;
    });
  }, [
    serverNotifications,
    reports,
    grievanceResolutions,
    trainingDetails,
    users,
    role,
    currentUser,
    userId,
    localReadIds
  ]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const displayed = filterMode === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  const handleClickNotification = (notif) => {
    if (!notif.isRead) {
      markLocalRead([notif.id]);
      if (notif.fromServer && onMarkRead) {
        onMarkRead([notif.id], false);
      }
    }
    setOpen(false);
    if (onNavigate && notif.linkPanel) {
      onNavigate(notif.linkPanel, notif.linkSubtab || '');
    }
  };

  const handleMarkAllRead = () => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length === 0) return;
    markLocalRead(allIds);
    if (onMarkRead) {
      onMarkRead(allIds, true);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications (${unreadCount} unread)`}
        title="Notifications"
        style={{
          position: 'relative',
          width: '38px',
          height: '38px',
          borderRadius: '50%',
          border: open ? '2px solid #5945ed' : '1.5px solid #94a3b8',
          background: open ? '#ede9fe' : '#ffffff',
          color: open ? '#4f39f6' : '#334155',
          boxShadow: open ? '0 0 0 4px rgba(89, 69, 237, 0.18)' : '0 1px 3px rgba(15, 23, 42, 0.08)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          transition: 'all 0.15s ease'
        }}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-3px',
              right: '-3px',
              minWidth: '18px',
              height: '18px',
              padding: '0 5px',
              borderRadius: '999px',
              background: '#ef4444',
              color: '#ffffff',
              fontSize: '0.68rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #ffffff',
              boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: '70px',
              right: '18px',
              width: '380px',
              maxWidth: 'calc(100vw - 24px)',
              maxHeight: 'calc(100vh - 90px)',
              background: '#ffffff',
              borderRadius: '14px',
              border: '2px solid #5945ed',
              boxShadow: '0 22px 50px rgba(15, 23, 42, 0.26), 0 4px 12px rgba(89, 69, 237, 0.14)',
              zIndex: 9999,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '0.8rem 1rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <strong style={{ fontSize: '0.95rem', color: '#1e293b' }}>Notifications</strong>
                {unreadCount > 0 && (
                  <span className="badge-count" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={handleMarkAllRead}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.75rem',
                      color: '#5945ed',
                      fontWeight: 600
                    }}
                  >
                    <CheckCheck size={14} />
                    <span>Mark all read</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  style={{ padding: '0.2rem', color: '#64748b' }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div
              style={{
                padding: '0.45rem 1rem',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                gap: '0.4rem'
              }}
            >
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                style={{
                  padding: '0.22rem 0.65rem',
                  borderRadius: '999px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: filterMode === 'all' ? '#ede9fe' : 'transparent',
                  color: filterMode === 'all' ? '#4f39f6' : '#64748b'
                }}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('unread')}
                style={{
                  padding: '0.22rem 0.65rem',
                  borderRadius: '999px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: filterMode === 'unread' ? '#ede9fe' : 'transparent',
                  color: filterMode === 'unread' ? '#4f39f6' : '#64748b'
                }}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {/* List */}
            <div style={{ flex: 1, maxHeight: '420px', overflowY: 'auto' }}>
              {displayed.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                  <Bell size={26} style={{ color: '#cbd5e1', margin: '0 auto 0.4rem' }} />
                  <div>{filterMode === 'unread' ? 'All caught up!' : 'No notifications yet'}</div>
                </div>
              ) : (
                displayed.map((notif) => {
                  const vis = getNotifVisual(notif.type);
                  const IconComp = vis.Icon;
                  return (
                    <div
                      key={notif.id}
                      onClick={() => handleClickNotification(notif)}
                      style={{
                        padding: '0.75rem 1rem',
                        borderBottom: '1px solid #f1f5f9',
                        display: 'flex',
                        gap: '0.7rem',
                        alignItems: 'flex-start',
                        cursor: 'pointer',
                        background: notif.isRead ? '#ffffff' : '#f5f3ff',
                        transition: 'background 0.15s'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = notif.isRead ? '#ffffff' : '#f5f3ff')}
                    >
                      <span
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '9px',
                          background: vis.bg,
                          color: vis.color,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px'
                        }}
                      >
                        <IconComp size={16} />
                      </span>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                          <span
                            style={{
                              fontWeight: notif.isRead ? 600 : 700,
                              fontSize: '0.82rem',
                              color: '#1e293b',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {notif.title}
                          </span>
                          {!notif.isRead && (
                            <span
                              style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: '#5945ed',
                                flexShrink: 0
                              }}
                            />
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: '0.77rem',
                            color: '#475569',
                            marginTop: '2px',
                            lineHeight: 1.35
                          }}
                        >
                          {notif.message}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            marginTop: '4px',
                            fontSize: '0.7rem',
                            color: '#94a3b8'
                          }}
                        >
                          <span
                            style={{
                              background: vis.bg,
                              color: vis.color,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              fontWeight: 700
                            }}
                          >
                            {vis.label}
                          </span>
                          <span>{formatTimeAgo(notif.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
