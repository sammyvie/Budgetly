import React, { useEffect, useState } from 'react';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  BUILTIN_INCOME_CATEGORIES,
  CUSTOM_ICON_OPTIONS,
} from '../data/categories';
import {
  AppIcon,
  DownloadIcon,
  EditIcon,
  LogOutIcon,
  TrashIcon,
} from '../components/Icons';
import Modal from '../components/Modal';
import './SettingsScreen.css';

export default function SettingsScreen({
  userName,
  onUpdateName,
  customCategories,
  notifications,
  onToggleNotification,
  onUpdateCustomCategory,
  onDeleteCustomCategory,
  onDownloadExcel,
  onLogout,
  onDeleteAccount,
}) {
  // Profile Name state
  const [nameInput, setNameInput] = useState(userName || '');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setNameInput(userName || '');
  }, [userName]);

  const trimmedName = nameInput.trim();
  const nameHasChanges = trimmedName !== (userName || '').trim();

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (savingName) return;
    if (!trimmedName) {
      setNameError('Please enter your name.');
      return;
    }
    setNameError('');
    setSavingName(true);
    const ok = await onUpdateName(trimmedName);
    setSavingName(false);
    if (ok === false) {
      setNameInput(userName || '');
    }
  };
  // My Categories edit/delete modal states
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const [iconTarget, setIconTarget] = useState(null);
  const [selectedIcon, setSelectedIcon] = useState('pet');

  const [deleteTarget, setDeleteTarget] = useState(null);

  // Delete My Account modal state
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteAccountError, setDeleteAccountError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const openRenameModal = (type, cat) => {
    setRenameTarget({ type, cat });
    setRenameValue(cat.label);
    setRenameError('');
    setSavingCat(false);
  };

  const handleSaveRename = async (e) => {
    e.preventDefault();
    if (!renameTarget || savingCat) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError('Please enter a name.');
      return;
    }
    if (trimmed.length > 20) {
      setRenameError('Keep names under 20 characters.');
      return;
    }

    const builtins =
      renameTarget.type === 'income'
        ? BUILTIN_INCOME_CATEGORIES
        : BUILTIN_EXPENSE_CATEGORIES;
    const existing = [
      ...builtins,
      ...(customCategories?.[renameTarget.type] ?? []).filter(
        (c) => c.id !== renameTarget.cat.id
      ),
    ];

    if (existing.some((c) => c.label.toLowerCase() === trimmed.toLowerCase())) {
      setRenameError(`"${trimmed}" already exists in this group.`);
      return;
    }

    setSavingCat(true);
    const ok = await onUpdateCustomCategory(renameTarget.type, renameTarget.cat.id, {
      id: trimmed,
      label: trimmed,
    });
    setSavingCat(false);
    if (ok !== false) {
      setRenameTarget(null);
    }
  };

  const openIconModal = (type, cat) => {
    setIconTarget({ type, cat });
    setSelectedIcon(cat.icon || 'pet');
    setSavingCat(false);
  };

  const handleSaveIcon = async () => {
    if (!iconTarget || savingCat) return;
    setSavingCat(true);
    const ok = await onUpdateCustomCategory(iconTarget.type, iconTarget.cat.id, {
      icon: selectedIcon,
    });
    setSavingCat(false);
    if (ok !== false) {
      setIconTarget(null);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deleteTarget || savingCat) return;
    setSavingCat(true);
    const ok = await onDeleteCustomCategory(deleteTarget.type, deleteTarget.cat.id);
    setSavingCat(false);
    if (ok !== false) {
      setDeleteTarget(null);
    }
  };

  const openDeleteAccountModal = () => {
    setDeletePassword('');
    setDeleteAccountError('');
    setDeletingAccount(false);
    setShowDeleteAccountModal(true);
  };

  const handleConfirmDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword || deletingAccount) return;

    setDeleteAccountError('');
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword);
      setShowDeleteAccountModal(false);
    } catch (err) {
      if (err?.isAuthExpired || err?.isAborted) {
        setShowDeleteAccountModal(false);
        return;
      }
      setDeleteAccountError(
        err?.message || 'Could not delete your account. Please try again.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const notifState = {
    weeklyDigest: notifications?.weeklyDigest ?? true,
    billReminders: notifications?.billReminders ?? true,
    budgetAlerts: notifications?.budgetAlerts ?? true,
  };

  const renderCategoryGroup = (groupType, heading) => {
    const list = customCategories?.[groupType] ?? [];
    return (
      <div className="my-cat-group">
        <div className="my-cat-group-header">
          <span className="my-cat-group-title">{heading}</span>
          <span className="my-cat-count">{list.length}/10</span>
        </div>

        {list.length === 0 ? (
          <p className="my-cat-empty">
            No custom {heading.toLowerCase()} categories yet. Tap Other on the Add screen to create one.
          </p>
        ) : (
          <ul className="my-cat-list">
            {list.map((cat) => (
              <li key={cat.id} className="my-cat-row">
                <span
                  className="my-cat-icon"
                  style={{ color: cat.colorHex || 'var(--color-primary)' }}
                >
                  <AppIcon name={cat.icon} size={20} />
                </span>
                <span className="my-cat-name">{cat.label}</span>

                <div className="my-cat-actions">
                  <button
                    type="button"
                    className="my-cat-action-btn"
                    onClick={() => openRenameModal(groupType, cat)}
                    aria-label={`Rename ${cat.label}`}
                  >
                    <EditIcon width={15} height={15} />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    className="my-cat-action-btn"
                    onClick={() => openIconModal(groupType, cat)}
                    aria-label={`Change icon for ${cat.label}`}
                  >
                    <span>Change icon</span>
                  </button>
                  <button
                    type="button"
                    className="my-cat-action-btn is-danger"
                    onClick={() => setDeleteTarget({ type: groupType, cat })}
                    aria-label={`Delete ${cat.label}`}
                  >
                    <TrashIcon width={15} height={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="screen-container">
      <h1 className="screen-title">Settings</h1>

      {/* Profile Name Card */}
      <section className="card settings-card" aria-label="Profile">
        <div className="settings-card-header">
          <h2 className="section-heading">Your name</h2>
          <p className="settings-helper">
            Used in your email greetings and weekly summaries.
          </p>
        </div>

        <form className="settings-name-form" onSubmit={handleSaveName}>
          <div className="field-group settings-name-field">
            <label htmlFor="settings-user-name" className="field-label">
              Name
            </label>
            <input
              id="settings-user-name"
              type="text"
              className="input-control"
              placeholder="Your name"
              value={nameInput}
              maxLength={60}
              autoComplete="given-name"
              onChange={(e) => {
                setNameInput(e.target.value);
                setNameError('');
              }}
              required
            />
          </div>
          <button
            type="submit"
            className="btn-primary settings-name-save-btn"
            disabled={!trimmedName || !nameHasChanges || savingName}
          >
            {savingName ? 'Saving...' : 'Save'}
          </button>
        </form>
        {nameError && (
          <p className="inline-hint-error" role="alert">
            {nameError}
          </p>
        )}
      </section>

      {/* Notifications Card */}
      <section className="card settings-card" aria-label="Notifications">
        <div className="settings-card-header">
          <h2 className="section-heading">Notifications</h2>
          <p className="settings-helper">Choose which email updates you want to get.</p>
        </div>

        <div className="backup-row">
          <div className="backup-text">
            <span className="backup-title">Weekly summary</span>
            <span className="backup-desc">A simple spending recap every Sunday.</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifState.weeklyDigest}
            aria-label="Weekly summary"
            className={`toggle-switch ${notifState.weeklyDigest ? 'is-on' : ''}`}
            onClick={() => onToggleNotification('weeklyDigest')}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="backup-divider" />

        <div className="backup-row">
          <div className="backup-text">
            <span className="backup-title">Bill reminders</span>
            <span className="backup-desc">A heads-up the day before a bill is due.</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifState.billReminders}
            aria-label="Bill reminders"
            className={`toggle-switch ${notifState.billReminders ? 'is-on' : ''}`}
            onClick={() => onToggleNotification('billReminders')}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="backup-divider" />

        <div className="backup-row">
          <div className="backup-text">
            <span className="backup-title">Budget alerts</span>
            <span className="backup-desc">A gentle note at 80% used and if you go over.</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifState.budgetAlerts}
            aria-label="Budget alerts"
            className={`toggle-switch ${notifState.budgetAlerts ? 'is-on' : ''}`}
            onClick={() => onToggleNotification('budgetAlerts')}
          >
            <span className="toggle-knob" />
          </button>
        </div>
      </section>

      {/* My Categories Section */}
      <section className="card settings-card" aria-label="My categories">
        <div className="settings-card-header">
          <h2 className="section-heading">My categories</h2>
          <p className="settings-helper">
            Rename, change icons, or remove your custom categories.
          </p>
        </div>

        {renderCategoryGroup('expense', 'Expense')}
        <div className="backup-divider" />
        {renderCategoryGroup('income', 'Income')}
      </section>

      {/* Backup Section (Excel download only) */}
      <section className="card settings-card" aria-label="Backup options">
        <h2 className="section-heading">Backup</h2>

        <div className="backup-row is-export-row">
          <div className="backup-text">
            <span className="backup-title">Export your entries</span>
            <span className="backup-desc">Save a copy as a spreadsheet file.</span>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={onDownloadExcel}
          >
            <DownloadIcon width={18} height={18} />
            <span>Download as Excel</span>
          </button>
        </div>
      </section>

      {/* Log Out & Quiet Delete My Account */}
      <div className="settings-account-footer">
        <button
          type="button"
          className="btn-secondary logout-btn"
          onClick={onLogout}
        >
          <LogOutIcon width={18} height={18} />
          <span>Log out</span>
        </button>

        <button
          type="button"
          className="delete-account-btn"
          onClick={openDeleteAccountModal}
        >
          Delete my account
        </button>
      </div>

      {/* Rename Category Modal */}
      <Modal
        isOpen={Boolean(renameTarget)}
        title="Rename category"
        onClose={() => setRenameTarget(null)}
      >
        <form className="modal-body" onSubmit={handleSaveRename}>
          <div className="field-group">
            <label htmlFor="rename-cat-input" className="field-label">
              Category name (max 20 characters)
            </label>
            <input
              id="rename-cat-input"
              type="text"
              className="input-control"
              value={renameValue}
              maxLength={20}
              onChange={(e) => {
                setRenameValue(e.target.value);
                setRenameError('');
              }}
              autoFocus
            />
            {renameError && (
              <p className="inline-hint-error" role="alert">
                {renameError}
              </p>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRenameTarget(null)}
              disabled={savingCat}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary modal-save-btn" disabled={savingCat}>
              {savingCat ? 'Saving...' : 'Save name'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Icon Modal */}
      <Modal
        isOpen={Boolean(iconTarget)}
        title={`Change icon · ${iconTarget?.cat.label ?? ''}`}
        onClose={() => setIconTarget(null)}
      >
        <div className="modal-body">
          <div className="settings-icon-grid" role="radiogroup" aria-label="Choose icon">
            {CUSTOM_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selectedIcon === opt.id}
                aria-label={opt.label}
                title={opt.label}
                className={`settings-icon-pick ${selectedIcon === opt.id ? 'is-selected' : ''}`}
                onClick={() => setSelectedIcon(opt.id)}
              >
                <AppIcon name={opt.id} size={20} />
              </button>
            ))}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setIconTarget(null)}
              disabled={savingCat}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary modal-save-btn"
              onClick={handleSaveIcon}
              disabled={savingCat}
            >
              {savingCat ? 'Saving...' : 'Save icon'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        title="Delete category?"
        onClose={() => setDeleteTarget(null)}
      >
        <div className="modal-body">
          <p className="settings-helper">
            Delete <strong>{deleteTarget?.cat.label}</strong>? Any entries using this
            category will be moved to <strong>Other</strong>.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={savingCat}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmDeleteCategory}
              disabled={savingCat}
            >
              {savingCat ? 'Deleting...' : 'Delete category'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete My Account Confirmation Modal */}
      <Modal
        isOpen={showDeleteAccountModal}
        title="Delete my account?"
        onClose={() => {
          if (!deletingAccount) setShowDeleteAccountModal(false);
        }}
      >
        <form className="modal-body" onSubmit={handleConfirmDeleteAccount}>
          <p className="modal-delete-msg">
            This will permanently delete your account along with all your entries, goals,
            reminders, budgets, and categories. This can&apos;t be undone.
          </p>

          <div className="field-group">
            <label htmlFor="delete-account-password" className="field-label">
              Type your password to confirm
            </label>
            <input
              id="delete-account-password"
              type="password"
              className="input-control"
              placeholder="Your password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => {
                setDeletePassword(e.target.value);
                setDeleteAccountError('');
              }}
              autoFocus
              required
            />
            {deleteAccountError && (
              <p className="inline-hint-error" role="alert">
                {deleteAccountError}
              </p>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowDeleteAccountModal(false)}
              disabled={deletingAccount}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-danger"
              disabled={!deletePassword || deletingAccount}
            >
              {deletingAccount ? 'Deleting...' : 'Delete my account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
