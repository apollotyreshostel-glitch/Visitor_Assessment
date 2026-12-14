export const PERMISSIONS = [
  {
    key: 'view_dashboard',
    label: 'View Dashboard',
    module: 'Dashboard',
    description: 'Access the corporate analytics dashboard and summary statistics.'
  },
  {
    key: 'view_reports',
    label: 'View Reports',
    module: 'Reports',
    description: 'View, search, filter, and inspect visitor registration reports.'
  },
  {
    key: 'export_reports',
    label: 'Export Reports',
    module: 'Reports',
    description: 'Export visitor and assessment reports to Excel, PDF, and print.'
  },
  {
    key: 'view_assessment_panel',
    label: 'View Assessment Panel',
    module: 'Assessment Panel',
    description: 'View visitor safety assessment records and scores.'
  },
  {
    key: 'view_assessment_details',
    label: 'View Assessment Details',
    module: 'Assessment Panel',
    description: 'Inspect question-wise visitor answers, correct answers, and explanations.'
  },
  {
    key: 'manage_qr_code',
    label: 'Manage QR Code',
    module: 'Assessment QR & Questions',
    description: 'View, download, print, and configure the fixed visitor registration QR code.'
  },
  {
    key: 'add_questions',
    label: 'Add Questions',
    module: 'Assessment QR & Questions',
    description: 'Create new questions and publish drafts in the safety questionnaire.'
  },
  {
    key: 'edit_questions',
    label: 'Edit Questions',
    module: 'Assessment QR & Questions',
    description: 'Edit existing questions, options, marks, and answer keys.'
  },
  {
    key: 'delete_questions',
    label: 'Delete Questions',
    module: 'Assessment QR & Questions',
    description: 'Delete questions from the draft safety questionnaire.'
  },
  {
    key: 'access_checking',
    label: 'Access Checking',
    module: 'Checking',
    description: 'Search and verify live visitor validity status.'
  },
  {
    key: 'manage_application_settings',
    label: 'Manage Application Settings',
    module: 'Admin Panel',
    description: 'Update appearance, branding, content texts, BU/areas, declarations, and validity duration.'
  },
  {
    key: 'manage_users',
    label: 'Manage Users',
    module: 'Admin Panel',
    description: 'Create, edit, activate/deactivate users and reset user passwords.'
  },
  {
    key: 'manage_permissions',
    label: 'Manage Permissions',
    module: 'Admin Panel',
    description: 'Create and edit roles and assign permissions to roles and users.'
  }
];

export const ALL_PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);
