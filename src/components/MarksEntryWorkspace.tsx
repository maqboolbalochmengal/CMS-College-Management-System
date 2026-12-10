import {
  Check,
  CheckCircle2,
  ClipboardEdit,
  Eye,
  Lock,
  Search,
  Send,
  Unlock,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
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
  EnrollmentRecord,
  ExamRecord,
  ExamType,
  LanguageCode,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
} from '../types/cms';

interface MarksEntryWorkspaceProps {
  t: TranslationPack;
  language: LanguageCode;
  mode: 'admin' | 'teacher';
  currentUserUid: string;
  initialTab?: 'entry' | 'submission';
  initialSubjectId?: string;
  semesters?: AcademicSemester[];
  onDataChanged?: () => Promise<void>;
}

export const MarksEntryWorkspace: React.FC<MarksEntryWorkspaceProps> = ({
  t,
  language,
  mode,
  currentUserUid,
  initialTab = 'entry',
  initialSubjectId,
  semesters = [],
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'entry' | 'submission'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);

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
        setExams(exms);
        setSubjects(subs);
        setEnrollments(enrs);
        setMarks(mrks);
        setStudents(stus);
      } else {
        const [exms, subs, enrs, mrks] = await Promise.all([
          listExamsForTeacher(currentUserUid),
          listAssignedSubjectsForTeacher(currentUserUid),
          listEnrollmentsForTeacher(currentUserUid),
          listMarksForTeacher(currentUserUid),
        ]);
        setExams(exms);
        setSubjects(subs);
        setEnrollments(enrs);
        setMarks(mrks);
        setStudents([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load marks data.');
    } finally {
      setLoading(false);
    }
  }, [mode, currentUserUid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!initialSubjectId) return;
    const match = exams.find((e) => e.subjectId === initialSubjectId);
    if (match) {
      setSelectedExamId(match.id);
    }
  }, [initialSubjectId, exams]);

  useEffect(() => {
    if (exams.length === 0) {
      setSelectedExamId('');
      return;
    }
    if (exams.some((e) => e.id === selectedExamId)) return;
    if (initialSubjectId) {
      const match = exams.find((e) => e.subjectId === initialSubjectId);
      if (match) {
        setSelectedExamId(match.id);
        return;
      }
    }
    setSelectedExamId(exams[0].id);
  }, [exams, selectedExamId, initialSubjectId]);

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

  const studentByIdMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) || null,
    [exams, selectedExamId],
  );

  // Active enrolled roster matching selected exam (subject + semester)
  const examRoster = useMemo(() => {
    if (!selectedExam) return [];
    const list = enrollments.filter(
      (enr) =>
        enr.subjectId === selectedExam.subjectId &&
        enr.semesterId === selectedExam.semesterId &&
        enr.status !== 'dropped',
    );
    return list.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
  }, [enrollments, selectedExam]);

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
          {/* Exam & Search Filter Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-7">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.mrkSelectExam}
                </label>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  disabled={exams.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                >
                  {exams.length === 0 ? (
                    <option value="">{t.mrkNoExamsDesc}</option>
                  ) : (
                    exams.map((ex) => {
                      const sub = subjectMap.get(ex.subjectId);
                      const sem = semesterMap.get(ex.semesterId);
                      return (
                        <option key={ex.id} value={ex.id}>
                          {sub?.code || ex.subjectId} · {examTypeLabel(ex.examType)} ({ex.examDate}) ·{' '}
                          {t.exmMaxMarks}: {ex.maxMarks}
                          {sem ? ` · ${sem.code}` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="md:col-span-5">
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

          {/* Marks Sheet Table / Cards */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : exams.length === 0 ? (
              <div className="p-10 text-center max-w-md mx-auto">
                <p className="text-sm text-slate-600 leading-relaxed">{t.mrkNoExamsDesc}</p>
              </div>
            ) : filteredRoster.length === 0 || !selectedExam ? (
              <div className="p-10 text-center max-w-md mx-auto">
                <p className="text-sm text-slate-600 leading-relaxed">{t.mrkNoStudentsDesc}</p>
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
                                {language === 'ur' ? sub.titleUr : sub.titleEn}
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
