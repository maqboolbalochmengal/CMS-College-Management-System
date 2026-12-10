import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardEdit,
  Eye,
  GraduationCap,
  Lock,
  Plus,
  Search,
  Send,
  Sparkles,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  bulkEnrollStudentsForSubject,
  createExam,
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
  listEnrollmentsForTeacher,
  listExamsForTeacher,
  setExamPublishedState,
} from '../firebase/examEnrollmentService';
import {
  adminSetExamMarksStatus,
  computeGradeFromMarks,
  listAllMarksAdmin,
  listMarksForTeacher,
  MarkEntryInput,
  saveExamMarksBatch,
} from '../firebase/marksService';
import {listStudents} from '../firebase/studentService';
import {
  listAllSubjectsAdmin,
  listAssignedSubjectsForTeacher,
} from '../firebase/subjectService';
import {TranslationPack} from '../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  EnrollmentRecord,
  ExamRecord,
  ExamType,
  getSubjectDisplayTitle,
  LanguageCode,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
  TeacherRecord,
} from '../types/cms';

interface MarksEntryWorkspaceProps {
  t: TranslationPack;
  language: LanguageCode;
  mode: 'admin' | 'teacher';
  currentUserUid: string;
  scopedTeacherIds?: string[];
  initialTab?: 'entry' | 'submission';
  initialSubjectId?: string;
  programs?: BSProgram[];
  semesters?: AcademicSemester[];
  teachers?: TeacherRecord[];
  onNavigateToSection?: (section: string) => void;
  onDataChanged?: () => Promise<void>;
}

export const MarksEntryWorkspace: React.FC<MarksEntryWorkspaceProps> = ({
  t,
  language,
  mode,
  currentUserUid,
  scopedTeacherIds,
  initialTab = 'entry',
  initialSubjectId,
  programs = [],
  semesters = [],
  teachers = [],
  onNavigateToSection,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'entry' | 'submission'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const [allExams, setAllExams] = useState<ExamRecord[]>([]);
  const [allSubjects, setAllSubjects] = useState<SubjectRecord[]>([]);
  const [allEnrollments, setAllEnrollments] = useState<EnrollmentRecord[]>([]);
  const [allMarks, setAllMarks] = useState<MarkRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);

  // Discipline, semester & subject cascading filters
  const [programFilter, setProgramFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [chosenSubjectId, setChosenSubjectId] = useState(initialSubjectId || '');
  const [creatingExamBusy, setCreatingExamBusy] = useState(false);
  const [enrollingRoster, setEnrollingRoster] = useState(false);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<'draft' | 'lock' | 'publish' | null>(null);
  const [confirmLockExamId, setConfirmLockExamId] = useState<string | null>(null);
  const [submissionBusyExamId, setSubmissionBusyExamId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (mode === 'admin') {
        const [exms, subs, enrs, mrks, stus] = await Promise.all([
          listAllExamsAdmin(),
          listAllSubjectsAdmin(),
          listAllEnrollmentsAdmin(),
          listAllMarksAdmin(),
          listStudents(),
        ]);
        setAllExams(exms);
        setAllSubjects(subs);
        setAllEnrollments(enrs);
        setAllMarks(mrks);
        setStudents(stus);
      } else {
        const [exms, subs, enrs, mrks] = await Promise.all([
          listExamsForTeacher(currentUserUid),
          listAssignedSubjectsForTeacher(currentUserUid),
          listEnrollmentsForTeacher(currentUserUid),
          listMarksForTeacher(currentUserUid),
        ]);
        setAllExams(exms);
        setAllSubjects(subs);
        setAllEnrollments(enrs);
        setAllMarks(mrks);
        setStudents([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load marks data.');
    } finally {
      setLoading(false);
    }
  }, [mode, currentUserUid]);

  const subjects = useMemo(() => {
    if (scopedTeacherIds === undefined) return allSubjects;
    return allSubjects.filter((s) => scopedTeacherIds.includes(s.teacherUid));
  }, [allSubjects, scopedTeacherIds]);

  const scopedSubjectIds = useMemo(() => new Set(subjects.map((s) => s.id)), [subjects]);

  const exams = useMemo(() => {
    if (scopedTeacherIds === undefined) return allExams;
    return allExams.filter((ex) => scopedSubjectIds.has(ex.subjectId));
  }, [allExams, scopedTeacherIds, scopedSubjectIds]);

  const enrollments = useMemo(() => {
    if (scopedTeacherIds === undefined) return allEnrollments;
    return allEnrollments.filter((enr) => scopedSubjectIds.has(enr.subjectId));
  }, [allEnrollments, scopedTeacherIds, scopedSubjectIds]);

  const scopedExamIds = useMemo(() => new Set(exams.map((ex) => ex.id)), [exams]);

  const marks = useMemo(() => {
    if (scopedTeacherIds === undefined) return allMarks;
    return allMarks.filter((m) => scopedExamIds.has(m.examId));
  }, [allMarks, scopedTeacherIds, scopedExamIds]);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (programFilter !== 'all' && s.programId !== programFilter) return false;
      if (semesterFilter !== 'all' && String(s.semesterNumber) !== semesterFilter) return false;
      if (teacherFilter !== 'all' && s.teacherUid !== teacherFilter) return false;
      return true;
    });
  }, [subjects, programFilter, semesterFilter, teacherFilter]);

  const activeSubjectId = useMemo(() => {
    if (chosenSubjectId && filteredSubjects.some((s) => s.id === chosenSubjectId)) {
      return chosenSubjectId;
    }
    return filteredSubjects[0]?.id || '';
  }, [chosenSubjectId, filteredSubjects]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSubjectId) || null,
    [subjects, activeSubjectId],
  );

  const examsForActiveSubject = useMemo(() => {
    if (!activeSubjectId) return [];
    return exams.filter((e) => e.subjectId === activeSubjectId);
  }, [exams, activeSubjectId]);

  useEffect(() => {
    if (examsForActiveSubject.length === 0) {
      setSelectedExamId('');
      return;
    }
    if (examsForActiveSubject.some((e) => e.id === selectedExamId)) return;
    setSelectedExamId(examsForActiveSubject[0].id);
  }, [examsForActiveSubject, selectedExamId]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const semesterMap = useMemo(() => {
    const map = new Map<string, AcademicSemester>();
    for (const s of semesters) map.set(s.id, s);
    return map;
  }, [semesters]);

  const teacherMap = useMemo(() => {
    const map = new Map<string, TeacherRecord>();
    for (const tea of teachers) {
      if (tea.userUid) map.set(tea.userUid, tea);
      map.set(tea.id, tea);
    }
    return map;
  }, [teachers]);

  const studentByIdMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) || null,
    [exams, selectedExamId],
  );

  // 1. Explicit enrollments for activeSubject
  const explicitEnrollments = useMemo(() => {
    if (!activeSubjectId) return [];
    return enrollments.filter(
      (enr) => enr.subjectId === activeSubjectId && enr.status !== 'dropped',
    );
  }, [enrollments, activeSubjectId]);

  const programAliasMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of programs) {
      const pid = p.id.toLowerCase();
      const pcode = p.code.toLowerCase();
      map.set(pid, pid);
      map.set(pcode, pid);
    }
    return map;
  }, [programs]);

  // 2. Candidate eligible students from students database matching program & semester
  const candidateEligibleStudents = useMemo(() => {
    if (!activeSubject || students.length === 0) return [];
    const sProgRaw = (activeSubject.programId || '').trim().toLowerCase();
    const sProgNorm = programAliasMap.get(sProgRaw) || sProgRaw;

    return students
      .filter((stu) => {
        const stuProgRaw = (stu.programId || '').trim().toLowerCase();
        const stuProgNorm = programAliasMap.get(stuProgRaw) || stuProgRaw;
        const matchesProgram = !sProgNorm || !stuProgNorm || sProgNorm === stuProgNorm;
        const matchesSemester =
          Number(stu.currentSemester) === Number(activeSubject.semesterNumber);
        const isActive = !stu.status || stu.status.toLowerCase() === 'active';
        return matchesProgram && matchesSemester && isActive;
      })
      .sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
  }, [activeSubject, students, programAliasMap]);

  const studentsSemesterSummary = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const s of students) {
      const sem = Number(s.currentSemester) || 0;
      counts[sem] = (counts[sem] || 0) + 1;
    }
    return counts;
  }, [students]);

  const isAutoDiscoveredRoster =
    explicitEnrollments.length === 0 && candidateEligibleStudents.length > 0;

  // Active enrolled roster matching selected exam (subject + semester)
  const examRoster = useMemo(() => {
    if (explicitEnrollments.length > 0) {
      return explicitEnrollments.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
    }
    if (!activeSubject) return [];
    const matchingSem = semesters.find((s) => s.semesterNumber === activeSubject.semesterNumber);
    return candidateEligibleStudents.map((stu) => ({
      id: `synth_${stu.id}_${activeSubject.id}`,
      studentId: stu.id,
      studentUid: stu.userUid || '',
      studentName: stu.fullName || stu.rollNumber,
      rollNumber: stu.rollNumber,
      subjectId: activeSubject.id,
      teacherUid: activeSubject.teacherUid || '',
      semesterId: matchingSem?.id || `sem-${activeSubject.semesterNumber}`,
      status: 'enrolled' as const,
    }));
  }, [explicitEnrollments, candidateEligibleStudents, activeSubject, semesters]);

  const marksForSelectedExam = useMemo(() => {
    const map = new Map<string, MarkRecord>();
    if (!selectedExam) return map;
    for (const m of marks) {
      if (m.examId === selectedExam.id) {
        map.set(m.studentId, m);
      }
    }
    return map;
  }, [marks, selectedExam]);

  // Sync draft numeric strings when selected exam or marks load changes
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const enr of examRoster) {
      const existing = marksForSelectedExam.get(enr.studentId);
      next[enr.studentId] = existing !== undefined ? String(existing.obtainedMarks) : '';
    }
    setDraftScores(next);
    setConfirmLockExamId(null);
  }, [examRoster, marksForSelectedExam]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return examRoster;
    return examRoster.filter(
      (enr) =>
        enr.rollNumber.toLowerCase().includes(q) ||
        enr.studentName.toLowerCase().includes(q),
    );
  }, [examRoster, searchQuery]);

  const overallKpis = useMemo(() => {
    const entered = marks.length;
    let locked = 0;
    let published = 0;
    let pctSum = 0;
    for (const m of marks) {
      if (m.isLocked) locked++;
      if (m.isPublished) published++;
      pctSum += m.maxMarks > 0 ? (m.obtainedMarks / m.maxMarks) * 100 : 0;
    }
    const avgPct = entered > 0 ? Math.round((pctSum / entered) * 10) / 10 : 0;
    return {entered, locked, published, avgPct};
  }, [marks]);

  const allSelectedExamLockedForTeacher = useMemo(() => {
    if (mode !== 'teacher' || examRoster.length === 0) return false;
    let anyEntered = false;
    let allLocked = true;
    for (const enr of examRoster) {
      const m = marksForSelectedExam.get(enr.studentId);
      if (m) {
        anyEntered = true;
        if (!m.isLocked) allLocked = false;
      } else {
        allLocked = false;
      }
    }
    return anyEntered && allLocked;
  }, [mode, examRoster, marksForSelectedExam]);

  const enteredEntriesCountInDraft = useMemo(() => {
    let count = 0;
    for (const enr of examRoster) {
      const raw = (draftScores[enr.studentId] ?? '').trim();
      if (raw !== '' && !Number.isNaN(Number(raw))) {
        count++;
      }
    }
    return count;
  }, [examRoster, draftScores]);

  const examSummaries = useMemo(() => {
    return exams.map((ex) => {
      const roster = enrollments.filter(
        (enr) =>
          enr.subjectId === ex.subjectId &&
          enr.semesterId === ex.semesterId &&
          enr.status !== 'dropped',
      );
      const examMarks = marks.filter((m) => m.examId === ex.id);
      const lockedCount = examMarks.filter((m) => m.isLocked).length;
      const publishedCount = examMarks.filter((m) => m.isPublished).length;
      const avgPct =
        examMarks.length > 0
          ? Math.round(
              (examMarks.reduce((sum, m) => sum + (m.maxMarks > 0 ? (m.obtainedMarks / m.maxMarks) * 100 : 0), 0) /
                examMarks.length) *
                10,
            ) / 10
          : 0;

      return {
        exam: ex,
        rosterCount: roster.length,
        examMarks,
        enteredCount: examMarks.length,
        lockedCount,
        publishedCount,
        avgPct,
      };
    });
  }, [exams, enrollments, marks]);

  const examTypeLabel = (type: ExamType) => {
    switch (type) {
      case 'sessional':
        return t.exmTypeSessional;
      case 'midterm':
        return t.exmTypeMidterm;
      case 'final':
        return t.exmTypeFinal;
      case 'practical':
        return t.exmTypePractical;
    }
  };

  const buildEntriesPayload = (): MarkEntryInput[] => {
    if (!selectedExam) return [];
    const list: MarkEntryInput[] = [];
    for (const enr of examRoster) {
      const raw = (draftScores[enr.studentId] ?? '').trim();
      if (raw === '') continue;
      const parsed = Number(raw);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > selectedExam.maxMarks) {
        throw new Error(
          `${enr.rollNumber}: ${t.mrkObtainedMarks} must be between 0 and ${selectedExam.maxMarks}.`,
        );
      }
      const stu = studentByIdMap.get(enr.studentId);
      list.push({
        studentId: enr.studentId,
        studentUid: stu?.userUid || enr.studentUid || '',
        obtainedMarks: parsed,
        existingRecord: marksForSelectedExam.get(enr.studentId),
      });
    }
    return list;
  };

  function getTodayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const handleQuickCreateExam = async (examType: ExamType, maxMarks: number) => {
    if (!activeSubject) return;
    setCreatingExamBusy(true);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      const matchingSem = semesters.find((s) => s.semesterNumber === activeSubject.semesterNumber);
      const semId = matchingSem?.id || semesters[0]?.id || `sem-${activeSubject.semesterNumber}`;
      const newExamId = await createExam({
        subjectId: activeSubject.id,
        semesterId: semId,
        teacherUid: activeSubject.teacherUid || currentUserUid,
        examType,
        maxMarks,
        examDate: getTodayIso(),
        isPublished: false,
      });

      if (candidateEligibleStudents.length > 0 && explicitEnrollments.length === 0) {
        const existingEnrollmentIds = new Set(
          enrollments.filter((e) => e.subjectId === activeSubject.id).map((e) => e.id),
        );
        await bulkEnrollStudentsForSubject(
          activeSubject,
          semId,
          candidateEligibleStudents,
          existingEnrollmentIds,
        );
      }

      await loadData();
      if (onDataChanged) await onDataChanged();
      setSelectedExamId(newExamId);
      setBannerMsg(t.mrkExamCreatedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create examination.');
    } finally {
      setCreatingExamBusy(false);
    }
  };

  const handleBulkEnrollNow = async () => {
    if (!activeSubject || candidateEligibleStudents.length === 0) return;
    setEnrollingRoster(true);
    setErrorMsg(null);
    try {
      const existingEnrollmentIds = new Set(
        enrollments.filter((e) => e.subjectId === activeSubject.id).map((e) => e.id),
      );
      const matchingSem = semesters.find((s) => s.semesterNumber === activeSubject.semesterNumber);
      const semId = matchingSem?.id || semesters[0]?.id || `sem-${activeSubject.semesterNumber}`;
      await bulkEnrollStudentsForSubject(
        activeSubject,
        semId,
        candidateEligibleStudents,
        existingEnrollmentIds,
      );
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(t.attEnrolledSuccess);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to enroll class.');
    } finally {
      setEnrollingRoster(false);
    }
  };

  const handleSaveSheet = async (lockOnSave: boolean) => {
    if (!selectedExam) return;
    setErrorMsg(null);
    setBannerMsg(null);
    let entries: MarkEntryInput[];
    try {
      entries = buildEntriesPayload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid marks value.');
      return;
    }
    if (entries.length === 0) {
      setErrorMsg(`Please enter marks for at least one student first.`);
      return;
    }

    setBusyAction(lockOnSave ? 'lock' : 'draft');
    try {
      if (
        mode === 'admin' &&
        activeSubject &&
        candidateEligibleStudents.length > 0 &&
        explicitEnrollments.length === 0
      ) {
        const existingEnrollmentIds = new Set(
          enrollments.filter((e) => e.subjectId === activeSubject.id).map((e) => e.id),
        );
        const matchingSem = semesters.find(
          (s) => s.semesterNumber === activeSubject.semesterNumber,
        );
        const semId =
          matchingSem?.id || semesters[0]?.id || `sem-${activeSubject.semesterNumber}`;
        await bulkEnrollStudentsForSubject(
          activeSubject,
          semId,
          candidateEligibleStudents,
          existingEnrollmentIds,
        );
      }

      await saveExamMarksBatch({
        exam: selectedExam,
        entries,
        actorRole: mode,
        actorUid: currentUserUid,
        lockOnSave,
      });
      setConfirmLockExamId(null);
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(lockOnSave ? t.mrkSubmittedMsg : t.mrkSavedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdminPublishExam = async (
    exam: ExamRecord,
    examMarks: MarkRecord[],
    publish: boolean,
  ) => {
    setSubmissionBusyExamId(exam.id);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      await adminSetExamMarksStatus({
        records: examMarks,
        isPublished: publish,
        isLocked: publish ? true : examMarks.every((m) => m.isLocked),
      });
      if (publish && !exam.isPublished) {
        await setExamPublishedState(exam.id, true);
      }
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(publish ? t.mrkPublishedMsg : t.mrkSavedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update publishing status.');
    } finally {
      setSubmissionBusyExamId(null);
    }
  };

  const handleAdminUnlockExam = async (examId: string, examMarks: MarkRecord[]) => {
    setSubmissionBusyExamId(examId);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      await adminSetExamMarksStatus({
        records: examMarks,
        isPublished: false,
        isLocked: false,
      });
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(t.mrkUnlockedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to unlock marks.');
    } finally {
      setSubmissionBusyExamId(null);
    }
  };

  const handleTeacherLockExamRow = async (examId: string, examMarks: MarkRecord[]) => {
    setSubmissionBusyExamId(examId);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      const targetExam = exams.find((e) => e.id === examId);
      if (!targetExam) return;
      const unlocked = examMarks.filter((m) => !m.isLocked);
      if (unlocked.length === 0) return;

      await saveExamMarksBatch({
        exam: targetExam,
        entries: unlocked.map((m) => ({
          studentId: m.studentId,
          studentUid: m.studentUid,
          obtainedMarks: m.obtainedMarks,
          existingRecord: m,
        })),
        actorRole: 'teacher',
        actorUid: currentUserUid,
        lockOnSave: true,
      });
      setConfirmLockExamId(null);
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(t.mrkSubmittedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to lock exam submission.');
    } finally {
      setSubmissionBusyExamId(null);
    }
  };

  const headerSubtitle =
    mode === 'admin'
      ? t.mrkAdminSubtitle
      : activeTab === 'submission'
        ? t.mrkSubmissionSubtitle
        : t.mrkTeacherSubtitle;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.mrkTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{headerSubtitle}</p>
        </div>

        {activeTab === 'entry' && selectedExam && examRoster.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={
                busyAction !== null ||
                enteredEntriesCountInDraft === 0 ||
                allSelectedExamLockedForTeacher
              }
              onClick={() => void handleSaveSheet(false)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>{busyAction === 'draft' ? t.mrkSaving : t.mrkSaveDraft}</span>
            </button>

            {confirmLockExamId === selectedExam.id ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5">
                <span className="text-xs font-medium text-amber-900">{t.mrkSubmitLock}?</span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleSaveSheet(true)}
                  className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  {busyAction === 'lock' ? t.mrkSubmitting : t.mrkSubmitLock}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLockExamId(null)}
                  className="text-xs font-medium text-slate-600 hover:underline cursor-pointer"
                >
                  {t.smCancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={
                  busyAction !== null ||
                  enteredEntriesCountInDraft === 0 ||
                  allSelectedExamLockedForTeacher
                }
                onClick={() => setConfirmLockExamId(selectedExam.id)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{t.mrkSubmitLock}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Feedback & Errors */}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {bannerMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.mrkTotalEntriesKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : overallKpis.entered}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.mrkLockedCountKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-sky-700 tabular-nums">
            {loading ? '—' : overallKpis.locked}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.mrkPublishedCountKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '—' : overallKpis.published}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.mrkClassAvgKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : `${overallKpis.avgPct}%`}
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setActiveTab('entry')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'entry'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardEdit className="h-4 w-4" aria-hidden="true" />
          <span>{t.mrkTabEntry}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submission')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'submission'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>
            {t.mrkTabSubmission} ({exams.length})
          </span>
        </button>
      </div>

      {activeTab === 'entry' ? (
        <div className="space-y-4">
          {/* Program, Semester, Subject & Exam Filter Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            {/* Cascading Program & Semester & Teacher Filters */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pb-3 border-b border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.mrkFilterProgram}
                </label>
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.mrkAllPrograms}</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.mrkFilterSemester}
                </label>
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.mrkAllSemesters}</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                    <option key={num} value={String(num)}>
                      {language === 'ur' ? `سمسٹر ${num}` : `Semester ${num}`}
                    </option>
                  ))}
                </select>
              </div>

              {mode === 'admin' && teachers.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.navTeachers}
                  </label>
                  <select
                    value={teacherFilter}
                    onChange={(e) => setTeacherFilter(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="all">{t.raFilterAll}</option>
                    {teachers.map((tea) => (
                      <option key={tea.id} value={tea.userUid || tea.id}>
                        {tea.fullName}
                        {tea.designation ? ` (${tea.designation})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Subject Selector & Exam / Student Search */}
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.mrkFilterSubject}
                </label>
                <select
                  value={activeSubjectId}
                  onChange={(e) => setChosenSubjectId(e.target.value)}
                  disabled={filteredSubjects.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                >
                  {filteredSubjects.length === 0 ? (
                    <option value="">{t.attNoSubjectsDesc}</option>
                  ) : (
                    filteredSubjects.map((sub) => {
                      const tea = sub.teacherUid ? teacherMap.get(sub.teacherUid) : undefined;
                      return (
                        <option key={sub.id} value={sub.id}>
                          {sub.code} · {getSubjectDisplayTitle(sub, language)}
                          {tea ? ` (${tea.fullName})` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              {examsForActiveSubject.length > 0 ? (
                <>
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.mrkSelectExam}
                    </label>
                    <select
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      {examsForActiveSubject.map((ex) => {
                        const sem = semesterMap.get(ex.semesterId);
                        return (
                          <option key={ex.id} value={ex.id}>
                            {examTypeLabel(ex.examType)} ({ex.examDate}) · {t.exmMaxMarks}:{' '}
                            {ex.maxMarks}
                            {sem ? ` · ${sem.code}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {t.clsStudent}
                    </label>
                    <div className="relative">
                      <Search
                        className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.smSearchPlaceholder}
                        className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="md:col-span-7 flex flex-col justify-end">
                  <div className="rounded-lg border border-dashed border-teal-300 bg-teal-50/50 p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-teal-900">
                      {language === 'ur'
                        ? 'اس سبجیکٹ کے لیے فوری امتحان بنائیں:'
                        : 'Quick schedule an exam for this subject:'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={creatingExamBusy || !activeSubject}
                        onClick={() => void handleQuickCreateExam('midterm', 50)}
                        className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {t.mrkCreateMidtermBtn}
                      </button>
                      <button
                        type="button"
                        disabled={creatingExamBusy || !activeSubject}
                        onClick={() => void handleQuickCreateExam('final', 100)}
                        className="rounded-md bg-teal-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-900 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {t.mrkCreateFinalBtn}
                      </button>
                      <button
                        type="button"
                        disabled={creatingExamBusy || !activeSubject}
                        onClick={() => void handleQuickCreateExam('sessional', 25)}
                        className="rounded-md border border-teal-300 bg-white px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {t.mrkCreateSessionalBtn}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {selectedExam && allSelectedExamLockedForTeacher ? (
              <p className="text-xs font-medium text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                {t.mrkLockedBanner}
              </p>
            ) : (
              selectedExam &&
              mode === 'teacher' && (
                <p className="text-xs text-slate-500">{t.mrkLockWarning}</p>
              )
            )}
          </div>

          {/* Candidate roster alert banner */}
          {isAutoDiscoveredRoster && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-teal-950">
                    {t.mrkAutoFoundEligible} ({candidateEligibleStudents.length} {t.clsStudent})
                  </p>
                  <p className="mt-0.5 text-xs text-teal-800">
                    {activeSubject?.code} · {language === 'ur' ? 'سمسٹر' : 'Semester'}{' '}
                    {activeSubject?.semesterNumber}
                  </p>
                </div>
              </div>
              {mode === 'admin' && (
                <button
                  type="button"
                  onClick={() => void handleBulkEnrollNow()}
                  disabled={enrollingRoster}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{enrollingRoster ? t.attEnrolling : t.mrkQuickEnrollBtn}</span>
                </button>
              )}
            </div>
          )}

          {/* Marks Sheet Table / Cards */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : examsForActiveSubject.length === 0 ? (
              <div className="p-10 text-center max-w-md mx-auto space-y-3">
                <p className="text-sm font-medium text-slate-800">{t.mrkNoExamsDesc}</p>
                <p className="text-xs text-slate-500">
                  {language === 'ur'
                    ? 'اوپر دیے گئے بٹنوں پر کلک کر کے اس مضمون کے لیے فوری مڈٹرم یا فائنل امتحان بنائیں۔'
                    : 'Click one of the quick buttons above to schedule an exam for this subject and start entering marks.'}
                </p>
              </div>
            ) : filteredRoster.length === 0 || !selectedExam ? (
              <div className="p-8 sm:p-10 max-w-xl mx-auto text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-800 border border-teal-200">
                  <GraduationCap className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {t.attEnrollGuidanceTitle}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {t.attEnrollGuidanceDesc}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs text-slate-700 text-start space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="font-medium text-slate-600">{t.attTotalStudentsInDb}:</span>
                    <strong className="text-slate-900 font-semibold">{students.length}</strong>
                  </div>
                  {activeSubject && (
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="font-medium text-slate-600">
                        {language === 'ur' ? 'کورس اور سمسٹر:' : 'Course & Semester:'}
                      </span>
                      <strong className="text-teal-800 font-semibold">
                        {activeSubject.code} ({language === 'ur' ? 'سمسٹر' : 'Semester'}{' '}
                        {activeSubject.semesterNumber})
                      </strong>
                    </div>
                  )}
                  {candidateEligibleStudents.length > 0 ? (
                    <div className="flex items-center justify-between pt-1 text-emerald-800">
                      <span className="font-medium">{t.attEligibleReadyToEnroll}:</span>
                      <strong className="font-semibold">{candidateEligibleStudents.length}</strong>
                    </div>
                  ) : students.length > 0 ? (
                    <div className="pt-1 text-amber-800">
                      <p className="font-medium">{t.attMismatchSemNotice}</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {language === 'ur'
                          ? 'ڈیٹابیس میں موجود طلباء کے سمسٹرز: '
                          : 'Students currently in DB: '}
                        {Object.entries(studentsSemesterSummary)
                          .map(
                            ([sem, count]) =>
                              `${language === 'ur' ? 'سمسٹر' : 'Semester'} ${sem} (${count})`,
                          )
                          .join(' · ')}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {candidateEligibleStudents.length > 0 && mode === 'admin' ? (
                    <button
                      type="button"
                      onClick={() => void handleBulkEnrollNow()}
                      disabled={enrollingRoster}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>
                        {enrollingRoster
                          ? t.attEnrolling
                          : `${t.mrkQuickEnrollBtn} (${candidateEligibleStudents.length})`}
                      </span>
                    </button>
                  ) : null}

                  {onNavigateToSection && mode === 'admin' && (
                    <button
                      type="button"
                      onClick={() => onNavigateToSection('exams')}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shadow-sm"
                    >
                      <span>{t.attOpenClassListsBtn}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  )}

                  {onNavigateToSection && mode === 'admin' && (
                    <button
                      type="button"
                      onClick={() => onNavigateToSection('students')}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shadow-sm"
                    >
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <span>{t.attOpenStudentsBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                        <th className="px-4 py-3 text-start font-medium">
                          {t.mrkObtainedMarks} (/ {selectedExam.maxMarks})
                        </th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkPercentage}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGrade}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGradePoint}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.tmStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRoster.map((enr) => {
                        const existing = marksForSelectedExam.get(enr.studentId);
                        const rawVal = draftScores[enr.studentId] ?? '';
                        const parsed = rawVal.trim() === '' ? null : Number(rawVal);
                        const validNum =
                          parsed !== null &&
                          !Number.isNaN(parsed) &&
                          parsed >= 0 &&
                          parsed <= selectedExam.maxMarks;
                        const computed = validNum
                          ? computeGradeFromMarks(parsed, selectedExam.maxMarks)
                          : null;
                        const rowLocked = mode === 'teacher' && Boolean(existing?.isLocked);

                        const rowStatusText = !existing
                          ? t.mrkStateNotEntered
                          : existing.isPublished
                            ? t.mrkStatePublished
                            : existing.isLocked
                              ? t.mrkStateSubmittedLocked
                              : t.mrkStateDraft;

                        const rowStatusClass = !existing
                          ? 'text-slate-400'
                          : existing.isPublished
                            ? 'text-emerald-700'
                            : existing.isLocked
                              ? 'text-sky-700'
                              : 'text-amber-700';

                        return (
                          <tr key={enr.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                              {enr.rollNumber}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {enr.studentName}
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min={0}
                                max={selectedExam.maxMarks}
                                step="0.5"
                                disabled={rowLocked}
                                value={rawVal}
                                onChange={(e) =>
                                  setDraftScores((prev) => ({
                                    ...prev,
                                    [enr.studentId]: e.target.value,
                                  }))
                                }
                                placeholder={`0 - ${selectedExam.maxMarks}`}
                                className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                              {computed ? `${computed.percentage}%` : '—'}
                            </td>
                            <td className="px-4 py-3 text-end font-semibold text-slate-900">
                              {computed ? computed.gradeLetter : '—'}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                              {computed ? computed.gradePoint.toFixed(2) : '—'}
                            </td>
                            <td
                              className={`px-4 py-3 text-end text-xs font-semibold whitespace-nowrap ${rowStatusClass}`}
                            >
                              {rowStatusText}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-200">
                  {filteredRoster.map((enr) => {
                    const existing = marksForSelectedExam.get(enr.studentId);
                    const rawVal = draftScores[enr.studentId] ?? '';
                    const parsed = rawVal.trim() === '' ? null : Number(rawVal);
                    const validNum =
                      parsed !== null &&
                      !Number.isNaN(parsed) &&
                      parsed >= 0 &&
                      parsed <= selectedExam.maxMarks;
                    const computed = validNum
                      ? computeGradeFromMarks(parsed, selectedExam.maxMarks)
                      : null;
                    const rowLocked = mode === 'teacher' && Boolean(existing?.isLocked);

                    return (
                      <div key={enr.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs font-semibold text-teal-800">
                              {enr.rollNumber}
                            </p>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {enr.studentName}
                            </h3>
                          </div>
                          <span className="text-xs font-semibold text-slate-600">
                            {!existing
                              ? t.mrkStateNotEntered
                              : existing.isPublished
                                ? t.mrkStatePublished
                                : existing.isLocked
                                  ? t.mrkStateSubmittedLocked
                                  : t.mrkStateDraft}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <input
                            type="number"
                            min={0}
                            max={selectedExam.maxMarks}
                            step="0.5"
                            disabled={rowLocked}
                            value={rawVal}
                            onChange={(e) =>
                              setDraftScores((prev) => ({
                                ...prev,
                                [enr.studentId]: e.target.value,
                              }))
                            }
                            placeholder={`0 - ${selectedExam.maxMarks}`}
                            className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none disabled:bg-slate-100"
                          />
                          <div className="text-end text-xs tabular-nums text-slate-700">
                            {computed ? (
                              <>
                                <span className="font-semibold text-slate-900">
                                  {computed.gradeLetter}
                                </span>{' '}
                                · {computed.percentage}% · GPA {computed.gradePoint.toFixed(2)}
                              </>
                            ) : (
                              '—'
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Submission & Publishing Overview */
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : examSummaries.length === 0 ? (
            <div className="p-10 text-center max-w-md mx-auto">
              <p className="text-sm text-slate-600 leading-relaxed">{t.mrkNoExamsDesc}</p>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmType}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmExamDate}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.mrkTotalEntriesKpi}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.mrkClassAvgKpi}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.smActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {examSummaries.map((item) => {
                      const sub = subjectMap.get(item.exam.subjectId);
                      const isBusy = submissionBusyExamId === item.exam.id;
                      const allPublished =
                        item.enteredCount > 0 && item.publishedCount === item.enteredCount;
                      const allLocked =
                        item.enteredCount > 0 && item.lockedCount === item.enteredCount;
                      const hasUnlocked = item.enteredCount > item.lockedCount;

                      const statusText =
                        item.enteredCount === 0
                          ? t.mrkStateNotEntered
                          : allPublished
                            ? t.mrkStatePublished
                            : allLocked
                              ? t.mrkStateSubmittedLocked
                              : t.mrkStateDraft;

                      const statusClass =
                        item.enteredCount === 0
                          ? 'text-slate-400'
                          : allPublished
                            ? 'text-emerald-700'
                            : allLocked
                              ? 'text-sky-700'
                              : 'text-amber-700';

                      return (
                        <tr key={item.exam.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs text-slate-800">
                            <span className="font-mono font-semibold text-teal-800">
                              {sub?.code || item.exam.subjectId}
                            </span>
                            {sub && (
                              <span className="ms-2 text-slate-600">
                                {getSubjectDisplayTitle(sub, language)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            {examTypeLabel(item.exam.examType)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                            {item.exam.examDate}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                            {item.enteredCount} / {item.rosterCount}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                            {item.enteredCount > 0 ? `${item.avgPct}%` : '—'}
                          </td>
                          <td className={`px-4 py-3 text-xs font-semibold ${statusClass}`}>
                            {statusText}
                          </td>
                          <td className="px-4 py-3 text-end whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedExamId(item.exam.id);
                                  setActiveTab('entry');
                                }}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                {t.mrkTabEntry}
                              </button>

                              {mode === 'teacher' && hasUnlocked && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleTeacherLockExamRow(item.exam.id, item.examMarks)
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                                >
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  <span>{t.mrkSubmitLock}</span>
                                </button>
                              )}

                              {mode === 'admin' && item.enteredCount > 0 && !allPublished && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAdminPublishExam(item.exam, item.examMarks, true)
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" aria-hidden="true" />
                                  <span>{t.mrkPublishResults}</span>
                                </button>
                              )}

                              {mode === 'admin' && allPublished && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAdminPublishExam(item.exam, item.examMarks, false)
                                  }
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                                >
                                  {t.mrkUnpublishResults}
                                </button>
                              )}

                              {mode === 'admin' && item.lockedCount > 0 && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAdminUnlockExam(item.exam.id, item.examMarks)
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                                >
                                  <Unlock className="h-3 w-3" aria-hidden="true" />
                                  <span>{t.mrkUnlockMarks}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200">
                {examSummaries.map((item) => {
                  const sub = subjectMap.get(item.exam.subjectId);
                  const isBusy = submissionBusyExamId === item.exam.id;
                  const allPublished =
                    item.enteredCount > 0 && item.publishedCount === item.enteredCount;
                  const hasUnlocked = item.enteredCount > item.lockedCount;

                  return (
                    <div key={item.exam.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">
                            {sub?.code || item.exam.subjectId} · {examTypeLabel(item.exam.examType)}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {item.exam.examDate} · {item.enteredCount}/{item.rosterCount} ·{' '}
                            {item.enteredCount > 0 ? `${item.avgPct}%` : '—'}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-slate-700">
                          {item.enteredCount === 0
                            ? t.mrkStateNotEntered
                            : allPublished
                              ? t.mrkStatePublished
                              : item.lockedCount === item.enteredCount
                                ? t.mrkStateSubmittedLocked
                                : t.mrkStateDraft}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(item.exam.id);
                            setActiveTab('entry');
                          }}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          {t.mrkTabEntry}
                        </button>
                        {mode === 'teacher' && hasUnlocked && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleTeacherLockExamRow(item.exam.id, item.examMarks)
                            }
                            className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                          >
                            {t.mrkSubmitLock}
                          </button>
                        )}
                        {mode === 'admin' && item.enteredCount > 0 && !allPublished && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleAdminPublishExam(item.exam, item.examMarks, true)
                            }
                            className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                          >
                            {t.mrkPublishResults}
                          </button>
                        )}
                        {mode === 'admin' && item.lockedCount > 0 && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleAdminUnlockExam(item.exam.id, item.examMarks)
                            }
                            className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 cursor-pointer"
                          >
                            {t.mrkUnlockMarks}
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
      )}
    </div>
  );
};
