import React, { useState, useEffect } from 'react';
import {
  Compass,
  ExternalLink,
  Copy,
  Check,
  Pencil,
  Trash2,
  Plus,
  X,
  RotateCcw,
  Filter
} from 'lucide-react';
import { MasterFilter } from './MasterFilter';

export const STORAGE_KEY = 'client_tracker_navigator_tables_v1';
const SOP_SEED_KEY = 'client_tracker_nav_sop_seeded_v1';

const SOP_DEFAULT_TABLE = {
  id: 'tbl-sop',
  title: 'Standard Operating Procedures (SOP)',
  rows: [
    {
      id: 'sop-1',
      college: 'College_Onboarding_Activity_Execution',
      link: '/College_Onboarding_Activity_Execution.html'
    }
  ]
};

export const INITIAL_TABLES = [
  SOP_DEFAULT_TABLE,
  {
    id: 'tbl-planning',
    title: 'Planning Sheet - Rewards sheet for all colleges',
    rows: [
      { id: 'p1', college: 'NPR', link: 'https://docs.google.com/spreadsheets/d/1Wo8jN1GtoV6d6mDQZP3Ep3XCtaN1LOcD01rSLarysTM/edit?usp=sharing' },
      { id: 'p2', college: 'AVS', link: 'https://docs.google.com/spreadsheets/d/1rSzVZa54v6bD4QkSiE6B7KB7covsXlAaCnN2iX6k5rU/edit?usp=sharing' },
      { id: 'p3', college: 'IG', link: 'https://docs.google.com/spreadsheets/d/1xFSzx3wIu32J_iSiW-DtaleHa2EgtpCHouAbMFvKglc/edit?usp=sharing' },
      { id: 'p4', college: 'SINCET', link: 'https://docs.google.com/spreadsheets/d/1P7Avxi30XC_gI8hF8mFzuFOxYln3CPX5nxUKACOQe14/edit?usp=sharing' },
      { id: 'p5', college: 'IFET', link: 'https://docs.google.com/spreadsheets/d/1X9MaesRQVNOtPE6kzx_moE7AhiC0iz8S4DyY-KmSSRQ/edit?usp=sharing' },
      { id: 'p6', college: 'VSBEC', link: 'https://docs.google.com/spreadsheets/d/1UHeBox73JavkqDZxzJHrt3ac72T5DRhgv1J_SYj4R6c/edit?usp=sharing' },
      { id: 'p7', college: 'VSBCETC', link: 'https://docs.google.com/spreadsheets/d/1BmKRZVlcFvof1BHzPC65mijnL-xqeeT2foLfaQzaGF4/edit?usp=sharing' }
    ]
  },
  {
    id: 'tbl-calendar',
    title: 'CALENDAR FOR ALL COLLEGES',
    rows: [
      { id: 'c1', college: 'NPR', link: 'https://docs.google.com/spreadsheets/d/1G1C3ka5nIrKJciKkYSu3A2QwiKcNHjmFAMEP50Uw6U4/edit?gid=1475639291#gid=1475639291' },
      { id: 'c2', college: 'AVS', link: 'https://docs.google.com/spreadsheets/d/1W_-zryZSaupAydCOCCfPXJZvMKP1vhLpPb5ko2uaWfE/edit?gid=1318084984#gid=1318084984' },
      { id: 'c3', college: 'IG', link: 'https://docs.google.com/spreadsheets/d/1GPIclksJ29k-KKOmMWCD5r_mkJpsvKiJmpANPKmnb2Q/edit?gid=1475639291#gid=1475639291' },
      { id: 'c4', college: 'SINCET', link: 'https://docs.google.com/spreadsheets/d/1QghP-yDNgK0QRvTklJ33N1kuEQe1a52GSnZv7YrFHlU/edit?gid=1475639291#gid=1475639291' },
      { id: 'c5', college: 'IFET', link: 'https://docs.google.com/spreadsheets/d/1qmR4fI0d5AszRCHYjloevtVODFTsHaQFQZTVrnjYz5Y/edit?gid=1475639291#gid=1475639291' },
      { id: 'c6', college: 'ARJUN', link: 'https://docs.google.com/spreadsheets/d/1URrvoY2c-dRTYeHI3p4YGDWwCXI7Uvkq8F1fKRaiPn8/edit?gid=1148930872#gid=1148930872' }
    ]
  },
  {
    id: 'tbl-rp',
    title: 'RP Dashboard links',
    rows: [
      { id: 'r1', college: 'NPR', link: 'https://kreateupcolleges.github.io/NPRCETrewardsite/' },
      { id: 'r2', college: 'AVS', link: 'https://kreateupcolleges.github.io/AVSECrewardsite/' },
      { id: 'r3', college: 'SINCET', link: 'https://kreateupcolleges.github.io/sincetrewardsite/' },
      { id: 'r4', college: 'IFET', link: 'https://kreateupcolleges.github.io/IFETrewardsite/' },
      { id: 'r5', college: 'IG', link: 'https://kreateupcolleges.github.io/igrewardsportal_2025to2029/' },
      { id: 'r6', college: 'VSB KARUR', link: 'https://kreateupcolleges.github.io/VSBECrewardsportal/' },
      { id: 'r7', college: 'VSB CBE', link: 'https://kreateupcolleges.github.io/VSBCETCrewardsportal/' }
    ]
  },
  {
    id: 'tbl-namelist',
    title: 'Namelist',
    rows: [
      { id: 'n1', college: 'AVS', link: 'https://docs.google.com/spreadsheets/d/1we3qs6kWV9-UrWmSkZFBrtoHRFN7RnvDKfWWLJjK8DM/edit?gid=1540350002#gid=1540350002' },
      { id: 'n2', college: 'NPR', link: 'https://docs.google.com/spreadsheets/d/1g-j_KEHOvLyYm5v9INz17jg3ZXnjavnIAueH4k7zszE/edit?gid=1540350002#gid=1540350002' },
      { id: 'n3', college: 'SINCET', link: 'https://docs.google.com/spreadsheets/d/1e6MqdQe_K1segakG-kbCRk3qHu90VtTp8LX7taGPyVY/edit?gid=1556737658#gid=1556737658' },
      { id: 'n4', college: 'IFET', link: 'https://docs.google.com/spreadsheets/d/1n_kQsyYjoSPTbNXx2fZjBZtogq4GmSJ8OqWo2qcP7Ko/edit?gid=735520605#gid=735520605' },
      { id: 'n5', college: 'IG', link: 'https://docs.google.com/spreadsheets/d/1UQbl8vUsqj8LnWrCrkcCS5j-r4z5NkMVadN0BAUSPQE/edit?gid=1540350002#gid=1540350002' }
    ]
  }
];

const DEFAULT_COLUMNS = [
  { id: 'college', label: 'College Name', type: 'text' },
  { id: 'link', label: 'Link', type: 'link' }
];

const getTableColumns = (tbl) =>
  Array.isArray(tbl?.columns) && tbl.columns.length > 0 ? tbl.columns : DEFAULT_COLUMNS;

const isLikelyUrl = (val) => {
  const s = String(val || '').trim();
  return /^https?:\/\//i.test(s) || s.startsWith('/');
};

export function EasyNavigator({
  isAdmin = false,
  canCreate = isAdmin,
  canUpdate = isAdmin,
  canDelete = isAdmin,
  navigatorTables = [],
  dataLoaded = false,
  onSaveTables = null,
  masterFilterProps = null
}) {
  const [activeSubTab, setActiveSubTab] = useState(
    masterFilterProps?.initialClient ? 'master-filter' : 'links'
  );

  useEffect(() => {
    if (masterFilterProps?.initialClient) {
      setActiveSubTab('master-filter');
    }
  }, [masterFilterProps?.initialClient]);
  const [tables, setTables] = useState(() => {
    if (Array.isArray(navigatorTables) && navigatorTables.length > 0) {
      return navigatorTables;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const alreadySeeded = localStorage.getItem(SOP_SEED_KEY);
          const hasSop = parsed.some(
            (t) =>
              t.id === 'tbl-sop' ||
              (t.rows || []).some((r) => r.link === '/College_Onboarding_Activity_Execution.html')
          );
          if (!alreadySeeded && !hasSop) {
            localStorage.setItem(SOP_SEED_KEY, '1');
            return [SOP_DEFAULT_TABLE, ...parsed];
          }
          if (!alreadySeeded) localStorage.setItem(SOP_SEED_KEY, '1');
          return parsed;
        }
      }
    } catch (e) {}
    return INITIAL_TABLES;
  });

  // Sync from server database once loaded or updated
  useEffect(() => {
    if (dataLoaded && Array.isArray(navigatorTables)) {
      setTables(navigatorTables);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(navigatorTables));
      } catch (e) {}
    } else if (Array.isArray(navigatorTables) && navigatorTables.length > 0) {
      setTables(navigatorTables);
    }
  }, [navigatorTables, dataLoaded]);

  const commitTables = (updater) => {
    const next = typeof updater === 'function' ? updater(tables) : updater;
    setTables(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
    if (onSaveTables) {
      onSaveTables(next);
    }
  };

  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // Add Row state (Admin/Edit only)
  const [activeAddTableId, setActiveAddTableId] = useState(null);
  const [newRowValues, setNewRowValues] = useState({});

  // Edit Row state (Admin/Edit only)
  const [editingRowKey, setEditingRowKey] = useState(null); // `${tableId}-${rowId}`
  const [editRowValues, setEditRowValues] = useState({});

  // Edit Table Title state
  const [editingTableTitleId, setEditingTableTitleId] = useState(null);
  const [editTableTitleVal, setEditTableTitleVal] = useState('');

  // Add / Edit Column state
  const [activeAddColTableId, setActiveAddColTableId] = useState(null);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState('text');
  const [editingColKey, setEditingColKey] = useState(null); // `${tableId}-${colId}`
  const [editColLabelVal, setEditColLabelVal] = useState('');

  // Add Table state (Admin/Edit only)
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [newTableTitle, setNewTableTitle] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tables));
    } catch (e) {}
  }, [tables]);

  const handleCopy = (link, id) => {
    const fullLink = link && link.startsWith('/') ? `${window.location.origin}${link}` : link;
    navigator.clipboard.writeText(fullLink);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2500);
  };

  // Add Row
  const handleAddRow = (table) => {
    const cols = getTableColumns(table);
    const hasAnyValue = cols.some((c) => String(newRowValues[c.id] || '').trim() !== '');
    if (!hasAnyValue) return;

    const rowPayload = { id: `row-${Date.now()}` };
    cols.forEach((c) => {
      rowPayload[c.id] = String(newRowValues[c.id] || '').trim();
    });

    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== table.id) return tbl;
        return {
          ...tbl,
          rows: [...tbl.rows, rowPayload]
        };
      })
    );

    setNewRowValues({});
    setActiveAddTableId(null);
  };

  // Start Edit Row
  const startEditRow = (table, row) => {
    const cols = getTableColumns(table);
    const initVals = {};
    cols.forEach((c) => {
      initVals[c.id] = row[c.id] || '';
    });
    setEditingRowKey(`${table.id}-${row.id}`);
    setEditRowValues(initVals);
  };

  // Save Edit Row
  const saveEditRow = (table, rowId) => {
    const cols = getTableColumns(table);
    const hasAnyValue = cols.some((c) => String(editRowValues[c.id] || '').trim() !== '');
    if (!hasAnyValue) return;

    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== table.id) return tbl;
        return {
          ...tbl,
          rows: tbl.rows.map((r) => {
            if (r.id !== rowId) return r;
            const updated = { ...r };
            cols.forEach((c) => {
              updated[c.id] = String(editRowValues[c.id] || '').trim();
            });
            return updated;
          })
        };
      })
    );

    setEditingRowKey(null);
    setEditRowValues({});
  };

  // Rename Table
  const startEditTableTitle = (table) => {
    setEditingTableTitleId(table.id);
    setEditTableTitleVal(table.title || '');
  };

  const saveEditTableTitle = (tableId) => {
    const clean = editTableTitleVal.trim();
    if (!clean) return;
    commitTables((prev) =>
      prev.map((tbl) => (tbl.id === tableId ? { ...tbl, title: clean } : tbl))
    );
    setEditingTableTitleId(null);
  };

  // Add Column
  const handleAddColumn = (tableId) => {
    const cleanLabel = newColLabel.trim();
    if (!cleanLabel) return;
    const colId = `col-${Date.now()}`;

    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== tableId) return tbl;
        const curCols = getTableColumns(tbl);
        return {
          ...tbl,
          columns: [...curCols, { id: colId, label: cleanLabel, type: newColType }],
          rows: (tbl.rows || []).map((r) => ({ ...r, [colId]: '' }))
        };
      })
    );

    setNewColLabel('');
    setNewColType('text');
    setActiveAddColTableId(null);
  };

  // Rename Column
  const startEditColumn = (tableId, col) => {
    setEditingColKey(`${tableId}-${col.id}`);
    setEditColLabelVal(col.label || '');
  };

  const saveEditColumn = (tableId, colId) => {
    const clean = editColLabelVal.trim();
    if (!clean) return;
    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== tableId) return tbl;
        const curCols = getTableColumns(tbl);
        return {
          ...tbl,
          columns: curCols.map((c) => (c.id === colId ? { ...c, label: clean } : c))
        };
      })
    );
    setEditingColKey(null);
  };

  // Remove Column
  const handleDeleteColumn = (table, col) => {
    const curCols = getTableColumns(table);
    if (curCols.length <= 1) {
      alert('A table must have at least one column.');
      return;
    }
    if (!window.confirm(`Remove column "${col.label}" and its values from "${table.title}"?`)) return;

    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== table.id) return tbl;
        const nextCols = getTableColumns(tbl).filter((c) => c.id !== col.id);
        const nextRows = (tbl.rows || []).map((r) => {
          const copy = { ...r };
          delete copy[col.id];
          return copy;
        });
        return { ...tbl, columns: nextCols, rows: nextRows };
      })
    );
    if (editingColKey === `${table.id}-${col.id}`) {
      setEditingColKey(null);
    }
  };

  // Delete Row
  const handleDeleteRow = (tableId, rowId) => {
    if (!window.confirm('Delete this row?')) return;
    commitTables((prev) =>
      prev.map((tbl) => {
        if (tbl.id !== tableId) return tbl;
        return {
          ...tbl,
          rows: tbl.rows.filter((r) => r.id !== rowId)
        };
      })
    );
  };

  // Add Table
  const handleAddTable = (e) => {
    e.preventDefault();
    if (!newTableTitle.trim()) return;

    const newTbl = {
      id: `tbl-${Date.now()}`,
      title: newTableTitle.trim(),
      rows: []
    };

    commitTables((prev) => [...prev, newTbl]);
    setNewTableTitle('');
    setIsAddingTable(false);
  };

  // Delete Table
  const handleDeleteTable = (tableId, title) => {
    if (!window.confirm(`Delete the entire table "${title}"?`)) return;
    commitTables((prev) => prev.filter((t) => t.id !== tableId));
  };

  // Reset to Defaults
  const handleResetDefaults = () => {
    if (window.confirm('Reset all tables to the default tables? Any custom rows, columns, or tables added will be restored to defaults.')) {
      commitTables(INITIAL_TABLES);
    }
  };

  return (
    <div className="easy-navigator-container stack-lg">
      {masterFilterProps && (
        <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
          <button
            type="button"
            className={`btn btn-sm ${activeSubTab === 'links' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            onClick={() => setActiveSubTab('links')}
          >
            <Compass size={15} />
            <span>Links</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeSubTab === 'master-filter' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            onClick={() => setActiveSubTab('master-filter')}
          >
            <Filter size={15} />
            <span>Master Filter</span>
          </button>
        </div>
      )}

      {masterFilterProps && activeSubTab === 'master-filter' ? (
        <MasterFilter {...masterFilterProps} />
      ) : (
        <>
      {/* Page Header */}
      <div className="page-head">
        <div>
          <h2>Easy Navigator</h2>
          <p className="muted">
            {isAdmin
              ? 'Direct access links & spreadsheets. Admin can add, edit, or delete rows and tables.'
              : 'Direct access links & spreadsheets across client colleges.'}
          </p>
        </div>
        <div className="filters" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Search college or sheet..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: '220px' }}
          />

          {/* Create / Reset Controls */}
          {(canCreate || canDelete) && (
            <>
              {canCreate && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={() => setIsAddingTable((prev) => !prev)}
                >
                  <Plus size={14} />
                  <span>Add New Table</span>
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={handleResetDefaults}
                  title="Restore original 5 tables"
                >
                  <RotateCcw size={14} />
                  <span>Reset Defaults</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* New Table Form Drawer */}
      {canCreate && isAddingTable && (
        <div className="card" style={{ borderLeft: '4px solid var(--primary)', background: 'var(--surface-alt)' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '0.4rem' }}>Create New Navigation Table</h3>
          <p className="muted small-text">Enter a title for the new category table.</p>
          <form onSubmit={handleAddTable} style={{ display: 'flex', gap: '0.6rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="e.g. Assessment Links, Attendance Spreadsheets..."
              required
              value={newTableTitle}
              onChange={(e) => setNewTableTitle(e.target.value)}
              style={{ flex: 1, minWidth: '280px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm">Create Table</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIsAddingTable(false)}>
              Cancel
            </button>
          </form>
        </div>
      )}

      {/* Tables List */}
      <div className="stack-lg">
        {tables.map((table, tIdx) => {
          const tableCols = getTableColumns(table);
          const filteredRows = table.rows.filter((r) => {
            if (!search.trim()) return true;
            const q = search.toLowerCase();
            return (
              table.title.toLowerCase().includes(q) ||
              tableCols.some((c) => String(r[c.id] || '').toLowerCase().includes(q))
            );
          });

          return (
            <div key={table.id} className="card">
              <div className="card-head wrap" style={{ marginBottom: '0.6rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <span className="badge badge-primary" style={{ fontWeight: 700 }}>#{tIdx + 1}</span>
                  {canUpdate && editingTableTitleId === table.id ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={editTableTitleVal}
                        onChange={(e) => setEditTableTitleVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEditTableTitle(table.id);
                          if (e.key === 'Escape') setEditingTableTitleId(null);
                        }}
                        autoFocus
                        style={{ padding: '0.28rem 0.55rem', fontSize: '0.95rem', fontWeight: 600, minWidth: '240px' }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
                        onClick={() => saveEditTableTitle(table.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.78rem' }}
                        onClick={() => setEditingTableTitleId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <h3 style={{ fontSize: '1.05rem', margin: 0 }}>{table.title}</h3>
                      {canUpdate && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          style={{ padding: '0.2rem 0.4rem', color: 'var(--muted)' }}
                          onClick={() => startEditTableTitle(table)}
                          title="Edit table name"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </>
                  )}
                  <span className="count-pill">{table.rows.length} Rows</span>
                </div>

                {/* Table action buttons */}
                {(canCreate || canDelete) && (
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {canCreate && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          onClick={() => {
                            if (activeAddTableId === table.id) {
                              setActiveAddTableId(null);
                            } else {
                              setActiveAddTableId(table.id);
                              setNewRowValues({});
                              setActiveAddColTableId(null);
                            }
                          }}
                        >
                          {activeAddTableId === table.id ? (
                            <>
                              <X size={13} />
                              <span>Close Row Form</span>
                            </>
                          ) : (
                            <>
                              <Plus size={13} />
                              <span>Add Row</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          onClick={() => {
                            if (activeAddColTableId === table.id) {
                              setActiveAddColTableId(null);
                            } else {
                              setActiveAddColTableId(table.id);
                              setNewColLabel('');
                              setNewColType('text');
                              setActiveAddTableId(null);
                            }
                          }}
                        >
                          {activeAddColTableId === table.id ? (
                            <>
                              <X size={13} />
                              <span>Close Column Form</span>
                            </>
                          ) : (
                            <>
                              <Plus size={13} />
                              <span>Add Column</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        onClick={() => handleDeleteTable(table.id, table.title)}
                        title="Delete Table"
                      >
                        <Trash2 size={13} />
                        <span>Delete Table</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Add Column Form for this specific table */}
              {canCreate && activeAddColTableId === table.id && (
                <div
                  style={{
                    padding: '0.8rem',
                    marginBottom: '0.8rem',
                    borderRadius: '8px',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: '0.4rem' }}>
                    Add Column to "{table.title}"
                  </strong>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Column Name (e.g. Department, Owner, Backup Link)..."
                      value={newColLabel}
                      onChange={(e) => setNewColLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddColumn(table.id);
                        }
                      }}
                      style={{ flex: 1, minWidth: '220px' }}
                    />
                    <select
                      value={newColType}
                      onChange={(e) => setNewColType(e.target.value)}
                      style={{ width: 'auto', minWidth: '130px' }}
                    >
                      <option value="text">Text</option>
                      <option value="link">Link / URL</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAddColumn(table.id)}
                    >
                      Save Column
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActiveAddColTableId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Add Row Form for this specific table */}
              {canCreate && activeAddTableId === table.id && (
                <div
                  style={{
                    padding: '0.8rem',
                    marginBottom: '0.8rem',
                    borderRadius: '8px',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: '0.4rem' }}>
                    Add Row to "{table.title}"
                  </strong>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {tableCols.map((col) => (
                      <input
                        key={col.id}
                        type={col.type === 'link' ? 'url' : 'text'}
                        placeholder={col.type === 'link' ? `${col.label} (https://... or /file.html)` : `Enter ${col.label}...`}
                        value={newRowValues[col.id] || ''}
                        onChange={(e) =>
                          setNewRowValues((prev) => ({ ...prev, [col.id]: e.target.value }))
                        }
                        style={{ flex: col.type === 'link' ? '1 1 260px' : '1 1 170px' }}
                      />
                    ))}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAddRow(table)}
                    >
                      Save Row
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActiveAddTableId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Table Rows */}
              <div className="table-wrap">
                {filteredRows.length === 0 ? (
                  <div className="empty-state" style={{ padding: '1.2rem' }}>
                    {search.trim()
                      ? 'No rows in this table match your search.'
                      : canCreate
                      ? 'No rows yet. Click "+ Add Row" to add one.'
                      : 'No rows available in this table.'}
                  </div>
                ) : (
                  <table className="checklist-table">
                    <thead>
                      <tr>
                        <th style={{ width: '45px' }}>#</th>
                        {tableCols.map((col) => {
                          const isEditingThisCol = editingColKey === `${table.id}-${col.id}`;
                          return (
                            <th key={col.id}>
                              {canUpdate && isEditingThisCol ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                  <input
                                    type="text"
                                    value={editColLabelVal}
                                    onChange={(e) => setEditColLabelVal(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveEditColumn(table.id, col.id);
                                      if (e.key === 'Escape') setEditingColKey(null);
                                    }}
                                    autoFocus
                                    style={{ padding: '0.2rem 0.4rem', fontSize: '0.8rem', minWidth: '110px' }}
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    style={{ padding: '0.18rem 0.4rem', fontSize: '0.72rem' }}
                                    onClick={() => saveEditColumn(table.id, col.id)}
                                  >
                                    <Check size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-xs"
                                    style={{ padding: '0.18rem 0.4rem', fontSize: '0.72rem' }}
                                    onClick={() => setEditingColKey(null)}
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <span>{col.label}</span>
                                  {(canUpdate || canDelete) && (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                      {canUpdate && (
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-xs"
                                          style={{ padding: '1px 3px', color: 'var(--muted)' }}
                                          onClick={() => startEditColumn(table.id, col)}
                                          title={`Rename column "${col.label}"`}
                                        >
                                          <Pencil size={11} />
                                        </button>
                                      )}
                                      {canDelete && tableCols.length > 1 && (
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-xs text-danger"
                                          style={{ padding: '1px 3px' }}
                                          onClick={() => handleDeleteColumn(table, col)}
                                          title={`Remove column "${col.label}"`}
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      )}
                                    </span>
                                  )}
                                </div>
                              )}
                            </th>
                          );
                        })}
                        <th style={{ width: (canUpdate || canDelete) ? '230px' : '150px', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row, rIdx) => {
                        const isEditingThisRow = editingRowKey === `${table.id}-${row.id}`;
                        const primaryLinkCol = tableCols.find(
                          (c) => (c.type === 'link' && row[c.id]) || isLikelyUrl(row[c.id])
                        );
                        const primaryLink = primaryLinkCol ? String(row[primaryLinkCol.id] || '').trim() : '';

                        if (isEditingThisRow) {
                          return (
                            <tr key={row.id} style={{ background: 'var(--primary-soft)' }}>
                              <td style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{rIdx + 1}</td>
                              {tableCols.map((col) => (
                                <td key={col.id}>
                                  <input
                                    type={col.type === 'link' ? 'url' : 'text'}
                                    value={editRowValues[col.id] || ''}
                                    onChange={(e) =>
                                      setEditRowValues((prev) => ({ ...prev, [col.id]: e.target.value }))
                                    }
                                    style={{ width: '100%', padding: '0.3rem 0.5rem', fontSize: '0.88rem' }}
                                  />
                                </td>
                              ))}
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                                    onClick={() => saveEditRow(table, row.id)}
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                                    onClick={() => setEditingRowKey(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={row.id}>
                            <td style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{rIdx + 1}</td>
                            {tableCols.map((col, cIdx) => {
                              const cellVal = String(row[col.id] || '').trim();
                              const isUrl = col.type === 'link' || isLikelyUrl(cellVal);
                              return (
                                <td key={col.id}>
                                  {isUrl && cellVal ? (
                                    <a
                                      href={cellVal}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="nav-link-pill"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        textDecoration: 'none',
                                        color: 'var(--primary)',
                                        fontWeight: 600,
                                        fontSize: '0.88rem',
                                        wordBreak: 'break-all'
                                      }}
                                    >
                                      <span>{cellVal}</span>
                                      <span style={{ fontSize: '0.8rem' }}>↗</span>
                                    </a>
                                  ) : cIdx === 0 ? (
                                    <strong style={{ fontSize: '0.94rem' }}>{cellVal || '—'}</strong>
                                  ) : (
                                    <span style={{ fontSize: '0.88rem' }}>{cellVal || '—'}</span>
                                  )}
                                </td>
                              );
                            })}
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                                {primaryLink && (
                                  <>
                                    <a
                                      href={primaryLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn btn-primary btn-sm"
                                      style={{ textDecoration: 'none', padding: '0.25rem 0.6rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                                    >
                                      <ExternalLink size={12} />
                                      <span>Open</span>
                                    </a>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                                      onClick={() => handleCopy(primaryLink, row.id)}
                                      title="Copy link to clipboard"
                                    >
                                      {copiedId === row.id ? (
                                        <>
                                          <Check size={12} color="var(--success)" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy size={12} />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </>
                                )}

                                {/* Update & Delete buttons */}
                                {(canUpdate || canDelete) && (
                                  <>
                                    {canUpdate && (
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                                        onClick={() => startEditRow(table, row)}
                                        title="Edit row"
                                      >
                                        <Pencil size={12} />
                                        <span>Edit</span>
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        type="button"
                                        className="btn btn-danger-ghost btn-sm"
                                        style={{ padding: '0.25rem 0.45rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center' }}
                                        onClick={() => handleDeleteRow(table.id, row.id)}
                                        title="Delete row"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </>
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
        })}
      </div>
        </>
      )}
    </div>
  );
}
