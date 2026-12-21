import React from 'react';
import { UserCheck } from 'lucide-react';
import { DirectoryListManager } from './DirectoryListManager';

export function HostEmployeesManager() {
  return (
    <DirectoryListManager
      title="Whom to Meet Management"
      description="Active employee names appear dynamically in the Visitor Registration Whom to Meet searchable dropdown. Deactivating or deleting an employee never alters existing visitor records or historical reports."
      icon={UserCheck}
      apiBasePath="/employees"
      itemLabel="Employee"
      addHeading="Add Employee"
      addPlaceholder="Enter employee full name (e.g. Rajesh Kumar S)"
      addButtonLabel="Add Employee"
      manageHeading="Manage Employees"
      searchPlaceholder="Search employees by name..."
      emptyFilterMessage="No employees match your current filter."
      columnHeader="Employee Name"
      editModalTitle="Edit Employee Name"
      deleteModalTitle="Delete Employee"
      deleteImpactMessage="They will no longer appear in the new visitor registration dropdown, while all previously submitted visitor records and historical reports will retain their saved Whom to Meet value."
    />
  );
}
