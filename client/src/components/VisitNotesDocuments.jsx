import React, { useState, useRef, useMemo, useEffect } from 'react';
import * as api from '../services/api';
import {
  Folder,
  FolderPlus,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File as FileIcon,
  Upload,
  Download,
  Search,
  X,
  ArrowLeft,
  Trash2,
  Eye,
  Clock
} from 'lucide-react';

function formatDateShort(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function getFileIcon(item) {
  const mime = (item.mimeType || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) {
    return { Icon: ImageIcon, color: '#059669', bg: '#d1fae5' };
  }
  if (mime.includes('pdf') || name.endsWith('.pdf')) {
    return { Icon: FileText, color: '#dc2626', bg: '#fee2e2' };
  }
  if (mime.includes('sheet') || mime.includes('excel') || /\.(xlsx?|csv)$/.test(name)) {
    return { Icon: FileSpreadsheet, color: '#16a34a', bg: '#dcfce7' };
  }
  if (mime.includes('word') || /\.(docx?|rtf)$/.test(name)) {
    return { Icon: FileText, color: '#2563eb', bg: '#dbeafe' };
  }
  return { Icon: FileIcon, color: '#475569', bg: '#f1f5f9' };
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      try {
        const token = api.getAuthToken ? api.getAuthToken() : '';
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
          resolve(data.url);
          return;
        }
      } catch (err) {
        console.error('Upload failed, falling back to data URL:', err);
      }
      resolve(dataUrl);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

// Tracks client names already checked for default folder creation in this session
const autoSyncedClientFolders = new Set();

export function VisitNotesDocuments({
  visitDriveItems = [],
  onDriveItemsChange = null,
  allColleges = [],
  currentUser = null,
  dataLoaded = true,
  canEdit = true,
  canCreate = canEdit,
  canUpdate = canEdit,
  canDelete = canEdit
}) {
  const authorName = currentUser?.name || currentUser?.username || 'User';

  const [localItems, setLocalItems] = useState(visitDriveItems);
  const items = onDriveItemsChange ? visitDriveItems : localItems;
  const setItems = (updater) => {
    if (onDriveItemsChange) {
      onDriveItemsChange(updater);
    } else {
      setLocalItems(updater);
    }
  };

  const [currentFolderId, setCurrentFolderId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyMessage, setBusyMessage] = useState('');
  const [fileUrlCache, setFileUrlCache] = useState({});

  // Create Folder Modal
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderNameInput, setFolderNameInput] = useState('');

  // Upload Document Modal
  const fileInputRef = useRef(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadNote, setUploadNote] = useState('');

  // File Preview Modal
  const [previewItem, setPreviewItem] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const folders = useMemo(() => {
    return items
      .filter((it) => it.itemType === 'folder')
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [items]);

  const folderById = useMemo(() => {
    const map = {};
    folders.forEach((f) => {
      map[f.id] = f;
    });
    return map;
  }, [folders]);

  const documents = useMemo(() => {
    return items.filter((it) => it.itemType !== 'folder');
  }, [items]);

  const docCountByFolder = useMemo(() => {
    const counts = {};
    documents.forEach((d) => {
      if (d.parentId) {
        counts[d.parentId] = (counts[d.parentId] || 0) + 1;
      }
    });
    return counts;
  }, [documents]);

  const currentFolder = currentFolderId ? folderById[currentFolderId] || null : null;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Auto-create default root folders for every client college that does not yet have one
  useEffect(() => {
    if (!dataLoaded || !allColleges || allColleges.length === 0) return;

    const existingRootNames = new Set();
    folders.forEach((f) => {
      if (f.parentId) return;
      const n = (f.name || '').trim().toLowerCase();
      const c = (f.collegeName || '').trim().toLowerCase();
      if (n) existingRootNames.add(n);
      if (c) existingRootNames.add(c);
    });

    const missingColleges = [];
    allColleges.forEach((col) => {
      const clean = (col || '').trim();
      const norm = clean.toLowerCase();
      if (!norm) return;
      if (existingRootNames.has(norm)) {
        autoSyncedClientFolders.add(norm);
        return;
      }
      if (!autoSyncedClientFolders.has(norm)) {
        autoSyncedClientFolders.add(norm);
        missingColleges.push(clean);
      }
    });

    if (missingColleges.length === 0) return;

    (async () => {
      try {
        const res = await api.bulkCreateVisitDriveFolders({
          colleges: missingColleges,
          parentId: '',
          createdBy: authorName
        });
        if (isMountedRef.current && res.ok && Array.isArray(res.items) && res.items.length > 0) {
          const mergeFreshFolders = (prev) => {
            const existingIds = new Set(prev.map((it) => it.id));
            const fresh = res.items.filter((it) => !existingIds.has(it.id));
            return fresh.length > 0 ? [...fresh, ...prev] : prev;
          };
          if (onDriveItemsChange) {
            onDriveItemsChange(mergeFreshFolders);
          } else {
            setLocalItems(mergeFreshFolders);
          }
        }
      } catch (err) {
        missingColleges.forEach((col) => autoSyncedClientFolders.delete(col.trim().toLowerCase()));
        console.warn('Default client folder sync warning:', err.message);
      }
    })();
  }, [dataLoaded, allColleges, folders, authorName, onDriveItemsChange]);

  // Filtered view
  const { visibleFolders, visibleDocs } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return {
        visibleFolders: currentFolderId
          ? []
          : folders.filter((f) => (f.name || '').toLowerCase().includes(q)),
        visibleDocs: documents.filter((d) => {
          if (currentFolderId && d.parentId !== currentFolderId) return false;
          const folderName = folderById[d.parentId]?.name || '';
          return (
            (d.name || '').toLowerCase().includes(q) ||
            (d.hint || '').toLowerCase().includes(q) ||
            folderName.toLowerCase().includes(q)
          );
        })
      };
    }

    if (currentFolderId) {
      return {
        visibleFolders: [],
        visibleDocs: documents.filter((d) => d.parentId === currentFolderId)
      };
    }

    return {
      visibleFolders: folders,
      visibleDocs: documents.filter((d) => !d.parentId)
    };
  }, [searchQuery, currentFolderId, folders, documents, folderById]);

  const resolveFileUrl = async (item) => {
    if (item.fileUrl) return item.fileUrl;
    if (fileUrlCache[item.id]) return fileUrlCache[item.id];
    const res = await api.fetchVisitDriveItem(item.id);
    const url = res?.item?.fileUrl || '';
    if (url) {
      setFileUrlCache((prev) => ({ ...prev, [item.id]: url }));
    }
    return url;
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    const cleanName = folderNameInput.trim();
    if (!cleanName) return;

    const alreadyExists = folders.some(
      (f) => (f.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (alreadyExists) {
      alert(`A folder named "${cleanName}" already exists.`);
      return;
    }

    try {
      setBusyMessage('Creating folder...');
      const res = await api.saveVisitDriveItem({
        itemType: 'folder',
        parentId: '',
        name: cleanName,
        collegeName: allColleges.includes(cleanName) ? cleanName : '',
        createdBy: authorName,
        updatedBy: authorName
      });
      if (res.ok && res.item) {
        setItems((prev) => [res.item, ...prev]);
        setCurrentFolderId(res.item.id);
      }
      setFolderNameInput('');
      setShowFolderModal(false);
    } catch (err) {
      alert('Failed to create folder: ' + err.message);
    } finally {
      setBusyMessage('');
    }
  };

  const handleFilesSelected = (fileList) => {
    const picked = Array.from(fileList || []);
    if (picked.length === 0) return;

    const oversized = picked.find((f) => f.size > 15 * 1024 * 1024);
    if (oversized) {
      alert(`"${oversized.name}" exceeds the 15MB size limit.`);
      return;
    }

    setPendingFiles(picked);
    setUploadTitle(picked.length === 1 ? picked[0].name : '');
    setUploadNote('');
    setUploadFolderId(currentFolderId || '');
    setShowUploadModal(true);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (pendingFiles.length === 0) return;

    const targetFolder = uploadFolderId ? folderById[uploadFolderId] : null;
    const collegeTag = targetFolder?.collegeName || targetFolder?.name || '';

    try {
      setBusyMessage(`Uploading ${pendingFiles.length} document(s)...`);
      const created = [];

      for (let i = 0; i < pendingFiles.length; i++) {
        const file = pendingFiles[i];
        const dataUrl = await readFileAsDataURL(file);
        const name = pendingFiles.length === 1 && uploadTitle.trim() ? uploadTitle.trim() : file.name;
        const sizeLabel =
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
            : `${Math.max(0.1, file.size / 1024).toFixed(1)} KB`;

        const res = await api.saveVisitDriveItem({
          itemType: 'file',
          parentId: uploadFolderId || '',
          name,
          collegeName: collegeTag,
          hint: uploadNote.trim(),
          mimeType: file.type || 'application/octet-stream',
          fileSize: sizeLabel,
          fileUrl: dataUrl,
          createdBy: authorName,
          updatedBy: authorName
        });

        if (res.ok && res.item) {
          created.push(res.item);
          setFileUrlCache((prev) => ({ ...prev, [res.item.id]: dataUrl }));
        }
      }

      if (created.length > 0) {
        setItems((prev) => [...created, ...prev]);
        if (uploadFolderId) {
          setCurrentFolderId(uploadFolderId);
        }
      }
      setPendingFiles([]);
      setShowUploadModal(false);
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setBusyMessage('');
    }
  };

  const handlePreview = async (doc) => {
    if (doc.itemType === 'link' && doc.fileUrl) {
      window.open(doc.fileUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setPreviewItem(doc);
    setPreviewUrl('');
    setPreviewLoading(true);
    try {
      const url = await resolveFileUrl(doc);
      setPreviewUrl(url);
    } catch (err) {
      alert('Failed to open document: ' + err.message);
      setPreviewItem(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (doc) => {
    try {
      setBusyMessage('Downloading...');
      const url = await resolveFileUrl(doc);
      if (!url) {
        alert('File is unavailable.');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Download failed: ' + err.message);
    } finally {
      setBusyMessage('');
    }
  };

  const handleDelete = async (item, e) => {
    if (e) e.stopPropagation();
    const isFolder = item.itemType === 'folder';
    const msg = isFolder
      ? `Delete folder "${item.name}" and all documents inside it?`
      : `Delete "${item.name}"?`;
    if (!window.confirm(msg)) return;

    try {
      setBusyMessage('Deleting...');
      const res = await api.deleteVisitDriveItem(item.id);
      const deletedSet = new Set(res.deletedIds || [item.id]);
      setItems((prev) => prev.filter((it) => !deletedSet.has(it.id)));
      if (deletedSet.has(currentFolderId)) {
        setCurrentFolderId('');
      }
    } catch (err) {
      alert('Delete failed: ' + err.message);
    } finally {
      setBusyMessage('');
    }
  };

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #dcd7fa',
        padding: '1.25rem',
        boxShadow: '0 4px 16px rgba(89, 69, 237, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.1rem'
      }}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp,.txt"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Simple Top Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.85rem',
          flexWrap: 'wrap',
          paddingBottom: '0.9rem',
          borderBottom: '1px solid #e2e8f0'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {currentFolder ? (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setCurrentFolderId('')}
                style={{ border: '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <ArrowLeft size={15} />
                <span>All Folders</span>
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Folder size={20} style={{ color: '#5945ed' }} fill="#5945ed" fillOpacity={0.15} />
                <h3 style={{ margin: 0, fontSize: '1.08rem', color: '#1e293b' }}>{currentFolder.name}</h3>
                <span className="badge-count">{visibleDocs.length}</span>
              </div>
            </>
          ) : (
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', color: '#1e293b' }}>
                College Folders &amp; Documents
              </h3>
              <p className="muted small-text" style={{ margin: '0.15rem 0 0' }}>
                Create a folder for each client college and upload related documents inside.
              </p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          {busyMessage && (
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#5945ed' }}>
              {busyMessage}
            </span>
          )}

          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748b',
                pointerEvents: 'none'
              }}
            />
            <input
              type="text"
              placeholder="Search folder or document..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '0.45rem 1.8rem 0.45rem 2rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.84rem',
                minWidth: '210px',
                outline: 'none'
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '7px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {!currentFolder && canCreate && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFolderNameInput('');
                setShowFolderModal(true);
              }}
              style={{
                border: '1px solid #cbd5e1',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600
              }}
            >
              <FolderPlus size={15} style={{ color: '#5945ed' }} />
              <span>New Folder</span>
            </button>
          )}

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600
              }}
            >
              <Upload size={15} />
              <span>Upload Document</span>
            </button>
          ) : !canUpdate && !canDelete ? (
            <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px' }}>
              👁️ View Only
            </span>
          ) : null}
        </div>
      </div>

      {/* Folders Section (only shown at root) */}
      {!currentFolder && visibleFolders.length > 0 && (
        <div>
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '0.6rem'
            }}
          >
            Folders ({visibleFolders.length})
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: '0.75rem'
            }}
          >
            {visibleFolders.map((folder) => {
              const count = docCountByFolder[folder.id] || 0;
              return (
                <div
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '0.8rem 0.9rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    transition: 'border-color 0.15s, box-shadow 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#5945ed';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(89, 69, 237, 0.08)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e2e8f0';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
                    <Folder size={22} style={{ color: '#5945ed', flexShrink: 0 }} fill="#5945ed" fillOpacity={0.15} />
                    <div style={{ overflow: 'hidden' }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          color: '#1e293b',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={folder.name}
                      >
                        {folder.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {count} {count === 1 ? 'document' : 'documents'}
                      </div>
                    </div>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs text-danger"
                      onClick={(e) => handleDelete(folder, e)}
                      title="Delete folder"
                      style={{ padding: '0.25rem' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Documents List */}
      {visibleDocs.length > 0 && (
        <div>
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '0.6rem'
            }}
          >
            Documents ({visibleDocs.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {visibleDocs.map((doc) => {
              const { Icon, color, bg } = getFileIcon(doc);
              const folderName = doc.parentId ? folderById[doc.parentId]?.name : '';
              return (
                <div
                  key={doc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flex: '1 1 240px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        background: bg,
                        color,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <Icon size={18} />
                    </span>
                    <div style={{ overflow: 'hidden' }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          color: '#1e293b',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {doc.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '2px' }}>
                        {folderName && !currentFolder && (
                          <span style={{ color: '#5945ed', fontWeight: 600 }}>{folderName}</span>
                        )}
                        {doc.hint && <span>&bull; {doc.hint}</span>}
                        {doc.fileSize && <span>&bull; {doc.fileSize}</span>}
                        <span>&bull; {formatDateShort(doc.updatedAt || doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {doc.itemType === 'file' && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => handlePreview(doc)}
                        style={{ border: '1px solid #e2e8f0', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => handleDownload(doc)}
                      style={{ border: '1px solid #e2e8f0', color: '#5945ed', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <Download size={13} />
                      <span>Download</span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-danger"
                        onClick={(e) => handleDelete(doc, e)}
                        title="Delete document"
                        style={{ padding: '0.3rem' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {visibleFolders.length === 0 && visibleDocs.length === 0 && (
        <div
          style={{
            padding: '2.75rem 1.25rem',
            textAlign: 'center',
            background: '#f8fafc',
            borderRadius: '10px',
            border: '1px dashed #cbd5e1',
            color: '#64748b'
          }}
        >
          <Folder size={36} style={{ color: '#94a3b8', margin: '0 auto 0.5rem' }} />
          <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#1e293b' }}>
            {searchQuery
              ? 'No matching folders or documents'
              : currentFolder
                ? `No documents in "${currentFolder.name}" yet`
                : 'No folders or documents yet'}
          </div>
          <div className="small-text" style={{ marginTop: '0.25rem' }}>
            {searchQuery
              ? 'Try another search term.'
              : currentFolder
                ? 'Click "Upload Document" above to add files to this college folder.'
                : 'Click "New Folder" to create a folder for a client college, or click "Upload Document".'}
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {showFolderModal && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowFolderModal(false)}>
          <div className="modal-card" style={{ maxWidth: '420px' }}>
            <div className="modal-head">
              <h3>Create College Folder</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowFolderModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {allColleges.length > 0 && (
                <div className="field">
                  <label>Select Client College</label>
                  <select
                    value={allColleges.includes(folderNameInput) ? folderNameInput : ''}
                    onChange={(e) => setFolderNameInput(e.target.value)}
                  >
                    <option value="">-- Choose a client college or type below --</option>
                    {allColleges.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field">
                <label>Folder Name</label>
                <input
                  type="text"
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  placeholder="Enter college or folder name..."
                  autoFocus
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowFolderModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Document Modal */}
      {showUploadModal && pendingFiles.length > 0 && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowUploadModal(false)}>
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-head">
              <h3>Upload Document</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowUploadModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="field">
                <label>Save to Folder</label>
                <select value={uploadFolderId} onChange={(e) => setUploadFolderId(e.target.value)}>
                  <option value="">General (No Folder)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {pendingFiles.length === 1 ? (
                <div className="field">
                  <label>Document Name</label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    required
                  />
                </div>
              ) : (
                <div className="small-text muted">
                  {pendingFiles.length} files selected: {pendingFiles.map((f) => f.name).join(', ')}
                </div>
              )}

              <div className="field">
                <label>Short Note / Tag (Optional)</label>
                <input
                  type="text"
                  value={uploadNote}
                  onChange={(e) => setUploadNote(e.target.value)}
                  placeholder="e.g. MoU, Syllabus, Schedule..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowUploadModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simple File Preview Modal */}
      {previewItem && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setPreviewItem(null)}>
          <div className="modal-card" style={{ maxWidth: '820px', width: '94vw' }}>
            <div className="modal-head">
              <h3 style={{ margin: 0 }}>{previewItem.name}</h3>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleDownload(previewItem)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Download size={14} />
                  <span>Download</span>
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreviewItem(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div style={{ marginTop: '0.9rem' }}>
              {previewLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
                  <Clock size={24} className="animate-spin" style={{ margin: '0 auto 0.4rem' }} />
                  <div>Loading document...</div>
                </div>
              ) : previewUrl && ((previewItem.mimeType || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(previewItem.name)) ? (
                <div style={{ textAlign: 'center', background: '#f8fafc', padding: '1rem', borderRadius: '8px' }}>
                  <img src={previewUrl} alt={previewItem.name} style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain' }} />
                </div>
              ) : previewUrl && ((previewItem.mimeType || '').includes('pdf') || previewItem.name.toLowerCase().endsWith('.pdf')) ? (
                <iframe src={previewUrl} title={previewItem.name} style={{ width: '100%', height: '65vh', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p className="muted">Preview is not available for this file type. Click Download to open it.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
