import React, { useState } from 'react';
import { ShieldCheck, Save, RotateCcw, Eye, Pencil, PlusCircle, Trash2 } from 'lucide-react';

export const CRUD_MARKER = '_crud';
export const MODES_MARKER = '_modes';
export const CRUD_ACTIONS = ['create', 'read', 'update', 'delete'];

export const getEditKey = (pageId) => `${pageId}:edit`;
export const getCrudKey = (pageId, action) => (action === 'read' ? pageId : `${pageId}:${action}`);

export const SYSTEM_MENU_TREE = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'LayoutDashboard',
    actions: ['read'],
    subPages: [
      { id: 'dashboard_acg', label: 'ACG Dashboard (Activities & Grievances Overview)', actions: ['read'] },
      { id: 'dashboard_training', label: 'Training Dashboard (Metrics & Coverage)', actions: ['read'] }
    ]
  },
  {
    id: 'acg',
    label: 'ACG Details',
    icon: 'ClipboardList',
    actions: ['create', 'read', 'update'],
    subPages: [
      { id: 'acg_log', label: 'Log Daily Tasks', actions: ['create', 'read', 'update'] },
      { id: 'acg_submissions', label: 'Previous Submissions', actions: ['read'] },
      { id: 'acg_grievance', label: 'Addressing Grievance', actions: ['read', 'update'] }
    ]
  },
  {
    id: 'training',
    label: 'Training Details',
    icon: 'GraduationCap',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: [
      { id: 'training_schedule', label: 'Training Schedule (Rich Doc Editor)', actions: ['read', 'update'] },
      { id: 'training_online', label: 'Online Training', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'training_offline', label: 'Offline Training', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'training_mark', label: 'Mark Attendance', actions: ['create', 'read', 'update'] },
      { id: 'training_summary', label: 'Attendance Summary & Analytics', actions: ['read'] }
    ]
  },
  {
    id: 'visits',
    label: 'College Visits',
    icon: 'MapPin',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: [
      { id: 'visits_inbound', label: 'Inbound Visits', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'visits_outbound', label: 'Outbound Visits', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'visits_notes', label: 'Visit Notes & Documents', actions: ['create', 'read', 'update', 'delete'] }
    ]
  },
  {
    id: 'navigator',
    label: 'Easy Navigator',
    icon: 'Compass',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: []
  },
  {
    id: 'calendar',
    label: 'Calendar',
    icon: 'Calendar',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: []
  },
  {
    id: 'master-filter',
    label: 'Master Filter',
    icon: 'Filter',
    actions: ['read'],
    subPages: []
  },
  {
    id: 'users',
    label: 'Manage Users',
    icon: 'Users',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: []
  }
];

export const ALL_SYSTEM_PAGES = [];
const PAGE_META_MAP = {};
SYSTEM_MENU_TREE.forEach((menu) => {
  const menuActions = menu.actions || ['read'];
  const meta = { id: menu.id, label: menu.label, isMain: true, actions: menuActions };
  ALL_SYSTEM_PAGES.push(meta);
  PAGE_META_MAP[menu.id] = meta;

  (menu.subPages || []).forEach((sub) => {
    const subActions = sub.actions || ['read'];
    const subMeta = {
      id: sub.id,
      label: `${menu.label} → ${sub.label}`,
      isMain: false,
      parentId: menu.id,
      actions: subActions
    };
    ALL_SYSTEM_PAGES.push(subMeta);
    PAGE_META_MAP[sub.id] = subMeta;
  });
});

function buildCrudList(entries) {
  const keys = new Set([CRUD_MARKER]);
  entries.forEach(([pageId, actions]) => {
    actions.forEach((act) => keys.add(getCrudKey(pageId, act)));
  });
  return Array.from(keys);
}

export const DEFAULT_ROLE_PAGES = {
  admin: buildCrudList(ALL_SYSTEM_PAGES.map((p) => [p.id, p.actions])),
  coordinator: buildCrudList([
    ['dashboard', ['read']],
    ['dashboard_acg', ['read']],
    ['dashboard_training', ['read']],
    ['acg', ['create', 'read', 'update']],
    ['acg_log', ['create', 'read', 'update']],
    ['acg_submissions', ['read']],
    ['acg_grievance', ['read', 'update']],
    ['training', ['create', 'read', 'update', 'delete']],
    ['training_schedule', ['read', 'update']],
    ['training_online', ['create', 'read', 'update', 'delete']],
    ['training_offline', ['create', 'read', 'update', 'delete']],
    ['training_mark', ['create', 'read', 'update']],
    ['training_summary', ['read']],
    ['visits', ['create', 'read', 'update', 'delete']],
    ['visits_inbound', ['create', 'read', 'update', 'delete']],
    ['visits_outbound', ['create', 'read', 'update', 'delete']],
    ['visits_notes', ['create', 'read', 'update', 'delete']],
    ['navigator', ['read']],
    ['master-filter', ['read']]
  ]),
  trainer: buildCrudList([
    ['dashboard', ['read']],
    ['dashboard_training', ['read']],
    ['training', ['read']],
    ['training_online', ['read']],
    ['training_offline', ['read']]
  ]),
  ao: buildCrudList([
    ['training', ['create', 'read', 'update']],
    ['training_mark', ['create', 'read', 'update']]
  ])
};

export const SYSTEM_ROLES = [
  { id: 'admin', label: 'Admin', desc: 'Full system privileges & management control.' },
  { id: 'coordinator', label: 'Co-ordinator', desc: 'Client relations, academic coordination, and reporting.' },
  { id: 'trainer', label: 'Trainer', desc: 'Session training delivery and training dashboards.' },
  { id: 'ao', label: 'AO (Attendance Officer)', desc: 'Attendance auditing and verification.' }
];

// Normalize legacy permission arrays (_modes/:edit or plain page IDs) into _crud format
export function normalizeRolePermsToCrud(list, fallback = []) {
  if (!Array.isArray(list) || list.length === 0) return fallback;

  const hasCrud =
    list.includes(CRUD_MARKER) ||
    list.some(
      (id) =>
        typeof id === 'string' &&
        (id.endsWith(':create') || id.endsWith(':update') || id.endsWith(':delete'))
    );
  if (hasCrud) {
    return list.includes(CRUD_MARKER) ? list : [CRUD_MARKER, ...list];
  }

  const hasModes =
    list.includes(MODES_MARKER) ||
    list.some((id) => typeof id === 'string' && id.endsWith(':edit'));

  const upgraded = new Set([CRUD_MARKER]);
  const validIds = new Set(ALL_SYSTEM_PAGES.map((p) => p.id));
  const aliasToId = {
    'training-dashboard': 'dashboard_training',
    'mark-attendance': 'training_mark'
  };

  list.forEach((raw) => {
    if (typeof raw !== 'string') return;
    if (raw === MODES_MARKER || raw === CRUD_MARKER) return;
    if (raw.endsWith(':edit')) {
      const base = aliasToId[raw.slice(0, -5)] || raw.slice(0, -5);
      const meta = PAGE_META_MAP[base];
      if (meta) {
        upgraded.add(base);
        meta.actions.forEach((act) => upgraded.add(getCrudKey(base, act)));
      }
      return;
    }
    const mapped = aliasToId[raw] || raw;
    if (validIds.has(mapped)) {
      upgraded.add(mapped);
      if (!hasModes) {
        const meta = PAGE_META_MAP[mapped];
        if (meta) meta.actions.forEach((act) => upgraded.add(getCrudKey(mapped, act)));
      }
    }
  });

  return Array.from(upgraded);
}

const ACTION_CONFIG = [
  { key: 'create', label: 'Create', Icon: PlusCircle, color: '#16a34a', bg: '#dcfce7', border: '#86efac' },
  { key: 'read', label: 'Read', Icon: Eye, color: '#0284c7', bg: '#e0f2fe', border: '#7dd3fc' },
  { key: 'update', label: 'Update', Icon: Pencil, color: '#d97706', bg: '#fef3c7', border: '#fcd34d' },
  { key: 'delete', label: 'Delete', Icon: Trash2, color: '#dc2626', bg: '#fee2e2', border: '#fca5a5' }
];

export function RolePermissionsManager({
  permissions = {},
  onSavePermissions
}) {
  const getMergedPerms = (p) => {
    const merged = {
      admin: normalizeRolePermsToCrud(p?.admin, DEFAULT_ROLE_PAGES.admin),
      coordinator: normalizeRolePermsToCrud(p?.coordinator, DEFAULT_ROLE_PAGES.coordinator),
      trainer: normalizeRolePermsToCrud(p?.trainer, DEFAULT_ROLE_PAGES.trainer),
      ao: normalizeRolePermsToCrud(p?.ao, DEFAULT_ROLE_PAGES.ao)
    };
    if (p) {
      Object.keys(p).forEach((k) => {
        if (!merged[k]) {
          merged[k] = normalizeRolePermsToCrud(p[k], [CRUD_MARKER]);
        }
      });
    }
    return merged;
  };

  const [selectedRole, setSelectedRole] = useState('ao');
  const [draftPerms, setDraftPerms] = useState(() => getMergedPerms(permissions));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  React.useEffect(() => {
    setDraftPerms(getMergedPerms(permissions));
  }, [permissions]);

  const currentRolePages = draftPerms[selectedRole] || [CRUD_MARKER];

  const toggleActionForRole = (pageId, action) => {
    setDraftPerms((prev) => {
      const curSet = new Set(
        (prev[selectedRole] || []).filter((id) => id !== CRUD_MARKER && id !== MODES_MARKER)
      );
      const targetKey = getCrudKey(pageId, action);
      const isSelected = curSet.has(targetKey);
      const menuObj = SYSTEM_MENU_TREE.find((m) => m.id === pageId);

      if (action === 'read') {
        if (menuObj && menuObj.subPages && menuObj.subPages.length > 0) {
          const allTargets = [menuObj, ...menuObj.subPages];
          if (isSelected) {
            // Turning off Read on parent removes C/R/U/D for parent & all children
            allTargets.forEach((item) => {
              (item.actions || ['read']).forEach((act) => curSet.delete(getCrudKey(item.id, act)));
            });
          } else {
            // Turning on Read on parent enables Read on parent & children
            allTargets.forEach((item) => curSet.add(item.id));
          }
        } else {
          const meta = PAGE_META_MAP[pageId];
          if (isSelected) {
            (meta?.actions || ['read']).forEach((act) => curSet.delete(getCrudKey(pageId, act)));
          } else {
            curSet.add(pageId);
            if (meta?.parentId) curSet.add(meta.parentId);
          }
        }
      } else {
        // Create, Update, or Delete
        if (menuObj && menuObj.subPages && menuObj.subPages.length > 0) {
          const supportingSubs = menuObj.subPages.filter((s) => (s.actions || []).includes(action));
          if (isSelected) {
            curSet.delete(targetKey);
            supportingSubs.forEach((s) => curSet.delete(getCrudKey(s.id, action)));
          } else {
            curSet.add(pageId); // ensure Read on parent
            curSet.add(targetKey);
            supportingSubs.forEach((s) => {
              curSet.add(s.id); // ensure Read on subpage
              curSet.add(getCrudKey(s.id, action));
            });
          }
        } else {
          const meta = PAGE_META_MAP[pageId];
          if (isSelected) {
            curSet.delete(targetKey);
          } else {
            curSet.add(pageId); // ensure Read on subpage
            curSet.add(targetKey);
            if (meta?.parentId) {
              curSet.add(meta.parentId);
              const parentMeta = PAGE_META_MAP[meta.parentId];
              if (parentMeta?.actions?.includes(action)) {
                curSet.add(getCrudKey(meta.parentId, action));
              }
            }
          }
        }
      }

      return {
        ...prev,
        [selectedRole]: [CRUD_MARKER, ...Array.from(curSet)]
      };
    });
    setSavedMsg('');
  };

  const selectAllCrud = () => {
    setDraftPerms((prev) => ({
      ...prev,
      [selectedRole]: buildCrudList(ALL_SYSTEM_PAGES.map((p) => [p.id, p.actions]))
    }));
    setSavedMsg('');
  };

  const selectAllReadOnly = () => {
    setDraftPerms((prev) => ({
      ...prev,
      [selectedRole]: [CRUD_MARKER, ...ALL_SYSTEM_PAGES.map((p) => p.id)]
    }));
    setSavedMsg('');
  };

  const clearAllPages = () => {
    setDraftPerms((prev) => ({
      ...prev,
      [selectedRole]: [CRUD_MARKER]
    }));
    setSavedMsg('');
  };

  const resetToDefault = () => {
    setDraftPerms((prev) => ({
      ...prev,
      [selectedRole]: DEFAULT_ROLE_PAGES[selectedRole] || [CRUD_MARKER]
    }));
    setSavedMsg('');
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg('');
    try {
      if (onSavePermissions) {
        const toSave = currentRolePages.includes(CRUD_MARKER)
          ? currentRolePages
          : [CRUD_MARKER, ...currentRolePages.filter((x) => x !== MODES_MARKER)];
        await onSavePermissions(selectedRole, toSave);
        setSavedMsg(`✓ Permissions for "${selectedRole.toUpperCase()}" saved successfully!`);
        setTimeout(() => setSavedMsg(''), 4000);
      }
    } catch (err) {
      alert('Failed to save permissions: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeRoleObj = SYSTEM_ROLES.find((r) => r.id === selectedRole) || SYSTEM_ROLES[0];

  const renderCheckCell = (pageId, pageLabel, supportedActions, actionCfg, compact = false) => {
    const supported = supportedActions.includes(actionCfg.key);
    if (!supported) {
      return (
        <div key={actionCfg.key} style={{ display: 'flex', justifyContent: 'center' }}>
          <span style={{ color: '#cbd5e1', fontWeight: 700, fontSize: '0.9rem' }} title="Not applicable">
            —
          </span>
        </div>
      );
    }
    const checked = currentRolePages.includes(getCrudKey(pageId, actionCfg.key));
    return (
      <div key={actionCfg.key} style={{ display: 'flex', justifyContent: 'center' }}>
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: compact ? '30px' : '34px',
            height: compact ? '26px' : '28px',
            borderRadius: '6px',
            cursor: 'pointer',
            background: checked ? actionCfg.bg : '#f8fafc',
            border: checked ? `1px solid ${actionCfg.border}` : '1px solid #e2e8f0',
            margin: 0
          }}
          title={`${actionCfg.label} — ${pageLabel}`}
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggleActionForRole(pageId, actionCfg.key)}
            style={{
              width: compact ? '14px' : '15px',
              height: compact ? '14px' : '15px',
              cursor: 'pointer',
              accentColor: actionCfg.color
            }}
          />
        </label>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Info */}
      <div style={{ background: '#f8fafc', padding: '1rem 1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={22} className="text-primary" />
          <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.1rem' }}>
            Role Access &amp; CRUD Permissions (Create / Read / Update / Delete)
          </h3>
        </div>
        <p className="muted small-text" style={{ margin: '0.3rem 0 0', maxWidth: '720px' }}>
          Choose granular <strong>Create</strong>, <strong>Read</strong>, <strong>Update</strong>, and <strong>Delete</strong> permissions per page and sub-tab for each role.
        </p>
      </div>

      {/* Role Selector Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {SYSTEM_ROLES.map((r) => {
          const isActive = selectedRole === r.id;
          const rawList = draftPerms[r.id] || [];
          const cCnt = ALL_SYSTEM_PAGES.filter((p) => p.actions.includes('create') && rawList.includes(getCrudKey(p.id, 'create'))).length;
          const rCnt = ALL_SYSTEM_PAGES.filter((p) => rawList.includes(p.id)).length;
          const uCnt = ALL_SYSTEM_PAGES.filter((p) => p.actions.includes('update') && rawList.includes(getCrudKey(p.id, 'update'))).length;
          const dCnt = ALL_SYSTEM_PAGES.filter((p) => p.actions.includes('delete') && rawList.includes(getCrudKey(p.id, 'delete'))).length;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedRole(r.id);
                setSavedMsg('');
              }}
              style={{
                flex: '1 1 215px',
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                border: isActive ? '2px solid var(--primary, #6366f1)' : '1px solid #cbd5e1',
                background: isActive ? 'linear-gradient(to right, #ffffff, #faf5ff)' : '#ffffff',
                boxShadow: isActive ? '0 4px 12px rgba(99, 102, 241, 0.12)' : 'none',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem', gap: '0.35rem', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 800, color: isActive ? 'var(--primary, #6366f1)' : '#1e293b', fontSize: '0.98rem' }}>
                  {r.label}
                </span>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '10px',
                    background: isActive ? 'var(--primary, #6366f1)' : '#f1f5f9',
                    color: isActive ? '#ffffff' : '#64748b',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {cCnt}C · {rCnt}R · {uCnt}U · {dCnt}D
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.35 }}>
                {r.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Permissions Checkbox Matrix */}
      <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h4 style={{ margin: 0, color: '#0f172a', fontSize: '1rem' }}>
              Pages &amp; Sub-Tabs for <span style={{ color: 'var(--primary)' }}>{activeRoleObj.label}</span>
            </h4>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
              <strong>Create</strong> adds new entries · <strong>Read</strong> views data · <strong>Update</strong> edits entries · <strong>Delete</strong> removes entries.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={selectAllCrud} style={{ fontSize: '0.78rem' }}>
              Full Access (CRUD)
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={selectAllReadOnly}
              style={{ fontSize: '0.78rem', color: '#0369a1' }}
              title="Grant Read-only access to all pages"
            >
              Read Only (All)
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllPages} style={{ fontSize: '0.78rem' }}>
              Clear All
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetToDefault}
              style={{ fontSize: '0.78rem', color: '#64748b' }}
              title="Reset to recommended default for this role"
            >
              <RotateCcw size={12} style={{ marginRight: '3px' }} /> Default
            </button>
          </div>
        </div>

        {/* Structured Matrix Table: Page / Sub-Page | Create | Read | Update | Delete */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflowX: 'auto' }}>
          <div style={{ minWidth: '620px' }}>
            {/* Column Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 84px 84px 84px 84px',
                alignItems: 'center',
                background: '#f1f5f9',
                borderBottom: '1px solid #cbd5e1',
                padding: '0.6rem 1rem',
                fontSize: '0.73rem',
                fontWeight: 700,
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}
            >
              <div>Page &amp; Sub-Pages</div>
              {ACTION_CONFIG.map(({ key, label, Icon, color }) => (
                <div key={key} style={{ textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                  <Icon size={13} style={{ color }} />
                  <span>{label}</span>
                </div>
              ))}
            </div>

            {SYSTEM_MENU_TREE.map((menu, mIdx) => {
              const isMenuRead = currentRolePages.includes(menu.id);
              const menuActions = menu.actions || ['read'];
              const hasSubPages = menu.subPages && menu.subPages.length > 0;
              const checkedSubCount = hasSubPages
                ? menu.subPages.filter((s) => currentRolePages.includes(s.id)).length
                : 0;

              return (
                <div key={menu.id} style={{ borderTop: mIdx > 0 ? '1px solid #e2e8f0' : 'none' }}>
                  {/* Main Page Row */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 84px 84px 84px 84px',
                      alignItems: 'center',
                      padding: '0.72rem 1rem',
                      background: isMenuRead ? '#f8fafc' : '#ffffff',
                      borderLeft: isMenuRead ? '3px solid #4f46e5' : '3px solid transparent',
                      borderBottom: hasSubPages ? '1px solid #e2e8f0' : 'none'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', paddingRight: '0.75rem' }}>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: isMenuRead ? '#e0e7ff' : '#f1f5f9',
                          color: isMenuRead ? '#4338ca' : '#64748b'
                        }}
                      >
                        Page
                      </span>
                      <span style={{ fontWeight: 700, fontSize: '0.94rem', color: isMenuRead ? '#0f172a' : '#64748b' }}>
                        {menu.label}
                      </span>
                      {hasSubPages && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, color: checkedSubCount > 0 ? '#4f46e5' : '#94a3b8' }}>
                          ({checkedSubCount}/{menu.subPages.length} sub-pages)
                        </span>
                      )}
                    </div>

                    {ACTION_CONFIG.map((cfg) => renderCheckCell(menu.id, menu.label, menuActions, cfg, false))}
                  </div>

                  {/* Indented Sub-Pages List */}
                  {hasSubPages && (
                    <div style={{ background: '#ffffff' }}>
                      {menu.subPages.map((sub, sIdx) => {
                        const isSubRead = currentRolePages.includes(sub.id);
                        const subActions = sub.actions || ['read'];
                        return (
                          <div
                            key={sub.id}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 84px 84px 84px 84px',
                              alignItems: 'center',
                              padding: '0.55rem 1rem 0.55rem 2.2rem',
                              borderTop: sIdx > 0 ? '1px solid #f1f5f9' : 'none',
                              background: isSubRead ? '#ffffff' : '#fcfcfd',
                              borderLeft: '3px solid transparent'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', paddingRight: '0.75rem' }}>
                              <span style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: 1 }}>↳</span>
                              <span style={{ fontSize: '0.86rem', fontWeight: isSubRead ? 600 : 400, color: isSubRead ? '#1e293b' : '#64748b' }}>
                                {sub.label}
                              </span>
                            </div>

                            {ACTION_CONFIG.map((cfg) => renderCheckCell(sub.id, sub.label, subActions, cfg, true))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Save Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginTop: '1.15rem',
            paddingTop: '1rem',
            borderTop: '1px solid #f1f5f9'
          }}
        >
          <div style={{ flex: '1 1 260px' }}>
            {savedMsg && (
              <div style={{ padding: '0.55rem 0.9rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '8px', fontSize: '0.86rem', fontWeight: 600 }}>
                {savedMsg}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
          >
            <Save size={16} />
            <span>{saving ? 'Saving...' : 'Save Permissions'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
