import {
  CheckCircle2,
  Database,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AdmissionInput,
  createAdmission,
  deleteAdmission,
  enrollAdmissionAsStudent,
  listAdmissions,
  updateAdmission,
  updateAdmissionStatus,
} from '../../firebase/admissionService';
import {TranslationPack} from '../../i18n/translations';
import {
  AdmissionRecord,
  AdmissionStatus,
  BSProgram,
  FIELD_LIMITS,
  LanguageCode,
  UserProfile,
} from '../../types/cms';

interface AdmissionsManagementViewProps {
  t: TranslationPack;
  language: LanguageCode;
  adminUid: string;
  programs: BSProgram[];
  usersList: UserProfile[];
  defaultBatch: string;
  onInitializePrograms: () => Promise<void>;
  onDataChanged: () => Promise<void>;
}

const EMPTY_FORM: AdmissionInput = {
  applicantName: '',
  email: '',
  phone: '',
  programId: '',
  meritScore: 75.0,
  status: 'submitted',
};

export const AdmissionsManagementView: React.FC<AdmissionsManagementViewProps> = ({
  t,
  language,
  adminUid,
  programs,
  usersList,
  defaultBatch,
  onInitializePrograms,
  onDataChanged,
}) => {
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [programFilter, setProgramFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AdmissionStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAdmission, setEditingAdmission] = useState<AdmissionRecord | null>(null);
  const [formState, setFormState] = useState<AdmissionInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Enroll Modal state
  const [enrollTarget, setEnrollTarget] = useState<AdmissionRecord | null>(null);
  const [enrollRoll, setEnrollRoll] = useState('');
  const [enrollFatherName, setEnrollFatherName] = useState('');
  const [enrollBatch, setEnrollBatch] = useState(defaultBatch || 'Fall 2026');
  const [enrollInvite, setEnrollInvite] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [initProgramsBusy, setInitProgramsBusy] = useState(false);

  const loadAdmissions = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listAdmissions();
      setAdmissions(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmissions();
  }, [loadAdmissions]);

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) {
      map.set(p.id, p);
    }
    return map;
  }, [programs]);

  const userByEmailMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of usersList) {
      map.set(u.email.toLowerCase(), u);
    }
    return map;
  }, [usersList]);

  const filteredAdmissions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return admissions.filter((adm) => {
      if (programFilter !== 'all' && adm.programId !== programFilter) return false;
      if (statusFilter !== 'all' && adm.status !== statusFilter) return false;
      if (!q) return true;
      return (
        adm.applicantName.toLowerCase().includes(q) ||
        adm.email.toLowerCase().includes(q) ||
        (adm.phone || '').toLowerCase().includes(q)
      );
    });
  }, [admissions, searchTerm, programFilter, statusFilter]);

  const summary = useMemo(() => {
    let pendingReview = 0;
    let approved = 0;
    let enrolled = 0;
    for (const adm of admissions) {
      if (adm.status === 'submitted' || adm.status === 'under_review') pendingReview++;
      else if (adm.status === 'approved') approved++;
      else if (adm.status === 'enrolled') enrolled++;
    }
    return {
      total: admissions.length,
      pendingReview,
      approved,
      enrolled,
    };
  }, [admissions]);

  const statusLabel = (status: AdmissionStatus) => {
    switch (status) {
      case 'submitted':
        return t.admStatusSubmitted;
      case 'under_review':
        return t.admStatusUnderReview;
      case 'approved':
        return t.admStatusApproved;
      case 'rejected':
        return t.admStatusRejected;
      case 'enrolled':
        return t.admStatusEnrolled;
    }
  };

  const statusTextClass = (status: AdmissionStatus) => {
    switch (status) {
      case 'submitted':
        return 'text-slate-700';
      case 'under_review':
        return 'text-amber-700';
      case 'approved':
        return 'text-teal-700';
      case 'rejected':
        return 'text-red-700';
      case 'enrolled':
        return 'text-emerald-700';
    }
  };

  const openAddModal = () => {
    setEditingAdmission(null);
    setFormError(null);
    setFormState({
      ...EMPTY_FORM,
      programId: programs[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (adm: AdmissionRecord) => {
    setEditingAdmission(adm);
    setFormError(null);
    setFormState({
      applicantName: adm.applicantName,
      email: adm.email,
      phone: adm.phone || '',
      programId: adm.programId,
      meritScore: adm.meritScore,
      status: adm.status,
    });
    setModalOpen(true);
  };

  const openEnrollModal = (adm: AdmissionRecord) => {
    const progCode = (programMap.get(adm.programId)?.code || 'BS').replace(/-/g, '');
    setEnrollTarget(adm);
    setEnrollRoll(`${progCode}-26-`);
    setEnrollFatherName('');
    setEnrollBatch(defaultBatch || 'Fall 2026');
    setEnrollInvite(true);
    setEnrollError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingAdmission) {
        await updateAdmission(editingAdmission.id, formState);
      } else {
        await createAdmission(formState);
      }
      setModalOpen(false);
      await loadAdmissions();
      await onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save admission application.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (admId: string, nextStatus: AdmissionStatus) => {
    await updateAdmissionStatus(admId, nextStatus);
    await loadAdmissions();
    await onDataChanged();
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollTarget) return;
    setEnrolling(true);
    setEnrollError(null);
    try {
      const matchedUser = userByEmailMap.get(enrollTarget.email.toLowerCase());
      await enrollAdmissionAsStudent(adminUid, enrollTarget, {
        rollNumber: enrollRoll,
        fatherName: enrollFatherName,
        batch: enrollBatch,
        userUid: matchedUser?.uid || '',
        inviteToPortal: enrollInvite,
      });
      setEnrollTarget(null);
      await loadAdmissions();
      await onDataChanged();
    } catch (err) {
      setEnrollError(err instanceof Error ? err.message : 'Failed to enroll applicant.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleDelete = async (admissionId: string) => {
    setDeletingId(admissionId);
    try {
      await deleteAdmission(admissionId);
      setConfirmDeleteId(null);
      await loadAdmissions();
      await onDataChanged();
    } finally {
      setDeletingId(null);
    }
  };

  const handleQuickInitPrograms = async () => {
    setInitProgramsBusy(true);
    try {
      await onInitializePrograms();
    } finally {
      setInitProgramsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.admTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.admSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={programs.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.admAddApplication}</span>
        </button>
      </div>

      {/* Program Requirement Notice if empty */}
      {programs.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-sm text-amber-900">{t.admNeedProgramNotice}</p>
          <button
            type="button"
            onClick={() => void handleQuickInitPrograms()}
            disabled={initProgramsBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{initProgramsBusy ? t.initializing : t.initCollegeBtn}</span>
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {label: t.admTotalApplications, value: summary.total},
          {label: t.admUnderReviewCount, value: summary.pendingReview},
          {label: t.admApprovedCount, value: summary.approved},
          {label: t.admEnrolledCount, value: summary.enrolled},
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-6 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.admSearchPlaceholder}
            className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.smAllPrograms}</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AdmissionStatus)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.smAllStatuses}</option>
            <option value="submitted">{t.admStatusSubmitted}</option>
            <option value="under_review">{t.admStatusUnderReview}</option>
            <option value="approved">{t.admStatusApproved}</option>
            <option value="rejected">{t.admStatusRejected}</option>
            <option value="enrolled">{t.admStatusEnrolled}</option>
          </select>
        </div>
      </div>

      {/* Directory Table / Empty / Loading */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredAdmissions.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <UserPlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.admEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.admEmptyDesc}</p>
            {programs.length > 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.admAddApplication}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.admApplicantName}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.admProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.admMeritScore}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.admStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAdmissions.map((adm) => {
                    const prog = programMap.get(adm.programId);
                    return (
                      <tr key={adm.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{adm.applicantName}</div>
                          <div className="text-xs text-slate-500">
                            {adm.email}
                            {adm.phone ? ` · ${adm.phone}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <span className="font-mono font-semibold text-teal-800">
                            {prog?.code || adm.programId}
                          </span>
                          {prog && (
                            <span className="ms-2 text-slate-500">
                              {language === 'ur' ? prog.nameUr : prog.nameEn}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                          {adm.meritScore.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3">
                          {adm.status === 'enrolled' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.admStatusEnrolled}</span>
                            </span>
                          ) : (
                            <select
                              value={adm.status}
                              onChange={(e) =>
                                void handleStatusChange(adm.id, e.target.value as AdmissionStatus)
                              }
                              className={`rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold focus:border-teal-700 focus:outline-none ${statusTextClass(
                                adm.status,
                              )}`}
                            >
                              <option value="submitted">{t.admStatusSubmitted}</option>
                              <option value="under_review">{t.admStatusUnderReview}</option>
                              <option value="approved">{t.admStatusApproved}</option>
                              <option value="rejected">{t.admStatusRejected}</option>
                            </select>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {confirmDeleteId === adm.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === adm.id}
                                onClick={() => void handleDelete(adm.id)}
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
                            <div className="inline-flex items-center gap-2">
                              {adm.status === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => openEnrollModal(adm)}
                                  className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                                >
                                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t.admEnrollBtn}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(adm)}
                                title={t.admEditApplication}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(adm.id)}
                                title={t.smDelete}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredAdmissions.map((adm) => {
                const prog = programMap.get(adm.programId);
                return (
                  <div key={adm.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {adm.applicantName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {adm.email}
                          {adm.phone ? ` · ${adm.phone}` : ''}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold ${statusTextClass(adm.status)}`}>
                        {statusLabel(adm.status)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span className="font-mono font-semibold text-teal-800">
                        {prog?.code || adm.programId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.admMeritScore}: {adm.meritScore.toFixed(2)}%
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      {adm.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => openEnrollModal(adm)}
                          className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                        >
                          {t.admEnrollBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(adm)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.admEditApplication}
                      </button>
                      {confirmDeleteId === adm.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(adm.id)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smConfirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(adm.id)}
                          className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smDelete}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Application Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingAdmission ? t.admEditApplication : t.admAddApplication}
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admApplicantName}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.displayNameMax}
                    value={formState.applicantName}
                    onChange={(e) => setFormState({...formState, applicantName: e.target.value})}
                    placeholder="Hamza Khan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admEmail}
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={FIELD_LIMITS.emailMax}
                    value={formState.email}
                    onChange={(e) => setFormState({...formState, email: e.target.value})}
                    placeholder="applicant@gmail.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admPhone}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={formState.phone || ''}
                    onChange={(e) => setFormState({...formState, phone: e.target.value})}
                    placeholder="0300-1234567"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admProgram}
                  </label>
                  <select
                    required
                    value={formState.programId}
                    onChange={(e) => setFormState({...formState, programId: e.target.value})}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admStatus}
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({...formState, status: e.target.value as AdmissionStatus})
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="submitted">{t.admStatusSubmitted}</option>
                    <option value="under_review">{t.admStatusUnderReview}</option>
                    <option value="approved">{t.admStatusApproved}</option>
                    <option value="rejected">{t.admStatusRejected}</option>
                    <option value="enrolled">{t.admStatusEnrolled}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.admMeritScore}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={formState.meritScore}
                    onChange={(e) =>
                      setFormState({...formState, meritScore: Number(e.target.value)})
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">{t.admMeritHint}</p>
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
                  {t.admSaveApplication}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enroll Approved Applicant into BS Student Modal */}
      {enrollTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-medium text-teal-700">{t.admEnrollTitle}</p>
                <h2 className="text-lg font-semibold text-slate-900">{enrollTarget.applicantName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEnrollTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmEnroll} className="mt-5 space-y-4">
              {enrollError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {enrollError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.smRollNumber}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.rollNumberMax}
                    value={enrollRoll}
                    onChange={(e) => setEnrollRoll(e.target.value)}
                    placeholder="BSCS-26-001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.smBatch}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.batchMax}
                    value={enrollBatch}
                    onChange={(e) => setEnrollBatch(e.target.value)}
                    placeholder="Fall 2026"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.smFatherName}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.fatherNameMax}
                    value={enrollFatherName}
                    onChange={(e) => setEnrollFatherName(e.target.value)}
                    placeholder="Muhammad Salim"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enrollInvite}
                  onChange={(e) => setEnrollInvite(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>{t.smInviteCheckbox}</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEnrollTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={enrolling}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.admEnrollSubmit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
