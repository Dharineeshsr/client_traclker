import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Table as TableIcon,
  Save,
  Check,
  Undo,
  Redo,
  Heading1,
  Heading2,
  Heading3,
  FileText,
  Printer,
  Sparkles,
  Trash2,
  Plus,
  Clock,
  UserCheck,
  Building,
  Lock,
  Layers
} from 'lucide-react';

export function TrainingScheduleEditor({
  allColleges = [],
  trainingSchedules = [],
  initialSchedule = null,
  currentUser = null,
  onSaveSchedule,
  canEdit = true
}) {
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'coordinator';
  const userMappedClients = useMemo(() => {
    if (currentUser?.clients && Array.isArray(currentUser.clients) && currentUser.clients.length > 0) {
      return currentUser.clients.map((c) => c.trim());
    }
    return [];
  }, [currentUser]);

  // Determine allowed clients based on role and mapped clients
  // If Admin / Coordinator: can access all clients
  // If user has specific mapped clients: access only their mapped clients
  // Otherwise, default to all colleges
  const accessibleColleges = useMemo(() => {
    if (isAdmin) {
      return allColleges.length > 0 ? allColleges : ['General'];
    }
    if (userMappedClients.length > 0) {
      return userMappedClients;
    }
    return allColleges.length > 0 ? allColleges : ['General'];
  }, [isAdmin, userMappedClients, allColleges]);

  const [activeClient, setActiveClient] = useState(accessibleColleges[0] || 'General');

  // Keep activeClient in sync if accessibleColleges changes
  useEffect(() => {
    if (accessibleColleges.length > 0 && !accessibleColleges.includes(activeClient)) {
      setActiveClient(accessibleColleges[0]);
    }
  }, [accessibleColleges, activeClient]);

  // Find schedule item for the active client
  const currentScheduleItem = useMemo(() => {
    const found = (trainingSchedules || []).find((s) => {
      const sClient = (s.clientName || '').trim().toLowerCase();
      const aClient = (activeClient || '').trim().toLowerCase();
      return sClient === aClient || (s.id && s.id === `schedule-${activeClient}`);
    });
    if (found) return found;

    // Fallback if there's only one default schedule and only one college
    if (initialSchedule && (!initialSchedule.clientName || initialSchedule.clientName === activeClient)) {
      return initialSchedule;
    }

    return {
      id: `schedule-${activeClient}`,
      clientName: activeClient,
      title: `${activeClient} Training Schedule`,
      content: getDefaultScheduleHTML(activeClient),
      updatedBy: '',
      updatedAt: null
    };
  }, [trainingSchedules, initialSchedule, activeClient]);

  const [title, setTitle] = useState(currentScheduleItem.title || `${activeClient} Training Schedule`);
  const [content, setContent] = useState(currentScheduleItem.content || getDefaultScheduleHTML(activeClient));
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [lastSaved, setLastSaved] = useState(currentScheduleItem.updatedAt || null);
  const [savedBy, setSavedBy] = useState(currentScheduleItem.updatedBy || '');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(5);
  const [showTableModal, setShowTableModal] = useState(false);

  const editorRef = useRef(null);

  // When active client tab changes, update local state & editor HTML
  useEffect(() => {
    const nextTitle = currentScheduleItem.title || `${activeClient} Training Schedule`;
    const nextContent = currentScheduleItem.content || getDefaultScheduleHTML(activeClient);
    setTitle(nextTitle);
    setContent(nextContent);
    setLastSaved(currentScheduleItem.updatedAt || null);
    setSavedBy(currentScheduleItem.updatedBy || '');

    if (editorRef.current) {
      editorRef.current.innerHTML = nextContent;
    }
  }, [activeClient, currentScheduleItem]);

  // Execute standard formatting commands
  const execCmd = (cmd, val = null) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand(cmd, false, val);
  };

  // Insert a styled table like Google Docs
  const insertTable = (rows, cols) => {
    let html = '<table style="width:100%; border-collapse: collapse; border: 1px solid #cbd5e1; margin: 1rem 0;"><tbody>';
    for (let r = 0; r < rows; r++) {
      html += '<tr>';
      for (let c = 0; c < cols; c++) {
        if (r === 0) {
          html += '<th style="border: 1px solid #cbd5e1; padding: 10px; background-color: #f8fafc; font-weight: 700; text-align: left;">Header ' + (c + 1) + '</th>';
        } else {
          html += '<td style="border: 1px solid #cbd5e1; padding: 10px;">Cell</td>';
        }
      }
      html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    execCmd('insertHTML', html);
    setShowTableModal(false);
  };

  const handleSave = async () => {
    if (!editorRef.current) return;
    const currentHTML = editorRef.current.innerHTML;
    setSaving(true);
    try {
      const author = currentUser?.name || currentUser?.username || 'Admin';
      const payload = {
        id: `schedule-${activeClient}`,
        clientName: activeClient,
        title: title.trim() || `${activeClient} Training Schedule`,
        content: currentHTML,
        updatedBy: author
      };

      if (onSaveSchedule) {
        await onSaveSchedule(payload);
      }
      setLastSaved(new Date().toISOString());
      setSavedBy(author);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save training schedule:', err);
      alert('Failed to save training schedule: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    if (!editorRef.current) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title || 'Training Schedule'}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; }
            h1, h2, h3 { color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin: 16px 0; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; }
            th { background: #f8fafc; font-weight: 600; text-align: left; }
          </style>
        </head>
        <body>
          <h1>${title || 'Training Schedule'}</h1>
          <p style="color: #64748b; font-size: 0.9rem;">Client College: <strong>${activeClient}</strong></p>
          ${editorRef.current.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {/* Client Selector Navigation Tabs */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          padding: '0.6rem 0.85rem',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Building size={16} className="text-primary" />
            <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>Client College Schedules:</strong>
            <span className="muted small-text">
              ({accessibleColleges.length} {accessibleColleges.length === 1 ? 'Client' : 'Clients'} Available)
            </span>
          </div>

          {!isAdmin && userMappedClients.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', color: '#6366f1', background: '#e0e7ff', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
              <Lock size={12} />
              <span>Assigned Client Access: {userMappedClients.join(', ')}</span>
            </div>
          )}
        </div>

        {/* Scrollable / Flexible Pill Tabs for each Client College */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {accessibleColleges.map((college) => {
            const isSelected = activeClient === college;
            return (
              <button
                key={college}
                type="button"
                onClick={() => setActiveClient(college)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.38rem 0.85rem',
                  borderRadius: '6px',
                  fontSize: '0.84rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  border: isSelected ? '1.5px solid var(--primary)' : '1px solid #cbd5e1',
                  background: isSelected ? 'var(--primary-soft)' : '#f8fafc',
                  color: isSelected ? 'var(--primary)' : '#475569',
                  transition: 'all 0.15s ease'
                }}
              >
                <Building size={13} style={{ opacity: isSelected ? 1 : 0.6 }} />
                <span>{college}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Action & Document Header Bar */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          padding: '0.75rem 1.15rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 300px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <FileText size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <input
              type="text"
              value={title}
              readOnly={!canEdit}
              onChange={(e) => {
                if (canEdit) setTitle(e.target.value);
              }}
              placeholder="Training Schedule Title..."
              style={{
                fontSize: '1.15rem',
                fontWeight: 700,
                color: '#0f172a',
                border: '1px solid transparent',
                borderRadius: '6px',
                padding: '2px 8px',
                width: '100%',
                background: 'transparent',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={(e) => (e.target.style.borderColor = '#cbd5e1')}
              onBlur={(e) => (e.target.style.borderColor = 'transparent')}
            />
            <div style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.5rem', paddingLeft: '8px' }}>
              <span className="badge badge-subtle" style={{ fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>
                {activeClient}
              </span>
              <Clock size={12} />
              {lastSaved ? (
                <span>
                  Saved {new Date(lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {savedBy ? ` by ${savedBy}` : ''}
                </span>
              ) : (
                <span>Unsaved draft</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handlePrint}
            title="Print or Export PDF"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Printer size={15} />
            <span>Print</span>
          </button>

          {canEdit ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSave}
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 1.1rem',
                minWidth: '120px',
                justifyContent: 'center',
                background: saveSuccess ? '#16a34a' : 'var(--primary)'
              }}
            >
              {saving ? (
                <span>Saving...</span>
              ) : saveSuccess ? (
                <>
                  <Check size={16} />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Schedule</span>
                </>
              )}
            </button>
          ) : (
            <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.76rem', fontWeight: 700, padding: '4px 10px' }}>
              👁️ View Only
            </span>
          )}
        </div>
      </div>

      {/* Google Docs-like Rich Text Toolbar */}
      {canEdit && (
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '10px 10px 0 0',
          padding: '0.45rem 0.65rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.3rem',
          flexWrap: 'wrap',
          borderBottom: 'none'
        }}
      >
        <button
          type="button"
          onClick={() => execCmd('undo')}
          title="Undo (Ctrl+Z)"
          style={toolbarBtnStyle}
        >
          <Undo size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('redo')}
          title="Redo (Ctrl+Y)"
          style={toolbarBtnStyle}
        >
          <Redo size={15} />
        </button>

        <div style={separatorStyle} />

        {/* Text Heading Dropdown */}
        <select
          onChange={(e) => {
            const val = e.target.value;
            if (val === 'p') execCmd('formatBlock', '<p>');
            else if (val.startsWith('h')) execCmd('formatBlock', `<${val}>`);
            e.target.value = '';
          }}
          defaultValue=""
          style={{
            height: '28px',
            fontSize: '0.8rem',
            borderRadius: '4px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            padding: '0 4px',
            cursor: 'pointer'
          }}
          title="Styles & Headings"
        >
          <option value="" disabled>Heading Style</option>
          <option value="p">Normal text</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>

        {/* Font Size Dropdown */}
        <select
          onChange={(e) => {
            execCmd('fontSize', e.target.value);
            e.target.value = '';
          }}
          defaultValue=""
          style={{
            height: '28px',
            fontSize: '0.8rem',
            borderRadius: '4px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            padding: '0 4px',
            cursor: 'pointer'
          }}
          title="Font Size"
        >
          <option value="" disabled>Size</option>
          <option value="2">Small</option>
          <option value="3">Normal</option>
          <option value="4">Medium</option>
          <option value="5">Large</option>
          <option value="6">Extra Large</option>
        </select>

        <div style={separatorStyle} />

        <button
          type="button"
          onClick={() => execCmd('bold')}
          title="Bold (Ctrl+B)"
          style={toolbarBtnStyle}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('italic')}
          title="Italic (Ctrl+I)"
          style={toolbarBtnStyle}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('underline')}
          title="Underline (Ctrl+U)"
          style={toolbarBtnStyle}
        >
          <Underline size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('strikeThrough')}
          title="Strikethrough"
          style={toolbarBtnStyle}
        >
          <Strikethrough size={15} />
        </button>

        {/* Text Color Picker */}
        <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
          <label
            title="Text Color"
            style={{
              ...toolbarBtnStyle,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '0.85rem'
            }}
          >
            A
            <input
              type="color"
              onChange={(e) => execCmd('foreColor', e.target.value)}
              style={{
                position: 'absolute',
                opacity: 0,
                width: '100%',
                height: '100%',
                cursor: 'pointer'
              }}
            />
          </label>
        </div>

        {/* Highlight Color Picker */}
        <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
          <label
            title="Highlight Color"
            style={{
              ...toolbarBtnStyle,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#fef08a'
            }}
          >
            <Sparkles size={13} color="#854d0e" />
            <input
              type="color"
              onChange={(e) => execCmd('hiliteColor', e.target.value)}
              style={{
                position: 'absolute',
                opacity: 0,
                width: '100%',
                height: '100%',
                cursor: 'pointer'
              }}
            />
          </label>
        </div>

        <div style={separatorStyle} />

        <button
          type="button"
          onClick={() => execCmd('justifyLeft')}
          title="Align Left"
          style={toolbarBtnStyle}
        >
          <AlignLeft size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyCenter')}
          title="Align Center"
          style={toolbarBtnStyle}
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyRight')}
          title="Align Right"
          style={toolbarBtnStyle}
        >
          <AlignRight size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyFull')}
          title="Justify"
          style={toolbarBtnStyle}
        >
          <AlignJustify size={15} />
        </button>

        <div style={separatorStyle} />

        <button
          type="button"
          onClick={() => execCmd('insertUnorderedList')}
          title="Bulleted List"
          style={toolbarBtnStyle}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          onClick={() => execCmd('insertOrderedList')}
          title="Numbered List"
          style={toolbarBtnStyle}
        >
          <ListOrdered size={15} />
        </button>

        <div style={separatorStyle} />

        {/* Table Inserter */}
        <button
          type="button"
          onClick={() => setShowTableModal(!showTableModal)}
          title="Insert Table"
          style={{
            ...toolbarBtnStyle,
            background: showTableModal ? '#e2e8f0' : 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            fontSize: '0.8rem',
            padding: '4px 8px'
          }}
        >
          <TableIcon size={15} />
          <span>Table</span>
        </button>
      </div>
      )}

      {/* Insert Table Quick Selector Popover */}
      {canEdit && showTableModal && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '12px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '-0.5rem',
            zIndex: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Rows:</span>
            <input
              type="number"
              min="1"
              max="20"
              value={tableRows}
              onChange={(e) => setTableRows(Math.max(1, parseInt(e.target.value) || 1))}
              style={{ width: '55px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Cols:</span>
            <input
              type="number"
              min="1"
              max="10"
              value={tableCols}
              onChange={(e) => setTableCols(Math.max(1, parseInt(e.target.value) || 1))}
              style={{ width: '55px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => insertTable(tableRows, tableCols)}
            style={{ fontSize: '0.8rem', padding: '4px 10px' }}
          >
            Insert Table
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowTableModal(false)}
            style={{ fontSize: '0.8rem', padding: '4px 8px' }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Document Writing Canvas (Google Docs Style) */}
      <div
        style={{
          background: '#f1f5f9',
          padding: '24px 16px',
          borderRadius: canEdit ? '0 0 10px 10px' : '10px',
          border: '1px solid #cbd5e1',
          borderTop: canEdit ? 'none' : '1px solid #cbd5e1',
          minHeight: '620px',
          display: 'flex',
          justifyContent: 'center'
        }}
      >
        <div
          ref={editorRef}
          contentEditable={canEdit}
          suppressContentEditableWarning
          dangerouslySetInnerHTML={{ __html: content }}
          style={{
            background: '#ffffff',
            width: '100%',
            maxWidth: '900px',
            minHeight: '560px',
            padding: '48px 48px',
            borderRadius: '4px',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
            outline: 'none',
            fontSize: '0.96rem',
            lineHeight: 1.65,
            color: '#1e293b',
            boxSizing: 'border-box'
          }}
        />
      </div>
    </div>
  );
}

function getDefaultScheduleHTML(clientName) {
  return `<h2>${clientName} - Training Schedule & Daily Plan</h2>
<p>Plan, organize, and document schedule details, trainer allocations, session topics, and timings for <strong>${clientName}</strong> below.</p>
<table style="width:100%; border-collapse: collapse; border: 1px solid #cbd5e1; margin-top: 1rem;">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="border: 1px solid #cbd5e1; padding: 10px; text-align: left;">Date</th>
      <th style="border: 1px solid #cbd5e1; padding: 10px; text-align: left;">Year / Sem</th>
      <th style="border: 1px solid #cbd5e1; padding: 10px; text-align: left;">Training Program / Topic</th>
      <th style="border: 1px solid #cbd5e1; padding: 10px; text-align: left;">Timing</th>
      <th style="border: 1px solid #cbd5e1; padding: 10px; text-align: left;">Trainer / Incharge</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Day 1</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Third Year (Sem 5)</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Full Stack Web Development</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">09:30 AM - 04:30 PM</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Trainer Name</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Day 2</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Second Year (Sem 3)</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Python & Machine Learning</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">09:30 AM - 04:30 PM</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px;">Trainer Name</td>
    </tr>
  </tbody>
</table>
<p><br></p>
<p><strong>Notes / Special Instructions for ${clientName}:</strong></p>
<ul>
  <li>Trainers to report 15 minutes before session commencement.</li>
  <li>Coordinate lab setup and student strength with the college coordinator.</li>
  <li>Ensure attendance records are collected and verified.</li>
</ul>`;
}

const toolbarBtnStyle = {
  background: 'transparent',
  border: 'none',
  borderRadius: '4px',
  padding: '5px',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#334155',
  transition: 'background 0.15s'
};

const separatorStyle = {
  width: '1px',
  height: '20px',
  background: '#cbd5e1',
  margin: '0 3px'
};
