import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Power,
  CheckCircle2
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { ModernLoader } from '../common/ModernLoader';
import { ErrorBanner } from '../common/ErrorBanner';
import { StatusBadge } from '../common/StatusBadge';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';

/**
 * Shared Admin Panel CRUD directory manager (used by BU / Area of Visit Management
 * and Whom to Meet Management).
 */
export function DirectoryListManager({
  title,
  description,
  icon: Icon,
  apiBasePath,
  itemLabel = 'Item',
  addHeading = 'Add New Item',
  addPlaceholder = 'Enter name...',
  addButtonLabel = 'Add',
  manageHeading = 'Manage Existing Items',
  searchPlaceholder = 'Search...',
  emptyFilterMessage = 'No records match your current filter.',
  columnHeader = 'Name',
  editModalTitle = 'Edit Item',
  editModalSubtitle = 'Existing visitor registrations and historical reports will keep their originally recorded value.',
  deleteModalTitle = 'Delete Item',
  deleteImpactMessage = 'It will no longer appear in the new visitor registration dropdown, while all previously submitted visitor records and historical reports will retain their saved value.',
  onAfterMutate
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Add form state
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Edit modal state
  const [editModal, setEditModal] = useState({ open: false, item: null, name: '' });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Row status toggle loading
  const [togglingId, setTogglingId] = useState('');

  // Delete confirmation dialog state
  const [deleteDialog, setDeleteDialog] = useState({ open: false, item: null });
  const [deleting, setDeleting] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(apiBasePath);
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to load ${itemLabel} list.`));
    } finally {
      setLoading(false);
    }
  }, [apiBasePath, itemLabel]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const counts = useMemo(() => {
    const active = items.filter((item) => item.isActive).length;
    return {
      total: items.length,
      active,
      inactive: items.length - active
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'inactive' && item.isActive) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, searchQuery, statusFilter]);

  const notifyMutated = () => {
    if (typeof onAfterMutate === 'function') {
      Promise.resolve(onAfterMutate()).catch(() => {});
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const trimmed = newName.trim();
    if (!trimmed) {
      setError(`Please enter a ${itemLabel} name.`);
      return;
    }

    const dup = items.find((item) => item.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (dup) {
      setError(`${itemLabel} "${dup.name}" already exists (duplicate names are not allowed).`);
      return;
    }

    setAdding(true);
    try {
      const res = await apiClient.post(apiBasePath, { name: trimmed, isActive: true });
      const created = res.data?.data;
      if (created) {
        setItems((prev) => [...prev, created]);
      } else {
        await loadItems();
      }
      setNewName('');
      setSuccessMsg(`${itemLabel} "${created?.name || trimmed}" added successfully.`);
      notifyMutated();
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to add ${itemLabel}.`));
    } finally {
      setAdding(false);
    }
  };

  const openEditModal = (item) => {
    setEditError('');
    setEditModal({ open: true, item, name: item.name });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditError('');
    setError('');
    setSuccessMsg('');

    const trimmed = editModal.name.trim();
    if (!trimmed) {
      setEditError(`${itemLabel} name cannot be empty.`);
      return;
    }

    const dup = items.find(
      (item) =>
        item._id !== editModal.item?._id &&
        item.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (dup) {
      setEditError(`Another ${itemLabel.toLowerCase()} named "${dup.name}" already exists.`);
      return;
    }

    setSavingEdit(true);
    try {
      const res = await apiClient.put(`${apiBasePath}/${editModal.item._id}`, { name: trimmed });
      const updated = res.data?.data;
      setItems((prev) =>
        prev.map((item) =>
          item._id === editModal.item._id ? updated || { ...item, name: trimmed } : item
        )
      );
      setEditModal({ open: false, item: null, name: '' });
      setSuccessMsg(`${itemLabel} renamed to "${updated?.name || trimmed}".`);
      notifyMutated();
    } catch (err) {
      setEditError(getApiErrorMessage(err, `Failed to update ${itemLabel}.`));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (item) => {
    setError('');
    setSuccessMsg('');
    setTogglingId(item._id);
    const nextStatus = !item.isActive;
    try {
      const res = await apiClient.patch(`${apiBasePath}/${item._id}/status`, {
        isActive: nextStatus
      });
      const updated = res.data?.data;
      setItems((prev) =>
        prev.map((entry) =>
          entry._id === item._id ? updated || { ...entry, isActive: nextStatus } : entry
        )
      );
      setSuccessMsg(
        `${itemLabel} "${item.name}" ${nextStatus ? 'activated' : 'deactivated'}.`
      );
      notifyMutated();
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to update ${itemLabel.toLowerCase()} status.`));
    } finally {
      setTogglingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.item) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');
    const target = deleteDialog.item;
    try {
      await apiClient.delete(`${apiBasePath}/${target._id}`);
      setItems((prev) => prev.filter((item) => item._id !== target._id));
      setDeleteDialog({ open: false, item: null });
      setSuccessMsg(
        `${itemLabel} "${target.name}" deleted. Existing historical visitor records remain unchanged.`
      );
      notifyMutated();
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to delete ${itemLabel}.`));
      setDeleteDialog({ open: false, item: null });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="text-emerald-600 dark:text-emerald-300 hover:underline font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header + Add Form Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {Icon && <Icon className="h-4 w-4 text-[#7C3AED]" />}
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300">
              Total: {counts.total}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 font-semibold text-emerald-700 dark:text-emerald-300">
              Active: {counts.active}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 font-semibold text-amber-700 dark:text-amber-300">
              Inactive: {counts.inactive}
            </span>
          </div>
        </div>

        <form
          onSubmit={handleAdd}
          className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
        >
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {addHeading}
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={addPlaceholder}
              maxLength={150}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900/40"
            />
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)' }}
            >
              <Plus className="h-4 w-4" />
              {adding ? <ModernLoader type="button" text="Adding…" /> : addButtonLabel}
            </button>
          </div>
        </form>
      </div>

      {/* Manage Existing Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {manageHeading}
            </h4>
            <p className="text-[11px] text-slate-500">
              Showing {filteredItems.length} of {items.length} configured records
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-48 sm:w-56 outline-none focus:border-[#7C3AED]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-[#7C3AED]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-10">
            <LoadingSpinner label={`Loading ${itemLabel} list...`} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">{emptyFilterMessage}</div>
        ) : (
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500">
                  <th className="py-3 px-4 font-semibold w-14">#</th>
                  <th className="py-3 px-4 font-semibold">{columnHeader}</th>
                  <th className="py-3 px-4 font-semibold w-32">Status</th>
                  <th className="py-3 px-4 font-semibold text-right w-56">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item, index) => {
                  const isToggling = togglingId === item._id;
                  return (
                    <tr
                      key={item._id}
                      className="hover:bg-purple-50/30 dark:hover:bg-slate-800/30 transition"
                    >
                      <td className="py-3 px-4 text-slate-400 font-medium">{index + 1}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={item.isActive ? 'Active' : 'Inactive'} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title={`Edit ${itemLabel.toLowerCase()}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-purple-50 hover:text-[#7C3AED] hover:border-purple-200 dark:hover:bg-slate-800 transition font-medium"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleStatus(item)}
                            title={
                              item.isActive
                                ? `Deactivate ${itemLabel.toLowerCase()}`
                                : `Activate ${itemLabel.toLowerCase()}`
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium transition disabled:opacity-50 ${
                              item.isActive
                                ? 'border-amber-200 bg-amber-50/70 text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300'
                                : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {isToggling
                              ? '...'
                              : item.isActive
                              ? 'Deactivate'
                              : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteDialog({ open: true, item })}
                            title={`Delete ${itemLabel.toLowerCase()}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50/60 text-red-600 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 transition font-medium"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal
        open={editModal.open}
        onClose={() => !savingEdit && setEditModal({ open: false, item: null, name: '' })}
        title={editModalTitle}
        subtitle={editModalSubtitle}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
          {editError && <ErrorBanner message={editError} onDismiss={() => setEditError('')} />}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {columnHeader} *
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={150}
              value={editModal.name}
              onChange={(e) => setEditModal((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-slate-900 dark:text-white outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => setEditModal({ open: false, item: null, name: '' })}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-4 py-2 rounded-xl font-semibold text-white bg-[#7C3AED] disabled:opacity-60"
            >
              {savingEdit ? <ModernLoader type="button" text="Saving…" /> : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => !deleting && setDeleteDialog({ open: false, item: null })}
        onConfirm={handleConfirmDelete}
        title={deleteModalTitle}
        message={`Are you sure you want to delete "${
          deleteDialog.item?.name || ''
        }"? ${deleteImpactMessage}`}
        confirmLabel={`Delete ${itemLabel}`}
        destructive
        loading={deleting}
      />
    </div>
  );
}
