import {
  CheckCircle2,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  batchCreateStudents,
  createStudent,
  deleteStudent,
  linkStudentUserAccount,
  listStudents,
  StudentInput,
  updateStudent,
} from '../../firebase/studentService';
import {TranslationPack} from '../../i18n/translations';
import {
  BSProgram,
  FIELD_LIMITS,
  LanguageCode,
  RoleInvite,
  StudentRecord,
  StudentStatus,
  UserProfile,
} from '../../types/cms';
import {
  downloadExcelTemplate,
  downloadWordTemplate,
  mapRowsWithAliases,
  parseDelimitedTextToGrid,
  parseUploadedBatchFile,
} from '../../utils/batchImportParser';

interface StudentManagementViewProps {
  t: TranslationPack;
  language: LanguageCode;
  adminUid: string;
  programs: BSProgram[];
  usersList: UserProfile[];
  invitesList: RoleInvite[];
  defaultBatch: string;
  onInitializePrograms: () => Promise<void>;
  onDataChanged: () => Promise<void>;
}

const EMPTY_FORM: StudentInput = {
  rollNumber: '',
  fullName: '',
  fatherName: '',
  email: '',
  phone: '',
  programId: '',
  currentSemester: 1,
  batch: 'Fall 2026',
  cgpa: 0.0,
  status: 'active',
};

const STUDENT_FIELDS = [
  'rollNumber',
  'fullName',
  'fatherName',
  'email',
  'phone',
  'program',
  'currentSemester',
  'batch',
  'cgpa',
  'status',
] as const;

type StudentImportField = (typeof STUDENT_FIELDS)[number];

const STUDENT_HEADER_ALIASES: Record<StudentImportField, readonly string[]> = {
  rollNumber: ['rollnumber', 'rollno', 'roll', 'regno', 'registrationno', 'رولنمبر'],
  fullName: ['fullname', 'studentname', 'name', 'student', 'طالبعلمکانام', 'نام'],
  fatherName: ['fathername', 'fathersname', 'father', 'guardian', 'ولدیت', 'والدکانام'],
  email: ['email', 'emailaddress', 'gmail', 'ایمیل'],
  phone: ['phone', 'phonenumber', 'mobile', 'contact', 'cell', 'فون', 'فوننمبر'],
  program: ['program', 'bsprogram', 'programcode', 'programid', 'degree', 'پروگرام'],
  currentSemester: ['currentsemester', 'semester', 'sem', 'سمسٹر'],
  batch: ['batch', 'session', 'batchsession', 'cohort', 'بیچ', 'سیشن'],
  cgpa: ['cgpa', 'gpa', 'سیجیپیاے'],
  status: ['status', 'standing', 'حیثیت', 'تعلیمیحیثیت'],
};

interface ParsedStudentRow {
  tempId: string;
  rollNumber: string;
  fullName: string;
  fatherName: string;
  email: string;
  phone: string;
  programRaw: string;
  currentSemesterRaw: string;
  batch: string;
  cgpaRaw: string;
  statusRaw: string;
}

function normalizeStudentStatus(raw: string, fallback: StudentStatus): StudentStatus {
  const s = raw.trim().toLowerCase();
  if (!s) return fallback;
  if (s === 'active' || s === 'فعال') return 'active';
  if (s === 'probation' || s === 'پروبیشن') return 'probation';
  if (s === 'graduated' || s === 'فارغالتحصیل') return 'graduated';
  if (s === 'withdrawn' || s === 'خارجشدہ') return 'withdrawn';
  if (s === 'inactive' || s === 'غیرفعال') return 'inactive';
  return fallback;
}

export const StudentManagementView: React.FC<StudentManagementViewProps> = ({
  t,
  language,
  adminUid,
  programs,
  usersList,
  invitesList,
  defaultBatch,
  onInitializePrograms,
  onDataChanged,
}) => {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'batch'>('manual');
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [viewingStudent, setViewingStudent] = useState<StudentRecord | null>(null);
  const [formState, setFormState] = useState<StudentInput>(EMPTY_FORM);
  const [inviteToPortal, setInviteToPortal] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [initProgramsBusy, setInitProgramsBusy] = useState(false);

  // Batch import state
  const [batchPasteText, setBatchPasteText] = useState('');
  const [batchRows, setBatchRows] = useState<ParsedStudentRow[]>([]);
  const [batchDefaultProgramId, setBatchDefaultProgramId] = useState('');
  const [batchDefaultSemester, setBatchDefaultSemester] = useState<number>(1);
  const [batchDefaultSession, setBatchDefaultSession] = useState(defaultBatch || 'Fall 2026');
  const [batchDefaultStatus, setBatchDefaultStatus] = useState<StudentStatus>('active');
  const [batchInviteToPortal, setBatchInviteToPortal] = useState(true);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchFileBusy, setBatchFileBusy] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listStudents();
      setStudents(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) {
      map.set(p.id, p);
    }
    return map;
  }, [programs]);

  const resolveProgramId = useCallback(
    (raw: string, fallbackProgramId: string): string => {
      const q = raw.trim().toLowerCase();
      if (!q) return fallbackProgramId;
      for (const p of programs) {
        if (
          p.id.toLowerCase() === q ||
          p.code.toLowerCase() === q ||
          p.nameEn.toLowerCase() === q ||
          p.nameUr.toLowerCase() === q
        ) {
          return p.id;
        }
      }
      return fallbackProgramId;
    },
    [programs],
  );

  const userByEmailMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of usersList) {
      map.set(u.email.toLowerCase(), u);
    }
    return map;
  }, [usersList]);

  const inviteByEmailMap = useMemo(() => {
    const map = new Map<string, RoleInvite>();
    for (const inv of invitesList) {
      map.set(inv.email.toLowerCase(), inv);
    }
    return map;
  }, [invitesList]);

  const existingRollSet = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      set.add(s.rollNumber.trim().toLowerCase());
    }
    return set;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (programFilter !== 'all' && s.programId !== programFilter) return false;
      if (semesterFilter !== 'all' && String(s.currentSemester) !== semesterFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.rollNumber.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q)
      );
    });
  }, [students, searchTerm, programFilter, semesterFilter, statusFilter]);

  const summary = useMemo(() => {
    let active = 0;
    let probation = 0;
    let graduated = 0;
    for (const s of students) {
      if (s.status === 'active') active++;
      else if (s.status === 'probation') probation++;
      else if (s.status === 'graduated') graduated++;
    }
    return {total: students.length, active, probation, graduated};
  }, [students]);

  const statusLabel = (status: StudentStatus) => {
    switch (status) {
      case 'active':
        return t.smStatusActive;
      case 'probation':
        return t.smStatusProbation;
      case 'graduated':
        return t.smStatusGraduated;
      case 'withdrawn':
        return t.smStatusWithdrawn;
      case 'inactive':
        return t.smStatusInactive;
    }
  };

  const statusTextClass = (status: StudentStatus) => {
    switch (status) {
      case 'active':
        return 'text-emerald-700';
      case 'probation':
        return 'text-amber-700';
      case 'graduated':
        return 'text-teal-700';
      case 'withdrawn':
      case 'inactive':
        return 'text-red-700';
    }
  };

  const openAddModal = (mode: 'manual' | 'batch' = 'manual') => {
    setEditingStudent(null);
    setAddMode(mode);
    setFormError(null);
    setBatchError(null);
    setInviteToPortal(true);
    setBatchInviteToPortal(true);
    setFormState({
      ...EMPTY_FORM,
      programId: programs[0]?.id || '',
      batch: defaultBatch || 'Fall 2026',
    });
    setBatchDefaultProgramId(programs[0]?.id || '');
    setBatchDefaultSemester(1);
    setBatchDefaultSession(defaultBatch || 'Fall 2026');
    setBatchDefaultStatus('active');
    setBatchRows([]);
    setBatchPasteText('');
    setModalOpen(true);
  };

  const openEditModal = (student: StudentRecord) => {
    setEditingStudent(student);
    setAddMode('manual');
    setFormError(null);
    setInviteToPortal(false);
    setFormState({
      rollNumber: student.rollNumber,
      fullName: student.fullName,
      fatherName: student.fatherName,
      email: student.email,
      phone: student.phone || '',
      programId: student.programId,
      currentSemester: student.currentSemester,
      batch: student.batch,
      cgpa: student.cgpa,
      status: student.status,
      userUid: student.userUid || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const cleanEmail = (formState.email || '').trim().toLowerCase();
      const previousEmail = (editingStudent?.email || '').trim().toLowerCase();
      const emailChanged = Boolean(editingStudent && cleanEmail !== previousEmail);
      const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
      const payload: StudentInput = {
        ...formState,
        userUid: emailChanged ? matchedUser?.uid || '' : formState.userUid || matchedUser?.uid || '',
      };
      if (editingStudent) {
        await updateStudent(editingStudent.id, payload, adminUid, {
          inviteToPortal: payload.status !== 'inactive' && payload.status !== 'withdrawn' && inviteToPortal,
        });
      } else {
        await createStudent(adminUid, payload, {inviteToPortal});
      }
      setModalOpen(false);
      await loadStudents();
      await onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save student record.');
    } finally {
      setSaving(false);
    }
  };

  const ingestGridIntoBatch = (grid: string[][]) => {
    const mapped = mapRowsWithAliases(grid, STUDENT_FIELDS, STUDENT_HEADER_ALIASES);
    if (mapped.length === 0) {
      setBatchError(t.batchNoValidRows);
      return;
    }
    const stamp = Date.now();
    const nextRows: ParsedStudentRow[] = mapped.map((row, idx) => ({
      tempId: `row_${stamp}_${idx}`,
      rollNumber: row.rollNumber,
      fullName: row.fullName,
      fatherName: row.fatherName,
      email: row.email,
      phone: row.phone,
      programRaw: row.program,
      currentSemesterRaw: row.currentSemester,
      batch: row.batch,
      cgpaRaw: row.cgpa,
      statusRaw: row.status,
    }));
    setBatchRows(nextRows);
    setBatchError(null);
  };

  const handleBatchFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBatchFileBusy(true);
    setBatchError(null);
    try {
      const parsed = await parseUploadedBatchFile(file);
      ingestGridIntoBatch(parsed.rows);
    } catch (err) {
      setBatchError(
        err instanceof Error ? err.message : 'Could not read the uploaded Excel or Word file.',
      );
    } finally {
      setBatchFileBusy(false);
    }
  };

  const handleLoadPastedText = () => {
    setBatchError(null);
    const grid = parseDelimitedTextToGrid(batchPasteText);
    ingestGridIntoBatch(grid);
  };

  const evaluatedBatchRows = useMemo(() => {
    const seenInFile = new Set<string>();
    return batchRows.map((row) => {
      const roll = row.rollNumber.trim();
      const name = row.fullName.trim();
      const rollKey = roll.toLowerCase();

      let state: 'ready' | 'duplicate' | 'invalid' = 'ready';
      if (roll.length < 2 || name.length < 2) {
        state = 'invalid';
      } else if (existingRollSet.has(rollKey) || seenInFile.has(rollKey)) {
        state = 'duplicate';
      }
      if (rollKey) {
        seenInFile.add(rollKey);
      }

      const resolvedProgramId = resolveProgramId(
        row.programRaw,
        batchDefaultProgramId || programs[0]?.id || '',
      );
      const parsedSem = Math.trunc(Number(row.currentSemesterRaw));
      const semester =
        Number.isFinite(parsedSem) && parsedSem >= 1 && parsedSem <= 12
          ? parsedSem
          : batchDefaultSemester;
      const parsedCgpa = Number(row.cgpaRaw);
      const cgpa = Number.isFinite(parsedCgpa)
        ? Math.min(4, Math.max(0, Number(parsedCgpa.toFixed(2))))
        : 0;
      const batch = row.batch.trim() || batchDefaultSession.trim();
      const status = normalizeStudentStatus(row.statusRaw, batchDefaultStatus);

      return {
        row,
        state,
        resolvedProgramId,
        semester,
        cgpa,
        batch,
        status,
      };
    });
  }, [
    batchRows,
    existingRollSet,
    resolveProgramId,
    batchDefaultProgramId,
    programs,
    batchDefaultSemester,
    batchDefaultSession,
    batchDefaultStatus,
  ]);

  const readyBatchCount = useMemo(
    () => evaluatedBatchRows.filter((item) => item.state === 'ready').length,
    [evaluatedBatchRows],
  );

  const handleSaveBatchStudents = async () => {
    const readyItems = evaluatedBatchRows.filter((item) => item.state === 'ready');
    if (readyItems.length === 0) {
      setBatchError(t.batchNoValidRows);
      return;
    }
    setBatchSaving(true);
    setBatchError(null);
    try {
      const inputs: StudentInput[] = readyItems.map(({row, resolvedProgramId, semester, cgpa, batch, status}) => {
        const cleanEmail = row.email.trim().toLowerCase();
        const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
        return {
          rollNumber: row.rollNumber,
          fullName: row.fullName,
          fatherName: row.fatherName,
          email: cleanEmail,
          phone: row.phone,
          programId: resolvedProgramId,
          currentSemester: semester,
          batch,
          cgpa,
          status,
          userUid: matchedUser?.uid || '',
        };
      });

      const res = await batchCreateStudents(adminUid, inputs, {
        inviteToPortal: batchInviteToPortal,
        existingRollNumbers: existingRollSet,
        existingInviteEmails: new Set(Array.from(inviteByEmailMap.keys())),
      });

      setModalOpen(false);
      setBannerSuccess(
        `${t.batchSuccessSummary} (+${res.createdCount}${
          res.skippedCount > 0 ? ` / ${res.skippedCount} skipped` : ''
        })`,
      );
      await loadStudents();
      await onDataChanged();
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch import failed.');
    } finally {
      setBatchSaving(false);
    }
  };

  const handleDownloadStudentExcelTemplate = () => {
    const progCode = programs[0]?.code || 'BS-CS';
    downloadExcelTemplate(
      'students_batch_template.xlsx',
      'Students',
      [
        'Roll Number*',
        'Student Name*',
        "Father's Name",
        'Email',
        'Phone',
        'BS Program',
        'Semester',
        'Batch / Session',
        'CGPA',
        'Standing',
      ],
      [
        'BSCS-26-001',
        'Ayesha Baloch',
        'Muhammad Salim',
        'ayesha.baloch@gmail.com',
        '0300-1234567',
        progCode,
        '1',
        defaultBatch || 'Fall 2026',
        '0.00',
        'active',
      ],
    );
  };

  const handleDownloadStudentWordTemplate = () => {
    const progCode = programs[0]?.code || 'BS-CS';
    downloadWordTemplate(
      'students_batch_template.doc',
      'BS Student Batch Import Template',
      'Fill in rows in this Word table. Only Roll Number* and Student Name* are mandatory; all other columns may be left blank.',
      [
        'Roll Number*',
        'Student Name*',
        "Father's Name",
        'Email',
        'Phone',
        'BS Program',
        'Semester',
        'Batch / Session',
        'CGPA',
        'Standing',
      ],
      [
        'BSCS-26-001',
        'Ayesha Baloch',
        'Muhammad Salim',
        'ayesha.baloch@gmail.com',
        '0300-1234567',
        progCode,
        '1',
        defaultBatch || 'Fall 2026',
        '0.00',
        'active',
      ],
    );
  };

  const handleDelete = async (studentId: string) => {
    setDeletingId(studentId);
    try {
      await deleteStudent(studentId);
      setConfirmDeleteId(null);
      await loadStudents();
      await onDataChanged();
    } finally {
      setDeletingId(null);
    }
  };

  const handleQuickLink = async (student: StudentRecord, userUid: string) => {
    await linkStudentUserAccount(student.id, userUid);
    await loadStudents();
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
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.smTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.smSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAddModal('batch')}
            disabled={programs.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{t.batchImportBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => openAddModal('manual')}
            disabled={programs.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.smAddStudent}</span>
          </button>
        </div>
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

      {/* Program Requirement Notice if empty */}
      {programs.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-sm text-amber-900">{t.smNeedProgramNotice}</p>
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
          {label: t.smTotalStudents, value: summary.total},
          {label: t.smActiveStudents, value: summary.active},
          {label: t.smProbationStudents, value: summary.probation},
          {label: t.smGraduatedStudents, value: summary.graduated},
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-5 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.smSearchPlaceholder}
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

        <div className="lg:col-span-2">
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.smAllSemesters}</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
              <option key={sem} value={String(sem)}>
                {t.smSemesterPrefix} {sem}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.smAllStatuses}</option>
            <option value="active">{t.smStatusActive}</option>
            <option value="probation">{t.smStatusProbation}</option>
            <option value="graduated">{t.smStatusGraduated}</option>
            <option value="withdrawn">{t.smStatusWithdrawn}</option>
            <option value="inactive">{t.smStatusInactive}</option>
          </select>
        </div>
      </div>

      {/* Table / Empty / Loading */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.smEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.smEmptyDesc}</p>
            {programs.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddModal('manual')}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.smAddStudent}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal('batch')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{t.batchImportBtn}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smFullName}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.smSemester}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.smCgpa}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smStatus}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smPortalAccess}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.smActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu) => {
                    const prog = programMap.get(stu.programId);
                    const cleanEmail = (stu.email || '').toLowerCase();
                    const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
                    const matchedInvite = cleanEmail ? inviteByEmailMap.get(cleanEmail) : undefined;
                    const isLinked = Boolean(stu.userUid);
                    const subInfo = [stu.fatherName, stu.email]
                      .filter((v) => v && v.trim().length > 0)
                      .join(' · ');

                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {stu.rollNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{stu.fullName}</div>
                          <div className="text-xs text-slate-500">{subInfo || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div className="font-medium text-xs">{prog?.code || stu.programId}</div>
                          <div className="text-xs text-slate-500">{stu.batch || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-800">
                          {stu.currentSemester}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                          {stu.cgpa.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-semibold ${statusTextClass(stu.status)}`}>
                            {statusLabel(stu.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {isLinked ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.smLinked}</span>
                            </span>
                          ) : matchedUser ? (
                            <button
                              type="button"
                              onClick={() => void handleQuickLink(stu, matchedUser.uid)}
                              className="inline-flex items-center gap-1 text-teal-700 font-medium hover:underline cursor-pointer"
                            >
                              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.smLinkNow}</span>
                            </button>
                          ) : matchedInvite?.status === 'pending' ? (
                            <span className="text-amber-700 font-medium">{t.smInvitePending}</span>
                          ) : (
                            <span className="text-slate-400">{t.smUnlinked}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {confirmDeleteId === stu.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === stu.id}
                                onClick={() => void handleDelete(stu.id)}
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
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingStudent(stu)}
                                title={t.smStudentDetails}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(stu)}
                                title={t.smEditStudent}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(stu.id)}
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
              {filteredStudents.map((stu) => {
                const prog = programMap.get(stu.programId);
                const subInfo = [stu.fatherName, stu.email]
                  .filter((v) => v && v.trim().length > 0)
                  .join(' · ');
                return (
                  <div key={stu.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">
                          {stu.rollNumber}
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900">{stu.fullName}</h3>
                        <p className="text-xs text-slate-500">{subInfo || '—'}</p>
                      </div>
                      <span className={`text-xs font-semibold ${statusTextClass(stu.status)}`}>
                        {statusLabel(stu.status)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>{prog?.code || stu.programId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.smSemesterPrefix} {stu.currentSemester}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.smCgpa}: {stu.cgpa.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => setViewingStudent(stu)}
                        className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                      >
                        {t.smStudentDetails}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(stu)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.smEditStudent}
                      </button>
                      {confirmDeleteId === stu.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(stu.id)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smConfirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(stu.id)}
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

      {/* Add (Manual / Batch) & Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div
            className={`w-full ${
              !editingStudent && addMode === 'batch' ? 'max-w-5xl' : 'max-w-2xl'
            } rounded-xl border border-slate-200 bg-white p-6 my-8 max-h-[92vh] overflow-y-auto`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  {editingStudent ? t.smEditStudent : t.smAddStudent}
                </h2>
                {!editingStudent && (
                  <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setAddMode('manual')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        addMode === 'manual'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.batchTabManual}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddMode('batch')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        addMode === 'batch'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.batchTabBulk}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editingStudent && addMode === 'batch' ? (
              <div className="mt-5 space-y-5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                  {t.batchRequiredStudentHint}
                </div>

                {batchError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    {batchError}
                  </div>
                )}

                {/* Templates + File Upload */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="text-xs font-semibold text-slate-800">
                      {t.batchUploadLabel}
                    </div>
                    <p className="text-xs text-slate-500">{t.batchUploadHint}</p>

                    <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-teal-800 hover:bg-slate-100 cursor-pointer">
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {batchFileBusy
                          ? t.batchImporting
                          : '.xlsx / .xls / .csv / .docx / .doc'}
                      </span>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.ods,.csv,.tsv,.docx,.doc,.html,.htm,.txt"
                        onChange={(e) => void handleBatchFileUpload(e)}
                        disabled={batchFileBusy}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadStudentExcelTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span>{t.batchDownloadExcel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadStudentWordTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        <span>{t.batchDownloadWord}</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      {t.batchPasteLabel}
                    </label>
                    <textarea
                      rows={4}
                      value={batchPasteText}
                      onChange={(e) => setBatchPasteText(e.target.value)}
                      placeholder={t.batchPastePlaceholder}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleLoadPastedText}
                        disabled={!batchPasteText.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.batchParseBtn}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Fallback Defaults for blank optional cells */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    {t.batchDefaultsHeading}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.smProgram}
                      </label>
                      <select
                        value={batchDefaultProgramId}
                        onChange={(e) => setBatchDefaultProgramId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.smSemester}
                      </label>
                      <select
                        value={batchDefaultSemester}
                        onChange={(e) => setBatchDefaultSemester(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.smBatch}
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.batchMax}
                        value={batchDefaultSession}
                        onChange={(e) => setBatchDefaultSession(e.target.value)}
                        placeholder="Fall 2026"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.smStatus}
                      </label>
                      <select
                        value={batchDefaultStatus}
                        onChange={(e) => setBatchDefaultStatus(e.target.value as StudentStatus)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="active">{t.smStatusActive}</option>
                        <option value="probation">{t.smStatusProbation}</option>
                        <option value="graduated">{t.smStatusGraduated}</option>
                        <option value="withdrawn">{t.smStatusWithdrawn}</option>
                        <option value="inactive">{t.smStatusInactive}</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={batchInviteToPortal}
                      onChange={(e) => setBatchInviteToPortal(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>{t.smInviteCheckbox}</span>
                  </label>
                </div>

                {/* Preview Table */}
                {evaluatedBatchRows.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-900">
                        {t.batchPreviewHeading} ({readyBatchCount} / {evaluatedBatchRows.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setBatchRows([])}
                        className="text-xs font-medium text-slate-600 hover:underline cursor-pointer"
                      >
                        {t.batchClearAll}
                      </button>
                    </div>
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-start font-medium">#</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smRollNumber}*</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smFullName}*</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smFatherName}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smEmail}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smPhone}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smProgram}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.smSemester}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smBatch}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.smCgpa}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.smStatus}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.smActions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {evaluatedBatchRows.map((item, idx) => {
                            const prog = programMap.get(item.resolvedProgramId);
                            return (
                              <tr key={item.row.tempId} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 tabular-nums text-slate-500">{idx + 1}</td>
                                <td className="px-3 py-2 font-mono font-semibold text-teal-800">
                                  {item.row.rollNumber || '—'}
                                </td>
                                <td className="px-3 py-2 font-medium text-slate-900">
                                  {item.row.fullName || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {item.row.fatherName || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {item.row.email || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {item.row.phone || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {prog?.code || item.resolvedProgramId}
                                </td>
                                <td className="px-3 py-2 text-end tabular-nums">
                                  {item.semester}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {item.batch || '—'}
                                </td>
                                <td className="px-3 py-2 text-end tabular-nums">
                                  {item.cgpa.toFixed(2)}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  {item.state === 'ready' ? (
                                    <span className="font-semibold text-emerald-700">
                                      {t.batchRowReady}
                                    </span>
                                  ) : item.state === 'duplicate' ? (
                                    <span className="font-semibold text-amber-700">
                                      {t.batchRowDuplicate}
                                    </span>
                                  ) : (
                                    <span className="font-semibold text-red-700">
                                      {t.batchRowInvalid}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBatchRows((prev) =>
                                        prev.filter((r) => r.tempId !== item.row.tempId),
                                      )
                                    }
                                    className="text-red-700 hover:underline cursor-pointer"
                                  >
                                    {t.batchRemoveRow}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {t.smCancel}
                  </button>
                  <button
                    type="button"
                    disabled={batchSaving || readyBatchCount === 0}
                    onClick={() => void handleSaveBatchStudents()}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    {batchSaving
                      ? t.batchImporting
                      : `${t.batchImportAllBtn} (${readyBatchCount})`}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="mt-5 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    {formError}
                  </div>
                )}

                <p className="text-xs text-slate-500">{t.batchRequiredStudentHint}</p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.smRollNumber} *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.rollNumberMax}
                      value={formState.rollNumber}
                      onChange={(e) => setFormState({...formState, rollNumber: e.target.value})}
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
                      maxLength={FIELD_LIMITS.batchMax}
                      value={formState.batch}
                      onChange={(e) => setFormState({...formState, batch: e.target.value})}
                      placeholder="Fall 2026"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.smFullName} *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.displayNameMax}
                      value={formState.fullName}
                      onChange={(e) => setFormState({...formState, fullName: e.target.value})}
                      placeholder="Ayesha Baloch"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.smFatherName}
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.fatherNameMax}
                      value={formState.fatherName}
                      onChange={(e) => setFormState({...formState, fatherName: e.target.value})}
                      placeholder="Muhammad Salim"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.smEmail}
                    </label>
                    <input
                      type="email"
                      maxLength={FIELD_LIMITS.emailMax}
                      value={formState.email}
                      onChange={(e) => setFormState({...formState, email: e.target.value})}
                      placeholder="student@gmail.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.smPhone}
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
                      {t.smProgram}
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

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {t.smSemester}
                      </label>
                      <select
                        value={formState.currentSemester}
                        onChange={(e) =>
                          setFormState({...formState, currentSemester: Number(e.target.value)})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {t.smCgpa}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="4"
                        value={formState.cgpa}
                        onChange={(e) => setFormState({...formState, cgpa: Number(e.target.value)})}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {t.smStatus}
                      </label>
                      <select
                        value={formState.status}
                        onChange={(e) =>
                          setFormState({...formState, status: e.target.value as StudentStatus})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="active">{t.smStatusActive}</option>
                        <option value="probation">{t.smStatusProbation}</option>
                        <option value="graduated">{t.smStatusGraduated}</option>
                        <option value="withdrawn">{t.smStatusWithdrawn}</option>
                        <option value="inactive">{t.smStatusInactive}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {!editingStudent && formState.email.trim().length >= 3 && (
                  <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inviteToPortal}
                      onChange={(e) => setInviteToPortal(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>{t.smInviteCheckbox}</span>
                  </label>
                )}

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
                    {t.smSaveStudent}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Detail Profile Modal */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs font-semibold text-teal-800">
                  {viewingStudent.rollNumber}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">{viewingStudent.fullName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                {label: t.smFatherName, value: viewingStudent.fatherName || '—'},
                {label: t.smEmail, value: viewingStudent.email || '—'},
                {label: t.smPhone, value: viewingStudent.phone || '—'},
                {
                  label: t.smProgram,
                  value:
                    programMap.get(viewingStudent.programId)?.[
                      language === 'ur' ? 'nameUr' : 'nameEn'
                    ] || viewingStudent.programId,
                },
                {label: t.smBatch, value: viewingStudent.batch || '—'},
                {label: t.smSemester, value: String(viewingStudent.currentSemester)},
                {label: t.smCgpa, value: viewingStudent.cgpa.toFixed(2)},
                {label: t.smStatus, value: statusLabel(viewingStudent.status)},
              ].map((row) => (
                <div key={row.label} className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">{row.label}</dt>
                  <dd className="font-medium text-slate-900 text-end">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const target = viewingStudent;
                  setViewingStudent(null);
                  openEditModal(target);
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t.smEditStudent}
              </button>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
