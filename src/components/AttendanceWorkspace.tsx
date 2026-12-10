import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  deleteAttendanceRecord,
  listAllAttendanceAdmin,
  listAttendanceForTeacher,
  saveSessionAttendanceBatch,
} from '../firebase/attendanceService';
import {
  bulkEnrollStudentsForSubject,
  listAllEnrollmentsAdmin,
  listEnrollmentsForTeacher,
} from '../firebase/examEnrollmentService';
import {listStudents} from '../firebase/studentService';
import {
  listAllSubjectsAdmin,
  listAssignedSubjectsForTeacher,
} from '../firebase/subjectService';
import {TranslationPack} from '../i18n/translations';
import {
  AcademicSemester,
  AttendanceRecord,
  AttendanceStatus,
  BSProgram,
  EnrollmentRecord,
  getSubjectDisplayTitle,
  LanguageCode,
  StudentRecord,
  SubjectRecord,
  TeacherRecord,
} from '../types/cms';

interface AttendanceWorkspaceProps {
  t: TranslationPack;
  language: LanguageCode;
  mode: 'admin' | 'teacher';
  currentUserUid: string;
  scopedTeacherIds?: string[];
  initialSubjectId?: string;
  programs?: BSProgram[];
  semesters?: AcademicSemester[];
  teachers?: TeacherRecord[];
  onNavigateToSection?: (section: string) => void;
  onDataChanged?: () => Promise<void>;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const AttendanceWorkspace: React.FC<AttendanceWorkspaceProps> = ({
  t,
  language,
  mode,
  currentUserUid,
  scopedTeacherIds,
  initialSubjectId,
  programs = [],
  semesters = [],
  teachers = [],
  onNavigateToSection,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'sheet' | 'log'>('sheet');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [allSubjects, setAllSubjects] = useState<SubjectRecord[]>([]);
  const [allEnrollments, setAllEnrollments] = useState<EnrollmentRecord[]>([]);
  const [allAttendanceRecords, setAllAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);

  // Discipline & semester cascading filters
  const [programFilter, setProgramFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [enrollingRoster, setEnrollingRoster] = useState(false);

  // Sheet controls
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [sessionDate, setSessionDate] = useState(getLocalTodayIso);
  const [sheetSearch, setSheetSearch] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [savingSheet, setSavingSheet] = useState(false);

  // Log filters
  const [logSearch, setLogSearch] = useState('');
  const [logSubjectFilter, setLogSubjectFilter] = useState('all');
  const [logDateFilter, setLogDateFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (mode === 'admin') {
        const [subs, enrs, att, stus] = await Promise.all([
          listAllSubjectsAdmin(),
          listAllEnrollmentsAdmin(),
          listAllAttendanceAdmin(),
          listStudents(),
        ]);
        setAllSubjects(subs);
        setAllEnrollments(enrs);
        setAllAttendanceRecords(att);
        setStudents(stus);
      } else {
        const [subs, enrs, att] = await Promise.all([
          listAssignedSubjectsForTeacher(currentUserUid),
          listEnrollmentsForTeacher(currentUserUid),
          listAttendanceForTeacher(currentUserUid),
        ]);
        setAllSubjects(subs);
        setAllEnrollments(enrs);
        setAllAttendanceRecords(att);
        setStudents([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load attendance records.');
    } finally {
      setLoading(false);
    }
  }, [mode, currentUserUid]);

  const subjects = useMemo(() => {
    if (scopedTeacherIds === undefined) return allSubjects;
    return allSubjects.filter((s) => scopedTeacherIds.includes(s.teacherUid));
  }, [allSubjects, scopedTeacherIds]);

  const scopedSubjectIds = useMemo(() => new Set(subjects.map((s) => s.id)), [subjects]);

  const enrollments = useMemo(() => {
    if (scopedTeacherIds === undefined) return allEnrollments;
    return allEnrollments.filter((e) => scopedSubjectIds.has(e.subjectId));
  }, [allEnrollments, scopedTeacherIds, scopedSubjectIds]);

  const attendanceRecords = useMemo(() => {
    if (scopedTeacherIds === undefined) return allAttendanceRecords;
    return allAttendanceRecords.filter((a) => scopedSubjectIds.has(a.subjectId));
  }, [allAttendanceRecords, scopedTeacherIds, scopedSubjectIds]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialSubjectId && subjects.some((s) => s.id === initialSubjectId)) {
      setSelectedSubjectId(initialSubjectId);
      setActiveTab('sheet');
    }
  }, [initialSubjectId, subjects]);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (programFilter !== 'all' && s.programId !== programFilter) return false;
      if (semesterFilter !== 'all' && String(s.semesterNumber) !== semesterFilter) return false;
      if (teacherFilter !== 'all' && s.teacherUid !== teacherFilter) return false;
      return true;
    });
  }, [subjects, programFilter, semesterFilter, teacherFilter]);

  // Auto-select subject from filtered subjects
  useEffect(() => {
    if (filteredSubjects.length === 0) {
      setSelectedSubjectId('');
      return;
    }
    const stillExists = filteredSubjects.some((s) => s.id === selectedSubjectId);
    if (stillExists) return;
    if (initialSubjectId && filteredSubjects.some((s) => s.id === initialSubjectId)) {
      setSelectedSubjectId(initialSubjectId);
      return;
    }

    const enrolledSubjectIds = new Set(
      enrollments.filter((e) => e.status === 'enrolled').map((e) => e.subjectId),
    );
    const firstWithRoster = filteredSubjects.find((s) => enrolledSubjectIds.has(s.id));
    setSelectedSubjectId((firstWithRoster || filteredSubjects[0]).id);
  }, [filteredSubjects, enrollments, selectedSubjectId, initialSubjectId]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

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

  const studentLookupFromEnrollments = useMemo(() => {
    const map = new Map<string, {name: string; rollNumber: string}>();
    for (const enr of enrollments) {
      if (!map.has(enr.studentId)) {
        map.set(enr.studentId, {name: enr.studentName, rollNumber: enr.rollNumber});
      }
    }
    for (const stu of students) {
      map.set(stu.id, {name: stu.fullName, rollNumber: stu.rollNumber});
    }
    return map;
  }, [enrollments, students]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId],
  );

  // 1. Explicit enrollments in Firestore
  const explicitEnrollments = useMemo(() => {
    if (!selectedSubjectId) return [];
    return enrollments.filter(
      (enr) => enr.subjectId === selectedSubjectId && enr.status === 'enrolled',
    );
  }, [enrollments, selectedSubjectId]);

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

  // 2. Candidate active students from database matching program & semester
  const candidateEligibleStudents = useMemo(() => {
    if (!selectedSubject || students.length === 0) return [];
    const sProgRaw = (selectedSubject.programId || '').trim().toLowerCase();
    const sProgNorm = programAliasMap.get(sProgRaw) || sProgRaw;

    return students
      .filter((stu) => {
        const stuProgRaw = (stu.programId || '').trim().toLowerCase();
        const stuProgNorm = programAliasMap.get(stuProgRaw) || stuProgRaw;
        const matchesProgram = !sProgNorm || !stuProgNorm || sProgNorm === stuProgNorm;
        const matchesSemester =
          Number(stu.currentSemester) === Number(selectedSubject.semesterNumber);
        const isActive = !stu.status || stu.status.toLowerCase() === 'active';
        return matchesProgram && matchesSemester && isActive;
      })
      .sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
  }, [selectedSubject, students, programAliasMap]);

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

  // Active roster for selected subject
  const subjectRoster = useMemo(() => {
    if (explicitEnrollments.length > 0) {
      const seen = new Set<string>();
      const list: EnrollmentRecord[] = [];
      for (const enr of explicitEnrollments) {
        if (!seen.has(enr.studentId)) {
          seen.add(enr.studentId);
          list.push(enr);
        }
      }
      return list.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
    }
    if (!selectedSubject) return [];
    const matchingSem = semesters.find(
      (s) => s.semesterNumber === selectedSubject.semesterNumber,
    );
    return candidateEligibleStudents.map((stu) => ({
      id: `synth_${stu.id}_${selectedSubject.id}`,
      studentId: stu.id,
      studentUid: stu.userUid || '',
      studentName: stu.fullName || stu.rollNumber,
      rollNumber: stu.rollNumber,
      subjectId: selectedSubject.id,
      teacherUid: selectedSubject.teacherUid || '',
      semesterId: matchingSem?.id || `sem-${selectedSubject.semesterNumber}`,
      status: 'enrolled' as const,
    }));
  }, [explicitEnrollments, candidateEligibleStudents, selectedSubject, semesters]);

  // Existing records mapped by studentId for (selectedSubjectId, sessionDate)
  const existingSessionMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    if (!selectedSubjectId || !sessionDate) return map;
    for (const rec of attendanceRecords) {
      if (rec.subjectId === selectedSubjectId && rec.sessionDate === sessionDate) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [attendanceRecords, selectedSubjectId, sessionDate]);

  // Sync draft statuses whenever subject, date, roster, or saved attendance changes
  useEffect(() => {
    const nextDraft: Record<string, AttendanceStatus> = {};
    for (const enr of subjectRoster) {
      const existing = existingSessionMap.get(enr.studentId);
      nextDraft[enr.studentId] = existing ? existing.status : 'present';
    }
    setDraftStatuses(nextDraft);
    setSavedBanner(null);
  }, [subjectRoster, existingSessionMap]);

  const filteredRoster = useMemo(() => {
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return subjectRoster;
    return subjectRoster.filter(
      (enr) =>
        enr.rollNumber.toLowerCase().includes(q) ||
        enr.studentName.toLowerCase().includes(q),
    );
  }, [subjectRoster, sheetSearch]);

  const sheetSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    for (const enr of subjectRoster) {
      const st = draftStatuses[enr.studentId] || 'present';
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else if (st === 'late') late++;
      else excused++;
    }
    return {present, absent, late, excused};
  }, [subjectRoster, draftStatuses]);

  const hasUnsavedChanges = useMemo(() => {
    if (subjectRoster.length === 0) return false;
    for (const enr of subjectRoster) {
      const existing = existingSessionMap.get(enr.studentId);
      const draft = draftStatuses[enr.studentId] || 'present';
      if (!existing || existing.status !== draft) {
        return true;
      }
    }
    return false;
  }, [subjectRoster, existingSessionMap, draftStatuses]);

  const overallKpis = useMemo(() => {
    const total = attendanceRecords.length;
    let present = 0;
    let absent = 0;
    let lateExcused = 0;
    for (const rec of attendanceRecords) {
      if (rec.status === 'present') present++;
      else if (rec.status === 'absent') absent++;
      else lateExcused++;
    }
    return {total, present, absent, lateExcused};
  }, [attendanceRecords]);

  const distinctDates = useMemo(() => {
    const set = new Set<string>();
    for (const rec of attendanceRecords) set.add(rec.sessionDate);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [attendanceRecords]);

  const filteredLog = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return attendanceRecords.filter((rec) => {
      if (logSubjectFilter !== 'all' && rec.subjectId !== logSubjectFilter) return false;
      if (logDateFilter !== 'all' && rec.sessionDate !== logDateFilter) return false;
      if (!q) return true;
      const stu = studentLookupFromEnrollments.get(rec.studentId);
      const sub = subjectMap.get(rec.subjectId);
      return (
        (stu?.rollNumber.toLowerCase().includes(q) ?? false) ||
        (stu?.name.toLowerCase().includes(q) ?? false) ||
        (sub?.code.toLowerCase().includes(q) ?? false) ||
        rec.sessionDate.includes(q)
      );
    });
  }, [attendanceRecords, logSearch, logSubjectFilter, logDateFilter, studentLookupFromEnrollments, subjectMap]);

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    setSavedBanner(null);
    setDraftStatuses((prev) => ({...prev, [studentId]: status}));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    setSavedBanner(null);
    setDraftStatuses((prev) => {
      const next = {...prev};
      for (const enr of subjectRoster) {
        next[enr.studentId] = status;
      }
      return next;
    });
  };

  const handleBulkEnrollNow = async () => {
    if (!selectedSubject || candidateEligibleStudents.length === 0) return;
    setEnrollingRoster(true);
    setErrorMsg(null);
    try {
      const existingEnrollmentIds = new Set(
        enrollments.filter((e) => e.subjectId === selectedSubject.id).map((e) => e.id),
      );
      const matchingSem = semesters.find(
        (s) => s.semesterNumber === selectedSubject.semesterNumber,
      );
      const targetSemId =
        matchingSem?.id || semesters[0]?.id || `sem-${selectedSubject.semesterNumber}`;
      await bulkEnrollStudentsForSubject(
        selectedSubject,
        targetSemId,
        candidateEligibleStudents,
        existingEnrollmentIds,
      );
      await loadData();
      if (onDataChanged) await onDataChanged();
      setSavedBanner(t.attEnrolledSuccess);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to enroll class.');
    } finally {
      setEnrollingRoster(false);
    }
  };

  const handleSaveSheet = async () => {
    if (!selectedSubjectId || subjectRoster.length === 0 || !sessionDate) return;
    const effectiveTeacherUid =
      mode === 'teacher' ? currentUserUid : selectedSubject?.teacherUid || currentUserUid;

    setSavingSheet(true);
    setErrorMsg(null);
    setSavedBanner(null);
    try {
      if (
        mode === 'admin' &&
        selectedSubject &&
        candidateEligibleStudents.length > 0 &&
        explicitEnrollments.length === 0
      ) {
        const existingEnrollmentIds = new Set(
          enrollments.filter((e) => e.subjectId === selectedSubject.id).map((e) => e.id),
        );
        const matchingSem = semesters.find(
          (s) => s.semesterNumber === selectedSubject.semesterNumber,
        );
        const targetSemId =
          matchingSem?.id || semesters[0]?.id || `sem-${selectedSubject.semesterNumber}`;
        await bulkEnrollStudentsForSubject(
          selectedSubject,
          targetSemId,
          candidateEligibleStudents,
          existingEnrollmentIds,
        );
      }

      await saveSessionAttendanceBatch({
        subjectId: selectedSubjectId,
        teacherUid: effectiveTeacherUid,
        sessionDate,
        entries: subjectRoster.map((enr) => {
          const stuRecord = studentByIdMap.get(enr.studentId);
          return {
            studentId: enr.studentId,
            studentUid: stuRecord?.userUid || enr.studentUid || '',
            status: draftStatuses[enr.studentId] || 'present',
            existingRecord: existingSessionMap.get(enr.studentId),
          };
        }),
      });
      await loadData();
      if (onDataChanged) await onDataChanged();
      setSavedBanner(t.attSavedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSavingSheet(false);
    }
  };

  const handleDeleteLogRecord = async (attendanceId: string) => {
    setDeletingId(attendanceId);
    setErrorMsg(null);
    try {
      await deleteAttendanceRecord(attendanceId);
      setConfirmDeleteId(null);
      await loadData();
      if (onDataChanged) await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete attendance record.');
    } finally {
      setDeletingId(null);
    }
  };

  const statusLabel = (st: AttendanceStatus) => {
    switch (st) {
      case 'present':
        return t.attPresent;
      case 'absent':
        return t.attAbsent;
      case 'late':
        return t.attLate;
      case 'excused':
        return t.attExcused;
    }
  };

  const statusTextColor = (st: AttendanceStatus) => {
    switch (st) {
      case 'present':
        return 'text-emerald-700';
      case 'absent':
        return 'text-red-700';
      case 'late':
        return 'text-amber-700';
      case 'excused':
        return 'text-sky-700';
    }
  };

  const statusButtonClass = (st: AttendanceStatus, active: boolean) => {
    if (!active) {
      return 'bg-white text-slate-600 hover:bg-slate-50';
    }
    switch (st) {
      case 'present':
        return 'bg-emerald-700 text-white';
      case 'absent':
        return 'bg-red-700 text-white';
      case 'late':
        return 'bg-amber-600 text-white';
      case 'excused':
        return 'bg-sky-700 text-white';
    }
  };

  const statusesList: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.attTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {mode === 'admin' ? t.attAdminSubtitle : t.attTeacherSubtitle}
          </p>
        </div>

        {activeTab === 'sheet' && subjectRoster.length > 0 && (
          <button
            type="button"
            disabled={savingSheet || !hasUnsavedChanges}
            onClick={() => void handleSaveSheet()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{savingSheet ? t.attSaving : t.attSaveAttendance}</span>
          </button>
        )}
      </div>

      {/* Feedback / Error */}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {savedBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.attTotalMarked}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : overallKpis.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.attPresentCount}</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '—' : overallKpis.present}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.attAbsentCount}</p>
          <p className="mt-1.5 text-2xl font-semibold text-red-700 tabular-nums">
            {loading ? '—' : overallKpis.absent}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.attLateExcusedCount}</p>
          <p className="mt-1.5 text-2xl font-semibold text-amber-700 tabular-nums">
            {loading ? '—' : overallKpis.lateExcused}
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setActiveTab('sheet')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'sheet'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          <span>{t.attRosterHeading}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('log')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'log'
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          <span>
            {t.attHistoryHeading} ({attendanceRecords.length})
          </span>
        </button>
      </div>

      {activeTab === 'sheet' ? (
        <div className="space-y-4">
          {/* Course, Program, Semester, Date, Search Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            {/* Cascading Program & Semester & Teacher Filters */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pb-3 border-b border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.attFilterProgram}
                </label>
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.attAllPrograms}</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {language === 'ur' ? p.nameUr : p.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.attFilterSemester}
                </label>
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.attAllSemesters}</option>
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

            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.exmSubject}
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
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
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.attSessionDate}
                </label>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="md:col-span-4">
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
                    value={sheetSearch}
                    onChange={(e) => setSheetSearch(e.target.value)}
                    placeholder={t.smSearchPlaceholder}
                    className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {subjectRoster.length > 0 && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
                  <span>
                    {t.attPresent}:{' '}
                    <strong className="text-emerald-700">{sheetSummary.present}</strong>
                  </span>
                  <span>
                    {t.attAbsent}: <strong className="text-red-700">{sheetSummary.absent}</strong>
                  </span>
                  <span>
                    {t.attLate}: <strong className="text-amber-700">{sheetSummary.late}</strong>
                  </span>
                  <span>
                    {t.attExcused}: <strong className="text-sky-700">{sheetSummary.excused}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleMarkAll('present')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {t.attMarkAllPresent}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkAll('absent')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {t.attMarkAllAbsent}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Auto-discovered roster alert banner */}
          {isAutoDiscoveredRoster && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-teal-950">
                    {t.attAutoFoundEligible} ({candidateEligibleStudents.length} {t.clsStudent})
                  </p>
                  <p className="mt-0.5 text-xs text-teal-800">
                    {selectedSubject?.code} · {language === 'ur' ? 'سمسٹر' : 'Semester'}{' '}
                    {selectedSubject?.semesterNumber}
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
                  <span>{enrollingRoster ? t.attEnrolling : t.attQuickEnrollBtn}</span>
                </button>
              )}
            </div>
          )}

          {/* Roster Table / Cards */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : subjects.length === 0 ? (
              <div className="p-10 text-center max-w-md mx-auto">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm text-slate-600 leading-relaxed">{t.attNoSubjectsDesc}</p>
              </div>
            ) : filteredRoster.length === 0 ? (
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
                  {selectedSubject && (
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="font-medium text-slate-600">
                        {language === 'ur' ? 'کورس اور سمسٹر:' : 'Course & Semester:'}
                      </span>
                      <strong className="text-teal-800 font-semibold">
                        {selectedSubject.code} ({language === 'ur' ? 'سمسٹر' : 'Semester'}{' '}
                        {selectedSubject.semesterNumber})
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
                          : `${t.attQuickEnrollBtn} (${candidateEligibleStudents.length})`}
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
                        <th className="px-4 py-3 text-end font-medium">{t.tmStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRoster.map((enr) => {
                        const existing = existingSessionMap.get(enr.studentId);
                        const currentStatus = draftStatuses[enr.studentId] || 'present';
                        const dirty = !existing || existing.status !== currentStatus;

                        return (
                          <tr key={enr.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                              {enr.rollNumber}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-slate-900">{enr.studentName}</span>
                              {existing && !dirty && (
                                <span className="ms-2 text-[11px] font-medium text-slate-400">
                                  Saved
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-end">
                              <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden divide-x rtl:divide-x-reverse divide-slate-300">
                                {statusesList.map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleSetStatus(enr.studentId, st)}
                                    className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${statusButtonClass(
                                      st,
                                      currentStatus === st,
                                    )}`}
                                  >
                                    {statusLabel(st)}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-200">
                  {filteredRoster.map((enr) => {
                    const currentStatus = draftStatuses[enr.studentId] || 'present';
                    return (
                      <div key={enr.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs font-semibold text-teal-800">
                              {enr.rollNumber}
                            </p>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {enr.studentName}
                            </h3>
                          </div>
                          <span className={`text-xs font-semibold ${statusTextColor(currentStatus)}`}>
                            {statusLabel(currentStatus)}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 rounded-lg border border-slate-300 overflow-hidden divide-x rtl:divide-x-reverse divide-slate-300">
                          {statusesList.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleSetStatus(enr.studentId, st)}
                              className={`py-2 text-xs font-medium text-center transition-colors cursor-pointer ${statusButtonClass(
                                st,
                                currentStatus === st,
                              )}`}
                            >
                              {statusLabel(st)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {subjectRoster.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingSheet || !hasUnsavedChanges}
                onClick={() => void handleSaveSheet()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{savingSheet ? t.attSaving : t.attSaveAttendance}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Log Filters */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5 relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder={t.smSearchPlaceholder}
                className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={logSubjectFilter}
                onChange={(e) => setLogSubjectFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t.exmSubject}</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} · {getSubjectDisplayTitle(sub, language)}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={logDateFilter}
                onChange={(e) => setLogDateFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 tabular-nums focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t.attAllDates}</option>
                {distinctDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Recorded History Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredLog.length === 0 ? (
              <div className="p-10 text-center max-w-md mx-auto">
                <p className="text-sm text-slate-500">{t.attNoRecordsStudentDesc}</p>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-start font-medium">{t.attSessionDate}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                        {mode === 'admin' && (
                          <th className="px-4 py-3 text-end font-medium">{t.smActions}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLog.map((rec) => {
                        const sub = subjectMap.get(rec.subjectId);
                        const stu = studentLookupFromEnrollments.get(rec.studentId);
                        return (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                              {rec.sessionDate}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-800">
                              <span className="font-mono font-semibold text-teal-800">
                                {sub?.code || rec.subjectId}
                              </span>
                              {sub && (
                                <span className="ms-2 text-slate-500">
                                  {getSubjectDisplayTitle(sub, language)}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                              {stu?.rollNumber || rec.studentId}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {stu?.name || '—'}
                            </td>
                            <td
                              className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${statusTextColor(
                                rec.status,
                              )}`}
                            >
                              {statusLabel(rec.status)}
                            </td>
                            {mode === 'admin' && (
                              <td className="px-4 py-3 text-end whitespace-nowrap">
                                {confirmDeleteId === rec.id ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={deletingId === rec.id}
                                      onClick={() => void handleDeleteLogRecord(rec.id)}
                                      className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                                    >
                                      {t.smDelete}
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
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(rec.id)}
                                    title={t.smDelete}
                                    className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-200">
                  {filteredLog.map((rec) => {
                    const sub = subjectMap.get(rec.subjectId);
                    const stu = studentLookupFromEnrollments.get(rec.studentId);
                    return (
                      <div key={rec.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            {rec.sessionDate} · {sub?.code || rec.subjectId}
                          </span>
                          <span className={`text-xs font-semibold ${statusTextColor(rec.status)}`}>
                            {statusLabel(rec.status)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {stu?.name || rec.studentId}{' '}
                            {stu?.rollNumber && (
                              <span className="font-mono text-xs text-teal-800">
                                ({stu.rollNumber})
                              </span>
                            )}
                          </p>
                          {mode === 'admin' && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteLogRecord(rec.id)}
                              className="text-xs font-medium text-red-700 cursor-pointer"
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
        </div>
      )}
    </div>
  );
};
