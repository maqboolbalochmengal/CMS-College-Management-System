import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardEdit,
  Download,
  Pencil,
  Printer,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {PortalNavItem, PortalShell} from '../../components/PortalShell';
import {AttendanceWorkspace} from '../../components/AttendanceWorkspace';
import {MarksEntryWorkspace} from '../../components/MarksEntryWorkspace';
import {
  listAllAttendanceAdmin,
  listAttendanceForTeacher,
} from '../../firebase/attendanceService';
import {
  BackendSessionStatus,
  listActivePrograms,
  listActiveSemesters,
  listNotificationsForRole,
} from '../../firebase/authService';
import {
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
  listEnrollmentsForTeacher,
  listExamsForTeacher,
} from '../../firebase/examEnrollmentService';
import {listAllMarksAdmin, listMarksForTeacher} from '../../firebase/marksService';
import {
  listAllSubjectsAdmin,
  listAssignedSubjectsForTeacher,
} from '../../firebase/subjectService';
import {
  getMyTeacherRecord,
  listTeachers,
  updateOwnTeacherQualification,
} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  AttendanceRecord,
  BSProgram,
  CollegeSettings,
  EnrollmentRecord,
  ExamRecord,
  ExamType,
  FIELD_LIMITS,
  formatProgramOptionLabel,
  getSubjectDisplayTitle,
  LanguageCode,
  MarkRecord,
  PortalNotification,
  PortalViewMode,
  SubjectRecord,
  TeacherRecord,
  UserProfile,
} from '../../types/cms';

interface TeacherPortalProps {
  t: TranslationPack;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  userProfile: UserProfile;
  collegeSettings: CollegeSettings | null;
  backendSession: BackendSessionStatus | null;
  portalMode: PortalViewMode;
  onSwitchPortalPreview?: (mode: PortalViewMode) => void;
  onSignOut: () => Promise<void>;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  t,
  language,
  onChangeLanguage,
  userProfile,
  collegeSettings,
  backendSession,
  portalMode,
  onSwitchPortalPreview,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] = useState('profile');
  const [focusedSubjectId, setFocusedSubjectId] = useState<string | undefined>(undefined);

  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [teacherRecord, setTeacherRecord] = useState<TeacherRecord | null>(null);
  const [teachersList, setTeachersList] = useState<TeacherRecord[]>([]);
  const [previewTeacherId, setPreviewTeacherId] = useState<string>('auto');
  const [loadingRecord, setLoadingRecord] = useState(false);

  const [rawAssignedSubjects, setRawAssignedSubjects] = useState<SubjectRecord[]>([]);
  const [programs, setPrograms] = useState<BSProgram[]>([]);
  const [semesters, setSemesters] = useState<AcademicSemester[]>([]);
  const [rawEnrollments, setRawEnrollments] = useState<EnrollmentRecord[]>([]);
  const [rawScheduledExams, setRawScheduledExams] = useState<ExamRecord[]>([]);
  const [rawAttendanceRecords, setRawAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [rawMarkRecords, setRawMarkRecords] = useState<MarkRecord[]>([]);
  const [loadingAcademic, setLoadingAcademic] = useState(false);

  const [classSubjectFilter, setClassSubjectFilter] = useState('all');
  const [classSearch, setClassSearch] = useState('');

  const [editingQual, setEditingQual] = useState(false);
  const [qualDraft, setQualDraft] = useState('');
  const [savingQual, setSavingQual] = useState(false);
  const [qualSaved, setQualSaved] = useState(false);

  const loadTeacherWorkspaceData = useCallback(async () => {
    const isAdminPreview = userProfile.role === 'admin';
    setLoadingAcademic(true);

    if (userProfile.role === 'teacher') {
      setLoadingRecord(true);
      void getMyTeacherRecord(userProfile.uid, userProfile.email)
        .then((record) => {
          setTeacherRecord(record);
          setQualDraft(record?.qualification || '');
        })
        .finally(() => setLoadingRecord(false));
    }

    try {
      const [notes, progs, sems, subs, enrs, exms, atts, mrks, allTeas] = await Promise.all([
        listNotificationsForRole('teacher', isAdminPreview),
        listActivePrograms(isAdminPreview),
        listActiveSemesters(isAdminPreview),
        isAdminPreview ? listAllSubjectsAdmin() : listAssignedSubjectsForTeacher(userProfile.uid),
        isAdminPreview ? listAllEnrollmentsAdmin() : listEnrollmentsForTeacher(userProfile.uid),
        isAdminPreview ? listAllExamsAdmin() : listExamsForTeacher(userProfile.uid),
        isAdminPreview ? listAllAttendanceAdmin() : listAttendanceForTeacher(userProfile.uid),
        isAdminPreview ? listAllMarksAdmin() : listMarksForTeacher(userProfile.uid),
        isAdminPreview ? listTeachers() : Promise.resolve<TeacherRecord[]>([]),
      ]);
      setNotifications(notes);
      setPrograms(progs);
      setSemesters(sems);
      setRawAssignedSubjects(subs);
      setRawEnrollments(enrs);
      setRawScheduledExams(exms);
      setRawAttendanceRecords(atts);
      setRawMarkRecords(mrks);
      setTeachersList(allTeas);
    } finally {
      setLoadingAcademic(false);
    }
  }, [userProfile.role, userProfile.uid, userProfile.email]);

  useEffect(() => {
    void loadTeacherWorkspaceData();
  }, [loadTeacherWorkspaceData]);

  const effectivePreviewId = useMemo(() => {
    if (userProfile.role !== 'admin') return 'self';
    if (previewTeacherId === 'auto') {
      return teachersList[0]?.id || 'all';
    }
    if (previewTeacherId !== 'all' && !teachersList.some((tea) => tea.id === previewTeacherId)) {
      return teachersList[0]?.id || 'all';
    }
    return previewTeacherId;
  }, [userProfile.role, previewTeacherId, teachersList]);

  const selectedPreviewTeacher = useMemo(() => {
    if (userProfile.role !== 'admin' || effectivePreviewId === 'all') return null;
    return teachersList.find((tea) => tea.id === effectivePreviewId) || null;
  }, [userProfile.role, effectivePreviewId, teachersList]);

  const activeTeacherRecord =
    userProfile.role === 'admin' ? selectedPreviewTeacher : teacherRecord;

  const previewScopedTeacherIds: string[] | undefined = useMemo(() => {
    if (userProfile.role !== 'admin' || !selectedPreviewTeacher) return undefined;
    return selectedPreviewTeacher.userUid
      ? [selectedPreviewTeacher.id, selectedPreviewTeacher.userUid]
      : [selectedPreviewTeacher.id];
  }, [userProfile.role, selectedPreviewTeacher]);

  const assignedSubjects = useMemo(() => {
    if (previewScopedTeacherIds === undefined) return rawAssignedSubjects;
    return rawAssignedSubjects.filter((s) => previewScopedTeacherIds.includes(s.teacherUid));
  }, [rawAssignedSubjects, previewScopedTeacherIds]);

  const scopedSubjectIds = useMemo(
    () => new Set(assignedSubjects.map((s) => s.id)),
    [assignedSubjects],
  );

  const enrollments = useMemo(() => {
    if (previewScopedTeacherIds === undefined) return rawEnrollments;
    return rawEnrollments.filter((enr) => scopedSubjectIds.has(enr.subjectId));
  }, [rawEnrollments, previewScopedTeacherIds, scopedSubjectIds]);

  const scheduledExams = useMemo(() => {
    if (previewScopedTeacherIds === undefined) return rawScheduledExams;
    return rawScheduledExams.filter((ex) => scopedSubjectIds.has(ex.subjectId));
  }, [rawScheduledExams, previewScopedTeacherIds, scopedSubjectIds]);

  const attendanceRecords = useMemo(() => {
    if (previewScopedTeacherIds === undefined) return rawAttendanceRecords;
    return rawAttendanceRecords.filter((att) => scopedSubjectIds.has(att.subjectId));
  }, [rawAttendanceRecords, previewScopedTeacherIds, scopedSubjectIds]);

  const scopedExamIds = useMemo(
    () => new Set(scheduledExams.map((ex) => ex.id)),
    [scheduledExams],
  );

  const markRecords = useMemo(() => {
    if (previewScopedTeacherIds === undefined) return rawMarkRecords;
    return rawMarkRecords.filter((m) => scopedExamIds.has(m.examId));
  }, [rawMarkRecords, previewScopedTeacherIds, scopedExamIds]);

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) map.set(p.id, p);
    return map;
  }, [programs]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of assignedSubjects) map.set(s.id, s);
    return map;
  }, [assignedSubjects]);

  const semesterMap = useMemo(() => {
    const map = new Map<string, AcademicSemester>();
    for (const s of semesters) map.set(s.id, s);
    return map;
  }, [semesters]);

  const totalAssignedCredits = useMemo(
    () => assignedSubjects.reduce((sum, s) => sum + s.creditHours, 0),
    [assignedSubjects],
  );

  // Per-course operational stats for Overview & Assigned Subjects
  const courseStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {enrolledCount: number; examCount: number; sessionDates: Set<string>}
    >();

    for (const sub of assignedSubjects) {
      map.set(sub.id, {enrolledCount: 0, examCount: 0, sessionDates: new Set()});
    }
    for (const enr of enrollments) {
      if (enr.status === 'dropped') continue;
      const entry = map.get(enr.subjectId);
      if (entry) entry.enrolledCount++;
    }
    for (const ex of scheduledExams) {
      const entry = map.get(ex.subjectId);
      if (entry) entry.examCount++;
    }
    for (const att of attendanceRecords) {
      const entry = map.get(att.subjectId);
      if (entry) entry.sessionDates.add(att.sessionDate);
    }
    return map;
  }, [assignedSubjects, enrollments, scheduledExams, attendanceRecords]);

  // Per-(studentId, subjectId) attendance compliance %
  const studentSubjectAttendanceMap = useMemo(() => {
    const map = new Map<string, {total: number; attended: number}>();
    for (const rec of attendanceRecords) {
      const key = `${rec.studentId}__${rec.subjectId}`;
      const curr = map.get(key) || {total: 0, attended: 0};
      curr.total++;
      if (rec.status === 'present' || rec.status === 'late' || rec.status === 'excused') {
        curr.attended++;
      }
      map.set(key, curr);
    }
    return map;
  }, [attendanceRecords]);

  const teacherDashboardKpis = useMemo(() => {
    const uniqueStudents = new Set(
      enrollments.filter((e) => e.status !== 'dropped').map((e) => e.studentId),
    );
    const uniqueSessions = new Set(
      attendanceRecords.map((a) => `${a.subjectId}__${a.sessionDate}`),
    );
    const lockedMarksCount = markRecords.filter((m) => m.isLocked).length;
    return {
      courseCount: assignedSubjects.length,
      studentCount: uniqueStudents.size,
      sessionCount: uniqueSessions.size,
      examCount: scheduledExams.length,
      lockedMarksCount,
      totalMarksCount: markRecords.length,
    };
  }, [assignedSubjects, enrollments, attendanceRecords, scheduledExams, markRecords]);

  const filteredClassEnrollments = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return enrollments.filter((enr) => {
      if (classSubjectFilter !== 'all' && enr.subjectId !== classSubjectFilter) return false;
      if (!q) return true;
      return (
        enr.rollNumber.toLowerCase().includes(q) ||
        enr.studentName.toLowerCase().includes(q)
      );
    });
  }, [enrollments, classSubjectFilter, classSearch]);

  const filteredCourseExams = useMemo(() => {
    if (classSubjectFilter === 'all') return scheduledExams;
    return scheduledExams.filter((ex) => ex.subjectId === classSubjectFilter);
  }, [scheduledExams, classSubjectFilter]);

  const jumpToCourseSection = (
    section: 'classes' | 'attendance' | 'marks' | 'submission',
    subjectId: string,
  ) => {
    setFocusedSubjectId(subjectId);
    if (section === 'classes') {
      setClassSubjectFilter(subjectId);
    }
    setActiveSection(section);
  };

  const handleSaveQualification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherRecord) return;
    setSavingQual(true);
    setQualSaved(false);
    try {
      await updateOwnTeacherQualification(teacherRecord.id, qualDraft);
      setTeacherRecord({...teacherRecord, qualification: qualDraft.trim()});
      setEditingQual(false);
      setQualSaved(true);
    } finally {
      setSavingQual(false);
    }
  };

  const handleExportRosterCsv = () => {
    const headers = [
      t.smRollNumber,
      t.clsStudent,
      t.subCode,
      t.exmSubject,
      t.exmSemester,
      t.tmStatus,
      t.attPercentage,
    ];
    const rows = filteredClassEnrollments.map((enr) => {
      const sub = subjectMap.get(enr.subjectId);
      const sem = semesterMap.get(enr.semesterId);
      const att = studentSubjectAttendanceMap.get(`${enr.studentId}__${enr.subjectId}`);
      const pct = att && att.total > 0 ? `${Math.round((att.attended / att.total) * 100)}%` : '—';
      return [
        enr.rollNumber,
        enr.studentName,
        sub?.code || enr.subjectId,
        sub ? getSubjectDisplayTitle(sub, language) : '',
        sem?.code || enr.semesterId,
        enr.status,
        pct,
      ];
    });
    const suffix = classSubjectFilter === 'all' ? 'all-courses' : classSubjectFilter;
    downloadCsvFile(`class-roster-${suffix}.csv`, headers, rows);
  };

  const navItems: PortalNavItem[] = [
    {id: 'profile', label: t.navTeacherProfile, icon: UserCheck},
    {id: 'subjects', label: t.navAssignedSubjects, icon: BookOpen},
    {id: 'classes', label: t.navClassLists, icon: Users},
    {id: 'attendance', label: t.navTeacherAttendance, icon: CalendarCheck},
    {id: 'marks', label: t.navMarksEntry, icon: ClipboardEdit},
    {id: 'submission', label: t.navResultSubmission, icon: Send},
  ];

  const teacherStatusLabel = () => {
    if (!activeTeacherRecord) return t.statusActive;
    switch (activeTeacherRecord.status) {
      case 'active':
        return t.tmStatusActive;
      case 'on_leave':
        return t.tmStatusOnLeave;
      case 'inactive':
        return t.tmStatusInactive;
    }
  };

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

  const renderFacultyOverview = () => (
    <div className="space-y-6">
      {/* Page Title & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
            {t.tpDashboardHeading}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.tpDashboardSubheading}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadTeacherWorkspaceData()}
            disabled={loadingAcademic}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingAcademic ? 'animate-spin' : ''}`} />
            <span>{t.tpRefreshBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('attendance')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.navTeacherAttendance}</span>
          </button>
        </div>
      </div>

      {/* 4 Live Faculty KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.navAssignedSubjects}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : teacherDashboardKpis.courseCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.clsTotalStudentsInRoster}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : teacherDashboardKpis.studentCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.tpAttendanceSessions}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : teacherDashboardKpis.sessionCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.clsScheduledExamsLabel}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : teacherDashboardKpis.examCount}
          </p>
        </div>
      </div>

      {/* Faculty Profile Identity Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700">{t.portalTeacherTitle}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">
              {activeTeacherRecord?.fullName ||
                (userProfile.role === 'admin'
                  ? t.tpAdminPreviewOverviewHeading
                  : userProfile.displayName)}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {activeTeacherRecord
                ? `${activeTeacherRecord.email || '—'} · ${
                    activeTeacherRecord.department || 'Faculty Department'
                  }`
                : `${userProfile.email} · ${
                    userProfile.role === 'admin'
                      ? `${teachersList.length} ${t.tmTotalTeachers}`
                      : userProfile.department || 'Faculty Department'
                  }`}
            </p>
          </div>
          {activeTeacherRecord && (
            <div className="text-end">
              <p className="text-xs text-slate-500">{t.tmEmployeeCode}</p>
              <p className="font-mono text-sm font-semibold text-teal-800">
                {activeTeacherRecord.employeeCode || '—'}
              </p>
            </div>
          )}
        </div>

        {loadingRecord ? (
          <div className="mt-6 h-16 rounded-lg bg-slate-100 animate-pulse" />
        ) : activeTeacherRecord ? (
          <div className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-6 border-t border-slate-100">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{t.tmDesignation}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeTeacherRecord.designation || '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{t.tmDepartment}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {activeTeacherRecord.department || '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{t.tmStatus}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{teacherStatusLabel()}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{t.tmQualification}</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {activeTeacherRecord.qualification || '—'}
                  </p>
                  {activeTeacherRecord.userUid === userProfile.uid && !editingQual && (
                    <button
                      type="button"
                      onClick={() => {
                        setQualDraft(activeTeacherRecord.qualification || '');
                        setEditingQual(true);
                        setQualSaved(false);
                      }}
                      title={t.tmEditQualification}
                      className="p-1 rounded text-teal-700 hover:bg-slate-200/70 shrink-0 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {editingQual && (
              <form
                onSubmit={handleSaveQualification}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.tmQualification}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.qualificationMax}
                    value={qualDraft}
                    onChange={(e) => setQualDraft(e.target.value)}
                    placeholder="Ph.D. Computer Science"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingQual(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {t.smCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={savingQual}
                    className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    {t.saveRoleBtn}
                  </button>
                </div>
              </form>
            )}

            {qualSaved && (
              <p className="text-xs font-medium text-emerald-700">{t.savedConfirmation}</p>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-3 pt-6 border-t border-slate-100">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{t.sessionLabel}</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {collegeSettings?.currentAcademicSession || 'Fall 2026'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{t.architectureCardTitle}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{backendSession?.verified ? t.backendVerifiedLabel : 'RBAC Active'}</span>
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{t.tpSubmittedMarksKpi}</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {teacherDashboardKpis.lockedMarksCount} / {teacherDashboardKpis.totalMarksCount}
              </p>
            </div>
          </div>
        )}

        {userProfile.role === 'teacher' && !loadingRecord && !teacherRecord && (
          <p className="mt-4 text-xs text-amber-700">{t.tmNoRecordLinked}</p>
        )}
      </div>

      {/* Course Load & Direct Quick Actions */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">{t.tpCourseLoadHeading}</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {assignedSubjects.length} · {totalAssignedCredits} {t.subCreditHours}
          </span>
        </div>

        {loadingAcademic ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : assignedSubjects.length === 0 ? (
          <div className="p-8 text-center max-w-md mx-auto">
            <p className="text-sm font-medium text-slate-900">{t.subEmptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              {userProfile.role === 'admin' &&
              activeTeacherRecord &&
              !activeTeacherRecord.userUid
                ? t.tpPreviewNotSignedInNote
                : t.subNoAssignedSubjectsDesc}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {assignedSubjects.map((sub) => {
              const prog = programMap.get(sub.programId);
              const stats = courseStatsMap.get(sub.id);
              return (
                <div
                  key={sub.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-teal-800">{sub.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{prog?.code || sub.programId}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.smSemesterPrefix} {sub.semesterNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {sub.creditHours} {t.subCreditHours}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900 truncate">
                      {getSubjectDisplayTitle(sub, language)}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                      <span>
                        {t.tpEnrolledCount}: {stats?.enrolledCount || 0}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.tpAttendanceSessions}: {stats?.sessionDates.size || 0}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.clsScheduledExamsLabel}: {stats?.examCount || 0}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => jumpToCourseSection('classes', sub.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.tpOpenClassList}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToCourseSection('attendance', sub.id)}
                      className="rounded-lg border border-teal-700/30 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.tpTakeAttendance}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToCourseSection('marks', sub.id)}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.tpEnterMarks}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Institutional Notifications */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">{t.notificationsHeading}</h2>
        {notifications.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{t.emptyNotifications}</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {notifications.map((note) => (
              <div key={note.id} className="py-3">
                <h3 className="text-sm font-medium text-slate-900">
                  {language === 'ur' ? note.titleUr : note.titleEn}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {language === 'ur' ? note.bodyUr : note.bodyEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderAssignedSubjects = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
          {t.navAssignedSubjects}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {activeTeacherRecord?.department ||
            (userProfile.role === 'admin'
              ? t.tpAdminPreviewOverviewHeading
              : userProfile.department || t.portalTeacherTitle)}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 max-w-2xl">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.subTotalSubjects}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : assignedSubjects.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.subTotalCredits}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : totalAssignedCredits}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">{t.clsTotalStudentsInRoster}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loadingAcademic ? '—' : teacherDashboardKpis.studentCount}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loadingAcademic ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : assignedSubjects.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.subEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
              {t.subNoAssignedSubjectsDesc}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.subCode}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subTitleEn}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.subSemester}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.subCreditHours}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tpEnrolledCount}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.subStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tpQuickActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignedSubjects.map((sub) => {
                    const prog = programMap.get(sub.programId);
                    const stats = courseStatsMap.get(sub.id);
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {sub.code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {getSubjectDisplayTitle(sub, language)}
                          </div>
                          {sub.titleEn.trim() && sub.titleUr.trim() && (
                            <div className="text-xs text-slate-500">
                              {language === 'ur' ? sub.titleEn : sub.titleUr}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {prog
                            ? formatProgramOptionLabel(prog, language)
                            : sub.programId}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-800">
                          {sub.semesterNumber}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                          {sub.creditHours}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {stats?.enrolledCount || 0}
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
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => jumpToCourseSection('classes', sub.id)}
                              className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline cursor-pointer"
                            >
                              {t.tpOpenClassList}
                            </button>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => jumpToCourseSection('attendance', sub.id)}
                              className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                            >
                              {t.tpTakeAttendance}
                            </button>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => jumpToCourseSection('marks', sub.id)}
                              className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                            >
                              {t.tpEnterMarks}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200">
              {assignedSubjects.map((sub) => {
                const prog = programMap.get(sub.programId);
                const stats = courseStatsMap.get(sub.id);
                return (
                  <div key={sub.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">{sub.code}</p>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {getSubjectDisplayTitle(sub, language)}
                        </h3>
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
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.tpEnrolledCount}: {stats?.enrolledCount || 0}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => jumpToCourseSection('classes', sub.id)}
                        className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                      >
                        {t.tpOpenClassList}
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToCourseSection('attendance', sub.id)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.tpTakeAttendance}
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToCourseSection('marks', sub.id)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t.tpEnterMarks}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderClassLists = () => {
    const selectedSubject =
      classSubjectFilter !== 'all' ? subjectMap.get(classSubjectFilter) : undefined;
    const collegeTitle =
      language === 'ur'
        ? collegeSettings?.collegeNameUr || t.brandName
        : collegeSettings?.collegeNameEn || t.brandName;

    return (
      <div className="space-y-6">
        {/* Screen Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.navClassLists}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.clsTeacherSubtitle}</p>
          </div>
          {filteredClassEnrollments.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportRosterCsv}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.tpExportRosterCsv}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.repPrintReport}</span>
              </button>
            </div>
          )}
        </div>

        {/* Print Header (visible only when printing) */}
        <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
          <p className="text-xs font-medium text-slate-600">{collegeTitle}</p>
          <h2 className="text-lg font-bold text-slate-900">{t.tpRosterPrintHeading}</h2>
          <p className="text-xs text-slate-600 mt-1">
            {selectedSubject
              ? `${selectedSubject.code} · ${getSubjectDisplayTitle(selectedSubject, language)}`
              : t.navAssignedSubjects}{' '}
            ·{' '}
            {activeTeacherRecord?.fullName ||
              (userProfile.role === 'admin'
                ? t.tpAdminPreviewOverviewHeading
                : userProfile.displayName)}{' '}
            · {collegeSettings?.currentAcademicSession || 'Fall 2026'}
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 max-w-2xl print:hidden">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.clsTotalStudentsInRoster}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loadingAcademic ? '—' : filteredClassEnrollments.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.subTotalSubjects}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loadingAcademic ? '—' : assignedSubjects.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 col-span-2 lg:col-span-1">
            <p className="text-xs text-slate-500">{t.clsScheduledExamsLabel}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loadingAcademic ? '—' : filteredCourseExams.length}
            </p>
          </div>
        </div>

        {/* Search & Course Filter */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-12 print:hidden">
          <div className="sm:col-span-7 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={classSearch}
              onChange={(e) => setClassSearch(e.target.value)}
              placeholder={t.smSearchPlaceholder}
              className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <select
              value={classSubjectFilter}
              onChange={(e) => setClassSubjectFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">{t.exmSubject}</option>
              {assignedSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code} · {getSubjectDisplayTitle(sub, language)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Enrolled Roster Table */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {loadingAcademic ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : filteredClassEnrollments.length === 0 ? (
            <div className="p-10 text-center max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{t.clsEmptyTitle}</h2>
              <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
                {t.clsNoRosterTeacherDesc}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden md:block print:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSemester}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.attPercentage}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredClassEnrollments.map((enr) => {
                      const sub = subjectMap.get(enr.subjectId);
                      const sem = semesterMap.get(enr.semesterId);
                      const att = studentSubjectAttendanceMap.get(
                        `${enr.studentId}__${enr.subjectId}`,
                      );
                      const attPct =
                        att && att.total > 0 ? Math.round((att.attended / att.total) * 100) : null;

                      return (
                        <tr key={enr.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                            {enr.rollNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {enr.studentName}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            <span className="font-mono font-semibold text-slate-900">
                              {sub?.code || enr.subjectId}
                            </span>
                            {sub && (
                              <span className="ms-2 text-slate-500">
                                {getSubjectDisplayTitle(sub, language)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {sem?.code || enr.semesterId}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-xs">
                            {attPct === null ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <span
                                className={`font-semibold ${
                                  attPct >= 75 ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {attPct}% · {attPct >= 75 ? t.attEligible : t.attShortage}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-emerald-700 capitalize">
                            {enr.status === 'enrolled'
                              ? t.clsStatusEnrolled
                              : enr.status === 'completed'
                                ? t.clsStatusCompleted
                                : t.clsStatusDropped}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden print:hidden divide-y divide-slate-200">
                {filteredClassEnrollments.map((enr) => {
                  const sub = subjectMap.get(enr.subjectId);
                  const att = studentSubjectAttendanceMap.get(
                    `${enr.studentId}__${enr.subjectId}`,
                  );
                  const attPct =
                    att && att.total > 0 ? Math.round((att.attended / att.total) * 100) : null;

                  return (
                    <div key={enr.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">
                            {enr.rollNumber}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {enr.studentName}
                          </h3>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700">
                          {enr.status === 'enrolled'
                            ? t.clsStatusEnrolled
                            : enr.status === 'completed'
                              ? t.clsStatusCompleted
                              : t.clsStatusDropped}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>
                          {sub
                            ? `${sub.code} · ${getSubjectDisplayTitle(sub, language)}`
                            : enr.subjectId}
                        </span>
                        {attPct !== null && (
                          <span
                            className={`font-semibold tabular-nums ${
                              attPct >= 75 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {attPct}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Scheduled Course Exams Reference */}
        {filteredCourseExams.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden print:hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">{t.clsScheduledExamsLabel}</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredCourseExams.map((ex) => {
                const sub = subjectMap.get(ex.subjectId);
                return (
                  <div
                    key={ex.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-teal-800">
                        {sub?.code || ex.subjectId}
                      </span>
                      <span className="ms-2 font-medium text-slate-900">
                        {examTypeLabel(ex.examType)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-slate-600 tabular-nums">
                      <span className="font-mono">{ex.examDate}</span>
                      <span>
                        {t.exmMaxMarks}: {ex.maxMarks}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <PortalShell
      t={t}
      language={language}
      onChangeLanguage={onChangeLanguage}
      userProfile={userProfile}
      collegeSettings={collegeSettings}
      portalTitle={t.portalTeacherTitle}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={navItems}
      portalMode={portalMode}
      onSwitchPortalPreview={onSwitchPortalPreview}
      onSignOut={onSignOut}
    >
      {userProfile.role === 'admin' && (
        <div className="mb-6 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-900">{t.tpPreviewTeacherLabel}</p>
            {selectedPreviewTeacher && !selectedPreviewTeacher.userUid && (
              <p className="mt-0.5 text-xs text-amber-800">{t.tpPreviewNotSignedInNote}</p>
            )}
          </div>
          <select
            value={effectivePreviewId}
            onChange={(e) => {
              setPreviewTeacherId(e.target.value);
              setFocusedSubjectId(undefined);
              setClassSubjectFilter('all');
            }}
            className="rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none min-w-60"
          >
            <option value="all">{t.tpPreviewAllTeachers}</option>
            {teachersList.map((tea) => (
              <option key={tea.id} value={tea.id}>
                {tea.fullName}
                {tea.designation ? ` · ${tea.designation}` : ''}
                {tea.email ? ` (${tea.email})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      {activeSection === 'profile' ? (
        renderFacultyOverview()
      ) : activeSection === 'subjects' ? (
        renderAssignedSubjects()
      ) : activeSection === 'classes' ? (
        renderClassLists()
      ) : activeSection === 'attendance' ? (
        <AttendanceWorkspace
          t={t}
          language={language}
          mode={userProfile.role === 'admin' ? 'admin' : 'teacher'}
          currentUserUid={userProfile.uid}
          scopedTeacherIds={previewScopedTeacherIds}
          programs={programs}
          semesters={semesters}
          teachers={teachersList}
          initialSubjectId={focusedSubjectId}
          onNavigateToSection={setActiveSection}
          onDataChanged={loadTeacherWorkspaceData}
        />
      ) : (
        <MarksEntryWorkspace
          t={t}
          language={language}
          mode={userProfile.role === 'admin' ? 'admin' : 'teacher'}
          currentUserUid={userProfile.uid}
          scopedTeacherIds={previewScopedTeacherIds}
          programs={programs}
          semesters={semesters}
          teachers={teachersList}
          initialTab={activeSection === 'submission' ? 'submission' : 'entry'}
          initialSubjectId={focusedSubjectId}
          onNavigateToSection={setActiveSection}
          onDataChanged={loadTeacherWorkspaceData}
        />
      )}
    </PortalShell>
  );
};
