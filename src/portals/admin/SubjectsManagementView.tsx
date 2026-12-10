import {
  ClipboardList,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  assignSubjectTeacher,
  batchCreateSubjects,
  batchDeleteSubjects,
  createSubject,
  deleteSubject,
  listAllSubjectsAdmin,
  SubjectInput,
  updateSubject,
} from '../../firebase/subjectService';
import {syncTeacherAssignmentForSubject} from '../../firebase/examEnrollmentService';
import {linkTeacherUserAccount, listTeachers} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  BSProgram,
  FIELD_LIMITS,
  LanguageCode,
  SubjectRecord,
  TeacherRecord,
  UserProfile,
} from '../../types/cms';
import {
  downloadExcelTemplate,
  downloadWordTemplate,
  mapRowsWithAliases,
  parseDelimitedTextToGrid,
  parseUploadedBatchFile,
} from '../../utils/batchImportParser';

interface SubjectsManagementViewProps {
  t: TranslationPack;
  language: LanguageCode;
  programs: BSProgram[];
  usersList: UserProfile[];
  onInitializePrograms: () => Promise<void>;
  onDataChanged: () => Promise<void>;
}

interface AssignableInstructor {
  uid: string;
  name: string;
  meta: string;
  email: string;
  employeeCode: string;
}

const EMPTY_FORM: SubjectInput = {
  code: '',
  titleEn: '',
  titleUr: '',
  programId: '',
  semesterNumber: 0,
  creditHours: 3,
  teacherUid: '',
  isActive: true,
};

const SUBJECT_FIELDS = [
  'code',
  'titleEn',
  'titleUr',
  'program',
  'semesterNumber',
  'creditHours',
  'instructor',
  'isActive',
] as const;

type SubjectImportField = (typeof SUBJECT_FIELDS)[number];

const SUBJECT_HEADER_ALIASES: Record<SubjectImportField, readonly string[]> = {
  code: ['code', 'coursecode', 'subjectcode', 'کورسکوڈ', 'کوڈ'],
  titleEn: ['titleen', 'coursetitleen', 'coursetitle', 'subjecttitle', 'subjectname', 'title', 'name', 'عنوانانگریزی', 'کورسکانام'],
  titleUr: ['titleur', 'coursetitleur', 'urdutitle', 'urdu', 'عنواناردو'],
  program: ['program', 'bsprogram', 'programcode', 'programid', 'پروگرام'],
  semesterNumber: ['semesternumber', 'semester', 'sem', 'سمسٹر'],
  creditHours: ['credithours', 'credits', 'crhr', 'ch', 'کریڈٹآورز', 'کریڈٹ'],
  instructor: ['instructor', 'assignedinstructor', 'teacher', 'teacheremail', 'teacheruid', 'faculty', 'استاد', 'تفویضکردہاستاد'],
  isActive: ['isactive', 'active', 'status', 'حیثیت', 'فعال'],
};

interface ParsedSubjectRow {
  tempId: string;
  code: string;
  titleEn: string;
  titleUr: string;
  programRaw: string;
  semesterRaw: string;
  creditHoursRaw: string;
  instructorRaw: string;
  isActiveRaw: string;
}

function parseIsActiveFlag(raw: string, fallback: boolean): boolean {
  const s = raw.trim().toLowerCase();
  if (!s) return fallback;
  if (['false', '0', 'no', 'inactive', 'غیرفعال'].includes(s)) return false;
  return true;
}

export const SubjectsManagementView: React.FC<SubjectsManagementViewProps> = ({
  t,
  language,
  programs,
  usersList,
  onInitializePrograms,
  onDataChanged,
}) => {
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [programFilter, setProgramFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'batch'>('manual');
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [formState, setFormState] = useState<SubjectInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set());
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [batchDeleteError, setBatchDeleteError] = useState<string | null>(null);
  const [initProgramsBusy, setInitProgramsBusy] = useState(false);
  const [assigningSubjectId, setAssigningSubjectId] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Batch import state
  const [batchPasteText, setBatchPasteText] = useState('');
  const [batchRows, setBatchRows] = useState<ParsedSubjectRow[]>([]);
  const [batchDefaultProgramId, setBatchDefaultProgramId] = useState('');
  const [batchDefaultSemester, setBatchDefaultSemester] = useState<number>(0);
  const [batchDefaultCredits, setBatchDefaultCredits] = useState<number>(3);
  const [batchDefaultActive, setBatchDefaultActive] = useState(true);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchFileBusy, setBatchFileBusy] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subList, teacherList] = await Promise.all([
        listAllSubjectsAdmin(),
        listTeachers(),
      ]);
      setSubjects(subList);
      setTeachers(teacherList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setSelectedSubjectIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(subjects.map((sub) => sub.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [subjects]);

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

  const instructors = useMemo(() => {
    const map = new Map<string, AssignableInstructor>();
    const userByEmail = new Map<string, UserProfile>();
    for (const u of usersList) {
      userByEmail.set(u.email.toLowerCase(), u);
    }

    for (const tea of teachers) {
      const cleanEmail = (tea.email || '').toLowerCase();
      const uid = tea.userUid || (cleanEmail ? userByEmail.get(cleanEmail)?.uid : '') || '';
      if (!uid) continue;
      const metaParts = [tea.designation, tea.department].filter((v) => v && v.trim().length > 0);
      map.set(uid, {
        uid,
        name: tea.fullName,
        meta: metaParts.join(' · ') || tea.employeeCode,
        email: cleanEmail,
        employeeCode: tea.employeeCode,
      });
    }

    for (const u of usersList) {
      if (u.role === 'teacher' && u.status === 'active' && !map.has(u.uid)) {
        map.set(u.uid, {
          uid: u.uid,
          name: u.displayName,
          meta: u.department || u.email,
          email: u.email.toLowerCase(),
          employeeCode: '',
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [teachers, usersList]);

  const instructorMap = useMemo(() => {
    const map = new Map<string, AssignableInstructor>();
    for (const inst of instructors) {
      map.set(inst.uid, inst);
    }
    return map;
  }, [instructors]);

  const resolveInstructorUid = useCallback(
    (raw: string): string => {
      const q = raw.trim().toLowerCase();
      if (!q) return '';
      for (const inst of instructors) {
        if (
          inst.uid.toLowerCase() === q ||
          (inst.email && inst.email === q) ||
          (inst.employeeCode && inst.employeeCode.toLowerCase() === q) ||
          inst.name.toLowerCase() === q
        ) {
          return inst.uid;
        }
      }
      return '';
    },
    [instructors],
  );

  const existingSubjectKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const s of subjects) {
      set.add(`${s.programId}::${s.code.trim().toUpperCase()}`);
    }
    return set;
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return subjects.filter((sub) => {
      if (programFilter !== 'all' && sub.programId !== programFilter) return false;
      if (semesterFilter !== 'all' && String(sub.semesterNumber) !== semesterFilter) return false;
      if (statusFilter === 'active' && !sub.isActive) return false;
      if (statusFilter === 'inactive' && sub.isActive) return false;
      if (!q) return true;
      const inst = sub.teacherUid ? instructorMap.get(sub.teacherUid)?.name || '' : '';
      return (
        sub.code.toLowerCase().includes(q) ||
        sub.titleEn.toLowerCase().includes(q) ||
        sub.titleUr.toLowerCase().includes(q) ||
        inst.toLowerCase().includes(q)
      );
    });
  }, [subjects, searchTerm, programFilter, semesterFilter, statusFilter, instructorMap]);

  const allFilteredSelected =
    filteredSubjects.length > 0 &&
    filteredSubjects.every((sub) => selectedSubjectIds.has(sub.id));
  const someFilteredSelected =
    filteredSubjects.some((sub) => selectedSubjectIds.has(sub.id)) && !allFilteredSelected;

  const toggleSelectAllFiltered = () => {
    setConfirmBatchDelete(false);
    setBatchDeleteError(null);
    setSelectedSubjectIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const sub of filteredSubjects) next.delete(sub.id);
      } else {
        for (const sub of filteredSubjects) next.add(sub.id);
      }
      return next;
    });
  };

  const toggleSubjectSelection = (subjectId: string) => {
    setConfirmBatchDelete(false);
    setBatchDeleteError(null);
    setSelectedSubjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  };

  const summary = useMemo(() => {
    let active = 0;
    let assigned = 0;
    let totalCredits = 0;
    for (const s of subjects) {
      if (s.isActive) active++;
      if (s.teacherUid) assigned++;
      totalCredits += s.creditHours;
    }
    return {
      total: subjects.length,
      active,
      assigned,
      totalCredits,
    };
  }, [subjects]);

  const formSemesterOptions = useMemo(() => {
    const selectedProg = programMap.get(formState.programId);
    const maxSem = selectedProg?.totalSemesters || 8;
    return Array.from({length: maxSem}, (_, idx) => idx + 1);
  }, [programMap, formState.programId]);

  const batchSemesterOptions = useMemo(() => {
    const selectedProg = programMap.get(batchDefaultProgramId);
    const maxSem = selectedProg?.totalSemesters || 8;
    return Array.from({length: maxSem}, (_, idx) => idx + 1);
  }, [programMap, batchDefaultProgramId]);

  const isSubjectSetupSelected = Boolean(formState.programId && formState.semesterNumber >= 1);
  const isBatchSubjectSetupSelected = Boolean(
    batchDefaultProgramId && batchDefaultSemester >= 1,
  );

  const openAddModal = (mode: 'manual' | 'batch' = 'manual') => {
    setEditingSubject(null);
    setAddMode(mode);
    setFormError(null);
    setBatchError(null);
    setFormState({
      ...EMPTY_FORM,
    });
    setBatchDefaultProgramId('');
    setBatchDefaultSemester(0);
    setBatchDefaultCredits(3);
    setBatchDefaultActive(true);
    setBatchRows([]);
    setBatchPasteText('');
    setModalOpen(true);
  };

  const openEditModal = (sub: SubjectRecord) => {
    setEditingSubject(sub);
    setAddMode('manual');
    setFormError(null);
    setFormState({
      code: sub.code,
      titleEn: sub.titleEn,
      titleUr: sub.titleUr,
      programId: sub.programId,
      semesterNumber: sub.semesterNumber,
      creditHours: sub.creditHours,
      teacherUid: sub.teacherUid || '',
      isActive: sub.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSubjectSetupSelected) {
      setFormError(t.subSelectProgramSemesterFirstHint);
      return;
    }
    if (formState.titleEn.trim().length < 2 && formState.titleUr.trim().length < 2) {
      setFormError(t.subTitleMutualHint);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingSubject) {
        await updateSubject(editingSubject.id, formState);
        if (editingSubject.teacherUid !== formState.teacherUid) {
          await syncTeacherAssignmentForSubject(editingSubject.id, formState.teacherUid);
        }
      } else {
        await createSubject(formState);
      }
      if (formState.teacherUid) {
        const assignedUser = usersList.find((u) => u.uid === formState.teacherUid);
        if (assignedUser) {
          const matchingTeacher = teachers.find(
            (tea) =>
              tea.email &&
              tea.email.toLowerCase() === assignedUser.email.toLowerCase() &&
              !tea.userUid,
          );
          if (matchingTeacher) {
            await linkTeacherUserAccount(matchingTeacher.id, assignedUser.uid);
          }
        }
      }
      setModalOpen(false);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineReassign = async (subjectId: string, nextTeacherUid: string) => {
    setAssigningSubjectId(subjectId);
    try {
      await assignSubjectTeacher(subjectId, nextTeacherUid);
      if (nextTeacherUid) {
        const assignedUser = usersList.find((u) => u.uid === nextTeacherUid);
        if (assignedUser) {
          const matchingTeacher = teachers.find(
            (tea) =>
              tea.email &&
              tea.email.toLowerCase() === assignedUser.email.toLowerCase() &&
              !tea.userUid,
          );
          if (matchingTeacher) {
            await linkTeacherUserAccount(matchingTeacher.id, assignedUser.uid);
          }
        }
      }
      setSubjects((prev) =>
        prev.map((s) => (s.id === subjectId ? {...s, teacherUid: nextTeacherUid} : s)),
      );
      setBannerSuccess(t.subReassignedToast);
      await onDataChanged();
    } finally {
      setAssigningSubjectId(null);
    }
  };

  const ingestGridIntoBatch = (grid: string[][]) => {
    const mapped = mapRowsWithAliases(grid, SUBJECT_FIELDS, SUBJECT_HEADER_ALIASES);
    if (mapped.length === 0) {
      setBatchError(t.batchNoValidRows);
      return;
    }
    const stamp = Date.now();
    const nextRows: ParsedSubjectRow[] = mapped.map((row, idx) => ({
      tempId: `srow_${stamp}_${idx}`,
      code: row.code.toUpperCase(),
      titleEn: row.titleEn,
      titleUr: row.titleUr,
      programRaw: row.program,
      semesterRaw: row.semesterNumber,
      creditHoursRaw: row.creditHours,
      instructorRaw: row.instructor,
      isActiveRaw: row.isActive,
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
      const code = row.code.trim().toUpperCase();
      const hasTitle = row.titleEn.trim().length >= 2 || row.titleUr.trim().length >= 2;
      const resolvedProgramId = resolveProgramId(row.programRaw, batchDefaultProgramId);
      const dedupeKey = `${resolvedProgramId}::${code}`;

      const maxSemForProg = programMap.get(resolvedProgramId)?.totalSemesters || 12;
      const parsedSem = Math.trunc(Number(row.semesterRaw));
      const semesterNumber =
        Number.isFinite(parsedSem) && parsedSem >= 1 && parsedSem <= maxSemForProg
          ? parsedSem
          : batchDefaultSemester;
      const parsedCredits = Math.trunc(Number(row.creditHoursRaw));
      const creditHours =
        Number.isFinite(parsedCredits) && parsedCredits >= 1 && parsedCredits <= 8
          ? parsedCredits
          : batchDefaultCredits;
      const teacherUid = resolveInstructorUid(row.instructorRaw);
      const isActive = parseIsActiveFlag(row.isActiveRaw, batchDefaultActive);

      let state: 'ready' | 'duplicate' | 'invalid' = 'ready';
      if (code.length < 2 || !hasTitle || !resolvedProgramId || semesterNumber < 1) {
        state = 'invalid';
      } else if (existingSubjectKeySet.has(dedupeKey) || seenInFile.has(dedupeKey)) {
        state = 'duplicate';
      }
      if (code && resolvedProgramId) {
        seenInFile.add(dedupeKey);
      }

      return {
        row,
        state,
        resolvedProgramId,
        semesterNumber,
        creditHours,
        teacherUid,
        isActive,
      };
    });
  }, [
    batchRows,
    resolveProgramId,
    batchDefaultProgramId,
    programMap,
    existingSubjectKeySet,
    batchDefaultSemester,
    batchDefaultCredits,
    resolveInstructorUid,
    batchDefaultActive,
  ]);

  const readyBatchCount = useMemo(
    () => evaluatedBatchRows.filter((item) => item.state === 'ready').length,
    [evaluatedBatchRows],
  );

  const handleSaveBatchSubjects = async () => {
    if (!isBatchSubjectSetupSelected) {
      setBatchError(t.subBatchSelectDefaultsFirstHint);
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
      const inputs: SubjectInput[] = readyItems.map(
        ({row, resolvedProgramId, semesterNumber, creditHours, teacherUid, isActive}) => ({
          code: row.code,
          titleEn: row.titleEn,
          titleUr: row.titleUr,
          programId: resolvedProgramId,
          semesterNumber,
          creditHours,
          teacherUid,
          isActive,
        }),
      );

      const res = await batchCreateSubjects(inputs, existingSubjectKeySet);
      setModalOpen(false);
      setBannerSuccess(
        `${t.batchSuccessSummary} (+${res.createdCount}${
          res.skippedCount > 0 ? ` / ${res.skippedCount} skipped` : ''
        })`,
      );
      await loadData();
      await onDataChanged();
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch import failed.');
    } finally {
      setBatchSaving(false);
    }
  };

  const handleDownloadSubjectExcelTemplate = () => {
    const progCode = programMap.get(batchDefaultProgramId)?.code || programs[0]?.code || 'BS-CS';
    const sampleSem = String(batchDefaultSemester >= 1 ? batchDefaultSemester : 1);
    const sampleCredits = String(batchDefaultCredits || 4);
    const sampleStatus = batchDefaultActive ? 'active' : 'inactive';
    const sampleTeacherEmail = instructors[0]?.email || '';
    downloadExcelTemplate(
      'courses_subjects_batch_template.xlsx',
      'Subjects',
      [
        'Course Code*',
        'Course Title (English)*',
        'Course Title (Urdu)',
        'BS Program',
        'Semester',
        'Credit Hours',
        'Assigned Instructor',
        'Status',
      ],
      [
        'CS-101',
        'Programming Fundamentals',
        'پروگرامنگ کے بنیادی اصول',
        progCode,
        sampleSem,
        sampleCredits,
        sampleTeacherEmail,
        sampleStatus,
      ],
    );
  };

  const handleDownloadSubjectWordTemplate = () => {
    const progCode = programMap.get(batchDefaultProgramId)?.code || programs[0]?.code || 'BS-CS';
    const sampleSem = String(batchDefaultSemester >= 1 ? batchDefaultSemester : 1);
    const sampleCredits = String(batchDefaultCredits || 4);
    const sampleStatus = batchDefaultActive ? 'active' : 'inactive';
    const sampleTeacherEmail = instructors[0]?.email || '';
    downloadWordTemplate(
      'courses_subjects_batch_template.doc',
      'BS Curriculum & Courses Batch Template',
      'Add your annual or semester-wise courses in this Word table. Course Code* and at least one Title (English or Urdu) are required; leave Instructor blank to assign later.',
      [
        'Course Code*',
        'Course Title (English)*',
        'Course Title (Urdu)',
        'BS Program',
        'Semester',
        'Credit Hours',
        'Assigned Instructor',
        'Status',
      ],
      [
        'CS-101',
        'Programming Fundamentals',
        'پروگرامنگ کے بنیادی اصول',
        progCode,
        sampleSem,
        sampleCredits,
        sampleTeacherEmail,
        sampleStatus,
      ],
    );
  };

  const handleDelete = async (subjectId: string) => {
    setDeletingId(subjectId);
    try {
      await deleteSubject(subjectId);
      setConfirmDeleteId(null);
      await loadData();
      await onDataChanged();
    } finally {
      setDeletingId(null);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedSubjectIds.size === 0) return;
    setBatchDeleting(true);
    setBatchDeleteError(null);
    try {
      const deletedCount = await batchDeleteSubjects(Array.from(selectedSubjectIds));
      setSelectedSubjectIds(new Set());
      setConfirmBatchDelete(false);
      setBannerSuccess(`${t.batchDeleteSuccess} (${deletedCount})`);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setBatchDeleteError(
        err instanceof Error ? err.message : 'Failed to delete selected subjects.',
      );
    } finally {
      setBatchDeleting(false);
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
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.subTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.subSubtitle}</p>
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
            <span>{t.subAddSubject}</span>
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
          <p className="text-sm text-amber-900">{t.subNeedProgramNotice}</p>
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
          {label: t.subTotalSubjects, value: summary.total},
          {label: t.subActiveSubjects, value: summary.active},
          {label: t.subAssignedCount, value: summary.assigned},
          {label: t.subTotalCredits, value: summary.totalCredits},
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
        <div className="lg:col-span-5 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.subSearchPlaceholder}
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
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">{t.smAllStatuses}</option>
            <option value="active">{t.subActive}</option>
            <option value="inactive">{t.subInactive}</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Action Bar */}
      {selectedSubjectIds.size > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-red-900 tabular-nums">
              {selectedSubjectIds.size} {t.batchSelectedCount}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedSubjectIds(new Set());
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
                  {t.smBatchDeleteSelected} ({selectedSubjectIds.size})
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
        ) : filteredSubjects.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.subEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.subEmptyDesc}</p>
            {programs.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddModal('manual')}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.subAddSubject}</span>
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
                    <th className="px-4 py-3 text-start font-medium">{t.subCode}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subTitleEn}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.subSemester}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.subCreditHours}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subInstructor}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubjects.map((sub) => {
                    const prog = programMap.get(sub.programId);
                    const primaryTitle = language === 'ur' ? sub.titleUr : sub.titleEn;
                    const secondaryTitle = language === 'ur' ? sub.titleEn : sub.titleUr;
                    const isSelected = selectedSubjectIds.has(sub.id);

                    return (
                      <tr
                        key={sub.id}
                        className={isSelected ? 'bg-teal-50/50 hover:bg-teal-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={`${sub.code} ${primaryTitle}`}
                            checked={isSelected}
                            onChange={() => toggleSubjectSelection(sub.id)}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {sub.code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{primaryTitle}</div>
                          {secondaryTitle && secondaryTitle !== primaryTitle && (
                            <div className="text-xs text-slate-500">{secondaryTitle}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {prog?.code || sub.programId}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-800">
                          {sub.semesterNumber}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                          {sub.creditHours}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <select
                            aria-label={`${t.subAssignTeacherInline} (${sub.code})`}
                            disabled={assigningSubjectId === sub.id}
                            value={sub.teacherUid || ''}
                            onChange={(e) => void handleInlineReassign(sub.id, e.target.value)}
                            className="w-full max-w-[230px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                          >
                            <option value="">{t.subUnassigned}</option>
                            {instructors.map((inst) => (
                              <option key={inst.uid} value={inst.uid}>
                                {inst.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              sub.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {sub.isActive ? t.subActive : t.subInactive}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {confirmDeleteId === sub.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === sub.id}
                                onClick={() => void handleDelete(sub.id)}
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
                                onClick={() => openEditModal(sub)}
                                title={t.subEditSubject}
                                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(sub.id)}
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
                    {t.batchSelectAll} ({filteredSubjects.length})
                  </span>
                </label>
              </div>
              {filteredSubjects.map((sub) => {
                const prog = programMap.get(sub.programId);
                const isSelected = selectedSubjectIds.has(sub.id);
                return (
                  <div
                    key={sub.id}
                    className={`p-4 space-y-2.5 ${isSelected ? 'bg-teal-50/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          aria-label={`${sub.code} ${language === 'ur' ? sub.titleUr : sub.titleEn}`}
                          checked={isSelected}
                          onChange={() => toggleSubjectSelection(sub.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer shrink-0"
                        />
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">{sub.code}</p>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {language === 'ur' ? sub.titleUr : sub.titleEn}
                          </h3>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          sub.isActive ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {sub.isActive ? t.subActive : t.subInactive}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span>{prog?.code || sub.programId}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.smSemesterPrefix} {sub.semesterNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.subCreditHours}: {sub.creditHours}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {t.subInstructor}
                      </label>
                      <select
                        disabled={assigningSubjectId === sub.id}
                        value={sub.teacherUid || ''}
                        onChange={(e) => void handleInlineReassign(sub.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="">{t.subUnassigned}</option>
                        {instructors.map((inst) => (
                          <option key={inst.uid} value={inst.uid}>
                            {inst.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(sub)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.subEditSubject}
                      </button>
                      {confirmDeleteId === sub.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(sub.id)}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          {t.smConfirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sub.id)}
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
              !editingSubject && addMode === 'batch' ? 'max-w-5xl' : 'max-w-2xl'
            } rounded-xl border border-slate-200 bg-white p-6 my-8 max-h-[92vh] overflow-y-auto`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingSubject
                  ? t.subEditSubject
                  : addMode === 'batch'
                    ? t.batchTabBulk
                    : t.subAddSubject}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editingSubject && addMode === 'batch' ? (
              <div className="mt-5 space-y-5">
                {batchError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    {batchError}
                  </div>
                )}

                {/* Step 1: Defaults at the very top (unlocks Excel/Word upload & paste) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    {t.subBatchDefaultsHeading}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        {t.subProgram} *
                      </label>
                      <select
                        required
                        value={batchDefaultProgramId}
                        onChange={(e) => {
                          const nextProgramId = e.target.value;
                          const nextProg = programMap.get(nextProgramId);
                          const maxSem = nextProg?.totalSemesters || 8;
                          setBatchDefaultProgramId(nextProgramId);
                          setBatchDefaultSemester((prev) =>
                            !nextProgramId || prev > maxSem ? 0 : prev,
                          );
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.smSelectProgramPlaceholder}</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        {t.subSemester} *
                      </label>
                      <select
                        required
                        disabled={!batchDefaultProgramId}
                        value={batchDefaultSemester}
                        onChange={(e) => setBatchDefaultSemester(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value={0}>{t.smSelectSemesterPlaceholder}</option>
                        {batchSemesterOptions.map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        {t.subCreditHours}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={batchDefaultCredits}
                        onChange={(e) => setBatchDefaultCredits(Number(e.target.value) || 3)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        {t.subStatus}
                      </label>
                      <select
                        value={batchDefaultActive ? 'active' : 'inactive'}
                        onChange={(e) => setBatchDefaultActive(e.target.value === 'active')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="active">{t.subActive}</option>
                        <option value="inactive">{t.subInactive}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {!isBatchSubjectSetupSelected ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 leading-relaxed">
                    {t.subBatchSelectDefaultsFirstHint}
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                    {t.batchRequiredSubjectHint}
                  </div>
                )}

                {/* Step 2: File Upload & Paste (unlocked once Program & Semester are chosen) */}
                <div
                  className={`grid gap-4 lg:grid-cols-12 transition-opacity ${
                    !isBatchSubjectSetupSelected ? 'opacity-60' : ''
                  }`}
                >
                  <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="text-xs font-semibold text-slate-800">
                      {t.batchUploadLabel}
                    </div>
                    <p className="text-xs text-slate-500">{t.batchUploadHint}</p>

                    <label
                      className={`flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium ${
                        isBatchSubjectSetupSelected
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
                        disabled={!isBatchSubjectSetupSelected || batchFileBusy}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadSubjectExcelTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span>{t.batchDownloadExcel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSubjectWordTemplate}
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
                      disabled={!isBatchSubjectSetupSelected}
                      value={batchPasteText}
                      onChange={(e) => setBatchPasteText(e.target.value)}
                      placeholder={t.batchPastePlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleLoadPastedText}
                        disabled={!isBatchSubjectSetupSelected || !batchPasteText.trim()}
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
                            <th className="px-3 py-2 text-start font-medium">{t.subCode}*</th>
                            <th className="px-3 py-2 text-start font-medium">{t.subTitleEn}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.subTitleUr}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.subProgram}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.subSemester}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.subCreditHours}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.subInstructor}</th>
                            <th className="px-3 py-2 text-start font-medium">{t.subStatus}</th>
                            <th className="px-3 py-2 text-end font-medium">{t.tmActions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {evaluatedBatchRows.map((item, idx) => {
                            const prog = programMap.get(item.resolvedProgramId);
                            const inst = item.teacherUid
                              ? instructorMap.get(item.teacherUid)?.name
                              : t.subUnassigned;
                            return (
                              <tr key={item.row.tempId} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 tabular-nums text-slate-500">{idx + 1}</td>
                                <td className="px-3 py-2 font-mono font-semibold text-teal-800">
                                  {item.row.code || '—'}
                                </td>
                                <td className="px-3 py-2 font-medium text-slate-900">
                                  {item.row.titleEn || item.row.titleUr || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-600" dir="rtl">
                                  {item.row.titleUr || item.row.titleEn || '—'}
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {prog?.code || item.resolvedProgramId}
                                </td>
                                <td className="px-3 py-2 text-end tabular-nums">
                                  {item.semesterNumber}
                                </td>
                                <td className="px-3 py-2 text-end tabular-nums">
                                  {item.creditHours}
                                </td>
                                <td className="px-3 py-2 text-slate-600">{inst}</td>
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
                    onClick={() => void handleSaveBatchSubjects()}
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

                {/* Step 1: BS Program, Semester, Credit Hours & Status first */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
                    <div className="lg:col-span-5">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.subProgram} *
                      </label>
                      <select
                        required
                        value={formState.programId}
                        onChange={(e) => {
                          const nextProgramId = e.target.value;
                          const nextProg = programMap.get(nextProgramId);
                          const maxSem = nextProg?.totalSemesters || 8;
                          setFormState((prev) => ({
                            ...prev,
                            programId: nextProgramId,
                            semesterNumber:
                              !nextProgramId || prev.semesterNumber > maxSem
                                ? 0
                                : prev.semesterNumber,
                          }));
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">{t.smSelectProgramPlaceholder}</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.subSemester} *
                      </label>
                      <select
                        required
                        disabled={!formState.programId}
                        value={formState.semesterNumber}
                        onChange={(e) =>
                          setFormState({...formState, semesterNumber: Number(e.target.value)})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value={0}>{t.smSelectSemesterPlaceholder}</option>
                        {formSemesterOptions.map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.subCreditHours} *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        required
                        value={formState.creditHours}
                        onChange={(e) =>
                          setFormState({...formState, creditHours: Number(e.target.value)})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.subStatus}
                      </label>
                      <select
                        value={formState.isActive ? 'active' : 'inactive'}
                        onChange={(e) =>
                          setFormState({...formState, isActive: e.target.value === 'active'})
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="active">{t.subActive}</option>
                        <option value="inactive">{t.subInactive}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {!isSubjectSetupSelected ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    {t.subSelectProgramSemesterFirstHint}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">{t.subTitleMutualHint}</p>
                )}

                {/* Step 2: Remaining course details (unlocked once BS Program & Semester are chosen) */}
                <div
                  className={`grid gap-4 sm:grid-cols-2 transition-opacity ${
                    !isSubjectSetupSelected ? 'opacity-60' : ''
                  }`}
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.subCode} *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isSubjectSetupSelected}
                      maxLength={FIELD_LIMITS.subjectCodeMax}
                      value={formState.code}
                      onChange={(e) =>
                        setFormState({...formState, code: e.target.value.toUpperCase()})
                      }
                      placeholder="CS-101"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.subInstructor}
                    </label>
                    <select
                      disabled={!isSubjectSetupSelected}
                      value={formState.teacherUid}
                      onChange={(e) => setFormState({...formState, teacherUid: e.target.value})}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    >
                      <option value="">{t.subUnassigned}</option>
                      {instructors.map((inst) => (
                        <option key={inst.uid} value={inst.uid}>
                          {inst.name} ({inst.meta})
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500">{t.subTeacherLinkHint}</p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.subTitleEn}
                    </label>
                    <input
                      type="text"
                      disabled={!isSubjectSetupSelected}
                      maxLength={FIELD_LIMITS.subjectTitleMax}
                      value={formState.titleEn}
                      onChange={(e) => setFormState({...formState, titleEn: e.target.value})}
                      placeholder="Programming Fundamentals"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.subTitleUr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      disabled={!isSubjectSetupSelected}
                      maxLength={FIELD_LIMITS.subjectTitleMax}
                      value={formState.titleUr}
                      onChange={(e) => setFormState({...formState, titleUr: e.target.value})}
                      placeholder="پروگرامنگ کے بنیادی اصول"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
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
                    disabled={saving || !isSubjectSetupSelected}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t.subSaveSubject}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
