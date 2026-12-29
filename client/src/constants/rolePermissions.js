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
      { id: 'dashboard_acg', label: 'ACG Dashboard (Activities & Grievances Overview)', actions: ['read'] }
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
    id: 'visits',
    label: 'College Visits',
    icon: 'MapPin',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: [
      { id: 'visits_inbound', label: 'Inbound Visits', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'visits_outbound', label: 'Outbound Visits', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'visits_call_history', label: 'Call History', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'visits_notes', label: 'Visit Notes & Documents', actions: ['create', 'read', 'update', 'delete'] }
    ]
  },
  {
    id: 'rewards',
    label: 'Rewards',
    icon: 'Award',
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
    id: 'navigator',
    label: 'Easy Navigator',
    icon: 'Compass',
    actions: ['create', 'read', 'update', 'delete'],
    subPages: [
      { id: 'navigator_links', label: 'Links', actions: ['create', 'read', 'update', 'delete'] },
      { id: 'master-filter', label: 'Master Filter', actions: ['read'] }
    ]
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
    ['visits_call_history', ['create', 'read', 'update', 'delete']],
    ['visits_notes', ['create', 'read', 'update', 'delete']],
    ['navigator', ['read']],
    ['rewards', ['read']],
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
  { id: 'trainer', label: 'Trainer', desc: 'Session training delivery and training dashboards.' }
];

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
