import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { UserPlus, Plus, Trash2, Edit2, Check, X, Shield, Users as UsersIcon, Mail, ShieldCheck, Search, Camera, Upload, Download, FileSpreadsheet, User } from 'lucide-react';
import { RolePermissionsManager } from './RolePermissionsManager';

const ROLES = [
  { key: 'admin', label: 'Admin', desc: 'Full Privilege' },
  { key: 'coordinator', label: 'Co-ordinator', desc: 'Manage ACG & Visits' },
  { key: 'trainer', label: 'Trainer', desc: 'Training Dashboard & Details only' },
  { key: 'ao', label: 'AO', desc: 'Attendance Officer' }
];

export function ManageFaculties({
  faculties = [],
  allColleges = [],
  rolePermissions = {},
  onSaveRolePermissions,
  onSaveFaculty,
  onBulkSaveFaculties,
  onDeleteFaculty
}) {
  const [userSubTab, setUserSubTab] = useState('create'); // 'create' | 'directory' | 'permissions'
  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [phone, setPhone] = useState(''); // optional mobile number
  const [role, setRole] = useState(''); // mandatory role selection: 'admin' | 'coordinator' | 'trainer' | 'ao'
  const [mappedClient, setMappedClient] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState(''); // base64 photo data URL
  const [error, setError] = useState('');

  // Search filter for User Directory
  const [searchName, setSearchName] = useState('');

  // Inline editing state for faculty directory
  const [editingId, setEditingId] = useState(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('admin');
  const [editMappedClient, setEditMappedClient] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editError, setEditError] = useState('');

  const handlePhotoUpload = (e, isEdit = false) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (JPG, PNG, WebP).');
      return;
    }

    // Limit to 2MB
    if (file.size > 2 * 1024 * 1024) {
      alert('Photo size should be less than 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target.result;
      if (isEdit) {
        setEditAvatar(dataUrl);
      } else {
        setAvatar(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreate = (e) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim()) {
      setError('First name is mandatory.');
      return;
    }

    if (!lastName.trim()) {
      setError('Last name is mandatory.');
      return;
    }

    if (!username.trim()) {
      setError('Username is mandatory.');
      return;
    }

    if (!email.trim()) {
      setError('Email address is mandatory.');
      return;
    }

    if (!password.trim()) {
      setError('Password is mandatory.');
      return;
    }

    if (!role) {
      setError('System Role is mandatory. Please select a role for this user.');
      return;
    }

    if (role === 'ao' && !mappedClient.trim()) {
      setError('Please map a client college for AO role.');
      return;
    }

    if (faculties.some((f) => f.username.toLowerCase() === username.trim().toLowerCase())) {
      setError(`Username "${username.trim()}" is already taken.`);
      return;
    }

    if (faculties.some((f) => (f.email || '').toLowerCase() === email.trim().toLowerCase())) {
      setError(`Email "${email.trim()}" is already registered to another account.`);
      return;
    }

    const prefix = role === 'admin' ? 'u-admin' : role === 'trainer' ? 'u-tr' : role === 'ao' ? 'u-ao' : 'u-coord';
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const newFaculty = {
      id: `${prefix}-${Date.now()}`,
      role: role,
      name: fullName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      department: department.trim(),
      dob: dob.trim(),
      gender: gender.trim(),
      phone: phone.trim(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password: password.trim(),
      avatar: avatar || null,
      clients: mappedClient.trim() ? [mappedClient.trim()] : []
    };

    onSaveFaculty(newFaculty);
    setFirstName('');
    setLastName('');
    setDepartment('');
    setDob('');
    setGender('');
    setPhone('');
    setRole('');
    setMappedClient('');
    setUsername('');
    setEmail('');
    setPassword('');
    setAvatar('');
    setUserSubTab('directory');
  };

  const handleStartEdit = (f) => {
    setEditingId(f.id);
    // Parse first and last names if not stored separately
    let fName = f.firstName || '';
    let lName = f.lastName || '';
    if (!fName && !lName && f.name) {
      const parts = f.name.trim().split(/\s+/);
      fName = parts[0] || '';
      lName = parts.slice(1).join(' ') || '';
    }
    setEditFirstName(fName);
    setEditLastName(lName);
    setEditDepartment(f.department || '');
    setEditDob(f.dob || '');
    setEditGender(f.gender || '');
    setEditPhone(f.phone || '');
    // If previous role was faculty, map to coordinator
    const currentRole = (f.role || 'coordinator').toLowerCase() === 'faculty' ? 'coordinator' : (f.role || 'coordinator').toLowerCase();
    setEditRole(currentRole);
    setEditMappedClient((f.clients && f.clients[0]) || '');
    setEditUsername(f.username || '');
    setEditEmail(f.email || '');
    setEditPassword(f.password || '');
    setEditAvatar(f.avatar || '');
    setEditError('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditError('');
  };

  const handleSaveEdit = (f) => {
    // If user edited name, take it; otherwise fallback to existing f.name
    let fName = editFirstName.trim();
    let lName = editLastName.trim();
    let fullName = `${fName} ${lName}`.trim();
    if (!fullName) {
      fullName = (f.name || '').trim();
    }

    if (!editUsername.trim()) {
      setEditError('Username is mandatory.');
      return;
    }

    if (!editPassword.trim()) {
      setEditError('Password is mandatory.');
      return;
    }

    if (editRole === 'ao' && !editMappedClient.trim()) {
      setEditError('Please map a client college for AO role.');
      return;
    }

    // Check if new username conflicts with another user
    const usernameTaken = faculties.some(
      (other) => other.id !== f.id && other.username.toLowerCase() === editUsername.trim().toLowerCase()
    );
    if (usernameTaken) {
      setEditError(`Username "${editUsername.trim()}" is already taken by another account.`);
      return;
    }

    if (editEmail.trim()) {
      const emailTaken = faculties.some(
        (other) => other.id !== f.id && (other.email || '').toLowerCase() === editEmail.trim().toLowerCase()
      );
      if (emailTaken) {
        setEditError(`Email "${editEmail.trim()}" is already registered to another account.`);
        return;
      }
    }

    const updatedUser = {
      ...f,
      name: fullName,
      firstName: fName,
      lastName: lName,
      department: editDepartment.trim(),
      dob: editDob.trim(),
      gender: editGender.trim(),
      phone: editPhone.trim(),
      role: editRole,
      username: editUsername.trim(),
      email: editEmail.trim().toLowerCase(),
      password: editPassword.trim(),
      avatar: editAvatar || null,
      clients: editRole === 'ao'
        ? (editMappedClient.trim() ? [editMappedClient.trim()] : [])
        : (f.clients || [])
    };

    onSaveFaculty(updatedUser);
    setEditingId(null);
    setEditError('');
  };

  const handleRemoveClientChip = (faculty, clientName) => {
    const updatedClients = (faculty.clients || []).filter((c) => c !== clientName);
    onSaveFaculty({
      ...faculty,
      clients: updatedClients
    });
  };

  const handleAddClientToFaculty = (faculty, e) => {
    e.preventDefault();
    const inputVal = (newClientInputs[faculty.id] || '').trim();
    if (!inputVal) return;

    if ((faculty.clients || []).some((c) => c.toLowerCase() === inputVal.toLowerCase())) {
      alert(`"${inputVal}" is already assigned to ${faculty.name}`);
      return;
    }

    const updatedClients = [...(faculty.clients || []), inputVal];
    onSaveFaculty({
      ...faculty,
      clients: updatedClients
    });

    setNewClientInputs((prev) => ({ ...prev, [faculty.id]: '' }));
  };

  // Excel Sample, Export, and Import for Users
  const handleDownloadUserSample = () => {
    const sampleRows = [
      {
        Role: 'coordinator',
        'First Name': 'Priya',
        'Last Name': 'Sharma',
        'Full Name': 'Priya Sharma',
        Username: 'priya',
        Email: 'priya@example.com',
        Password: 'pass123',
        Department: 'Computer Science',
        Phone: '9876543210',
        DOB: '1990-05-15',
        Gender: 'Female',
        'Assigned Colleges': 'NPR, AVS'
      },
      {
        Role: 'ao',
        'First Name': 'Karthik',
        'Last Name': 'R',
        'Full Name': 'Karthik R',
        Username: 'karthik_ao',
        Email: 'karthik@example.com',
        Password: 'ao123',
        Department: 'Training & Placement',
        Phone: '9876543211',
        DOB: '1994-08-20',
        Gender: 'Male',
        'Assigned Colleges': 'NPR'
      }
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users_Template');
    XLSX.writeFile(wb, 'Users_Sample_Template.xlsx');
  };

  const handleExportUsers = () => {
    if (!faculties || faculties.length === 0) {
      alert('No users available to export.');
      return;
    }
    const exportRows = faculties.map((u, idx) => ({
      'S.No': idx + 1,
      Role: (u.role || 'coordinator').toLowerCase(),
      'First Name': u.firstName || '',
      'Last Name': u.lastName || '',
      'Full Name': u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim(),
      Username: u.username || '',
      Email: u.email || '',
      Password: u.password || '',
      Department: u.department || '',
      Phone: u.phone || '',
      DOB: u.dob || '',
      Gender: u.gender || '',
      'Assigned Colleges': Array.isArray(u.clients) ? u.clients.join(', ') : (u.clients || '')
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users');
    XLSX.writeFile(wb, `Users_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleImportUsers = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

        if (!rows || rows.length === 0) {
          alert('The uploaded file has no data rows.');
          return;
        }

        const pickField = (row, keys) => {
          const entry = Object.entries(row).find(([k]) => {
            const norm = k.trim().toLowerCase().replace(/[\s_-]+/g, '');
            return keys.some((target) => norm === target || norm.includes(target));
          });
          return entry ? String(entry[1] ?? '').trim() : '';
        };

        const parsedUsers = [];
        rows.forEach((row) => {
          const firstName = pickField(row, ['firstname']);
          const lastName = pickField(row, ['lastname']);
          const fullNameRaw = pickField(row, ['fullname', 'name']);
          const name = fullNameRaw || `${firstName} ${lastName}`.trim();
          const usernameVal = pickField(row, ['username', 'userid', 'login']);
          const passwordVal = pickField(row, ['password', 'pass']);

          if (!name || !usernameVal || !passwordVal) return;

          const nameParts = name.split(/\s+/);
          const resolvedFirst = firstName || nameParts[0] || '';
          const resolvedLast = lastName || nameParts.slice(1).join(' ') || '';

          const rawRole = pickField(row, ['role', 'usertype']).toLowerCase();
          const normalizedRole =
            rawRole.includes('admin')
              ? 'admin'
              : rawRole.includes('train')
              ? 'trainer'
              : rawRole === 'ao' || rawRole.includes('attendance') || rawRole.includes('officer')
              ? 'ao'
              : 'coordinator';

          const clientsStr = pickField(row, ['assignedcolleges', 'colleges', 'clients', 'college']);
          const clientsArr = clientsStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

          parsedUsers.push({
            role: normalizedRole,
            firstName: resolvedFirst,
            lastName: resolvedLast,
            name,
            username: usernameVal,
            email: pickField(row, ['email', 'mail']).toLowerCase(),
            password: passwordVal,
            department: pickField(row, ['department', 'dept']) || 'General',
            phone: pickField(row, ['phone', 'mobile', 'contact']),
            dob: pickField(row, ['dob', 'dateofbirth', 'birthdate']),
            gender: pickField(row, ['gender', 'sex']),
            clients: clientsArr
          });
        });

        if (parsedUsers.length === 0) {
          alert('No valid users found. Ensure Name, Username, and Password columns are filled.');
          return;
        }

        if (onBulkSaveFaculties) {
          onBulkSaveFaculties(parsedUsers);
          setUserSubTab('directory');
        } else if (onSaveFaculty) {
          parsedUsers.forEach((u) => onSaveFaculty(u));
          setUserSubTab('directory');
        }
      } catch (err) {
        alert('Failed to import Excel file: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  return (
    <div className="manage-faculties-container">
      {/* 3 Sub-tabs: Create User | User Directory | Role Permissions + Import/Export */}
      <div
        className="tabs inline-tabs mb-lg"
        style={{
          display: 'flex',
          gap: '0.5rem',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          background: '#f8fafc',
          padding: '0.45rem 0.65rem',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          marginBottom: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`training-tab-btn ${userSubTab === 'create' ? 'active' : ''}`}
          onClick={() => setUserSubTab('create')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600
          }}
        >
          <UserPlus size={15} />
          <span>Create User</span>
        </button>

        <button
          type="button"
          className={`training-tab-btn ${userSubTab === 'directory' ? 'active' : ''}`}
          onClick={() => setUserSubTab('directory')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600
          }}
        >
          <UsersIcon size={15} />
          <span>User Directory</span>
          <span className="badge-count">{faculties.length}</span>
        </button>

        <button
          type="button"
          className={`training-tab-btn ${userSubTab === 'permissions' ? 'active' : ''}`}
          onClick={() => setUserSubTab('permissions')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600
          }}
        >
          <ShieldCheck size={15} />
          <span>Role Permissions</span>
        </button>
        </div>

        {/* User Excel Import / Export Actions */}
        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleDownloadUserSample}
            title="Download sample Excel template for importing users"
            style={{
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem'
            }}
          >
            <Download size={13} />
            <span>Sample Excel</span>
          </button>

          <label
            className="btn btn-ghost btn-sm"
            title="Import users from Excel (.xlsx / .csv)"
            style={{
              cursor: 'pointer',
              margin: 0,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem'
            }}
          >
            <Upload size={13} style={{ color: '#5945ed' }} />
            <span>Import Users</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleImportUsers}
            />
          </label>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleExportUsers}
            title="Export all users to Excel (.xlsx)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem'
            }}
          >
            <FileSpreadsheet size={14} />
            <span>Export Users</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: CREATE NEW USER */}
      {userSubTab === 'create' && (
        <div className="card" style={{ width: '100%', maxWidth: '100%' }}>
          <div className="card-head">
            <h3>Create User</h3>
          </div>
          <p className="muted small-text">Users sign in with these credentials to access the system portal.</p>
          <form className="stack-md mt-md" onSubmit={handleCreate}>
          
          {/* Photo Upload Section */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '1.25rem',
              padding: '1rem',
              background: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              marginBottom: '0.5rem'
            }}
          >
            <div style={{ position: 'relative' }}>
              {avatar ? (
                <img
                  src={avatar}
                  alt="Avatar preview"
                  style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2.5px solid var(--primary)',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '50%',
                    background: '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#64748b',
                    border: '2px dashed #94a3b8'
                  }}
                >
                  <User size={36} />
                </div>
              )}
            </div>

            <div>
              <label style={{ fontWeight: 600, display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem' }}>
                Profile Photo <span style={{ color: 'var(--muted)', fontSize: '0.8rem', fontWeight: 400 }}>(Optional)</span>
              </label>
              <p className="muted small-text" style={{ margin: '0 0 0.5rem 0', fontSize: '0.8rem' }}>
                Upload user photo to display on the top navigation bar when signed in. If not uploaded, a default avatar is shown.
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <label
                  className="btn btn-outline btn-sm"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    padding: '0.35rem 0.75rem'
                  }}
                >
                  <Upload size={13} />
                  <span>{avatar ? 'Change Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handlePhotoUpload(e, false)}
                  />
                </label>
                {avatar && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: '0.8rem', color: '#dc2626' }}
                    onClick={() => setAvatar('')}
                  >
                    Remove Photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="two-input">
            <div className="field">
              <label htmlFor="fac-firstname">First Name <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                id="fac-firstname"
                type="text"
                placeholder="e.g. Priya"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fac-lastname">Last Name <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                id="fac-lastname"
                type="text"
                placeholder="e.g. Sharma"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>

          <div className="two-input">
            <div className="field">
              <label htmlFor="fac-dept">Department <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>(Optional)</span></label>
              <input
                id="fac-dept"
                type="text"
                placeholder="e.g. Computer Science"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            {/* Role Button Selector: Admin, Co-ordinator, Trainer, AO */}
            <div className="field">
              <label>System Role <span style={{ color: '#ef4444' }}>*</span></label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem' }}>
                {ROLES.map((r) => {
                  const isActive = role === r.key;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setRole(r.key)}
                      style={{
                        padding: '6px 4px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        textAlign: 'center',
                        justifyContent: 'center',
                        borderWidth: !role ? '1.5px' : undefined,
                        borderColor: !role ? '#cbd5e1' : undefined
                      }}
                      title={r.desc}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
              {!role && (
                <span className="muted small-text" style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: '3px', display: 'block' }}>
                  Please select one role (mandatory)
                </span>
              )}
            </div>
          </div>

          {/* Client Mapping for AO (Attendance Officer) */}
          {role === 'ao' && (
            <div className="field" style={{ background: '#fdf2f8', border: '1px solid #fbcfe8', padding: '0.75rem', borderRadius: '8px', marginBottom: '0.5rem' }}>
              <label htmlFor="ao-mapped-client" style={{ fontWeight: 700, color: '#9d174d' }}>
                Map Client College for AO <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <p className="muted small-text" style={{ margin: '0.2rem 0 0.5rem 0' }}>
                This Attendance Officer will only be permitted to mark attendance for this specific college.
              </p>
              <select
                id="ao-mapped-client"
                value={mappedClient}
                onChange={(e) => setMappedClient(e.target.value)}
                required
                style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #f472b6', padding: '0 10px', fontSize: '0.875rem', background: '#fff' }}
              >
                <option value="">-- Select Client College to Map --</option>
                {allColleges.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="two-input">
            <div className="field">
              <label htmlFor="fac-dob">D.O.B <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>(Optional)</span></label>
              <input
                id="fac-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fac-gender">Gender <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>(Optional)</span></label>
              <select
                id="fac-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                style={{ height: '38px', borderRadius: '6px', border: '1px solid var(--border)', padding: '0 10px', fontSize: '0.875rem' }}
              >
                <option value="">Select Gender (Optional)</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="two-input">
            <div className="field">
              <label htmlFor="fac-phone">Mobile Number <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>(Optional)</span></label>
              <input
                id="fac-phone"
                type="tel"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fac-email">Email Address <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                id="fac-email"
                type="email"
                placeholder="e.g. priya@gmail.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="two-input">
            <div className="field">
              <label htmlFor="fac-username">Username <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                id="fac-username"
                type="text"
                placeholder="e.g. priya"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fac-password">Password <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                id="fac-password"
                type="text"
                placeholder="e.g. pass123"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="error-text" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <UserPlus size={15} />
            <span>Create User</span>
          </button>
        </form>
      </div>
      )}

      {/* SUB-TAB 2: USER DIRECTORY */}
      {userSubTab === 'directory' && (() => {
        const filteredFaculties = faculties.filter((f) => {
          if (!searchName.trim()) return true;
          const query = searchName.toLowerCase().trim();
          const fullName = (f.name || `${f.firstName || ''} ${f.lastName || ''}`).toLowerCase();
          const uname = (f.username || '').toLowerCase();
          const mail = (f.email || '').toLowerCase();
          const dept = (f.department || '').toLowerCase();
          return fullName.includes(query) || uname.includes(query) || mail.includes(query) || dept.includes(query);
        });

        return (
          <div className="card" style={{ width: '100%' }}>
            <div className="card-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
              <div>
                <h3 style={{ margin: 0 }}>User Directory</h3>
                <p className="muted small-text" style={{ marginTop: '0.2rem', marginBottom: 0 }}>
                  Admin can edit any user's profile, role, credentials, and client assignments directly.
                </p>
              </div>
              <span className="count-pill">{filteredFaculties.length} Users</span>
            </div>

            {/* Filter with Name */}
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', width: '100%', maxWidth: '340px' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#9ca3af',
                    pointerEvents: 'none'
                  }}
                />
                <input
                  type="text"
                  placeholder="Filter users by name, username, or email..."
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.65rem 0.45rem 2.1rem',
                    borderRadius: '6px',
                    border: '1px solid #d1d5db',
                    fontSize: '0.88rem'
                  }}
                />
              </div>
              {searchName && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSearchName('')}
                  style={{ fontSize: '0.82rem' }}
                >
                  Clear Filter
                </button>
              )}
            </div>

            <div className="faculty-list mt-md">
              {filteredFaculties.length === 0 ? (
                <div className="empty-state">
                  {searchName ? `No users match "${searchName}".` : 'No users or faculties created yet.'}
                </div>
              ) : (
                [...filteredFaculties]
                  .sort((a, b) => {
                    const getRoleRank = (user) => {
                      const r = (user.role || 'coordinator').toLowerCase();
                      if (r === 'admin') return 1;
                      if (r === 'coordinator' || r === 'faculty') return 2;
                      if (r === 'trainer') return 3;
                      if (r === 'ao') return 4;
                      return 5;
                    };
                    const rankA = getRoleRank(a);
                    const rankB = getRoleRank(b);
                    if (rankA !== rankB) return rankA - rankB;
                    return (a.name || a.username || '').localeCompare(b.name || b.username || '');
                  })
                  .map((f) => {
              const isEditing = editingId === f.id;

              if (isEditing) {
                return (
                  <div
                    key={f.id}
                    className="faculty-row"
                    style={{
                      background: 'var(--primary-soft)',
                      borderColor: 'var(--border)',
                      boxShadow: '0 2px 8px rgba(89,69,237,0.1)'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Edit2 size={15} />
                      <span>Editing {f.name}</span>
                    </div>

                    <div className="stack-md">
                      {/* Photo in Edit Mode */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.6rem', background: '#ffffff', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                        {editAvatar ? (
                          <img
                            src={editAvatar}
                            alt="Avatar"
                            style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--primary)' }}
                          />
                        ) : (
                          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                            <User size={24} />
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}>
                            <Upload size={12} style={{ marginRight: '4px' }} />
                            <span>{editAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => handlePhotoUpload(e, true)}
                            />
                          </label>
                          {editAvatar && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ fontSize: '0.78rem', color: '#dc2626', padding: '0.25rem 0.5rem' }}
                              onClick={() => setEditAvatar('')}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="two-input">
                        <div className="field">
                          <label className="small-text">First Name <span style={{ color: '#ef4444' }}>*</span></label>
                          <input
                            type="text"
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            placeholder="First Name"
                            required
                          />
                        </div>
                        <div className="field">
                          <label className="small-text">Last Name <span style={{ color: '#ef4444' }}>*</span></label>
                          <input
                            type="text"
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            placeholder="Last Name"
                            required
                          />
                        </div>
                      </div>

                      <div className="two-input">
                        <div className="field">
                          <label className="small-text">Department <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>(Optional)</span></label>
                          <input
                            type="text"
                            value={editDepartment}
                            onChange={(e) => setEditDepartment(e.target.value)}
                            placeholder="Department"
                          />
                        </div>

                        {/* Role selection toggle in edit mode */}
                        <div className="field">
                          <label className="small-text">Role</label>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.25rem' }}>
                            {ROLES.map((r) => {
                              const isActive = editRole === r.key;
                              return (
                                <button
                                  key={r.key}
                                  type="button"
                                  className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`}
                                  onClick={() => setEditRole(r.key)}
                                  style={{ fontSize: '0.75rem', padding: '4px 2px', justifyContent: 'center' }}
                                  title={r.desc}
                                >
                                  {r.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Client Mapping for AO in Edit Mode */}
                      {editRole === 'ao' && (
                        <div className="field" style={{ background: '#fdf2f8', border: '1px solid #fbcfe8', padding: '0.6rem 0.8rem', borderRadius: '6px', marginBottom: '0.5rem' }}>
                          <label className="small-text" style={{ fontWeight: 700, color: '#9d174d' }}>
                            Map Client College for AO <span style={{ color: '#ef4444' }}>*</span>
                          </label>
                          <select
                            value={editMappedClient}
                            onChange={(e) => setEditMappedClient(e.target.value)}
                            style={{ width: '100%', height: '34px', borderRadius: '6px', border: '1px solid #f472b6', padding: '0 8px', fontSize: '0.825rem', background: '#fff', marginTop: '0.25rem' }}
                          >
                            <option value="">-- Select Client College to Map --</option>
                            {allColleges.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="two-input">
                        <div className="field">
                          <label className="small-text">D.O.B <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>(Optional)</span></label>
                          <input
                            type="date"
                            value={editDob}
                            onChange={(e) => setEditDob(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label className="small-text">Gender <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>(Optional)</span></label>
                          <select
                            value={editGender}
                            onChange={(e) => setEditGender(e.target.value)}
                            style={{ height: '36px', borderRadius: '6px', border: '1px solid var(--border)', padding: '0 8px', fontSize: '0.825rem' }}
                          >
                            <option value="">Select Gender (Optional)</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>

                      <div className="two-input">
                        <div className="field">
                          <label className="small-text">Mobile Number <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>(Optional)</span></label>
                          <input
                            type="tel"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="Mobile Number"
                          />
                        </div>
                        <div className="field">
                          <label className="small-text">Email Address <span style={{ color: '#ef4444' }}>*</span></label>
                          <input
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            placeholder="email@example.com"
                            required
                          />
                        </div>
                      </div>

                      <div className="two-input">
                        <div className="field">
                          <label className="small-text">Username <span style={{ color: '#ef4444' }}>*</span></label>
                          <input
                            type="text"
                            value={editUsername}
                            onChange={(e) => setEditUsername(e.target.value)}
                            placeholder="Username"
                            required
                          />
                        </div>
                        <div className="field">
                          <label className="small-text">Password <span style={{ color: '#ef4444' }}>*</span></label>
                          <input
                            type="text"
                            value={editPassword}
                            onChange={(e) => setEditPassword(e.target.value)}
                            placeholder="Password"
                            required
                          />
                        </div>
                      </div>

                      {editError && <p className="error-text small-text">{editError}</p>}

                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveEdit(f)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <Check size={14} />
                          <span>Save Changes</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={handleCancelEdit}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <X size={14} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={f.id} className="faculty-row">
                  <div className="faculty-row-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      {/* User Avatar */}
                      {f.avatar ? (
                        <img
                          src={f.avatar}
                          alt={f.name}
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '1.5px solid var(--border)',
                            flexShrink: 0
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '50%',
                            background: '#e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#64748b',
                            flexShrink: 0
                          }}
                        >
                          <User size={20} />
                        </div>
                      )}

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <strong>{f.name}</strong>
                          {(() => {
                            const r = (f.role || 'coordinator').toLowerCase();
                            if (r === 'admin') {
                              return (
                                <span
                                  className="badge"
                                  style={{
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    fontSize: '0.725rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}
                                >
                                  <Shield size={11} /> Admin
                                </span>
                              );
                            }
                            if (r === 'trainer') {
                              return (
                                <span
                                  className="badge"
                                  style={{
                                    background: '#ede9fe',
                                    color: '#6d28d9',
                                    fontSize: '0.725rem',
                                    fontWeight: 600
                                  }}
                                >
                                  Trainer
                                </span>
                              );
                            }
                            if (r === 'ao') {
                              return (
                                <span
                                  className="badge"
                                  style={{
                                    background: '#fce7f3',
                                    color: '#be185d',
                                    fontSize: '0.725rem',
                                    fontWeight: 600
                                  }}
                                >
                                  AO
                                </span>
                              );
                            }
                            return (
                              <span
                                className="badge"
                                style={{
                                  background: '#e0f2fe',
                                  color: '#0369a1',
                                  fontSize: '0.725rem',
                                  fontWeight: 600
                                }}
                              >
                                Co-ordinator
                              </span>
                            );
                          })()}
                        </div>
                        <div className="muted small-text">
                          <span>{f.department || 'General'}</span>
                          {f.gender && <span> · {f.gender}</span>}
                          {f.dob && <span> · Born: {f.dob}</span>}
                          {f.phone && <span> · Mob: {f.phone}</span>}
                          {Array.isArray(f.clients) && f.clients.length > 0 && (
                            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                              {' '}· College: {f.clients.join(', ')}
                            </span>
                          )}
                        </div>
                        <div className="small-text mt-md">
                          Login: <code>{f.username}</code> {f.email && <span style={{ color: 'var(--muted)' }}>({f.email})</span>} / <code>{f.password}</code>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                        onClick={() => handleStartEdit(f)}
                        title="Edit faculty details"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                        onClick={() => {
                          if (window.confirm(`Delete user "${f.name}" (${f.username})?`)) {
                            onDeleteFaculty(f.id);
                          }
                        }}
                        title="Delete faculty"
                      >
                        <Trash2 size={13} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
        );
      })()}

      {/* SUB-TAB 3: ROLE PERMISSIONS */}
      {userSubTab === 'permissions' && (
      <div className="card">
        <RolePermissionsManager
          permissions={rolePermissions}
          onSavePermissions={onSaveRolePermissions}
        />
      </div>
      )}
    </div>
  );
}
