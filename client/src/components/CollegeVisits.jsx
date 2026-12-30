import React, { useState, useEffect } from 'react';
import { getAuthToken } from '../services/api';
import * as XLSX from 'xlsx';
import { Upload, Download, FileSpreadsheet, Building2, UserCheck, Users, Trash2, Edit, X, FileText, Paperclip, BookOpen, Phone } from 'lucide-react';
import { VisitNotesDocuments } from './VisitNotesDocuments';
import { CallHistory } from './CallHistory';

export function CollegeVisits({
  collegeVisits = [],
  allColleges = [],
  onSaveVisit,
  onBulkSaveVisits,
  onDeleteVisit,
  onBulkDeleteVisits,
  isAdmin = false,
  visitNotesList = [],
  visitDriveItems = [],
  onDriveItemsChange = null,
  currentUser = null,
  onSaveNote = null,
  isPagePermitted = () => true,
  isPageEditable = () => true,
  isPageActionAllowed = null,
  dataLoaded = true
}) {
  const getDefaultPermittedVisitTab = () => {
    if (isPagePermitted('visits_inbound')) return 'our_faculty';
    if (isPagePermitted('visits_outbound')) return 'other_faculty';
    if (isPagePermitted('visits_notes')) return 'notes_docs';
    return 'our_faculty';
  };

  const [subTab, setSubTab] = useState(getDefaultPermittedVisitTab); // 'our_faculty' | 'other_faculty' | 'notes_docs'

  const checkAction = (pageId, action) =>
    isAdmin || (isPageActionAllowed ? isPageActionAllowed(pageId, action) : isPageEditable(pageId));
  const currentVisitPageId = subTab === 'our_faculty' ? 'visits_inbound' : 'visits_outbound';
  const canCreateCurrentVisitTab = checkAction(currentVisitPageId, 'create');
  const canUpdateCurrentVisitTab = checkAction(currentVisitPageId, 'update');
  const canDeleteCurrentVisitTab = checkAction(currentVisitPageId, 'delete');
  const canEditCurrentVisitTab = canCreateCurrentVisitTab || canUpdateCurrentVisitTab || canDeleteCurrentVisitTab;
  const canCreateNotesDocs = checkAction('visits_notes', 'create');
  const canUpdateNotesDocs = checkAction('visits_notes', 'update');
  const canDeleteNotesDocs = checkAction('visits_notes', 'delete');
  const canEditNotesDocs = canCreateNotesDocs || canUpdateNotesDocs || canDeleteNotesDocs;

  useEffect(() => {
    setSubTab((prev) => {
      const permKey = prev === 'our_faculty' ? 'visits_inbound' : (prev === 'other_faculty' ? 'visits_outbound' : 'visits_notes');
      if (!isPagePermitted(permKey)) {
        return getDefaultPermittedVisitTab();
      }
      return prev;
    });
  }, [isPagePermitted]);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingItem, setEditingItem] = useState(null);

  // Form fields
  // Columns required: Start date, end date, Duration, College Name, Training, Strength, Details
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [duration, setDuration] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [customCollegeName, setCustomCollegeName] = useState('');
  const [training, setTraining] = useState('');
  const [strength, setStrength] = useState('');
  const [details, setDetails] = useState('');
  const [documents, setDocuments] = useState([]);

  const parseDocuments = (docUrl, docName) => {
    if (!docUrl) return [];
    if (typeof docUrl === 'string' && docUrl.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(docUrl);
        if (Array.isArray(parsed)) {
          return parsed.filter((d) => d && d.url).map((d) => ({ name: d.name || 'Document', url: d.url }));
        }
      } catch {
        // Fallback to single document
      }
    }
    return [{ name: docName || 'Document', url: docUrl }];
  };

  const serializeDocuments = (docs) => {
    if (!docs || docs.length === 0) return { documentName: '', documentUrl: '' };
    if (docs.length === 1) {
      return {
        documentName: (docs[0].name || 'Document').slice(0, 255),
        documentUrl: docs[0].url
      };
    }
    return {
      documentName: docs.map((d) => d.name || 'Document').join(', ').slice(0, 255),
      documentUrl: JSON.stringify(docs)
    };
  };

  const handleFilesSelected = (fileList, currentDocs, onUpdate) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validFiles = [];
    for (const file of files) {
      if (file.size > 12 * 1024 * 1024) {
        alert(`File "${file.name}" exceeds 12MB limit and was skipped.`);
      } else {
        validFiles.push(file);
      }
    }
    if (validFiles.length === 0) return;

    Promise.all(
      validFiles.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = async (evt) => {
              const dataUrl = evt.target.result;
              try {
                const token = getAuthToken();
                const res = await fetch('/api/visits/upload', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                  },
                  credentials: 'include',
                  body: JSON.stringify({ name: file.name, dataUrl })
                });
                const data = await res.json();
                if (res.ok && data?.ok && data.url) {
                  resolve({ name: data.name || file.name, url: data.url });
                  return;
                }
              } catch (err) {
                console.error('Upload failed, falling back to data URL:', err);
              }
              resolve({ name: file.name, url: dataUrl });
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then((results) => {
      const added = results.filter(Boolean);
      if (added.length > 0) {
        onUpdate([...currentDocs, ...added]);
      }
    });
  };

  // Automatically calculate duration from startDate and endDate
  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffMs = end.getTime() - start.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1; // inclusive day count

      if (diffDays > 0) {
        setDuration(diffDays === 1 ? '1 Day' : `${diffDays} Days`);
      } else {
        setDuration('1 Day');
      }
    } else if (startDate && !endDate) {
      setDuration('1 Day');
    }
  }, [startDate, endDate]);

  const ourFacultyRows = collegeVisits.filter((v) => (v.visitType || 'our_faculty') === 'our_faculty');
  const otherFacultyRows = collegeVisits.filter((v) => v.visitType === 'other_faculty');
  const currentList = subTab === 'our_faculty' ? ourFacultyRows : otherFacultyRows;

  const handleTabChange = (newTab) => {
    setSubTab(newTab);
    setSelectedIds([]);
    setEditingItem(null);
  };

  const handleOpenEdit = (item) => {
    const isKnown = allColleges.includes(item.collegeName);
    setEditingItem({
      id: item.id,
      visitType: item.visitType || subTab,
      startDate: item.startDate || '',
      endDate: item.endDate || '',
      duration: item.duration || '',
      collegeName: isKnown ? (item.collegeName || '') : (item.collegeName ? 'OTHER' : ''),
      customCollegeName: isKnown ? '' : (item.collegeName || ''),
      training: item.training || '',
      strength: item.strength || '',
      details: item.details || '',
      documents: parseDocuments(item.documentUrl, item.documentName)
    });
  };

  const handleUpdateItem = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const resolvedCollege = editingItem.collegeName === 'OTHER'
      ? (editingItem.customCollegeName || '').trim()
      : (editingItem.collegeName || '').trim();

    if (!resolvedCollege) {
      alert('Please select or enter College Name.');
      return;
    }

    onSaveVisit({
      ...editingItem,
      startDate: editingItem.startDate.trim(),
      endDate: editingItem.endDate.trim(),
      duration: editingItem.duration.trim(),
      collegeName: resolvedCollege,
      training: editingItem.training.trim(),
      strength: editingItem.strength.trim(),
      details: editingItem.details.trim(),
      ...serializeDocuments(editingItem.documents)
    });

    setEditingItem(null);
  };

  const filteredList = currentList.filter((v) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (v.collegeName || '').toLowerCase().includes(q) ||
      (v.training || '').toLowerCase().includes(q) ||
      (v.details || '').toLowerCase().includes(q) ||
      (v.duration || '').toLowerCase().includes(q) ||
      (v.startDate || '').toLowerCase().includes(q) ||
      (v.endDate || '').toLowerCase().includes(q)
    );
  });

  const allFilteredSelected =
    filteredList.length > 0 && filteredList.every((v) => selectedIds.includes(v.id));

  const handleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIdSet = new Set(filteredList.map((v) => v.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const newSelected = new Set([...selectedIds, ...filteredList.map((v) => v.id)]);
      setSelectedIds(Array.from(newSelected));
    }
  };

  const handleToggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const tabLabel = subTab === 'our_faculty' ? 'Outbound Visits' : 'Inbound Visits';
    if (
      window.confirm(
        `Are you sure you want to delete ${selectedIds.length} selected record(s) from ${tabLabel}?`
      )
    ) {
      if (onBulkDeleteVisits) {
        onBulkDeleteVisits(selectedIds);
      } else if (onDeleteVisit) {
        selectedIds.forEach((id) => onDeleteVisit(id));
      }
      setSelectedIds([]);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const resolvedCollege = collegeName === 'OTHER' ? customCollegeName.trim() : collegeName.trim();
    if (!resolvedCollege) {
      alert('Please enter or select College Name.');
      return;
    }

    const newRow = {
      id: `vis-${Date.now()}`,
      visitType: subTab,
      startDate: startDate.trim(),
      endDate: endDate.trim(),
      duration: duration.trim(),
      collegeName: resolvedCollege,
      training: training.trim(),
      strength: strength.trim(),
      details: details.trim(),
      ...serializeDocuments(documents)
    };

    onSaveVisit(newRow);

    // Reset inputs
    setStartDate('');
    setEndDate('');
    setDuration('');
    setCollegeName('');
    setCustomCollegeName('');
    setTraining('');
    setStrength('');
    setDetails('');
    setDocuments([]);
  };

  const handleExportExcel = () => {
    const workbook = XLSX.utils.book_new();
    const dateStr = new Date().toISOString().split('T')[0];
    const sheetTitle = subTab === 'our_faculty' ? 'Outbound Visits' : 'Inbound Visits';

    const data = currentList.map((v) => ({
      'Start Date': v.startDate || '',
      'End Date': v.endDate || '',
      Duration: v.duration || '',
      'College Name': v.collegeName || '',
      Purpose: v.training || '',
      Strength: v.strength || '',
      Details: v.details || ''
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, ws, sheetTitle.slice(0, 31));
    XLSX.writeFile(workbook, `${sheetTitle.replace(/\s+/g, '_')}_${dateStr}.xlsx`);
  };

  const handleDownloadSample = () => {
    const workbook = XLSX.utils.book_new();
    const sheetTitle = subTab === 'our_faculty' ? 'Outbound Visits' : 'Inbound Visits';

    const sample = [
      {
        'Start Date': '2026-11-14',
        'End Date': '2026-11-16',
        Duration: '3 Days',
        'College Name': 'NPR College of Engineering',
        Purpose: 'AI & Data Science Workshop',
        Strength: '120',
        Details: 'Conducted hands-on lab sessions and project reviews.'
      },
      {
        'Start Date': '2026-11-20',
        'End Date': '2026-11-21',
        Duration: '2 Days',
        'College Name': 'AVS Technical Campus',
        Purpose: 'Full Stack Web BootCamp',
        Strength: '95',
        Details: 'Guest lectures on React and cloud deployment.'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sample);
    XLSX.utils.book_append_sheet(workbook, ws, sheetTitle.slice(0, 31));
    XLSX.writeFile(workbook, `${sheetTitle.replace(/\s+/g, '_')}_Sample_Template.xlsx`);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const imported = [];

        workbook.SheetNames.forEach((sheetName) => {
          const lower = sheetName.toLowerCase();
          const sheetType = lower.includes('other') ? 'other_faculty' : lower.includes('our') ? 'our_faculty' : subTab;
          const worksheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

          rows.forEach((row) => {
            const sDate = row['Start Date'] || row['StartDate'] || row['start_date'] || '';
            const eDate = row['End Date'] || row['EndDate'] || row['end_date'] || '';
            const dur = row['Duration'] || row['duration'] || '';
            const cName = row['College Name'] || row['College'] || row['collegeName'] || '';
            const tr = row['Purpose'] || row['purpose'] || row['Training'] || row['training'] || '';
            const st = row['Strength'] || row['strength'] || '';
            const det = row['Details'] || row['details'] || row['Remarks'] || row['remarks'] || '';

            if (cName || tr || det) {
              imported.push({
                id: `vis-import-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                visitType: sheetType,
                startDate: String(sDate),
                endDate: String(eDate),
                duration: String(dur),
                collegeName: String(cName),
                training: String(tr),
                strength: String(st),
                details: String(det)
              });
            }
          });
        });

        if (imported.length > 0) {
          onBulkSaveVisits(imported);
        } else {
          alert('No visit rows found in file.');
        }
      } catch (err) {
        alert('Failed to parse Excel file: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleDocumentClick = (e, doc) => {
    if (!doc?.url) return;
    if (doc.url.startsWith('data:')) {
      e.preventDefault();
      try {
        const [header, base64] = doc.url.split(',');
        const mimeMatch = header.match(/data:([^;]+)/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = doc.name || 'Document';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      } catch (err) {
        console.error('Failed to open document:', err);
      }
    }
  };

  const tabTitle = subTab === 'our_faculty' ? 'Outbound Visits' : subTab === 'other_faculty' ? 'Inbound Visits' : 'Visit Notes & Documents';

  return (
    <div>
      {/* Sub-mode Navigation: Inbound Visits vs Outbound Visits vs Visit Notes & Documents */}
      <div className="tabs inline-tabs mb-lg" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
        {isPagePermitted('visits_inbound') && (
          <button
            type="button"
            className={`training-tab-btn ${subTab === 'our_faculty' ? 'active' : ''}`}
            onClick={() => handleTabChange('our_faculty')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <UserCheck size={15} />
            <span>Outbound Visits</span>
            <span className="badge-count">{ourFacultyRows.length}</span>
          </button>
        )}
        {isPagePermitted('visits_outbound') && (
          <button
            type="button"
            className={`training-tab-btn ${subTab === 'other_faculty' ? 'active' : ''}`}
            onClick={() => handleTabChange('other_faculty')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Users size={15} />
            <span>Inbound Visits</span>
            <span className="badge-count">{otherFacultyRows.length}</span>
          </button>
        )}
        {isPagePermitted('visits_call_history') && (
          <button
            type="button"
            className={`training-tab-btn ${subTab === 'call_history' ? 'active' : ''}`}
            onClick={() => handleTabChange('call_history')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Phone size={15} />
            <span>Call History</span>
          </button>
        )}
        {isPagePermitted('visits_notes') && (
          <button
            type="button"
            className={`training-tab-btn ${subTab === 'notes_docs' ? 'active' : ''}`}
            onClick={() => handleTabChange('notes_docs')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <BookOpen size={15} />
            <span>Visit Notes &amp; Documents</span>
            <span className="badge-count" style={{ background: subTab === 'notes_docs' ? 'rgba(255,255,255,0.25)' : undefined }}>
              {visitDriveItems.length > 0 ? visitDriveItems.length : 'Folders & Files'}
            </span>
          </button>
        )}
      </div>

      {subTab === 'call_history' ? (
        <CallHistory
          allColleges={allColleges}
          currentUser={currentUser}
          canCreate={isAdmin || isPageActionAllowed('visits_call_history', 'create')}
          canUpdate={isAdmin || isPageActionAllowed('visits_call_history', 'update')}
          canDelete={isAdmin || isPageActionAllowed('visits_call_history', 'delete')}
        />
      ) : subTab === 'notes_docs' ? (
        <VisitNotesDocuments
          visitDriveItems={visitDriveItems}
          onDriveItemsChange={onDriveItemsChange}
          allColleges={allColleges}
          visitNotesList={visitNotesList}
          currentUser={currentUser}
          dataLoaded={dataLoaded}
          canEdit={canEditNotesDocs}
          canCreate={canCreateNotesDocs}
          canUpdate={canUpdateNotesDocs}
          canDelete={canDeleteNotesDocs}
        />
      ) : (
        <>
      {/* Action filters header */}
      <div
        className="card-head"
        style={{
          marginBottom: '1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem'
        }}
      >
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>{tabTitle}</span>
            {!canEditCurrentVisitTab && (
              <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                👁️ View Only
              </span>
            )}
          </h3>
          <p className="muted small-text" style={{ margin: '0.2rem 0 0' }}>
            Start date, End date, Duration, College Name, Purpose, Strength, Details
          </p>
        </div>

        <div className="filters" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {canCreateCurrentVisitTab && (
            <label
              className="btn btn-primary btn-sm"
              style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              title={`Import Excel rows specifically as ${tabTitle}`}
            >
              <Upload size={14} />
              <span>Import Excel (.xlsx / .csv)</span>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
            </label>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            onClick={handleExportExcel}
            title={`Export only ${tabTitle} records`}
          >
            <Download size={14} />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            onClick={handleDownloadSample}
            title={`Download sample template for ${tabTitle}`}
          >
            <FileSpreadsheet size={14} />
            <span>Sample Template</span>
          </button>
        </div>
      </div>

      {/* Add Form Card */}
      {canCreateCurrentVisitTab && (
      <div className="card mb-lg">
        <h3>Add {tabTitle} Entry</h3>
        <p className="muted small-text">
          Enter Start date, End date, Duration, College Name, Purpose, Strength, and Details.
        </p>
        <form
          className="mt-md"
          onSubmit={handleAdd}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '0.6rem',
            alignItems: 'flex-end'
          }}
        >
          <div className="field">
            <label>Start Date</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label>End Date</label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Duration (Auto-calculated)</label>
            <input
              type="text"
              placeholder="e.g. 3 Days"
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              style={{ background: '#f8fafc', fontWeight: 600 }}
            />
          </div>
          <div className="field">
            <label>College Name</label>
            <select
              required
              value={collegeName}
              onChange={(e) => {
                setCollegeName(e.target.value);
                if (e.target.value !== 'OTHER') {
                  setCustomCollegeName('');
                }
              }}
              style={{
                width: '100%',
                padding: '0.45rem 0.6rem',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                fontSize: '0.9rem',
                background: '#ffffff'
              }}
            >
              <option value="" disabled>-- Select Registered Client --</option>
              {allColleges.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="OTHER">Other (Type custom college name)</option>
            </select>
            {collegeName === 'OTHER' && (
              <input
                type="text"
                placeholder="Type College Name *"
                required
                value={customCollegeName}
                onChange={(e) => setCustomCollegeName(e.target.value)}
                style={{ marginTop: '0.4rem', width: '100%' }}
                autoFocus
              />
            )}
          </div>
          <div className="field">
            <label>Purpose</label>
            <input
              type="text"
              placeholder="e.g. AI Workshop / Guest Lecture"
              required
              value={training}
              onChange={(e) => setTraining(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Strength</label>
            <input
              type="text"
              placeholder="e.g. 120"
              required
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
            />
          </div>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Details</label>
            <input
              type="text"
              placeholder="e.g. Hands-on training on AI tools & ML models"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Paperclip size={14} />
              <span>Attach Document / Circular (Optional)</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                type="file"
                multiple
                onChange={(e) => {
                  handleFilesSelected(e.target.files, documents, setDocuments);
                  e.target.value = '';
                }}
                style={{ fontSize: '0.85rem' }}
              />
              {documents.map((doc, idx) => (
                <div key={`${doc.name}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: '#eff6ff', color: '#1d4ed8', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.82rem' }}>
                  <FileText size={13} />
                  <span>{doc.name}</span>
                  <button
                    type="button"
                    onClick={() => setDocuments(documents.filter((_, i) => i !== idx))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#ef4444', marginLeft: '4px' }}
                    title="Remove document"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ height: '38px' }}>
            + Add Visit
          </button>
        </form>
      </div>
      )}

      {/* Directory Table */}
      <div className="card">
        <div className="card-head wrap">
          <div>
            <h3>{tabTitle} Directory</h3>
            <p className="muted small-text">Search, view, and manage college visit records.</p>
          </div>
          <div className="filters" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {canDeleteCurrentVisitTab && selectedIds.length > 0 && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleBulkDelete}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                title={`Delete ${selectedIds.length} selected record(s)`}
              >
                <Trash2 size={14} />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )}
            <input
              type="text"
              placeholder="Search college, purpose, details..."
              style={{ maxWidth: '260px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="count-pill">{filteredList.length} Entries</span>
          </div>
        </div>

        <div className="table-wrap mt-md">
          {filteredList.length === 0 ? (
            <div className="empty-state">No college visit records found.</div>
          ) : (
            <table className="checklist-table">
              <thead>
                <tr>
                  {canDeleteCurrentVisitTab && (
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={handleSelectAll}
                        title={allFilteredSelected ? 'Deselect all' : 'Select all'}
                        style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                      />
                    </th>
                  )}
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Duration</th>
                  <th>College Name</th>
                  <th>Purpose</th>
                  <th>Strength</th>
                  <th>Details</th>
                  <th>Attachment</th>
                  {(canUpdateCurrentVisitTab || canDeleteCurrentVisitTab) && <th style={{ width: '130px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredList.map((v) => {
                  const isChecked = selectedIds.includes(v.id);
                  return (
                    <tr
                      key={v.id}
                      style={{
                        backgroundColor: isChecked ? 'rgba(59, 130, 246, 0.08)' : undefined
                      }}
                    >
                      {canDeleteCurrentVisitTab && (
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleRow(v.id)}
                            style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                          />
                        </td>
                      )}
                      <td>{v.startDate || '—'}</td>
                      <td>{v.endDate || '—'}</td>
                      <td>{v.duration || '—'}</td>
                      <td style={{ fontWeight: 700 }}>{v.collegeName}</td>
                      <td>{v.training || '—'}</td>
                      <td>{v.strength || '—'}</td>
                      <td style={{ maxWidth: '280px', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        {v.details || '—'}
                      </td>
                      <td>
                        {(() => {
                          const docs = parseDocuments(v.documentUrl, v.documentName);
                          if (docs.length === 0) {
                            return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>—</span>;
                          }
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                              {docs.map((doc, idx) => (
                                <a
                                  key={`${doc.name}-${idx}`}
                                  href={doc.url}
                                  download={doc.name || 'Document'}
                                  target={doc.url?.startsWith('data:') ? undefined : '_blank'}
                                  rel="noopener noreferrer"
                                  onClick={(e) => handleDocumentClick(e, doc)}
                                  className="btn btn-ghost btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)', padding: '0.2rem 0.4rem', fontSize: '0.78rem', width: 'fit-content' }}
                                  title={`Download / View ${doc.name || 'Document'}`}
                                >
                                  <FileText size={13} />
                                  <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {doc.name || 'Doc'}
                                  </span>
                                </a>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      {(canUpdateCurrentVisitTab || canDeleteCurrentVisitTab) && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {canUpdateCurrentVisitTab && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ marginRight: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                              onClick={() => handleOpenEdit(v)}
                              title="Edit visit record"
                            >
                              <Edit size={13} />
                              <span>Edit</span>
                            </button>
                          )}
                          {canDeleteCurrentVisitTab && (
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => {
                                if (window.confirm(`Delete visit record for ${v.collegeName}?`)) {
                                  onDeleteVisit(v.id);
                                  setSelectedIds((prev) => prev.filter((i) => i !== v.id));
                                }
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Edit Visit Modal */}
      {editingItem && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '640px' }}>
            <div className="modal-head">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Edit size={18} className="text-primary" />
                  <span>Edit {editingItem.visitType === 'our_faculty' ? 'Our Faculty Visit' : 'Other Faculty Visit'}</span>
                </h3>
                <p className="muted small-text">Modify visit record details for {editingItem.collegeName || 'record'}.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingItem(null)}
                style={{ padding: '0.2rem 0.5rem' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateItem} style={{ marginTop: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
                <div className="field">
                  <label>Visit Category</label>
                  <select
                    value={editingItem.visitType}
                    onChange={(e) => setEditingItem({ ...editingItem, visitType: e.target.value })}
                  >
                    <option value="our_faculty">Outbound Visits</option>
                    <option value="other_faculty">Inbound Visits</option>
                  </select>
                </div>

                <div className="field">
                  <label>College Name</label>
                  <select
                    required
                    value={editingItem.collegeName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingItem({
                        ...editingItem,
                        collegeName: val,
                        customCollegeName: val === 'OTHER' ? editingItem.customCollegeName : ''
                      });
                    }}
                  >
                    <option value="" disabled>-- Select College --</option>
                    {allColleges.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="OTHER">Other (Type custom college name)</option>
                  </select>
                  {editingItem.collegeName === 'OTHER' && (
                    <input
                      type="text"
                      placeholder="Type College Name *"
                      required
                      value={editingItem.customCollegeName || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, customCollegeName: e.target.value })}
                      style={{ marginTop: '0.4rem', width: '100%' }}
                      autoFocus
                    />
                  )}
                </div>

                <div className="field">
                  <label>Start Date</label>
                  <input
                    type="date"
                    required
                    value={editingItem.startDate}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      let newDur = editingItem.duration;
                      if (newStart && editingItem.endDate) {
                        const s = new Date(newStart);
                        const end = new Date(editingItem.endDate);
                        const diff = Math.round((end.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        newDur = diff > 0 ? (diff === 1 ? '1 Day' : `${diff} Days`) : '1 Day';
                      }
                      setEditingItem({ ...editingItem, startDate: newStart, duration: newDur });
                    }}
                  />
                </div>

                <div className="field">
                  <label>End Date</label>
                  <input
                    type="date"
                    required
                    value={editingItem.endDate}
                    onChange={(e) => {
                      const newEnd = e.target.value;
                      let newDur = editingItem.duration;
                      if (editingItem.startDate && newEnd) {
                        const s = new Date(editingItem.startDate);
                        const end = new Date(newEnd);
                        const diff = Math.round((end.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        newDur = diff > 0 ? (diff === 1 ? '1 Day' : `${diff} Days`) : '1 Day';
                      }
                      setEditingItem({ ...editingItem, endDate: newEnd, duration: newDur });
                    }}
                  />
                </div>

                <div className="field">
                  <label>Duration</label>
                  <input
                    type="text"
                    placeholder="e.g. 3 Days"
                    required
                    value={editingItem.duration}
                    onChange={(e) => setEditingItem({ ...editingItem, duration: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Purpose</label>
                  <input
                    type="text"
                    placeholder="e.g. AI Workshop / Guest Lecture"
                    required
                    value={editingItem.training}
                    onChange={(e) => setEditingItem({ ...editingItem, training: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Strength</label>
                  <input
                    type="text"
                    placeholder="e.g. 120"
                    required
                    value={editingItem.strength}
                    onChange={(e) => setEditingItem({ ...editingItem, strength: e.target.value })}
                  />
                </div>

                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label>Details</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Hands-on training on AI tools & ML models"
                    value={editingItem.details}
                    onChange={(e) => setEditingItem({ ...editingItem, details: e.target.value })}
                  />
                </div>

                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Paperclip size={14} />
                    <span>Attach Document / Circular (Optional)</span>
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        handleFilesSelected(e.target.files, editingItem.documents || [], (updatedDocs) => {
                          setEditingItem((prev) => (prev ? { ...prev, documents: updatedDocs } : prev));
                        });
                        e.target.value = '';
                      }}
                      style={{ fontSize: '0.85rem' }}
                    />
                    {(editingItem.documents || []).map((doc, idx) => (
                      <div key={`${doc.name}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: '#eff6ff', color: '#1d4ed8', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.82rem' }}>
                        <FileText size={13} />
                        <span>{doc.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem({
                              ...editingItem,
                              documents: (editingItem.documents || []).filter((_, i) => i !== idx)
                            });
                          }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#ef4444', marginLeft: '4px' }}
                          title="Remove document"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.5rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditingItem(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}

