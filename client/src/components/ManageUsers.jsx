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
    <div className="manage-users-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Faculty & Admin User Accounts + Role Permissions */}
      <ManageFaculties
        faculties={faculties}
        allColleges={clients}
        rolePermissions={rolePermissions}
        onSaveRolePermissions={onSaveRolePermissions}
        onSaveFaculty={onSaveFaculty}
        onBulkSaveFaculties={onBulkSaveFaculties}
        onDeleteFaculty={onDeleteFaculty}
        clientsSection={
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
        }
      />
    </div>
  );
}
