import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  batchCreateTeachers,
  batchDeleteTeachers,
  createTeacher,
  deleteTeacher,
  linkTeacherUserAccount,
  listTeachers,
  TeacherInput,
  updateTeacher,
} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  BSProgram,
  FIELD_LIMITS,
  RoleInvite,
  TeacherRecord,
  TeacherStatus,
  UserProfile,
} from '../../types/cms';
import {
  downloadExcelTemplate,
  downloadWordTemplate,
  mapRowsWithAliases,
  parseDelimitedTextToGrid,
  parseUploadedBatchFile,
} from '../../utils/batchImportParser';

interface TeacherManagementViewProps {
  t: TranslationPack;
  adminUid: string;
  programs: BSProgram[];
  usersList: UserProfile[];
  invitesList: RoleInvite[];
  onDataChanged: () => Promise<void>;
}

const EMPTY_FORM: TeacherInput = {
  employeeCode: '',
  fullName: '',
  email: '',
  designation: '',
  department: '',
  qualification: '',
  status: 'active',
};

const DESIGNATION_SUGGESTIONS = [
  'Lecturer',
  'Assistant Professor',
  'Associate Professor',
  'Professor',
  'Visiting Faculty',
  'Lab Instructor',
];

const DEFAULT_DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Business Administration',
  'English',
  'Mathematics',
  'Physics',
  'Economics',
];

const TEACHER_FIELDS = [
  'employeeCode',
  'fullName',
  'email',
  'designation',
  'department',
  'qualification',
  'status',
] as const;

type TeacherImportField = (typeof TEACHER_FIELDS)[number];

const TEACHER_HEADER_ALIASES: Record<TeacherImportField, readonly string[]> = {
  employeeCode: ['employeecode', 'empcode', 'code', 'facultycode', 'teacherid', 'ایمپلائیکوڈ', 'کوڈ'],
  fullName: ['fullname', 'teachername', 'facultyname', 'name', 'مکملنام', 'استادکانام', 'نام'],
  email: ['email', 'emailaddress', 'gmail', 'ایمیل'],
  designation: ['designation', 'rank', 'post', 'عہدہ'],
  department: ['department', 'dept', 'شعبہ'],
  qualification: ['qualification', 'degree', 'education', 'تعلیمیقابلیت', 'قابلیت'],
  status: ['status', 'state', 'حیثیت'],
};

interface ParsedTeacherRow {
  tempId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  department: string;
  qualification: string;
  statusRaw: string;
}

function normalizeTeacherStatus(raw: string, fallback: TeacherStatus): TeacherStatus {
  const s = raw.trim().toLowerCase();
  if (!s) return fallback;
  if (s === 'active' || s === 'فعال') return 'active';
  if (s === 'on_leave' || s === 'on leave' || s === 'leave' || s === 'رخصتپر') return 'on_leave';
  if (s === 'inactive' || s === 'غیرفعال') return 'inactive';
  return fallback;
}

export const TeacherManagementView: React.FC<TeacherManagementViewProps> = ({
  t,
  adminUid,
  programs,
  usersList,
  invitesList,
  onDataChanged,
}) => {
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'batch'>('manual');
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [viewingTeacher, setViewingTeacher] = useState<TeacherRecord | null>(null);
  const [formState, setFormState] = useState<TeacherInput>(EMPTY_FORM);
  const [inviteToPortal, setInviteToPortal] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<Set<string>>(new Set());
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [batchDeleteError, setBatchDeleteError] = useState<string | null>(null);
  const [customDepartmentMode, setCustomDepartmentMode] = useState(false);
  const [customDesignationMode, setCustomDesignationMode] = useState(false);

  // Batch import state
  const [batchPasteText, setBatchPasteText] = useState('');
  const [batchRows, setBatchRows] = useState<ParsedTeacherRow[]>([]);
  const [batchDefaultDesignation, setBatchDefaultDesignation] = useState('');
  const [batchDefaultDepartment, setBatchDefaultDepartment] = useState('');
  const [batchCustomDeptMode, setBatchCustomDeptMode] = useState(false);
  const [batchCustomDesigMode, setBatchCustomDesigMode] = useState(false);
  const [batchDefaultStatus, setBatchDefaultStatus] = useState<TeacherStatus>('active');
  const [batchInviteToPortal, setBatchInviteToPortal] = useState(true);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchFileBusy, setBatchFileBusy] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listTeachers();
      setTeachers(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    setSelectedTeacherIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(teachers.map((tea) => tea.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [teachers]);

  const availableDepartments = useMemo(() => {
    const set = new Set<string>(DEFAULT_DEPARTMENTS);
    for (const p of programs) {
      if (p.department.trim()) set.add(p.department.trim());
    }
    for (const tea of teachers) {
      if (tea.department.trim()) set.add(tea.department.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [programs, teachers]);

  const availableDesignations = useMemo(() => {
    const set = new Set<string>(DESIGNATION_SUGGESTIONS);
    for (const tea of teachers) {
      if (tea.designation.trim()) set.add(tea.designation.trim());
    }
    return Array.from(set);
  }, [teachers]);

  const filterDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const tea of teachers) {
      if (tea.department.trim()) set.add(tea.department.trim());
    }
    for (const p of programs) {
      if (p.department.trim()) set.add(p.department.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [programs, teachers]);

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

  const existingCodeSet = useMemo(() => {
    const set = new Set<string>();
    for (const tea of teachers) {
      set.add(tea.employeeCode.trim().toLowerCase());
    }
    return set;
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return teachers.filter((tea) => {
      if (departmentFilter !== 'all' && tea.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && tea.status !== statusFilter) return false;
      if (!q) return true;
      return (
        tea.employeeCode.toLowerCase().includes(q) ||
        tea.fullName.toLowerCase().includes(q) ||
        (tea.email || '').toLowerCase().includes(q) ||
        (tea.designation || '').toLowerCase().includes(q) ||
        (tea.department || '').toLowerCase().includes(q)
      );
    });
  }, [teachers, searchTerm, departmentFilter, statusFilter]);

  const allFilteredSelected =
    filteredTeachers.length > 0 &&
    filteredTeachers.every((tea) => selectedTeacherIds.has(tea.id));
  const someFilteredSelected =
    filteredTeachers.some((tea) => selectedTeacherIds.has(tea.id)) && !allFilteredSelected;

  const toggleSelectAllFiltered = () => {
    setConfirmBatchDelete(false);
    setBatchDeleteError(null);
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const tea of filteredTeachers) next.delete(tea.id);
      } else {
        for (const tea of filteredTeachers) next.add(tea.id);
      }
      return next;
    });
  };

  const toggleTeacherSelection = (teacherId: string) => {
    setConfirmBatchDelete(false);
    setBatchDeleteError(null);
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (next.has(teacherId)) next.delete(teacherId);
      else next.add(teacherId);
      return next;
    });
  };

  const summary = useMemo(() => {
    let active = 0;
    let onLeave = 0;
    let inactive = 0;
    for (const tea of teachers) {
      if (tea.status === 'active') active++;
      else if (tea.status === 'on_leave') onLeave++;
      else if (tea.status === 'inactive') inactive++;
    }
    return {total: teachers.length, active, onLeave, inactive};
  }, [teachers]);

  const statusLabel = (status: TeacherStatus) => {
    switch (status) {
      case 'active':
        return t.tmStatusActive;
      case 'on_leave':
        return t.tmStatusOnLeave;
      case 'inactive':
        return t.tmStatusInactive;
    }
  };

  const statusTextClass = (status: TeacherStatus) => {
    switch (status) {
      case 'active':
        return 'text-emerald-700';
      case 'on_leave':
        return 'text-amber-700';
      case 'inactive':
        return 'text-red-700';
    }
  };

  const openAddModal = (mode: 'manual' | 'batch' = 'manual') => {
    setEditingTeacher(null);
    setAddMode(mode);
    setFormError(null);
    setBatchError(null);
    setInviteToPortal(true);
    setBatchInviteToPortal(true);
    setCustomDepartmentMode(false);
    setCustomDesignationMode(false);
    setBatchCustomDeptMode(false);
    setBatchCustomDesigMode(false);
    setFormState({
      ...EMPTY_FORM,
      department: '',
      designation: '',
      status: 'active',
    });
    setBatchDefaultDesignation('');
    setBatchDefaultDepartment('');
    setBatchDefaultStatus('active');
    setBatchRows([]);
    setBatchPasteText('');
    setModalOpen(true);
  };

  const openEditModal = (teacher: TeacherRecord) => {
    setEditingTeacher(teacher);
    setAddMode('manual');
    setFormError(null);
    setInviteToPortal(false);
    setCustomDepartmentMode(
      Boolean(teacher.department.trim() && !availableDepartments.includes(teacher.department)),
    );
    setCustomDesignationMode(
      Boolean(teacher.designation.trim() && !availableDesignations.includes(teacher.designation)),
    );
    setFormState({
      employeeCode: teacher.employeeCode,
      fullName: teacher.fullName,
      email: teacher.email,
      designation: teacher.designation,
      department: teacher.department,
      qualification: teacher.qualification || '',
      status: teacher.status,
      userUid: teacher.userUid || '',
    });
    setModalOpen(true);
  };

  const isTeacherSetupSelected = Boolean(
    formState.department.trim() && formState.designation.trim(),
  );

  const isBatchTeacherSetupSelected = Boolean(
    batchDefaultDepartment.trim() && batchDefaultDesignation.trim(),
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherSetupSelected) {
      setFormError(t.tmSelectDeptDesigFirstHint);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const cleanEmail = (formState.email || '').trim().toLowerCase();
      const previousEmail = (editingTeacher?.email || '').trim().toLowerCase();
      const emailChanged = Boolean(editingTeacher && cleanEmail !== previousEmail);
      const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
      const payload: TeacherInput = {
        ...formState,
        userUid: emailChanged ? matchedUser?.uid || '' : formState.userUid || matchedUser?.uid || '',
      };
      if (editingTeacher) {
        await updateTeacher(editingTeacher.id, payload, adminUid, {
          inviteToPortal: payload.status !== 'inactive' && inviteToPortal,
        });
      } else {
        await createTeacher(adminUid, payload, {inviteToPortal});
      }
      setModalOpen(false);
      await loadTeachers();
      await onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save faculty record.');
    } finally {
      setSaving(false);
    }
  };

  const ingestGridIntoBatch = (grid: string[][]) => {
    const mapped = mapRowsWithAliases(grid, TEACHER_FIELDS, TEACHER_HEADER_ALIASES);
    if (mapped.length === 0) {
      setBatchError(t.batchNoValidRows);
      return;
    }
    const stamp = Date.now();
    const nextRows: ParsedTeacherRow[] = mapped.map((row, idx) => ({
      tempId: `trow_${stamp}_${idx}`,
      employeeCode: row.employeeCode,
      fullName: row.fullName,
      email: row.email,
      designation: row.designation,
      department: row.department,
      qualification: row.qualification,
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
      const code = row.employeeCode.trim();
      const name = row.fullName.trim();
      const codeKey = code.toLowerCase();

      let state: 'ready' | 'duplicate' | 'invalid' = 'ready';
      if (code.length < 2 || name.length < 2) {
        state = 'invalid';
      } else if (existingCodeSet.has(codeKey) || seenInFile.has(codeKey)) {
        state = 'duplicate';
      }
      if (codeKey) {
        seenInFile.add(codeKey);
      }

      const designation = row.designation.trim() || batchDefaultDesignation.trim();
      const department = row.department.trim() || batchDefaultDepartment.trim();
      const status = normalizeTeacherStatus(row.statusRaw, batchDefaultStatus);

      return {
        row,
        state,
        designation,
        department,
        status,
      };
    });
  }, [
    batchRows,
    existingCodeSet,
    batchDefaultDesignation,
    batchDefaultDepartment,
    batchDefaultStatus,
  ]);

  const readyBatchCount = useMemo(
    () => evaluatedBatchRows.filter((item) => item.state === 'ready').length,
    [evaluatedBatchRows],
  );

  const handleSaveBatchTeachers = async () => {
    if (!isBatchTeacherSetupSelected) {
      setBatchError(t.tmBatchSelectDefaultsFirstHint);
      return;
    }
    const readyItems = evaluatedBatchRows.filter((item) => item.state === 'ready');
    if (readyItems.length === 0) {
      setBatchError(t.batchNoValidRows);
      return;
    }
    setBatchSaving(true);
    setBatchError(null);
    try {
      const inputs: TeacherInput[] = readyItems.map(({row, designation, department, status}) => {
        const cleanEmail = row.email.trim().toLowerCase();
        const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
        return {
          employeeCode: row.employeeCode,
          fullName: row.fullName,
          email: cleanEmail,
          designation,
          department,
          qualification: row.qualification,
          status,
          userUid: matchedUser?.uid || '',
        };
      });

      const res = await batchCreateTeachers(adminUid, inputs, {
        inviteToPortal: batchInviteToPortal,
        existingEmployeeCodes: existingCodeSet,
        existingInviteEmails: new Set(Array.from(inviteByEmailMap.keys())),
      });

      setModalOpen(false);
      setBannerSuccess(
        `${t.batchSuccessSummary} (+${res.createdCount}${
          res.skippedCount > 0 ? ` / ${res.skippedCount} skipped` : ''
        })`,
      );
      await loadTeachers();
      await onDataChanged();
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch import failed.');
    } finally {
      setBatchSaving(false);
    }
  };

  const handleDownloadTeacherExcelTemplate = () => {
    const sampleDesig = batchDefaultDesignation.trim() || 'Assistant Professor';
    const sampleDept =
      batchDefaultDepartment.trim() || programs[0]?.department || 'Computer Science';
    downloadExcelTemplate(
      'teachers_batch_template.xlsx',
      'Teachers',
      [
        'Employee Code*',
        'Full Name*',
        'Email',
        'Designation',
        'Department',
        'Qualification',
        'Status',
      ],
      [
        'FAC-CS-001',
        'Dr. Tariq Mehmood',
        'tariq.mehmood@gmail.com',
        sampleDesig,
        sampleDept,
        'Ph.D. Computer Science',
        batchDefaultStatus,
      ],
    );
  };

  const handleDownloadTeacherWordTemplate = () => {
    const sampleDesig = batchDefaultDesignation.trim() || 'Assistant Professor';
    const sampleDept =
      batchDefaultDepartment.trim() || programs[0]?.department || 'Computer Science';
    downloadWordTemplate(
      'teachers_batch_template.doc',
      'Faculty Teacher Batch Import Template',
      'Fill in rows in this Word table. Only Employee Code* and Full Name* are mandatory; all other columns may be left blank.',
      [
        'Employee Code*',
        'Full Name*',
        'Email',
        'Designation',
        'Department',
        'Qualification',
        'Status',
      ],
      [
        'FAC-CS-001',
        'Dr. Tariq Mehmood',
        'tariq.mehmood@gmail.com',
        sampleDesig,
        sampleDept,
        'Ph.D. Computer Science',
        batchDefaultStatus,
      ],
    );
  };

  const handleDelete = async (teacherId: string) => {
    setDeletingId(teacherId);
    try {
      await deleteTeacher(teacherId);
      setConfirmDeleteId(null);
      await loadTeachers();
      await onDataChanged();
    } finally {
      setDeletingId(null);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedTeacherIds.size === 0) return;
    setBatchDeleting(true);
    setBatchDeleteError(null);
    try {
      const deletedCount = await batchDeleteTeachers(Array.from(selectedTeacherIds));
      setSelectedTeacherIds(new Set());
      setConfirmBatchDelete(false);
      setBannerSuccess(`${t.batchDeleteSuccess} (${deletedCount})`);
      await loadTeachers();
      await onDataChanged();
    } catch (err) {
      setBatchDeleteError(
        err instanceof Error ? err.message : 'Failed to delete selected teacher records.',
      );
    } finally {
      setBatchDeleting(false);
    }
  };

  const handleQuickLink = async (teacher: TeacherRecord, userUid: string) => {
    await linkTeacherUserAccount(teacher.id, userUid);
    await loadTeachers();
  };

  return (
    <div className="space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.tmTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.tmSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAddModal('batch')}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{t.batchImportBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => openAddModal('manual')}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.tmAddTeacher}</span>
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

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {label: t.tmTotalTeachers, value: summary.total},
          {label: t.tmActiveTeachers, value: summary.active},
          {label: t.tmOnLeaveTeachers, value: summary.onLeave},
          {label: t.tmInactiveTeachers, value: summary.inactive},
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
            placeholder={t.tmSearchPlaceholder}
            className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.tmAllDepartments}</option>
            {filterDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.tmAllStatuses}</option>
            <option value="active">{t.tmStatusActive}</option>
            <option value="on_leave">{t.tmStatusOnLeave}</option>
            <option value="inactive">{t.tmStatusInactive}</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Action Bar */}
      {selectedTeacherIds.size > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-red-900 tabular-nums">
              {selectedTeacherIds.size} {t.batchSelectedCount}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedTeacherIds(new Set());
                setConfirmBatchDelete(false);
                setBatchDeleteError(null);
              }}
              className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
            >
              {t.batchClearSelection}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {batchDeleteError && (
              <span className="text-xs text-red-700 font-medium">{batchDeleteError}</span>
            )}
            {confirmBatchDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-red-900">
                  {t.batchDeleteConfirmPrompt}
                </span>
                <button
                  type="button"
                  disabled={batchDeleting}
                  onClick={() => void handleBatchDelete()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{batchDeleting ? t.smBatchDeleting : t.smConfirmDelete}</span>
                </button>
                <button
                  type="button"
                  disabled={batchDeleting}
                  onClick={() => setConfirmBatchDelete(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBatchDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t.smBatchDeleteSelected} ({selectedTeacherIds.size})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Directory Table / Empty / Loading */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.tmEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.tmEmptyDesc}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => openAddModal('manual')}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.tmAddTeacher}</span>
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
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="w-10 px-4 py-3 text-start">
                      <input
                        type="checkbox"
                        aria-label={t.batchSelectAll}
                        checked={allFilteredSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someFilteredSelected;
                        }}
                        onChange={toggleSelectAllFiltered}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmEmployeeCode}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmFullName}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmDesignation}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmDepartment}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmPortalAccess}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTeachers.map((tea) => {
                    const cleanEmail = (tea.email || '').toLowerCase();
                    const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
                    const matchedInvite = cleanEmail ? inviteByEmailMap.get(cleanEmail) : undefined;
                    const isLinked = Boolean(tea.userUid);
                    const isSelected = selectedTeacherIds.has(tea.id);

                    return (
                      <tr
                        key={tea.id}
                        className={isSelected ? 'bg-teal-50/50 hover:bg-teal-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={`${tea.employeeCode} ${tea.fullName}`}
                            checked={isSelected}
                            onChange={() => toggleTeacherSelection(tea.id)}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {tea.employeeCode}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{tea.fullName}</div>
                          <div className="text-xs text-slate-500">{tea.email || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div className="font-medium text-xs text-slate-900">
                            {tea.designation || '—'}
                          </div>
                          <div className="text-xs text-slate-500">{tea.qualification || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {tea.department || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-semibold ${statusTextClass(tea.status)}`}>
                            {statusLabel(tea.status)}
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
                              onClick={() => void handleQuickLink(tea, matchedUser.uid)}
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
                          {confirmDeleteId === tea.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === tea.id}
                                onClick={() => void handleDelete(tea.id)}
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
                                onClick={() => setViewingTeacher(tea)}
                                title={t.tmTeacherDetails}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(tea)}
                                title={t.tmEditTeacher}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(tea.id)}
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
              <div className="px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someFilteredSelected;
                    }}
                    onChange={toggleSelectAllFiltered}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                  />
                  <span>
                    {t.batchSelectAll} ({filteredTeachers.length})
                  </span>
                </label>
              </div>
              {filteredTeachers.map((tea) => {
                const cleanEmail = (tea.email || '').toLowerCase();
                const matchedUser = cleanEmail ? userByEmailMap.get(cleanEmail) : undefined;
                const metaParts = [tea.designation, tea.department, tea.qualification].filter(
                  (v) => v && v.trim().length > 0,
                );
                const isSelected = selectedTeacherIds.has(tea.id);
                return (
                  <div
                    key={tea.id}
                    className={`p-4 space-y-2.5 ${isSelected ? 'bg-teal-50/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          aria-label={`${tea.employeeCode} ${tea.fullName}`}
                          checked={isSelected}
                          onChange={() => toggleTeacherSelection(tea.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer shrink-0"
                        />
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">
                            {tea.employeeCode}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900">{tea.fullName}</h3>
                          <p className="text-xs text-slate-500">{tea.email || '—'}</p>
                        </div>
                      </div>
                      <span className={`text-xs font-semibold ${statusTextClass(tea.status)}`}>
                        {statusLabel(tea.status)}
                      </span>
                    </div>

                    {metaParts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        {metaParts.join(' · ')}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => setViewingTeacher(tea)}
                        className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                      >
                        {t.tmTeacherDetails}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(tea)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.tmEditTeacher}
                      </button>
                      {!tea.userUid && matchedUser && (
                        <button
                          type="button"
                          onClick={() => void handleQuickLink(tea, matchedUser.uid)}
                          className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                        >
                          {t.smLinkNow}
                        </button>
                      )}
                      {confirmDeleteId === tea.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(tea.id)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smConfirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tea.id)}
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
              !editingTeacher && addMode === 'batch' ? 'max-w-5xl' : 'max-w-2xl'
            } rounded-xl border border-slate-200 bg-white p-6 my-8 max-h-[92vh] overflow-y-auto`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingTeacher
                  ? t.tmEditTeacher
                  : addMode === 'batch'
                    ? t.batchTabBulk
                    : t.tmAddTeacher}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editingTeacher && addMode === 'batch' ? (
              <div className="mt-5 space-y-5">
                {batchError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    {batchError}
                  </div>
                )}

                {/* Step 1: Defaults at the very top (unlocks Excel/Word upload & paste) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    {t.tmBatchDefaultsHeading}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700">
                        {t.tmDepartment} *
                      </label>
                      <select
                        required
                        value={batchCustomDeptMode ? '__custom__' : batchDefaultDepartment}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setBatchCustomDeptMode(true);
                            setBatchDefaultDepartment('');
                          } else {
                            setBatchCustomDeptMode(false);
                            setBatchDefaultDepartment(val);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.tmSelectDepartmentPlaceholder}</option>
                        {availableDepartments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                        <option value="__custom__">{t.tmOtherCustomOption}</option>
                      </select>
                      {batchCustomDeptMode && (
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.departmentMax}
                          value={batchDefaultDepartment}
                          onChange={(e) => setBatchDefaultDepartment(e.target.value)}
                          placeholder={t.tmCustomDepartmentPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700">
                        {t.tmDesignation} *
                      </label>
                      <select
                        required
                        value={batchCustomDesigMode ? '__custom__' : batchDefaultDesignation}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setBatchCustomDesigMode(true);
                            setBatchDefaultDesignation('');
                          } else {
                            setBatchCustomDesigMode(false);
                            setBatchDefaultDesignation(val);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.tmSelectDesignationPlaceholder}</option>
                        {availableDesignations.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                        <option value="__custom__">{t.tmOtherCustomOption}</option>
                      </select>
                      {batchCustomDesigMode && (
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.designationMax}
                          value={batchDefaultDesignation}
                          onChange={(e) => setBatchDefaultDesignation(e.target.value)}
                          placeholder={t.tmCustomDesignationPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                        {t.tmStatus}
                      </label>
                      <select
                        value={batchDefaultStatus}
                        onChange={(e) => setBatchDefaultStatus(e.target.value as TeacherStatus)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="active">{t.tmStatusActive}</option>
                        <option value="on_leave">{t.tmStatusOnLeave}</option>
                        <option value="inactive">{t.tmStatusInactive}</option>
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
                    <span>{t.tmInviteCheckbox}</span>
                  </label>
                </div>

                {!isBatchTeacherSetupSelected ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 leading-relaxed">
                    {t.tmBatchSelectDefaultsFirstHint}
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                    {t.batchRequiredTeacherHint}
                  </div>
                )}

                {/* Step 2: File Upload & Paste (unlocked once Department & Designation are chosen) */}
                <div
                  className={`grid gap-4 lg:grid-cols-12 transition-opacity ${
                    !isBatchTeacherSetupSelected ? 'opacity-60' : ''
                  }`}
                >
                  <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="text-xs font-semibold text-slate-800">
                      {t.batchUploadLabel}
                    </div>
                    <p className="text-xs text-slate-500">{t.batchUploadHint}</p>

                    <label
                      className={`flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium ${
                        isBatchTeacherSetupSelected
                          ? 'text-teal-800 hover:bg-slate-100 cursor-pointer'
                          : 'text-slate-400 cursor-not-allowed'
                      }`}
                    >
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
                        disabled={!isBatchTeacherSetupSelected || batchFileBusy}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadTeacherExcelTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span>{t.batchDownloadExcel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadTeacherWordTemplate}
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
                      disabled={!isBatchTeacherSetupSelected}
                      value={batchPasteText}
                      onChange={(e) => setBatchPasteText(e.target.value)}
                      placeholder={t.batchPastePlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleLoadPastedText}
                        disabled={!isBatchTeacherSetupSelected || !batchPasteText.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.batchParseBtn}</span>
                      </button>
                    </div>
                  </div>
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
                            <th className="px-3 py-2 text-start font-medium">{t.tmEmployeeCode}*</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmFullName}*</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmEmail}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmDesignation}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmDepartment}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmQualification}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.tmStatus}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.tmActions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {evaluatedBatchRows.map((item, idx) => (
                            <tr key={item.row.tempId} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 tabular-nums text-slate-500">{idx + 1}</td>
                              <td className="px-3 py-2 font-mono font-semibold text-teal-800">
                                {item.row.employeeCode || '—'}
                              </td>
                              <td className="px-3 py-2 font-medium text-slate-900">
                                {item.row.fullName || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {item.row.email || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {item.designation || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {item.department || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {item.row.qualification || '—'}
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
                          ))}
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
                    onClick={() => void handleSaveBatchTeachers()}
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

                {/* Step 1: Department, Designation & Status first */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700">
                        {t.tmDepartment} *
                      </label>
                      <select
                        required
                        value={customDepartmentMode ? '__custom__' : formState.department}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setCustomDepartmentMode(true);
                            setFormState({...formState, department: ''});
                          } else {
                            setCustomDepartmentMode(false);
                            setFormState({...formState, department: val});
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.tmSelectDepartmentPlaceholder}</option>
                        {availableDepartments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                        <option value="__custom__">{t.tmOtherCustomOption}</option>
                      </select>
                      {customDepartmentMode && (
                        <input
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.departmentMax}
                          value={formState.department}
                          onChange={(e) => setFormState({...formState, department: e.target.value})}
                          placeholder={t.tmCustomDepartmentPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700">
                        {t.tmDesignation} *
                      </label>
                      <select
                        required
                        value={customDesignationMode ? '__custom__' : formState.designation}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setCustomDesignationMode(true);
                            setFormState({...formState, designation: ''});
                          } else {
                            setCustomDesignationMode(false);
                            setFormState({...formState, designation: val});
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.tmSelectDesignationPlaceholder}</option>
                        {availableDesignations.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                        <option value="__custom__">{t.tmOtherCustomOption}</option>
                      </select>
                      {customDesignationMode && (
                        <input
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.designationMax}
                          value={formState.designation}
                          onChange={(e) => setFormState({...formState, designation: e.target.value})}
                          placeholder={t.tmCustomDesignationPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t.tmStatus}
                      </label>
                      <select
                        value={formState.status}
                        onChange={(e) =>
                          setFormState({...formState, status: e.target.value as TeacherStatus})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="active">{t.tmStatusActive}</option>
                        <option value="on_leave">{t.tmStatusOnLeave}</option>
                        <option value="inactive">{t.tmStatusInactive}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {!isTeacherSetupSelected ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    {t.tmSelectDeptDesigFirstHint}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">{t.batchRequiredTeacherHint}</p>
                )}

                {/* Step 2: Remaining teacher details (unlocked once Department & Designation are chosen) */}
                <div
                  className={`grid gap-4 sm:grid-cols-2 transition-opacity ${
                    !isTeacherSetupSelected ? 'opacity-60' : ''
                  }`}
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.tmEmployeeCode} *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isTeacherSetupSelected}
                      maxLength={FIELD_LIMITS.employeeCodeMax}
                      value={formState.employeeCode}
                      onChange={(e) => setFormState({...formState, employeeCode: e.target.value})}
                      placeholder="FAC-CS-001"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.tmFullName} *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isTeacherSetupSelected}
                      maxLength={FIELD_LIMITS.displayNameMax}
                      value={formState.fullName}
                      onChange={(e) => setFormState({...formState, fullName: e.target.value})}
                      placeholder="Dr. Tariq Mehmood"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.tmEmail}
                    </label>
                    <input
                      type="email"
                      disabled={!isTeacherSetupSelected}
                      maxLength={FIELD_LIMITS.emailMax}
                      value={formState.email}
                      onChange={(e) => setFormState({...formState, email: e.target.value})}
                      placeholder="faculty@gmail.com"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.tmQualification}
                    </label>
                    <input
                      type="text"
                      disabled={!isTeacherSetupSelected}
                      maxLength={FIELD_LIMITS.qualificationMax}
                      value={formState.qualification || ''}
                      onChange={(e) => setFormState({...formState, qualification: e.target.value})}
                      placeholder="Ph.D. Computer Science / MS Software Engineering"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                {!editingTeacher && formState.email.trim().length >= 3 && (
                  <label
                    className={`flex items-center gap-2.5 text-xs text-slate-700 pt-2 ${
                      !isTeacherSetupSelected ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!isTeacherSetupSelected}
                      checked={inviteToPortal}
                      onChange={(e) => setInviteToPortal(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>{t.tmInviteCheckbox}</span>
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
                    disabled={saving || !isTeacherSetupSelected}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t.tmSaveTeacher}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Detail Profile Modal */}
      {viewingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs font-semibold text-teal-800">
                  {viewingTeacher.employeeCode}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">{viewingTeacher.fullName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingTeacher(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                {label: t.tmEmail, value: viewingTeacher.email || '—'},
                {label: t.tmDesignation, value: viewingTeacher.designation || '—'},
                {label: t.tmDepartment, value: viewingTeacher.department || '—'},
                {label: t.tmQualification, value: viewingTeacher.qualification || '—'},
                {label: t.tmStatus, value: statusLabel(viewingTeacher.status)},
                {
                  label: t.tmPortalAccess,
                  value: viewingTeacher.userUid ? t.smLinked : t.smUnlinked,
                },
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
                  const target = viewingTeacher;
                  setViewingTeacher(null);
                  openEditModal(target);
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t.tmEditTeacher}
              </button>
              <button
                type="button"
                onClick={() => setViewingTeacher(null)}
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
