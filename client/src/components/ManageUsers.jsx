import React, { useState } from 'react';
import { Building2, Users, ShieldCheck } from 'lucide-react';
import { ManageClients } from './ManageClients';
import { ManageFaculties } from './ManageFaculties';
import { RolePermissionsManager } from './RolePermissionsManager';

export function ManageUsers({
  // Clients & Directory props
  clients = [],
  trainingPrograms = [],
  collegeTrainings = [],
  trainers = [],
  students = [],
  studentPromotions = [],
  studentBatches = [],
  onAddBatch,
  onDeleteBatch,
  onAddClient,
  onDeleteClient,
  onAddTrainingProgram,
  onUpdateTrainingProgram,
  onDeleteTrainingProgram,
  onAddCollegeTraining,
  onBulkAddCollegeTrainings,
  onSyncCollegeTrainings,
  onUpdateCollegeTraining,
  onDeleteCollegeTraining,
  onAddTrainer,
  onUpdateTrainer,
  onDeleteTrainer,
  onAddStudent,
  onBulkAddStudents,
  onUpdateStudent,
  onDeleteStudent,
  onBulkDeleteStudents,
  onPromoteStudents,
  onToggleStudentsStatus,
  // Faculties / User Accounts props
  faculties = [],
  onSaveFaculty,
  onBulkSaveFaculties,
  onDeleteFaculty,
  // Role Permissions
  rolePermissions = {},
  onSaveRolePermissions
}) {
  const [subTab, setSubTab] = useState('faculties'); // 'faculties' | 'clients'

  return (
    <div className="manage-users-container">
      {/* Top Header / Mode Switcher */}
      <div
        className="tabs inline-tabs mb-lg"
        style={{
          display: 'flex',
          gap: '0.6rem',
          alignItems: 'center',
          flexWrap: 'wrap',
          background: 'var(--surface)',
          padding: '0.5rem 0.75rem',
          borderRadius: '10px',
          border: '1px solid var(--border)',
          marginBottom: '1.25rem'
        }}
      >
        <button
          type="button"
          className={`training-tab-btn ${subTab === 'faculties' ? 'active' : ''}`}
          onClick={() => setSubTab('faculties')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '7px 16px',
            borderRadius: '7px',
            fontSize: '0.9rem',
            fontWeight: 600
          }}
        >
          <Users size={16} />
          <span>User Accounts &amp; Permissions</span>
          <span className="badge-count">{faculties.length}</span>
        </button>

        <button
          type="button"
          className={`training-tab-btn ${subTab === 'clients' ? 'active' : ''}`}
          onClick={() => setSubTab('clients')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '7px 16px',
            borderRadius: '7px',
            fontSize: '0.9rem',
            fontWeight: 600
          }}
        >
          <Building2 size={16} />
          <span>Client &amp; Training Directory</span>
          <span className="badge-count">{clients.length}</span>
        </button>
      </div>

      {/* Subtab 1: Faculty & Admin User Accounts + Role Permissions */}
      {subTab === 'faculties' && (
        <ManageFaculties
          faculties={faculties}
          allColleges={clients}
          rolePermissions={rolePermissions}
          onSaveRolePermissions={onSaveRolePermissions}
          onSaveFaculty={onSaveFaculty}
          onBulkSaveFaculties={onBulkSaveFaculties}
          onDeleteFaculty={onDeleteFaculty}
        />
      )}

      {/* Subtab 2: Clients, Catalog, Mapping, Trainers, Student Directory */}
      {subTab === 'clients' && (
        <ManageClients
          clients={clients}
          trainingPrograms={trainingPrograms}
          collegeTrainings={collegeTrainings}
          trainers={trainers}
          students={students}
          studentPromotions={studentPromotions}
          studentBatches={studentBatches}
          onAddBatch={onAddBatch}
          onDeleteBatch={onDeleteBatch}
          onAddClient={onAddClient}
          onDeleteClient={onDeleteClient}
          onAddTrainingProgram={onAddTrainingProgram}
          onUpdateTrainingProgram={onUpdateTrainingProgram}
          onDeleteTrainingProgram={onDeleteTrainingProgram}
          onAddCollegeTraining={onAddCollegeTraining}
          onBulkAddCollegeTrainings={onBulkAddCollegeTrainings}
          onSyncCollegeTrainings={onSyncCollegeTrainings}
          onUpdateCollegeTraining={onUpdateCollegeTraining}
          onDeleteCollegeTraining={onDeleteCollegeTraining}
          onAddTrainer={onAddTrainer}
          onUpdateTrainer={onUpdateTrainer}
          onDeleteTrainer={onDeleteTrainer}
          onAddStudent={onAddStudent}
          onBulkAddStudents={onBulkAddStudents}
          onUpdateStudent={onUpdateStudent}
          onDeleteStudent={onDeleteStudent}
          onBulkDeleteStudents={onBulkDeleteStudents}
          onPromoteStudents={onPromoteStudents}
          onToggleStudentsStatus={onToggleStudentsStatus}
        />
      )}
    </div>
  );
}
