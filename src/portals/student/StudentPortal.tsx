import {Award, Bell, CalendarCheck, FileText, GraduationCap, TrendingUp} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {PortalNavItem, PortalShell} from '../../components/PortalShell';
import {PrintableTranscriptView} from '../../components/PrintableTranscriptView';
import {
  listActivePrograms,
  listActiveSemesters,
  listNotificationsForRole,
} from '../../firebase/authService';
import {
  listAllAttendanceAdmin,
  listAttendanceForStudent,
} from '../../firebase/attendanceService';
import {
  listAllExamsAdmin,
  listPublishedExamsForStudent,
} from '../../firebase/examEnrollmentService';
import {
  computeGradeFromMarks,
  listAllMarksAdmin,
  listPublishedMarksForStudent,
} from '../../firebase/marksService';
import {getMyStudentRecord} from '../../firebase/studentService';
import {
  listActiveSubjectsForStudent,
  listAllSubjectsAdmin,
} from '../../firebase/subjectService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  AttendanceRecord,
  AttendanceStatus,
  BSProgram,
  CollegeSettings,
  ExamRecord,
  ExamType,
  LanguageCode,
  MarkRecord,
  PortalNotification,
  PortalViewMode,
  StudentRecord,
  SubjectRecord,
  UserProfile,
} from '../../types/cms';
import {buildStudentCgpaReport} from '../../utils/cgpaEngine';

interface StudentPortalProps {
  t: TranslationPack;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  userProfile: UserProfile;
  collegeSettings: CollegeSettings | null;
  portalMode: PortalViewMode;
  onSwitchPortalPreview?: (mode: PortalViewMode) => void;
  onSignOut: () => Promise<void>;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  t,
  language,
  onChangeLanguage,
  userProfile,
  collegeSettings,
  portalMode,
  onSwitchPortalPreview,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] = useState('profile');
  const [programs, setPrograms] = useState<BSProgram[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [studentRecord, setStudentRecord] = useState<StudentRecord | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [markRecords, setMarkRecords] = useState<MarkRecord[]>([]);
  const [publishedExams, setPublishedExams] = useState<ExamRecord[]>([]);
  const [semesters, setSemesters] = useState<AcademicSemester[]>([]);

  useEffect(() => {
    const isAdminPreview = userProfile.role === 'admin';
    setLoadingAttendance(true);
    void Promise.all([
      listActivePrograms(isAdminPreview),
      listNotificationsForRole('student', isAdminPreview),
      userProfile.role === 'student'
        ? getMyStudentRecord(userProfile.uid, userProfile.email)
        : Promise.resolve(null),
      isAdminPreview
        ? listAllAttendanceAdmin()
        : listAttendanceForStudent(userProfile.uid),
      isAdminPreview ? listAllSubjectsAdmin() : listActiveSubjectsForStudent(),
      isAdminPreview
        ? listAllMarksAdmin()
        : listPublishedMarksForStudent(userProfile.uid),
      isAdminPreview ? listAllExamsAdmin() : listPublishedExamsForStudent(),
      listActiveSemesters(isAdminPreview),
    ])
      .then(([progs, notes, stuRec, attRecs, subs, mrks, exms, sems]) => {
        setPrograms(progs);
        setNotifications(notes);
        setStudentRecord(stuRec);
        setAttendanceRecords(attRecs);
        setSubjects(subs);
        setMarkRecords(userProfile.role === 'admin' ? mrks.filter((m) => m.isPublished) : mrks);
        setPublishedExams(exms);
        setSemesters(sems);
      })
      .finally(() => setLoadingAttendance(false));
  }, [userProfile.role, userProfile.uid, userProfile.email]);

  const studentProgram = useMemo(
    () => programs.find((p) => p.id === studentRecord?.programId) || null,
    [programs, studentRecord],
  );

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const attendanceOverview = useMemo(() => {
    let present = 0;
    let absent = 0;
    let lateExcused = 0;
    const byCourse = new Map<
      string,
      {subjectId: string; total: number; present: number; absent: number; lateExcused: number}
    >();

    for (const rec of attendanceRecords) {
      if (rec.status === 'present') present++;
      else if (rec.status === 'absent') absent++;
      else lateExcused++;

      const current = byCourse.get(rec.subjectId) || {
        subjectId: rec.subjectId,
        total: 0,
        present: 0,
        absent: 0,
        lateExcused: 0,
      };
      current.total++;
      if (rec.status === 'present') current.present++;
      else if (rec.status === 'absent') current.absent++;
      else current.lateExcused++;
      byCourse.set(rec.subjectId, current);
    }

    const total = attendanceRecords.length;
    const percentage = total > 0 ? Math.round(((present + lateExcused) / total) * 100) : 0;
    const courseSummaries = Array.from(byCourse.values()).map((c) => ({
      ...c,
      percentage: c.total > 0 ? Math.round(((c.present + c.lateExcused) / c.total) * 100) : 0,
    }));

    return {total, present, absent, lateExcused, percentage, courseSummaries};
  }, [attendanceRecords]);

  const examMap = useMemo(() => {
    const map = new Map<string, ExamRecord>();
    for (const ex of publishedExams) map.set(ex.id, ex);
    return map;
  }, [publishedExams]);

  const marksSummary = useMemo(() => {
    const count = markRecords.length;
    if (count === 0) return {count: 0, avgPct: 0, avgGp: 0};
    let pctSum = 0;
    let gpSum = 0;
    for (const m of markRecords) {
      pctSum += m.maxMarks > 0 ? (m.obtainedMarks / m.maxMarks) * 100 : 0;
      gpSum += m.gradePoint;
    }
    return {
      count,
      avgPct: Math.round((pctSum / count) * 10) / 10,
      avgGp: Math.round((gpSum / count) * 100) / 100,
    };
  }, [markRecords]);

  const cgpaReport = useMemo(() => {
    const effectiveStudentId = studentRecord?.id || markRecords[0]?.studentId || '';
    return buildStudentCgpaReport({
      studentId: effectiveStudentId,
      marks: markRecords,
      exams: publishedExams,
      subjects,
      semesters,
      passingGpa: collegeSettings?.passingGpa ?? 2.0,
      publishedOnly: true,
    });
  }, [
    studentRecord,
    markRecords,
    publishedExams,
    subjects,
    semesters,
    collegeSettings?.passingGpa,
  ]);

  const navItems: PortalNavItem[] = [
    {id: 'profile', label: t.navStudentProfile, icon: GraduationCap},
    {id: 'notifications', label: t.navNotifications, icon: Bell},
    {id: 'results', label: t.navSemesterResults, icon: Award},
    {id: 'cgpa', label: t.navCgpa, icon: TrendingUp},
    {id: 'attendance', label: t.navStudentAttendance, icon: CalendarCheck},
    {id: 'transcript', label: t.navStudentTranscript, icon: FileText},
  ];

  const examTypeLabel = (type?: ExamType) => {
    switch (type) {
      case 'sessional':
        return t.exmTypeSessional;
      case 'midterm':
        return t.exmTypeMidterm;
      case 'final':
        return t.exmTypeFinal;
      case 'practical':
        return t.exmTypePractical;
      default:
        return t.mrkSelectExam;
    }
  };

  const attendanceStatusLabel = (status: AttendanceStatus) => {
    switch (status) {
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

  const attendanceStatusColor = (status: AttendanceStatus) => {
    switch (status) {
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

  return (
    <PortalShell
      t={t}
      language={language}
      onChangeLanguage={onChangeLanguage}
      userProfile={userProfile}
      collegeSettings={collegeSettings}
      portalTitle={t.portalStudentTitle}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={navItems}
      portalMode={portalMode}
      onSwitchPortalPreview={onSwitchPortalPreview}
      onSignOut={onSignOut}
    >
      {activeSection === 'profile' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium text-teal-700">{t.portalStudentTitle}</p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              {studentRecord?.fullName || userProfile.displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {studentRecord
                ? [studentRecord.rollNumber, studentRecord.fatherName, studentRecord.email]
                    .filter((part) => part && part.trim().length > 0)
                    .join(' · ')
                : userProfile.email}
            </p>

            {studentRecord ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-6 border-t border-slate-100">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">{t.smProgram}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {studentProgram
                      ? `${studentProgram.code} · ${
                          language === 'ur' ? studentProgram.nameUr : studentProgram.nameEn
                        }`
                      : studentRecord.programId}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">{t.smSemester}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                    {[
                      `${t.smSemesterPrefix} ${studentRecord.currentSemester}`,
                      studentRecord.batch,
                    ]
                      .filter((part) => part && part.trim().length > 0)
                      .join(' · ')}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">{t.smCgpa}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                    {studentRecord.cgpa.toFixed(2)} / 4.00
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">{t.smStatus}</p>
                  <p className="mt-1 text-sm font-semibold text-emerald-700 capitalize">
                    {studentRecord.status}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4 pt-6 border-t border-slate-100">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">{t.sessionLabel}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {collegeSettings?.currentAcademicSession || 'Fall 2026'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">{t.passingGpaLabel}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {(collegeSettings?.passingGpa ?? 2.0).toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Portal Access</p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {t.roleStudent} · {t.statusActive}
                    </p>
                  </div>
                </div>
                {userProfile.role === 'student' && (
                  <p className="text-xs text-slate-500">{t.smNoRecordLinked}</p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-slate-900">{t.activeProgramsHeading}</h2>
            {programs.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">—</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {programs.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">
                        {language === 'ur' ? p.nameUr : p.nameEn}
                      </p>
                      <p className="text-xs text-slate-500">{p.department}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {p.code} · {p.totalSemesters} Sem
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'notifications' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">{t.notificationsHeading}</h2>
          {notifications.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{t.emptyNotifications}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {notifications.map((note) => (
                <div key={note.id} className="py-3.5">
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
      )}

      {activeSection === 'attendance' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
              {t.navStudentAttendance}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.attStudentSubtitle}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.attTotalMarked}</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {loadingAttendance ? '—' : attendanceOverview.total}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.attPresentCount}</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
                {loadingAttendance ? '—' : attendanceOverview.present}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.attAbsentCount}</p>
              <p className="mt-1.5 text-2xl font-semibold text-red-700 tabular-nums">
                {loadingAttendance ? '—' : attendanceOverview.absent}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.attLateExcusedCount}</p>
              <p className="mt-1.5 text-2xl font-semibold text-amber-700 tabular-nums">
                {loadingAttendance ? '—' : attendanceOverview.lateExcused}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-500">{t.attPercentage}</p>
              <p
                className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                  attendanceOverview.total === 0
                    ? 'text-slate-900'
                    : attendanceOverview.percentage >= 75
                      ? 'text-emerald-700'
                      : 'text-red-700'
                }`}
              >
                {loadingAttendance ? '—' : `${attendanceOverview.percentage}%`}
              </p>
            </div>
          </div>

          {loadingAttendance ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : attendanceRecords.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                {t.attNoRecordsStudentDesc}
              </p>
            </div>
          ) : (
            <>
              {/* Course-wise Summary */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">{t.exmSubject}</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.attTotalMarked}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.attPresent}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.attAbsent}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.attPercentage}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.tmStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendanceOverview.courseSummaries.map((cs) => {
                        const sub = subjectMap.get(cs.subjectId);
                        const eligible = cs.percentage >= 75;
                        return (
                          <tr key={cs.subjectId} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-xs text-slate-800">
                              <span className="font-mono font-semibold text-teal-800">
                                {sub?.code || cs.subjectId}
                              </span>
                              {sub && (
                                <span className="ms-2 text-slate-600">
                                  {language === 'ur' ? sub.titleUr : sub.titleEn}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                              {cs.total}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-emerald-700 font-medium">
                              {cs.present + cs.lateExcused}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-red-700 font-medium">
                              {cs.absent}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                              {cs.percentage}%
                            </td>
                            <td
                              className={`px-4 py-3 text-end text-xs font-semibold whitespace-nowrap ${
                                eligible ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {eligible ? t.attEligible : t.attShortage}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Session History */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">{t.attHistoryHeading}</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-start font-medium">{t.attSessionDate}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.tmStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendanceRecords.map((rec) => {
                        const sub = subjectMap.get(rec.subjectId);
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
                                  {language === 'ur' ? sub.titleUr : sub.titleEn}
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-4 py-3 text-end text-xs font-semibold whitespace-nowrap ${attendanceStatusColor(
                                rec.status,
                              )}`}
                            >
                              {attendanceStatusLabel(rec.status)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeSection === 'results' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
              {t.navSemesterResults}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.mrkStudentSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.mrkPublishedCountKpi}</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {loadingAttendance ? '—' : marksSummary.count}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.mrkPercentage}</p>
              <p className="mt-1.5 text-2xl font-semibold text-teal-800 tabular-nums">
                {loadingAttendance ? '—' : `${marksSummary.avgPct}%`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.mrkStudentAvgGpa}</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
                {loadingAttendance ? '—' : marksSummary.avgGp.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loadingAttendance ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : markRecords.length === 0 ? (
              <div className="p-10 text-center max-w-md mx-auto">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                  {t.mrkNoPublishedResultsDesc}
                </p>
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
                        <th className="px-4 py-3 text-end font-medium">{t.mrkObtainedMarks}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkPercentage}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGrade}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGradePoint}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {markRecords.map((m) => {
                        const sub = subjectMap.get(m.subjectId);
                        const ex = examMap.get(m.examId);
                        const computed = computeGradeFromMarks(m.obtainedMarks, m.maxMarks);
                        return (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-xs text-slate-800">
                              <span className="font-mono font-semibold text-teal-800">
                                {sub?.code || m.subjectId}
                              </span>
                              {sub && (
                                <span className="ms-2 text-slate-600">
                                  {language === 'ur' ? sub.titleUr : sub.titleEn}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              {examTypeLabel(ex?.examType)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                              {ex?.examDate || '—'}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                              {m.obtainedMarks} / {m.maxMarks}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                              {computed.percentage}%
                            </td>
                            <td
                              className={`px-4 py-3 text-end font-semibold ${
                                m.gradeLetter === 'F' ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              {m.gradeLetter}
                            </td>
                            <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                              {m.gradePoint.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-200">
                  {markRecords.map((m) => {
                    const sub = subjectMap.get(m.subjectId);
                    const ex = examMap.get(m.examId);
                    const computed = computeGradeFromMarks(m.obtainedMarks, m.maxMarks);
                    return (
                      <div key={m.id} className="p-4 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs font-semibold text-teal-800">
                              {sub?.code || m.subjectId} · {examTypeLabel(ex?.examType)}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {ex?.examDate || '—'}
                            </p>
                          </div>
                          <span
                            className={`text-sm font-semibold ${
                              m.gradeLetter === 'F' ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {m.gradeLetter} ({m.gradePoint.toFixed(2)})
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 tabular-nums">
                          {t.mrkObtainedMarks}: <strong>{m.obtainedMarks}</strong> / {m.maxMarks} (
                          {computed.percentage}%)
                        </p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeSection === 'cgpa' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
              {t.cgpStudentTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.cgpStudentSubtitle}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.cgpComputedCgpa}</p>
              <p
                className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                  cgpaReport.gradedCoursesCount === 0
                    ? 'text-slate-900'
                    : cgpaReport.standing === 'good'
                      ? 'text-emerald-700'
                      : 'text-red-700'
                }`}
              >
                {loadingAttendance
                  ? '—'
                  : cgpaReport.gradedCoursesCount > 0
                    ? `${cgpaReport.cgpa.toFixed(2)} / 4.00`
                    : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.cgpStoredCgpa}</p>
              <p className="mt-1.5 text-2xl font-semibold text-teal-800 tabular-nums">
                {studentRecord ? studentRecord.cgpa.toFixed(2) : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.cgpCreditsEarned}</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {loadingAttendance
                  ? '—'
                  : `${cgpaReport.earnedCredits} / ${cgpaReport.attemptedCredits}`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{t.cgpStanding}</p>
              <p
                className={`mt-1.5 text-lg font-semibold ${
                  cgpaReport.standing === 'good'
                    ? 'text-emerald-700'
                    : cgpaReport.standing === 'probation'
                      ? 'text-red-700'
                      : 'text-slate-500'
                }`}
              >
                {cgpaReport.standing === 'good'
                  ? t.cgpStandingGood
                  : cgpaReport.standing === 'probation'
                    ? t.cgpStandingProbation
                    : t.cgpStandingPending}
              </p>
            </div>
          </div>

          {loadingAttendance ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : cgpaReport.courses.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed">{t.cgpEmptyStudentDesc}</p>
            </div>
          ) : (
            <>
              {/* Semester SGPA Cards */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="text-sm font-semibold text-slate-900">{t.cgpSemesterSgpTitle}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cgpaReport.semesters.map((sem) => (
                    <div
                      key={sem.semesterId}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">
                          {sem.semesterCode}
                        </p>
                        <p className="text-sm font-medium text-slate-900">
                          {language === 'ur' ? sem.semesterTitleUr : sem.semesterTitleEn}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {sem.earnedCredits} / {sem.attemptedCredits} CH ·{' '}
                          {sem.totalQualityPoints.toFixed(2)} QP
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-[11px] text-slate-500">{t.cgpSgpaLabel}</p>
                        <p className="text-xl font-semibold text-slate-900 tabular-nums">
                          {sem.sgpa.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Course Grade Breakdown Table */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {t.cgpCourseBreakdownTitle}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                        <th className="px-4 py-3 text-start font-medium">{t.exmSemester}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.subCreditHours}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkObtainedMarks}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkPercentage}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGrade}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.mrkGradePoint}</th>
                        <th className="px-4 py-3 text-end font-medium">{t.cgpQualityPoints}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cgpaReport.courses.map((c) => (
                        <tr key={c.key} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs text-slate-800">
                            <span className="font-mono font-semibold text-teal-800">
                              {c.subjectCode}
                            </span>
                            <span className="ms-2 text-slate-600">
                              {language === 'ur' ? c.subjectTitleUr : c.subjectTitleEn}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {c.semesterCode}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                            {c.creditHours}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-800">
                            {c.obtainedMarks} / {c.maxMarks}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                            {c.percentage}%
                          </td>
                          <td
                            className={`px-4 py-3 text-end font-semibold ${
                              c.isPassed ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {c.gradeLetter}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                            {c.gradePoint.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                            {c.qualityPoints.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeSection === 'transcript' && (
        <PrintableTranscriptView
          t={t}
          language={language}
          mode="student"
          programs={programs}
          semesters={semesters}
          collegeSettings={collegeSettings}
          studentRecord={studentRecord}
          studentMarks={markRecords}
          studentExams={publishedExams}
          studentSubjects={subjects}
          fallbackName={userProfile.displayName}
          fallbackEmail={userProfile.email}
        />
      )}
    </PortalShell>
  );
};
