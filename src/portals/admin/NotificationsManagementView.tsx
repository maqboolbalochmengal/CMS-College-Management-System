import {Bell, Pencil, Plus, Search, Trash2, X} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  createPortalNotification,
  deletePortalNotification,
  listAllNotificationsAdmin,
  NotificationInput,
  updatePortalNotification,
} from '../../firebase/notificationService';
import {TranslationPack} from '../../i18n/translations';
import {FIELD_LIMITS, LanguageCode, PortalNotification} from '../../types/cms';

interface NotificationsManagementViewProps {
  t: TranslationPack;
  language: LanguageCode;
  adminUid: string;
  onDataChanged: () => Promise<void>;
}

const EMPTY_FORM: NotificationInput = {
  titleEn: '',
  titleUr: '',
  bodyEn: '',
  bodyUr: '',
  targetRole: 'all',
};

export const NotificationsManagementView: React.FC<NotificationsManagementViewProps> = ({
  t,
  language,
  adminUid,
  onDataChanged,
}) => {
  const [notices, setNotices] = useState<PortalNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<'all_filter' | 'all' | 'teacher' | 'student' | 'admin'>('all_filter');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<PortalNotification | null>(null);
  const [formState, setFormState] = useState<NotificationInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listAllNotificationsAdmin();
      setNotices(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);

  const summary = useMemo(() => {
    let allCount = 0;
    let teacherCount = 0;
    let studentCount = 0;
    for (const n of notices) {
      if (n.targetRole === 'all') allCount++;
      else if (n.targetRole === 'teacher') teacherCount++;
      else if (n.targetRole === 'student') studentCount++;
    }
    return {total: notices.length, allCount, teacherCount, studentCount};
  }, [notices]);

  const filteredNotices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notices.filter((n) => {
      if (audienceFilter !== 'all_filter' && n.targetRole !== audienceFilter) return false;
      if (!q) return true;
      return (
        n.titleEn.toLowerCase().includes(q) ||
        n.titleUr.toLowerCase().includes(q) ||
        n.bodyEn.toLowerCase().includes(q) ||
        n.bodyUr.toLowerCase().includes(q)
      );
    });
  }, [notices, searchTerm, audienceFilter]);

  const audienceLabel = (role: PortalNotification['targetRole']) => {
    switch (role) {
      case 'all':
        return t.ntcAudienceAll;
      case 'teacher':
        return t.ntcAudienceTeacher;
      case 'student':
        return t.ntcAudienceStudent;
      case 'admin':
        return t.ntcAudienceAdmin;
    }
  };

  const openAddModal = () => {
    setEditingNotice(null);
    setFormError(null);
    setFormState(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (notice: PortalNotification) => {
    setEditingNotice(notice);
    setFormError(null);
    setFormState({
      titleEn: notice.titleEn,
      titleUr: notice.titleUr,
      bodyEn: notice.bodyEn,
      bodyUr: notice.bodyUr,
      targetRole: notice.targetRole,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingNotice) {
        await updatePortalNotification(editingNotice.id, formState);
      } else {
        await createPortalNotification(adminUid, formState);
      }
      setModalOpen(false);
      await loadNotices();
      await onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save notice.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deletePortalNotification(id);
      setConfirmDeleteId(null);
      await loadNotices();
      await onDataChanged();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.ntcTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.ntcSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.ntcAddBtn}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {label: t.ntcTotalKpi, value: summary.total},
          {label: t.ntcAllPortalsKpi, value: summary.allCount},
          {label: t.ntcTeacherKpi, value: summary.teacherCount},
          {label: t.ntcStudentKpi, value: summary.studentCount},
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Audience Filter */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-8 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.ntcSearchPlaceholder}
            className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={audienceFilter}
            onChange={(e) =>
              setAudienceFilter(
                e.target.value as 'all_filter' | 'all' | 'teacher' | 'student' | 'admin',
              )
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all_filter">{t.ntcAudienceLabel}</option>
            <option value="all">{t.ntcAudienceAll}</option>
            <option value="teacher">{t.ntcAudienceTeacher}</option>
            <option value="student">{t.ntcAudienceStudent}</option>
            <option value="admin">{t.ntcAudienceAdmin}</option>
          </select>
        </div>
      </div>

      {/* List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.ntcEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.ntcEmptyDesc}</p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.ntcAddBtn}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotices.map((notice) => (
              <div
                key={notice.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-teal-800">
                      {audienceLabel(notice.targetRole)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-400">{notice.id}</span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {language === 'ur' ? notice.titleUr : notice.titleEn}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {language === 'ur' ? notice.bodyUr : notice.bodyEn}
                  </p>
                  <p className="text-xs text-slate-400 pt-1">
                    {language === 'ur' ? notice.titleEn : notice.titleUr}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteId === notice.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingId === notice.id}
                        onClick={() => void handleDelete(notice.id)}
                        className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        {t.smConfirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs text-slate-500 hover:underline cursor-pointer"
                      >
                        {t.smCancel}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(notice)}
                        title={t.ntcEditTitle}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(notice.id)}
                        title={t.smDelete}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingNotice ? t.ntcEditTitle : t.ntcAddBtn}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.ntcAudienceLabel}
                </label>
                <select
                  value={formState.targetRole}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      targetRole: e.target.value as NotificationInput['targetRole'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.ntcAudienceAll}</option>
                  <option value="teacher">{t.ntcAudienceTeacher}</option>
                  <option value="student">{t.ntcAudienceStudent}</option>
                  <option value="admin">{t.ntcAudienceAdmin}</option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.ntcTitleEn}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.notificationTitleMax}
                    value={formState.titleEn}
                    onChange={(e) => setFormState({...formState, titleEn: e.target.value})}
                    placeholder="Midterm Examination Schedule Announced"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.ntcTitleUr}
                  </label>
                  <input
                    type="text"
                    required
                    dir="rtl"
                    maxLength={FIELD_LIMITS.notificationTitleMax}
                    value={formState.titleUr}
                    onChange={(e) => setFormState({...formState, titleUr: e.target.value})}
                    placeholder="مڈٹرم امتحانات کے شیڈول کا اعلان"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.ntcBodyEn}
                  </label>
                  <textarea
                    rows={4}
                    required
                    maxLength={FIELD_LIMITS.notificationBodyMax}
                    value={formState.bodyEn}
                    onChange={(e) => setFormState({...formState, bodyEn: e.target.value})}
                    placeholder="Enter the official notice message in English..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.ntcBodyUr}
                  </label>
                  <textarea
                    rows={4}
                    required
                    dir="rtl"
                    maxLength={FIELD_LIMITS.notificationBodyMax}
                    value={formState.bodyUr}
                    onChange={(e) => setFormState({...formState, bodyUr: e.target.value})}
                    placeholder="اردو میں سرکاری اعلان تحریر کریں..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.ntcSaveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
