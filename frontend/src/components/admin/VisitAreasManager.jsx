import React from 'react';
import { MapPin } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { DirectoryListManager } from './DirectoryListManager';

export function VisitAreasManager() {
  const { refreshSettings } = useSettings();

  return (
    <DirectoryListManager
      title="BU / Area of Visit Management"
      description="Active areas appear dynamically in the Visitor Registration searchable dropdown. Deactivating or deleting an area never alters historical visitor records or reports."
      icon={MapPin}
      apiBasePath="/areas"
      itemLabel="BU / Area"
      addHeading="Add New Area"
      addPlaceholder="Enter new BU / Area name (e.g. Logistics Gate)"
      addButtonLabel="Add Area"
      manageHeading="Manage Existing Areas"
      searchPlaceholder="Search areas..."
      emptyFilterMessage="No BU / Areas match your current filter."
      columnHeader="Area Name"
      editModalTitle="Rename BU / Area of Visit"
      deleteModalTitle="Delete BU / Area of Visit"
      deleteImpactMessage="It will no longer appear in the new visitor registration dropdown, while all previously submitted visitor records and historical reports will retain their saved BU / Area value."
      onAfterMutate={refreshSettings}
    />
  );
}
