import React, { useState, useEffect, useCallback } from 'react';
import {
  Palette,
  FileEdit,
  Users,
  Shield,
  Clock,
  Save,
  Plus,
  Edit3,
  KeyRound,
  Search,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
  Upload,
  UserPlus
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  useSettings,
  applyAppearanceToDocument,
  HOSTEL_DEFAULT_APPEARANCE
} from '../../context/SettingsContext';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ModernLoader } from '../../components/common/ModernLoader';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { BulkAssessmentUpload } from '../../components/assessment/BulkAssessmentUpload';

const DEFAULT_APOLLO_APPEARANCE = HOSTEL_DEFAULT_APPEARANCE;

export function AdminPanelPage() {
  const { user, hasPermission } = useAuth();
  const { refreshSettings } = useSettings();

  const canAppSettings = hasPermission('manage_application_settings');
  const canManageUsers = hasPermission('manage_users');
  const canManagePerms = hasPermission('manage_permissions');
  const canBulkUpload = user?.roleType === 'super_admin';

  const availableTabs = [
    ...(canAppSettings
      ? [
          { key: 'appearance', label: 'Appearance', icon: Palette },
          { key: 'content', label: 'Content & Declarations', icon: FileEdit },
          { key: 'validity', label: 'Visitor Validity', icon: Clock }
        ]
      : []),
    ...(canManageUsers ? [{ key: 'users', label: 'User Management', icon: Users }] : []),
    ...(canManagePerms
      ? [{ key: 'roles', label: 'Roles & Permissions', icon: Shield }]
      : []),
    ...(canBulkUpload
      ? [{ key: 'bulk', label: 'Bulk Data Upload', icon: Upload }]
      : [])
  ];

  const [activeTab, setActiveTab] = useState(availableTabs[0]?.key || 'appearance');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Settings state
  const [appearance, setAppearance] = useState(DEFAULT_APOLLO_APPEARANCE);
  const [content, setContent] = useState({
    appTitle: '',
    dashboardHeading: '',
    loginTitle: '',
    loginSubtitle: '',
    visitorRegistrationHeading: '',
    instructionMessage: '',
    footerText: '',
    announcementBanner: '',
    buAreas: [],
    healthDeclarations: [],
    declarationAcknowledgementText: ''
  });
  const [newBuArea, setNewBuArea] = useState('');
  const [validity, setValidity] = useState({
    durationValue: '',
    durationUnit: 'days',
    ruleMode: 'from_visit_time',
    isConfigured: false
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Users, Roles, Permissions
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);

  // Modals
  const [userModal, setUserModal] = useState({ open: false, editing: null });
  const [userForm, setUserForm] = useState({
    name: '',
    userId: '',
    email: '',
    password: '',
    roleId: '',
    department: '',
    isActive: true,
    useCustomPermissions: false,
    permissions: []
  });
  const [showUserPwd, setShowUserPwd] = useState(false);
  const [pwdModal, setPwdModal] = useState({ open: false, user: null, newPassword: '' });

  const [roleModal, setRoleModal] = useState({ open: false, editing: null });
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permissions: [] });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const promises = [];
      if (canAppSettings) promises.push(apiClient.get('/settings'));
      else promises.push(Promise.resolve(null));

      if (canManageUsers) {
        promises.push(apiClient.get('/users', { params: { search: userSearch } }));
      } else {
        promises.push(Promise.resolve(null));
      }

      if (canManageUsers || canManagePerms) {
        promises.push(apiClient.get('/roles'));
        promises.push(apiClient.get('/permissions'));
      } else {
        promises.push(Promise.resolve(null), Promise.resolve(null));
      }

      const [settingsRes, usersRes, rolesRes, permsRes] = await Promise.all(promises);

      if (settingsRes) {
        const s = settingsRes.data.data;
        setAppearance(s.appearance || DEFAULT_APOLLO_APPEARANCE);
        setContent(s.content);
        setValidity({
          durationValue: s.validityConfig?.durationValue ?? '',
          durationUnit: s.validityConfig?.durationUnit || 'days',
          ruleMode: s.validityConfig?.ruleMode || 'from_visit_time',
          isConfigured: Boolean(s.validityConfig?.isConfigured)
        });
      }
      if (usersRes) setUsers(usersRes.data.data);
      if (rolesRes) setRoles(rolesRes.data.data);
      if (permsRes) setPermissions(permsRes.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load admin configuration.'));
    } finally {
      setLoading(false);
    }
  }, [canAppSettings, canManageUsers, canManagePerms, userSearch]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleFileDataUrl = (file, field) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAppearance((prev) => ({ ...prev, [field]: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAppearance = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    setSuccessMsg('');
    try {
      await apiClient.put('/settings/appearance', appearance);
      await refreshSettings();
      setSuccessMsg('Appearance & branding settings saved and applied.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveContent = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    setSuccessMsg('');
    try {
      await apiClient.put('/settings/content', content);
      await refreshSettings();
      setSuccessMsg('Content, BU/Areas, and Health Declarations saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveValidity = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiClient.put('/settings/validity', {
        durationValue: Number(validity.durationValue),
        durationUnit: validity.durationUnit,
        ruleMode: validity.ruleMode
      });
      setValidity({
        ...res.data.data.validityConfig,
        isConfigured: true
      });
      await refreshSettings();
      setSuccessMsg('Visitor validity duration configuration saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateUser = (preselectedRole = null) => {
    const defaultRole =
      preselectedRole || roles.find((r) => r.slug === 'user') || roles[0];
    setShowUserPwd(false);
    setUserForm({
      name: '',
      userId: '',
      email: '',
      password: '',
      roleId: defaultRole?._id || '',
      department: '',
      isActive: true,
      useCustomPermissions: false,
      permissions: defaultRole?.permissions || []
    });
    setUserModal({ open: true, editing: null });
  };

  const openEditUser = (u) => {
    setShowUserPwd(false);
    setUserForm({
      name: u.name,
      userId: u.userId || '',
      email: u.email || '',
      password: '',
      roleId: u.role?.id || '',
      department: u.department || '',
      isActive: u.isActive,
      useCustomPermissions: u.useCustomPermissions,
      permissions: u.effectivePermissions || []
    });
    setUserModal({ open: true, editing: u });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!userForm.userId.trim() && !userForm.email.trim()) {
      setError('Please enter a User ID or Corporate Email.');
      return;
    }
    try {
      const loginLabel = userForm.userId.trim().toUpperCase() || userForm.email.trim();
      if (userModal.editing) {
        await apiClient.put(`/users/${userModal.editing.id}`, {
          name: userForm.name,
          userId: userForm.userId.trim(),
          email: userForm.email.trim(),
          roleId: userForm.roleId,
          department: userForm.department,
          isActive: userForm.isActive,
          useCustomPermissions: userForm.useCustomPermissions,
          permissions: userForm.permissions
        });
        setSuccessMsg(`Updated user ${loginLabel}.`);
      } else {
        await apiClient.post('/users', {
          ...userForm,
          userId: userForm.userId.trim(),
          email: userForm.email.trim()
        });
        setSuccessMsg(`Created user credentials for "${loginLabel}".`);
      }
      setUserModal({ open: false, editing: null });
      loadAdminData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    try {
      await apiClient.post(`/users/${pwdModal.user.id}/reset-password`, {
        newPassword: pwdModal.newPassword
      });
      setSuccessMsg(`Password reset for ${pwdModal.user.userId || pwdModal.user.email}.`);
      setPwdModal({ open: false, user: null, newPassword: '' });
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const openCreateRole = () => {
    setRoleForm({ name: '', description: '', permissions: [] });
    setRoleModal({ open: true, editing: null });
  };

  const openEditRole = (role) => {
    setRoleForm({
      name: role.name,
      description: role.description || '',
      permissions: role.permissions || []
    });
    setRoleModal({ open: true, editing: role });
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    try {
      if (roleModal.editing) {
        await apiClient.put(`/roles/${roleModal.editing._id}`, roleForm);
        setSuccessMsg(`Updated role "${roleForm.name}".`);
      } else {
        await apiClient.post('/roles', roleForm);
        setSuccessMsg(`Created role "${roleForm.name}".`);
      }
      setRoleModal({ open: false, editing: null });
      loadAdminData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const permissionsByModule = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Admin Panel
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configure appearance, content, official declarations, validity rules, users, permissions, and bulk data upload.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card">
          {availableTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setError('');
                  setSuccessMsg('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                style={active ? { backgroundColor: 'var(--color-primary, #7C3AED)' } : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAdminData} />
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading admin configuration..." />
      ) : (
        <>
          {/* TAB 1: APPEARANCE SETTINGS */}
          {activeTab === 'appearance' && canAppSettings && (
            <form
              onSubmit={handleSaveAppearance}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Theme &amp; Brand Colors
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyAppearanceToDocument(appearance, content.appTitle)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-purple-200 text-[#7C3AED] hover:bg-purple-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Live Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAppearance(DEFAULT_APOLLO_APPEARANCE);
                        applyAppearanceToDocument(DEFAULT_APOLLO_APPEARANCE, content.appTitle);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Defaults
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  {[
                    ['primaryColor', 'Primary Color'],
                    ['secondaryColor', 'Secondary Color (Apollo Red)'],
                    ['accentColor', 'Accent Color'],
                    ['sidebarBg', 'Sidebar Background'],
                    ['sidebarTextColor', 'Sidebar Text'],
                    ['buttonPrimaryBg', 'Button Background'],
                    ['buttonPrimaryText', 'Button Text'],
                    ['appBackground', 'App Background']
                  ].map(([field, label]) => (
                    <div key={field} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        {label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={appearance[field]}
                          onChange={(e) =>
                            setAppearance((a) => ({ ...a, [field]: e.target.value }))
                          }
                          className="h-8 w-10 rounded cursor-pointer border-0"
                        />
                        <input
                          type="text"
                          value={appearance[field]}
                          onChange={(e) =>
                            setAppearance((a) => ({ ...a, [field]: e.target.value }))
                          }
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-mono"
                        />
                      </div>
                    </div>
                  ))}

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Theme Mode
                    </label>
                    <select
                      value={appearance.themeMode}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, themeMode: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
                    >
                      <option value="light">Light Theme</option>
                      <option value="dark">Dark Theme</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Official Apollo Tyres Logo (URL or Upload)
                    </label>
                    <input
                      type="text"
                      placeholder="https://... or upload image below"
                      value={appearance.logoUrl}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, logoUrl: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 mb-2"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileDataUrl(e.target.files?.[0], 'logoUrl')}
                      className="text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Favicon (URL or Upload)
                    </label>
                    <input
                      type="text"
                      placeholder="https://... or upload icon below"
                      value={appearance.faviconUrl}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, faviconUrl: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 mb-2"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileDataUrl(e.target.files?.[0], 'faviconUrl')}
                      className="text-[11px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white"
                  style={{
                    backgroundColor: appearance.buttonPrimaryBg,
                    color: appearance.buttonPrimaryText
                  }}
                >
                  <Save className="h-4 w-4" />
                  {savingSettings ? <ModernLoader type="button" text="Saving…" /> : 'Save Appearance Settings'}
                </button>
              </div>

              {/* Live Preview Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Live Appearance Preview
                </h3>
                <div
                  className="rounded-xl overflow-hidden border border-slate-200"
                  style={{ backgroundColor: appearance.appBackground }}
                >
                  <div className="flex h-48">
                    <div
                      className="w-28 p-3 flex flex-col justify-between"
                      style={{
                        backgroundColor: appearance.sidebarBg,
                        color: appearance.sidebarTextColor
                      }}
                    >
                      <div className="text-[11px] font-bold">APOLLO</div>
                      <div className="space-y-1 text-[10px] opacity-85">
                        <div className="bg-white/15 px-2 py-1 rounded">Dashboard</div>
                        <div className="px-2 py-1">Reports</div>
                        <div className="px-2 py-1">Checking</div>
                      </div>
                      <div className="text-[10px] opacity-60">Logout</div>
                    </div>
                    <div className="flex-1 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className="text-xs font-bold"
                          style={{ color: appearance.primaryColor }}
                        >
                          Corporate Preview
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] text-white font-semibold"
                          style={{ backgroundColor: appearance.secondaryColor }}
                        >
                          Accent
                        </span>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm border border-slate-100">
                        <div className="text-[11px] font-semibold text-slate-700">
                          Sample Card Surface
                        </div>
                        <button
                          type="button"
                          className="mt-2 px-3 py-1 rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor: appearance.buttonPrimaryBg,
                            color: appearance.buttonPrimaryText
                          }}
                        >
                          Primary Action
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                {appearance.logoUrl && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-white text-center">
                    <img
                      src={appearance.logoUrl}
                      alt="Uploaded Logo Preview"
                      className="h-12 mx-auto object-contain"
                    />
                  </div>
                )}
              </div>
            </form>
          )}

          {/* TAB 2: CONTENT, BU AREAS & HEALTH DECLARATIONS */}
          {activeTab === 'content' && canAppSettings && (
            <form
              onSubmit={handleSaveContent}
              className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-6 text-xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Application Title</label>
                  <input
                    type="text"
                    required
                    value={content.appTitle}
                    onChange={(e) => setContent((c) => ({ ...c, appTitle: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Dashboard Heading</label>
                  <input
                    type="text"
                    required
                    value={content.dashboardHeading}
                    onChange={(e) =>
                      setContent((c) => ({ ...c, dashboardHeading: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Login Page Title</label>
                  <input
                    type="text"
                    required
                    value={content.loginTitle}
                    onChange={(e) => setContent((c) => ({ ...c, loginTitle: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Login Page Subtitle</label>
                  <input
                    type="text"
                    value={content.loginSubtitle}
                    onChange={(e) =>
                      setContent((c) => ({ ...c, loginSubtitle: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Visitor Registration Heading
                  </label>
                  <input
                    type="text"
                    required
                    value={content.visitorRegistrationHeading}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        visitorRegistrationHeading: e.target.value
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Footer Text</label>
                  <input
                    type="text"
                    value={content.footerText}
                    onChange={(e) => setContent((c) => ({ ...c, footerText: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">Instruction Message</label>
                  <textarea
                    rows={2}
                    value={content.instructionMessage}
                    onChange={(e) =>
                      setContent((c) => ({ ...c, instructionMessage: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">
                    Important Announcement Banner (leave empty to hide)
                  </label>
                  <input
                    type="text"
                    value={content.announcementBanner}
                    onChange={(e) =>
                      setContent((c) => ({ ...c, announcementBanner: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>

              {/* Configurable BU / Area options */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Configurable BU / Area of Visit Options
                </h4>
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    placeholder="Add new BU / Area..."
                    value={newBuArea}
                    onChange={(e) => setNewBuArea(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newBuArea.trim()) return;
                      if (!content.buAreas.includes(newBuArea.trim())) {
                        setContent((c) => ({
                          ...c,
                          buAreas: [...c.buAreas, newBuArea.trim()]
                        }));
                      }
                      setNewBuArea('');
                    }}
                    className="px-3.5 py-2 rounded-xl font-semibold text-white bg-[#7C3AED]"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {content.buAreas.map((area) => (
                    <span
                      key={area}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-[#7C3AED] dark:text-purple-200 font-semibold"
                    >
                      {area}
                      {content.buAreas.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setContent((c) => ({
                              ...c,
                              buAreas: c.buAreas.filter((b) => b !== area)
                            }))
                          }
                          className="text-red-500 hover:text-red-700"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Official Health & Safety Declarations */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Official Apollo Tyres Health &amp; Safety Declarations
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Enter the exact official declaration statements shown in Step 4 of visitor registration.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setContent((c) => ({
                        ...c,
                        healthDeclarations: [
                          ...c.healthDeclarations,
                          {
                            id: `decl_${Math.random().toString(36).slice(2, 9)}`,
                            text: '',
                            required: true,
                            active: true
                          }
                        ]
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold border border-[#7C3AED] text-[#7C3AED]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Declaration
                  </button>
                </div>

                {content.healthDeclarations.map((decl, idx) => (
                  <div
                    key={decl.id || idx}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row gap-3 items-start sm:items-center"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Enter official health/safety declaration wording..."
                      value={decl.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        setContent((c) => ({
                          ...c,
                          healthDeclarations: c.healthDeclarations.map((d, i) =>
                            i === idx ? { ...d, text: val } : d
                          )
                        }));
                      }}
                      className="flex-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                    />
                    <label className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={decl.required}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setContent((c) => ({
                            ...c,
                            healthDeclarations: c.healthDeclarations.map((d, i) =>
                              i === idx ? { ...d, required: checked } : d
                            )
                          }));
                        }}
                      />
                      Required
                    </label>
                    <label className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={decl.active}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setContent((c) => ({
                            ...c,
                            healthDeclarations: c.healthDeclarations.map((d, i) =>
                              i === idx ? { ...d, active: checked } : d
                            )
                          }));
                        }}
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setContent((c) => ({
                          ...c,
                          healthDeclarations: c.healthDeclarations.filter((_, i) => i !== idx)
                        }))
                      }
                      className="p-1.5 text-[var(--red)] hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <div>
                  <label className="block font-semibold mb-1">
                    Mandatory Acknowledgement Statement
                  </label>
                  <input
                    type="text"
                    required
                    value={content.declarationAcknowledgementText}
                    onChange={(e) =>
                      setContent((c) => ({
                        ...c,
                        declarationAcknowledgementText: e.target.value
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)' }}
              >
                <Save className="h-4 w-4" />
                {savingSettings ? <ModernLoader type="button" text="Saving…" /> : 'Save Content & Declarations'}
              </button>
            </form>
          )}

          {/* TAB 3: VISITOR VALIDITY SETTINGS */}
          {activeTab === 'validity' && canAppSettings && (
            <form
              onSubmit={handleSaveValidity}
              className="max-w-2xl bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-5 text-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Visitor Validity Duration &amp; Expiry Rules
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    Every visitor registration calculates and stores its expiry date using this
                    backend rule.
                  </p>
                </div>
                <StatusBadge
                  status={validity.isConfigured ? 'Active' : 'Pending Configuration'}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Validity Duration Value *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 1, 7, 24, 30"
                    value={validity.durationValue}
                    onChange={(e) =>
                      setValidity((v) => ({ ...v, durationValue: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration Unit</label>
                  <select
                    value={validity.durationUnit}
                    onChange={(e) =>
                      setValidity((v) => ({ ...v, durationUnit: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5"
                  >
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Expiry Calculation Rule</label>
                <select
                  value={validity.ruleMode}
                  onChange={(e) => setValidity((v) => ({ ...v, ruleMode: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5"
                >
                  <option value="from_visit_time">
                    Exact duration from Visit Date &amp; Time (Asia/Kolkata)
                  </option>
                  <option value="end_of_expiry_day">
                    End of Expiry Calendar Day (23:59:59 IST)
                  </option>
                </select>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white"
                style={{ backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)' }}
              >
                <Save className="h-4 w-4" />
                {savingSettings ? <ModernLoader type="button" text="Saving…" /> : 'Save Validity Rules'}
              </button>
            </form>
          )}

          {/* TAB 4: USER MANAGEMENT */}
          {activeTab === 'users' && canManageUsers && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative max-w-xs w-full">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={openCreateUser}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
                >
                  <Plus className="h-4 w-4" />
                  Create User
                </button>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">User ID</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Permissions</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                          {u.name}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--purple-700)] dark:text-purple-300">
                          {u.userId || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {u.email || '—'}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {u.role?.name || u.roleType}
                        </td>
                        <td className="px-4 py-3 text-slate-500">{u.department || '—'}</td>
                        <td className="px-4 py-3">
                          {u.roleType === 'super_admin'
                            ? 'All Permissions'
                            : `${u.effectivePermissions?.length || 0} assigned ${
                                u.useCustomPermissions ? '(Custom)' : '(Role)'
                              }`}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.isActive ? 'Active' : 'Inactive'} />
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-[#7C3AED] font-semibold"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPwdModal({ open: true, user: u, newPassword: '' })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                          >
                            <KeyRound className="h-3 w-3" />
                            Reset Pwd
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: ROLES & PERMISSIONS */}
          {activeTab === 'roles' && canManagePerms && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure role permissions and create user login IDs &amp; passwords directly under any role.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {canManageUsers && (
                    <button
                      type="button"
                      onClick={() => openCreateUser()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
                    >
                      <UserPlus className="h-4 w-4" />
                      Create User ID &amp; Password
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCreateRole}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border)] dark:border-slate-700 bg-white dark:bg-slate-900 text-[var(--purple-700)] dark:text-purple-300 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition"
                  >
                    <Plus className="h-4 w-4" />
                    Create Custom Role
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roles.map((r) => {
                  const roleUsers = users.filter((u) => u.role?.id === r._id);
                  return (
                    <div
                      key={r._id}
                      className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              {r.name}
                            </h4>
                            {canManageUsers && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--purple-50)] text-[var(--purple-700)] dark:bg-purple-950/50 dark:text-purple-300">
                                {roleUsers.length} User{roleUsers.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {canManageUsers && (
                            <button
                              type="button"
                              onClick={() => openCreateUser(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100 transition"
                            >
                              <UserPlus className="h-3 w-3" />
                              Add User
                            </button>
                          )}
                          {r.slug !== 'super_admin' && (
                            <button
                              type="button"
                              onClick={() => openEditRole(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-50 text-[#7C3AED] dark:bg-purple-950/40 dark:text-purple-300"
                            >
                              <Edit3 className="h-3 w-3" />
                              Configure
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {r.permissions.map((p) => (
                          <span
                            key={p}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          >
                            {p}
                          </span>
                        ))}
                      </div>

                      {canManageUsers && roleUsers.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Assigned User Credentials
                          </p>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                            {roleUsers.map((u) => (
                              <div
                                key={u.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {u.userId || u.email}
                                  </span>
                                  <span className="text-slate-500 ml-1.5">({u.name})</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <StatusBadge status={u.isActive ? 'Active' : 'Inactive'} />
                                  <button
                                    type="button"
                                    onClick={() => openEditUser(u)}
                                    className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-[#7C3AED] hover:bg-purple-100"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPwdModal({ open: true, user: u, newPassword: '' })
                                    }
                                    className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200/70 text-slate-700 hover:bg-slate-200"
                                  >
                                    Reset Pwd
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: BULK DATA UPLOAD */}
          {activeTab === 'bulk' && canBulkUpload && <BulkAssessmentUpload />}
        </>
      )}

      {/* Create/Edit User Modal */}
      <Modal
        open={userModal.open}
        onClose={() => setUserModal({ open: false, editing: null })}
        title={
          userModal.editing
            ? `Edit User: ${userModal.editing.userId || userModal.editing.email || userModal.editing.name}`
            : 'Create User ID, Password & Permissions'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveUser} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Gate Security Officer"
                value={userForm.name}
                onChange={(e) => setUserForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                User ID (Login ID) *
              </label>
              <input
                type="text"
                placeholder="e.g. GATE-01 (or leave blank if Email given)"
                value={userForm.userId}
                onChange={(e) => setUserForm((f) => ({ ...f, userId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                Corporate Email <span className="text-slate-400 font-normal">(optional if User ID set)</span>
              </label>
              <input
                type="email"
                placeholder="e.g. user@apollotyres.local"
                value={userForm.email}
                onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
            {!userModal.editing && (
              <div>
                <label className="block font-semibold mb-1">Password (min 8 chars) *</label>
                <div className="relative">
                  <input
                    type={showUserPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Enter login password"
                    value={userForm.password}
                    onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUserPwd((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title={showUserPwd ? 'Hide password' : 'Show password'}
                  >
                    {showUserPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">Role *</label>
              <select
                value={userForm.roleId}
                onChange={(e) => {
                  const newRoleId = e.target.value;
                  const matchedRole = roles.find((r) => r._id === newRoleId);
                  setUserForm((f) => ({
                    ...f,
                    roleId: newRoleId,
                    permissions: f.useCustomPermissions
                      ? f.permissions
                      : matchedRole?.permissions || []
                  }));
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              >
                {roles.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <input
                type="text"
                placeholder="e.g. Gate Security / HR"
                value={userForm.department}
                onChange={(e) => setUserForm((f) => ({ ...f, department: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
            <div className="flex items-center gap-4 pt-5 sm:col-span-2">
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={userForm.isActive}
                  onChange={(e) =>
                    setUserForm((f) => ({ ...f, isActive: e.target.checked }))
                  }
                />
                Account Active
              </label>
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={userForm.useCustomPermissions}
                  onChange={(e) =>
                    setUserForm((f) => ({
                      ...f,
                      useCustomPermissions: e.target.checked
                    }))
                  }
                />
                Override Role Permissions
              </label>
            </div>
          </div>

          {!userForm.useCustomPermissions && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-500">
                Inherited Role Permissions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(roles.find((r) => r._id === userForm.roleId)?.permissions || []).map((p) => (
                  <span
                    key={p}
                    className="px-2 py-0.5 rounded-md text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}

          {userForm.useCustomPermissions && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 max-h-60 overflow-y-auto">
              <p className="font-bold text-slate-800 dark:text-slate-200">
                User-Specific Permissions
              </p>
              {Object.entries(permissionsByModule).map(([mod, list]) => (
                <div key={mod}>
                  <p className="text-[11px] font-bold uppercase text-slate-400 mb-1">{mod}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {list.map((perm) => (
                      <label key={perm.key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={userForm.permissions.includes(perm.key)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setUserForm((f) => ({
                              ...f,
                              permissions: checked
                                ? [...f.permissions, perm.key]
                                : f.permissions.filter((k) => k !== perm.key)
                            }));
                          }}
                        />
                        <span>{perm.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModal({ open: false, editing: null })}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl font-semibold text-white bg-[#7C3AED]"
            >
              Save User
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={pwdModal.open}
        onClose={() => setPwdModal({ open: false, user: null, newPassword: '' })}
        title={`Reset Password — ${pwdModal.user?.email || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">New Password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdModal.newPassword}
              onChange={(e) =>
                setPwdModal((p) => ({ ...p, newPassword: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPwdModal({ open: false, user: null, newPassword: '' })}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl font-semibold text-white bg-[var(--red)]"
            >
              Reset Password
            </button>
          </div>
        </form>
      </Modal>

      {/* Create/Edit Role Modal */}
      <Modal
        open={roleModal.open}
        onClose={() => setRoleModal({ open: false, editing: null })}
        title={roleModal.editing ? `Configure Role: ${roleModal.editing.name}` : 'Create Role'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveRole} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Role Name *</label>
              <input
                type="text"
                required
                disabled={Boolean(roleModal.editing?.isSystem)}
                value={roleForm.name}
                onChange={(e) => setRoleForm((r) => ({ ...r, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Description</label>
              <input
                type="text"
                value={roleForm.description}
                onChange={(e) =>
                  setRoleForm((r) => ({ ...r, description: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 max-h-72 overflow-y-auto">
            {Object.entries(permissionsByModule).map(([mod, list]) => (
              <div key={mod}>
                <p className="text-[11px] font-bold uppercase text-slate-400 mb-1">{mod}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {list.map((perm) => (
                    <label key={perm.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roleForm.permissions.includes(perm.key)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setRoleForm((r) => ({
                            ...r,
                            permissions: checked
                              ? [...r.permissions, perm.key]
                              : r.permissions.filter((k) => k !== perm.key)
                          }));
                        }}
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRoleModal({ open: false, editing: null })}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl font-semibold text-white bg-[#7C3AED]"
            >
              Save Role
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
