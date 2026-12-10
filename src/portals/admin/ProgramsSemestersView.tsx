import {
  BookOpen,
  Calendar,
  Database,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  batchDeletePrograms,
  batchDeleteSemesters,
  createProgram,
  createSemester,
  deleteProgram,
  deleteSemester,
  listAllProgramsAdmin,
  listAllSemestersAdmin,
  ProgramInput,
  SemesterInput,
  updateProgram,
  updateSemester,
} from '../../firebase/academicService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  FIELD_LIMITS,
  LanguageCode,
  SemesterStatus,
} from '../../types/cms';

interface ProgramsSemestersViewProps {
  t: TranslationPack;
  language: LanguageCode;
  onInitializeStructure: () => Promise<void>;
  onDataChanged: () => Promise<void>;
}

const EMPTY_PROGRAM_FORM: ProgramInput = {
  code: '',
  nameEn: '',
  nameUr: '',
  department: '',
  totalSemesters: 8,
  totalCreditHours: 132,
  isActive: true,
};

const EMPTY_SEMESTER_FORM: SemesterInput = {
  code: '',
  titleEn: '',
  titleUr: '',
  semesterNumber: 1,
  status: 'upcoming',
};

export const ProgramsSemestersView: React.FC<ProgramsSemestersViewProps> = ({
  t,
  language,
  onInitializeStructure,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'programs' | 'semesters'>('programs');
  const [programs, setPrograms] = useState<BSProgram[]>([]);
  const [semesters, setSemesters] = useState<AcademicSemester[]>([]);
  const [loading, setLoading] = useState(true);
  const [initBusy, setInitBusy] = useState(false);

  const [programSearch, setProgramSearch] = useState('');
  const [programStatusFilter, setProgramStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [semesterSearch, setSemesterSearch] = useState('');
  const [semesterStatusFilter, setSemesterStatusFilter] = useState<'all' | SemesterStatus>('all');

  // Program Modal
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<BSProgram | null>(null);
  const [programForm, setProgramForm] = useState<ProgramInput>(EMPTY_PROGRAM_FORM);
  const [savingProgram, setSavingProgram] = useState(false);
  const [programError, setProgramError] = useState<string | null>(null);
  const [confirmDeleteProgramId, setConfirmDeleteProgramId] = useState<string | null>(null);
  const [deletingProgramId, setDeletingProgramId] = useState<string | null>(null);
  const [selectedProgramIds, setSelectedProgramIds] = useState<Set<string>>(new Set());
  const [confirmBatchDeleteProgram, setConfirmBatchDeleteProgram] = useState(false);
  const [batchDeletingPrograms, setBatchDeletingPrograms] = useState(false);
  const [batchDeleteProgramError, setBatchDeleteProgramError] = useState<string | null>(null);

  // Semester Modal
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<AcademicSemester | null>(null);
  const [semesterForm, setSemesterForm] = useState<SemesterInput>(EMPTY_SEMESTER_FORM);
  const [savingSemester, setSavingSemester] = useState(false);
  const [semesterError, setSemesterError] = useState<string | null>(null);
  const [confirmDeleteSemesterId, setConfirmDeleteSemesterId] = useState<string | null>(null);
  const [deletingSemesterId, setDeletingSemesterId] = useState<string | null>(null);
  const [selectedSemesterIds, setSelectedSemesterIds] = useState<Set<string>>(new Set());
  const [confirmBatchDeleteSemester, setConfirmBatchDeleteSemester] = useState(false);
  const [batchDeletingSemesters, setBatchDeletingSemesters] = useState(false);
  const [batchDeleteSemesterError, setBatchDeleteSemesterError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [progList, semList] = await Promise.all([
        listAllProgramsAdmin(),
        listAllSemestersAdmin(),
      ]);
      setPrograms(progList);
      setSemesters(semList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setSelectedProgramIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(programs.map((p) => p.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [programs]);

  useEffect(() => {
    setSelectedSemesterIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(semesters.map((s) => s.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [semesters]);

  const summary = useMemo(() => {
    let activePrograms = 0;
    for (const p of programs) {
      if (p.isActive) activePrograms++;
    }
    let activeSemesters = 0;
    for (const s of semesters) {
      if (s.status === 'active') activeSemesters++;
    }
    return {
      totalPrograms: programs.length,
      activePrograms,
      totalSemesters: semesters.length,
      activeSemesters,
    };
  }, [programs, semesters]);

  const filteredPrograms = useMemo(() => {
    const q = programSearch.trim().toLowerCase();
    return programs.filter((p) => {
      if (programStatusFilter === 'active' && !p.isActive) return false;
      if (programStatusFilter === 'inactive' && p.isActive) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameUr.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
      );
    });
  }, [programs, programSearch, programStatusFilter]);

  const filteredSemesters = useMemo(() => {
    const q = semesterSearch.trim().toLowerCase();
    return semesters.filter((s) => {
      if (semesterStatusFilter !== 'all' && s.status !== semesterStatusFilter) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.titleEn.toLowerCase().includes(q) ||
        s.titleUr.toLowerCase().includes(q)
      );
    });
  }, [semesters, semesterSearch, semesterStatusFilter]);

  const allFilteredProgramsSelected =
    filteredPrograms.length > 0 &&
    filteredPrograms.every((p) => selectedProgramIds.has(p.id));
  const someFilteredProgramsSelected =
    filteredPrograms.some((p) => selectedProgramIds.has(p.id)) && !allFilteredProgramsSelected;

  const toggleSelectAllFilteredPrograms = () => {
    setConfirmBatchDeleteProgram(false);
    setBatchDeleteProgramError(null);
    setSelectedProgramIds((prev) => {
      const next = new Set(prev);
      if (allFilteredProgramsSelected) {
        for (const p of filteredPrograms) next.delete(p.id);
      } else {
        for (const p of filteredPrograms) next.add(p.id);
      }
      return next;
    });
  };

  const toggleProgramSelection = (programId: string) => {
    setConfirmBatchDeleteProgram(false);
    setBatchDeleteProgramError(null);
    setSelectedProgramIds((prev) => {
      const next = new Set(prev);
      if (next.has(programId)) next.delete(programId);
      else next.add(programId);
      return next;
    });
  };

  const allFilteredSemestersSelected =
    filteredSemesters.length > 0 &&
    filteredSemesters.every((s) => selectedSemesterIds.has(s.id));
  const someFilteredSemestersSelected =
    filteredSemesters.some((s) => selectedSemesterIds.has(s.id)) && !allFilteredSemestersSelected;

  const toggleSelectAllFilteredSemesters = () => {
    setConfirmBatchDeleteSemester(false);
    setBatchDeleteSemesterError(null);
    setSelectedSemesterIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSemestersSelected) {
        for (const s of filteredSemesters) next.delete(s.id);
      } else {
        for (const s of filteredSemesters) next.add(s.id);
      }
      return next;
    });
  };

  const toggleSemesterSelection = (semesterId: string) => {
    setConfirmBatchDeleteSemester(false);
    setBatchDeleteSemesterError(null);
    setSelectedSemesterIds((prev) => {
      const next = new Set(prev);
      if (next.has(semesterId)) next.delete(semesterId);
      else next.add(semesterId);
      return next;
    });
  };

  const semesterStatusLabel = (status: SemesterStatus) => {
    switch (status) {
      case 'upcoming':
        return t.pmStatusUpcoming;
      case 'active':
        return t.pmStatusActive;
      case 'completed':
        return t.pmStatusCompleted;
      case 'archived':
        return t.pmStatusArchived;
    }
  };

  const semesterStatusClass = (status: SemesterStatus) => {
    switch (status) {
      case 'upcoming':
        return 'text-teal-700';
      case 'active':
        return 'text-emerald-700';
      case 'completed':
        return 'text-slate-700';
      case 'archived':
        return 'text-slate-400';
    }
  };

  // Program handlers
  const openAddProgramModal = () => {
    setEditingProgram(null);
    setProgramError(null);
    setProgramForm(EMPTY_PROGRAM_FORM);
    setProgramModalOpen(true);
  };

  const openEditProgramModal = (prog: BSProgram) => {
    setEditingProgram(prog);
    setProgramError(null);
    setProgramForm({
      code: prog.code,
      nameEn: prog.nameEn,
      nameUr: prog.nameUr,
      department: prog.department,
      totalSemesters: prog.totalSemesters,
      totalCreditHours: prog.totalCreditHours,
      isActive: prog.isActive,
    });
    setProgramModalOpen(true);
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (programForm.nameEn.trim().length < 2 && programForm.nameUr.trim().length < 2) {
      setProgramError(
        language === 'ur'
          ? 'انگریزی یا اردو میں سے کم از کم ایک پروگرام ٹائٹل (کم از کم 2 حروف) درج کریں۔'
          : 'Please enter at least one program title (English or Urdu, minimum 2 characters).',
      );
      return;
    }
    setSavingProgram(true);
    setProgramError(null);
    try {
      if (editingProgram) {
        await updateProgram(editingProgram.id, programForm);
      } else {
        await createProgram(programForm);
      }
      setProgramModalOpen(false);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setProgramError(err instanceof Error ? err.message : 'Failed to save program.');
    } finally {
      setSavingProgram(false);
    }
  };

  const handleDeleteProgram = async (programId: string) => {
    setDeletingProgramId(programId);
    try {
      await deleteProgram(programId);
      setConfirmDeleteProgramId(null);
      await loadData();
      await onDataChanged();
    } finally {
      setDeletingProgramId(null);
    }
  };

  const handleBatchDeletePrograms = async () => {
    if (selectedProgramIds.size === 0) return;
    setBatchDeletingPrograms(true);
    setBatchDeleteProgramError(null);
    try {
      const deletedCount = await batchDeletePrograms(Array.from(selectedProgramIds));
      setSelectedProgramIds(new Set());
      setConfirmBatchDeleteProgram(false);
      setBannerSuccess(`${t.batchDeleteSuccess} (${deletedCount})`);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setBatchDeleteProgramError(
        err instanceof Error ? err.message : 'Failed to delete selected BS programs.',
      );
    } finally {
      setBatchDeletingPrograms(false);
    }
  };

  // Semester handlers
  const openAddSemesterModal = () => {
    setEditingSemester(null);
    setSemesterError(null);
    const nextNum = Math.min(12, semesters.length + 1);
    setSemesterForm({
      ...EMPTY_SEMESTER_FORM,
      semesterNumber: nextNum,
    });
    setSemesterModalOpen(true);
  };

  const openEditSemesterModal = (sem: AcademicSemester) => {
    setEditingSemester(sem);
    setSemesterError(null);
    setSemesterForm({
      code: sem.code,
      titleEn: sem.titleEn,
      titleUr: sem.titleUr,
      semesterNumber: sem.semesterNumber,
      status: sem.status,
    });
    setSemesterModalOpen(true);
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSemester(true);
    setSemesterError(null);
    try {
      if (editingSemester) {
        await updateSemester(editingSemester.id, semesterForm);
      } else {
        await createSemester(semesterForm);
      }
      setSemesterModalOpen(false);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setSemesterError(err instanceof Error ? err.message : 'Failed to save semester.');
    } finally {
      setSavingSemester(false);
    }
  };

  const handleDeleteSemester = async (semesterId: string) => {
    setDeletingSemesterId(semesterId);
    try {
      await deleteSemester(semesterId);
      setConfirmDeleteSemesterId(null);
      await loadData();
      await onDataChanged();
    } finally {
      setDeletingSemesterId(null);
    }
  };

  const handleBatchDeleteSemesters = async () => {
    if (selectedSemesterIds.size === 0) return;
    setBatchDeletingSemesters(true);
    setBatchDeleteSemesterError(null);
    try {
      const deletedCount = await batchDeleteSemesters(Array.from(selectedSemesterIds));
      setSelectedSemesterIds(new Set());
      setConfirmBatchDeleteSemester(false);
      setBannerSuccess(`${t.batchDeleteSuccess} (${deletedCount})`);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setBatchDeleteSemesterError(
        err instanceof Error ? err.message : 'Failed to delete selected semesters.',
      );
    } finally {
      setBatchDeletingSemesters(false);
    }
  };

  const handleQuickInit = async () => {
    setInitBusy(true);
    try {
      await onInitializeStructure();
      await loadData();
    } finally {
      setInitBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Single Primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.pmTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.pmSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={activeTab === 'programs' ? openAddProgramModal : openAddSemesterModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{activeTab === 'programs' ? t.pmAddProgram : t.pmAddSemester}</span>
        </button>
      </div>

      {bannerSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-emerald-900">
          <span>{bannerSuccess}</span>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {label: t.pmTotalProgramsKpi, value: summary.totalPrograms},
          {label: t.pmActiveProgramsKpi, value: summary.activePrograms},
          {label: t.pmTotalSemestersKpi, value: summary.totalSemesters},
          {label: t.pmActiveSemestersKpi, value: summary.activeSemesters},
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Starter Initialize Banner (only when both are empty) */}
      {!loading && programs.length === 0 && semesters.length === 0 && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-sm text-teal-950">{t.emptyPrograms}</p>
          <button
            type="button"
            onClick={() => void handleQuickInit()}
            disabled={initBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{initBusy ? t.initializing : t.initCollegeBtn}</span>
          </button>
        </div>
      )}

      {/* Segmented Switcher + Search/Filter */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('programs')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'programs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.pmTabPrograms} ({programs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('semesters')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'semesters'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.pmTabSemesters} ({semesters.length})
          </button>
        </div>

        <div className="flex-1 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-8 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            {activeTab === 'programs' ? (
              <input
                type="text"
                value={programSearch}
                onChange={(e) => setProgramSearch(e.target.value)}
                placeholder={t.pmSearchPrograms}
                className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            ) : (
              <input
                type="text"
                value={semesterSearch}
                onChange={(e) => setSemesterSearch(e.target.value)}
                placeholder={t.pmSearchSemesters}
                className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            )}
          </div>

          <div className="sm:col-span-4">
            {activeTab === 'programs' ? (
              <select
                value={programStatusFilter}
                onChange={(e) =>
                  setProgramStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t.smAllStatuses}</option>
                <option value="active">{t.pmProgramActive}</option>
                <option value="inactive">{t.pmProgramInactive}</option>
              </select>
            ) : (
              <select
                value={semesterStatusFilter}
                onChange={(e) => setSemesterStatusFilter(e.target.value as 'all' | SemesterStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t.smAllStatuses}</option>
                <option value="upcoming">{t.pmStatusUpcoming}</option>
                <option value="active">{t.pmStatusActive}</option>
                <option value="completed">{t.pmStatusCompleted}</option>
                <option value="archived">{t.pmStatusArchived}</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Selection Action Bar (Programs / Semesters) */}
      {activeTab === 'programs' && selectedProgramIds.size > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-red-900 tabular-nums">
              {selectedProgramIds.size} {t.batchSelectedCount}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedProgramIds(new Set());
                setConfirmBatchDeleteProgram(false);
                setBatchDeleteProgramError(null);
              }}
              className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
            >
              {t.batchClearSelection}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {batchDeleteProgramError && (
              <span className="text-xs text-red-700 font-medium">{batchDeleteProgramError}</span>
            )}
            {confirmBatchDeleteProgram ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-red-900">
                  {t.batchDeleteConfirmPrompt}
                </span>
                <button
                  type="button"
                  disabled={batchDeletingPrograms}
                  onClick={() => void handleBatchDeletePrograms()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{batchDeletingPrograms ? t.smBatchDeleting : t.smConfirmDelete}</span>
                </button>
                <button
                  type="button"
                  disabled={batchDeletingPrograms}
                  onClick={() => setConfirmBatchDeleteProgram(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBatchDeleteProgram(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t.smBatchDeleteSelected} ({selectedProgramIds.size})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === 'semesters' && selectedSemesterIds.size > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-red-900 tabular-nums">
              {selectedSemesterIds.size} {t.batchSelectedCount}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedSemesterIds(new Set());
                setConfirmBatchDeleteSemester(false);
                setBatchDeleteSemesterError(null);
              }}
              className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
            >
              {t.batchClearSelection}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {batchDeleteSemesterError && (
              <span className="text-xs text-red-700 font-medium">{batchDeleteSemesterError}</span>
            )}
            {confirmBatchDeleteSemester ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-red-900">
                  {t.batchDeleteConfirmPrompt}
                </span>
                <button
                  type="button"
                  disabled={batchDeletingSemesters}
                  onClick={() => void handleBatchDeleteSemesters()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{batchDeletingSemesters ? t.smBatchDeleting : t.smConfirmDelete}</span>
                </button>
                <button
                  type="button"
                  disabled={batchDeletingSemesters}
                  onClick={() => setConfirmBatchDeleteSemester(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBatchDeleteSemester(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t.smBatchDeleteSelected} ({selectedSemesterIds.size})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Data Container */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : activeTab === 'programs' ? (
          filteredPrograms.length === 0 ? (
            <div className="p-10 text-center max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                {t.pmEmptyProgramsTitle}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
                {t.pmEmptyProgramsDesc}
              </p>
              <button
                type="button"
                onClick={openAddProgramModal}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.pmAddProgram}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="w-10 px-4 py-3 text-start">
                        <input
                          type="checkbox"
                          aria-label={t.batchSelectAll}
                          checked={allFilteredProgramsSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredProgramsSelected;
                          }}
                          onChange={toggleSelectAllFilteredPrograms}
                          className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                        />
                      </th>
                      <th className="px-4 py-3 text-start font-medium">{t.pmProgramCode}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.pmTabPrograms}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.pmDepartment}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.pmTotalSemesters}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.pmTotalCredits}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPrograms.map((prog) => {
                      const isSelected = selectedProgramIds.has(prog.id);
                      return (
                      <tr
                        key={prog.id}
                        className={isSelected ? 'bg-teal-50/50 hover:bg-teal-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={`${prog.code} ${language === 'ur' ? prog.nameUr : prog.nameEn}`}
                            checked={isSelected}
                            onChange={() => toggleProgramSelection(prog.id)}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {prog.code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {language === 'ur' ? prog.nameUr : prog.nameEn}
                          </div>
                          {prog.nameEn !== prog.nameUr && (
                            <div className="text-xs text-slate-500">
                              {language === 'ur' ? prog.nameEn : prog.nameUr}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {prog.department}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-800">
                          {prog.totalSemesters}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                          {prog.totalCreditHours}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              prog.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {prog.isActive ? t.pmProgramActive : t.pmProgramInactive}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {confirmDeleteProgramId === prog.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingProgramId === prog.id}
                                onClick={() => void handleDeleteProgram(prog.id)}
                                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                {t.smConfirmDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProgramId(null)}
                                className="text-xs text-slate-500 hover:underline cursor-pointer"
                              >
                                {t.smCancel}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditProgramModal(prog)}
                                title={t.pmEditProgram}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProgramId(prog.id)}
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

              {/* Mobile Program Cards */}
              <div className="md:hidden divide-y divide-slate-200">
                <div className="px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                  <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allFilteredProgramsSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someFilteredProgramsSelected;
                      }}
                      onChange={toggleSelectAllFilteredPrograms}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                    />
                    <span>
                      {t.batchSelectAll} ({filteredPrograms.length})
                    </span>
                  </label>
                </div>
                {filteredPrograms.map((prog) => {
                  const isSelected = selectedProgramIds.has(prog.id);
                  return (
                  <div
                    key={prog.id}
                    className={`p-4 space-y-2.5 ${isSelected ? 'bg-teal-50/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          aria-label={`${prog.code} ${language === 'ur' ? prog.nameUr : prog.nameEn}`}
                          checked={isSelected}
                          onChange={() => toggleProgramSelection(prog.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer shrink-0"
                        />
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">{prog.code}</p>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {language === 'ur' ? prog.nameUr : prog.nameEn}
                          </h3>
                          <p className="text-xs text-slate-500">{prog.department}</p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          prog.isActive ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {prog.isActive ? t.pmProgramActive : t.pmProgramInactive}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span>
                        {t.pmTotalSemesters}: {prog.totalSemesters}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.pmTotalCredits}: {prog.totalCreditHours}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditProgramModal(prog)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.pmEditProgram}
                      </button>
                      {confirmDeleteProgramId === prog.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteProgram(prog.id)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smConfirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProgramId(prog.id)}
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
          )
        ) : filteredSemesters.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Calendar className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {t.pmEmptySemestersTitle}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
              {t.pmEmptySemestersDesc}
            </p>
            <button
              type="button"
              onClick={openAddSemesterModal}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.pmAddSemester}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="w-10 px-4 py-3 text-start">
                      <input
                        type="checkbox"
                        aria-label={t.batchSelectAll}
                        checked={allFilteredSemestersSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someFilteredSemestersSelected;
                        }}
                        onChange={toggleSelectAllFilteredSemesters}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3 text-start font-medium">{t.pmSemesterCode}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.pmTabSemesters}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.pmSemesterNumber}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.pmSemesterStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSemesters.map((sem) => {
                    const isSelected = selectedSemesterIds.has(sem.id);
                    return (
                    <tr
                      key={sem.id}
                      className={isSelected ? 'bg-teal-50/50 hover:bg-teal-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`${sem.code} ${language === 'ur' ? sem.titleUr : sem.titleEn}`}
                          checked={isSelected}
                          onChange={() => toggleSemesterSelection(sem.id)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                        {sem.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {language === 'ur' ? sem.titleUr : sem.titleEn}
                        </div>
                        {sem.titleEn !== sem.titleUr && (
                          <div className="text-xs text-slate-500">
                            {language === 'ur' ? sem.titleEn : sem.titleUr}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                        {sem.semesterNumber}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold ${semesterStatusClass(sem.status)}`}>
                          {semesterStatusLabel(sem.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        {confirmDeleteSemesterId === sem.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingSemesterId === sem.id}
                              onClick={() => void handleDeleteSemester(sem.id)}
                              className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                            >
                              {t.smConfirmDelete}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSemesterId(null)}
                              className="text-xs text-slate-500 hover:underline cursor-pointer"
                            >
                              {t.smCancel}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSemesterModal(sem)}
                              title={t.pmEditSemester}
                              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSemesterId(sem.id)}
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

            {/* Mobile Semester Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              <div className="px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSemestersSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someFilteredSemestersSelected;
                    }}
                    onChange={toggleSelectAllFilteredSemesters}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                  />
                  <span>
                    {t.batchSelectAll} ({filteredSemesters.length})
                  </span>
                </label>
              </div>
              {filteredSemesters.map((sem) => {
                const isSelected = selectedSemesterIds.has(sem.id);
                return (
                <div
                  key={sem.id}
                  className={`p-4 space-y-2.5 ${isSelected ? 'bg-teal-50/50' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`${sem.code} ${language === 'ur' ? sem.titleUr : sem.titleEn}`}
                        checked={isSelected}
                        onChange={() => toggleSemesterSelection(sem.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer shrink-0"
                      />
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">{sem.code}</p>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {language === 'ur' ? sem.titleUr : sem.titleEn}
                        </h3>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {t.pmSemesterNumber}: {sem.semesterNumber}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold ${semesterStatusClass(sem.status)}`}>
                      {semesterStatusLabel(sem.status)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditSemesterModal(sem)}
                      className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                    >
                      {t.pmEditSemester}
                    </button>
                    {confirmDeleteSemesterId === sem.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSemester(sem.id)}
                        className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        {t.smConfirmDelete}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSemesterId(sem.id)}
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

      {/* Program Add/Edit Modal */}
      {programModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingProgram ? t.pmEditProgram : t.pmAddProgram}
              </h2>
              <button
                type="button"
                onClick={() => setProgramModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProgram} className="mt-5 space-y-4">
              {programError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {programError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmProgramCode}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.programCodeMax}
                    value={programForm.code}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''),
                      })
                    }
                    placeholder="BS-CS"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">{t.pmCodeFormatHint}</p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmDepartment}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.departmentMax}
                    value={programForm.department}
                    onChange={(e) => setProgramForm({...programForm, department: e.target.value})}
                    placeholder="Computer Science"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmProgramNameEn}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.programNameMax}
                    value={programForm.nameEn}
                    onChange={(e) => setProgramForm({...programForm, nameEn: e.target.value})}
                    placeholder="BS Computer Science"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmProgramNameUr}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={FIELD_LIMITS.programNameMax}
                    value={programForm.nameUr}
                    onChange={(e) => setProgramForm({...programForm, nameUr: e.target.value})}
                    placeholder="بی ایس کمپیوٹر سائنس"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <p className="sm:col-span-2 text-xs text-slate-500 -mt-1">
                  {language === 'ur'
                    ? 'انگریزی یا اردو میں سے کوئی ایک عنوان درج کرنا کافی ہے، دوسرا خالی چھوڑا جا سکتا ہے۔'
                    : 'Either English or Urdu title is sufficient; the other field may be left blank.'}
                </p>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmTotalSemesters}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={programForm.totalSemesters}
                    onChange={(e) =>
                      setProgramForm({...programForm, totalSemesters: Number(e.target.value)})
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmTotalCredits}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={220}
                    required
                    value={programForm.totalCreditHours}
                    onChange={(e) =>
                      setProgramForm({...programForm, totalCreditHours: Number(e.target.value)})
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={programForm.isActive}
                  onChange={(e) => setProgramForm({...programForm, isActive: e.target.checked})}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>{t.pmProgramActive}</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setProgramModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={savingProgram}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.pmSaveProgram}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Semester Add/Edit Modal */}
      {semesterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingSemester ? t.pmEditSemester : t.pmAddSemester}
              </h2>
              <button
                type="button"
                onClick={() => setSemesterModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSemester} className="mt-5 space-y-4">
              {semesterError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {semesterError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmSemesterCode}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.semesterCodeMax}
                    value={semesterForm.code}
                    onChange={(e) => setSemesterForm({...semesterForm, code: e.target.value})}
                    placeholder="FALL-2026-S1"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.pmSemesterNumber}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      required
                      value={semesterForm.semesterNumber}
                      onChange={(e) =>
                        setSemesterForm({
                          ...semesterForm,
                          semesterNumber: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.pmSemesterStatus}
                    </label>
                    <select
                      value={semesterForm.status}
                      onChange={(e) =>
                        setSemesterForm({
                          ...semesterForm,
                          status: e.target.value as SemesterStatus,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="upcoming">{t.pmStatusUpcoming}</option>
                      <option value="active">{t.pmStatusActive}</option>
                      <option value="completed">{t.pmStatusCompleted}</option>
                      <option value="archived">{t.pmStatusArchived}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmSemesterTitleEn}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.titleMax}
                    value={semesterForm.titleEn}
                    onChange={(e) => setSemesterForm({...semesterForm, titleEn: e.target.value})}
                    placeholder="Fall 2026 — Semester I"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.pmSemesterTitleUr}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={FIELD_LIMITS.titleMax}
                    value={semesterForm.titleUr}
                    onChange={(e) => setSemesterForm({...semesterForm, titleUr: e.target.value})}
                    placeholder="خزاں 2026 — سمسٹر اول"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {language === 'ur'
                  ? 'انگریزی یا اردو میں سے کوئی ایک عنوان درج کرنا کافی ہے، دوسرا خالی چھوڑا جا سکتا ہے۔'
                  : 'Either English or Urdu title is sufficient; the other field may be left blank.'}
              </p>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSemesterModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={savingSemester}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.pmSaveSemester}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
