import {
  Award,
  Check,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
} from '../../firebase/examEnrollmentService';
import {listAllMarksAdmin} from '../../firebase/marksService';
import {listStudents, syncStudentCgpaBatch} from '../../firebase/studentService';
import {listAllSubjectsAdmin} from '../../firebase/subjectService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  EnrollmentRecord,
  ExamRecord,
  formatProgramOptionLabel,
  LanguageCode,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
} from '../../types/cms';
import {buildInstitutionalCgpaLedger, StudentCgpaReport} from '../../utils/cgpaEngine';

interface ResultsCgpaEngineViewProps {
  t: TranslationPack;
  language: LanguageCode;
  programs: BSProgram[];
  semesters: AcademicSemester[];
  passingGpa: number;
  onDataChanged?: () => Promise<void>;
}

export const ResultsCgpaEngineView: React.FC<ResultsCgpaEngineViewProps> = ({
  t,
  language,
  programs,
  semesters,
  passingGpa,
  onDataChanged,
}) => {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);

  const [publishedOnly, setPublishedOnly] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [programFilter, setProgramFilter] = useState('all');
  const [standingFilter, setStandingFilter] = useState<'all' | 'good' | 'probation' | 'pending'>('all');
  const [inspectedRow, setInspectedRow] = useState<{
    student: StudentRecord;
    report: StudentCgpaReport;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stus, mrks, exms, subs, enrs] = await Promise.all([
        listStudents(),
        listAllMarksAdmin(),
        listAllExamsAdmin(),
        listAllSubjectsAdmin(),
        listAllEnrollmentsAdmin(),
      ]);
      setStudents(stus);
      setMarks(mrks);
      setExams(exms);
      setSubjects(subs);
      setEnrollments(enrs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load CGPA ledger data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) map.set(p.id, p);
    return map;
  }, [programs]);

  const ledger = useMemo(
    () =>
      buildInstitutionalCgpaLedger({
        students,
        marks,
        exams,
        subjects,
        semesters,
        enrollments,
        passingGpa,
        publishedOnly,
      }),
    [students, marks, exams, subjects, semesters, enrollments, passingGpa, publishedOnly],
  );

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter(({student, report}) => {
      if (programFilter !== 'all' && student.programId !== programFilter) return false;
      if (standingFilter !== 'all' && report.standing !== standingFilter) return false;
      if (!q) return true;
      return (
        student.rollNumber.toLowerCase().includes(q) ||
        student.fullName.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q)
      );
    });
  }, [ledger, searchQuery, programFilter, standingFilter]);

  const kpis = useMemo(() => {
    const assessed = ledger.filter((row) => row.report.gradedCoursesCount > 0);
    const goodCount = assessed.filter((row) => row.report.standing === 'good').length;
    const probationCount = assessed.filter((row) => row.report.standing === 'probation').length;
    const avgCgpa =
      assessed.length > 0
        ? Math.round(
            (assessed.reduce((sum, row) => sum + row.report.cgpa, 0) / assessed.length) * 100,
          ) / 100
        : 0;
    return {
      assessedCount: assessed.length,
      avgCgpa,
      goodCount,
      probationCount,
    };
  }, [ledger]);

  const outOfSyncEntries = useMemo(() => {
    return ledger.filter(({student, report}) => {
      if (report.gradedCoursesCount === 0) return false;
      const cgpaDiffers = Math.abs(student.cgpa - report.cgpa) >= 0.01;
      const expectedStatus =
        student.status === 'active' || student.status === 'probation'
          ? report.cgpa >= passingGpa
            ? 'active'
            : 'probation'
          : student.status;
      return cgpaDiffers || student.status !== expectedStatus;
    });
  }, [ledger, passingGpa]);

  const handleSyncAllCgpa = async () => {
    if (outOfSyncEntries.length === 0) return;
    setSyncing(true);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      await syncStudentCgpaBatch(
        outOfSyncEntries.map(({student, report}) => ({
          student,
          computedCgpa: report.cgpa,
          hasGradedCourses: report.gradedCoursesCount > 0,
        })),
        passingGpa,
      );
      await loadData();
      if (onDataChanged) await onDataChanged();
      setBannerMsg(t.cgpSyncedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to sync student CGPAs.');
    } finally {
      setSyncing(false);
    }
  };

  const standingLabel = (standing: 'good' | 'probation' | 'pending') => {
    switch (standing) {
      case 'good':
        return t.cgpStandingGood;
      case 'probation':
        return t.cgpStandingProbation;
      case 'pending':
        return t.cgpStandingPending;
    }
  };

  const standingColor = (standing: 'good' | 'probation' | 'pending') => {
    switch (standing) {
      case 'good':
        return 'text-emerald-700';
      case 'probation':
        return 'text-red-700';
      case 'pending':
        return 'text-slate-400';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.cgpAdminTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.cgpAdminSubtitle}</p>
        </div>

        <button
          type="button"
          disabled={syncing || outOfSyncEntries.length === 0}
          onClick={() => void handleSyncAllCgpa()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>
            {syncing
              ? t.cgpSyncing
              : `${t.cgpSyncAllBtn}${outOfSyncEntries.length > 0 ? ` (${outOfSyncEntries.length})` : ''}`}
          </span>
        </button>
      </div>

      {/* Feedback */}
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
          <p className="text-xs text-slate-500">{t.cgpStudentsAssessedKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : kpis.assessedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.cgpAvgCgpaKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-teal-800 tabular-nums">
            {loading ? '—' : kpis.avgCgpa.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.cgpGoodStandingKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '—' : kpis.goodCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.cgpProbationKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-red-700 tabular-nums">
            {loading ? '—' : kpis.probationCount}
          </p>
        </div>
      </div>

      {/* Scope Toggle & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setPublishedOnly(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                publishedOnly ? 'bg-teal-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.cgpPublishedOnlyScope}
            </button>
            <button
              type="button"
              onClick={() => setPublishedOnly(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !publishedOnly ? 'bg-teal-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.cgpAllMarksScope}
            </button>
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            {t.passingGpaLabel}: <strong className="text-slate-800">{passingGpa.toFixed(2)}</strong>
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5 relative">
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
          <div className="md:col-span-4">
            <select
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">{t.smAllPrograms}</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatProgramOptionLabel(p, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={standingFilter}
              onChange={(e) =>
                setStandingFilter(e.target.value as 'all' | 'good' | 'probation' | 'pending')
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">{t.smAllStatuses}</option>
              <option value="good">{t.cgpStandingGood}</option>
              <option value="probation">{t.cgpStandingProbation}</option>
              <option value="pending">{t.cgpStandingPending}</option>
            </select>
          </div>
        </div>
      </div>

      {/* CGPA Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredLedger.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed">{t.cgpEmptyLedgerDesc}</p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.cgpCreditsEarned}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.cgpComputedCgpa}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.cgpStoredCgpa}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.cgpStanding}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.smActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedger.map(({student, report}) => {
                    const prog = programMap.get(student.programId);
                    const needsSync =
                      report.gradedCoursesCount > 0 && Math.abs(student.cgpa - report.cgpa) >= 0.01;
                    return (
                      <tr key={student.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {student.rollNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{student.fullName || '—'}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {t.smSemesterPrefix} {student.currentSemester} · {student.batch}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {prog?.code || student.programId}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {report.gradedCoursesCount > 0
                            ? `${report.earnedCredits} / ${report.attemptedCredits}`
                            : '—'}
                        </td>
                        <td
                          className={`px-4 py-3 text-end tabular-nums font-semibold ${
                            report.gradedCoursesCount === 0
                              ? 'text-slate-400'
                              : report.cgpa >= passingGpa
                                ? 'text-emerald-700'
                                : 'text-red-700'
                          }`}
                        >
                          {report.gradedCoursesCount > 0 ? report.cgpa.toFixed(2) : '—'}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-xs">
                          <span className="font-medium text-slate-700">
                            {student.cgpa.toFixed(2)}
                          </span>
                          {needsSync && (
                            <span className="ms-1.5 font-semibold text-amber-700">
                              ({t.cgpSyncNeeded})
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${standingColor(
                            report.standing,
                          )}`}
                        >
                          {standingLabel(report.standing)}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setInspectedRow({student, report})}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <span>{t.cgpViewBreakdown}</span>
                            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200">
              {filteredLedger.map(({student, report}) => {
                const prog = programMap.get(student.programId);
                return (
                  <div key={student.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">
                          {student.rollNumber} · {prog?.code || student.programId}
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {student.fullName || '—'}
                        </h3>
                      </div>
                      <span className={`text-xs font-semibold ${standingColor(report.standing)}`}>
                        {standingLabel(report.standing)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                      <span>
                        {t.cgpComputedCgpa}:{' '}
                        <strong className="text-slate-900">
                          {report.gradedCoursesCount > 0 ? report.cgpa.toFixed(2) : '—'}
                        </strong>{' '}
                        · {t.cgpStoredCgpa}: {student.cgpa.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectedRow({student, report})}
                        className="font-medium text-teal-700 cursor-pointer"
                      >
                        {t.cgpViewBreakdown}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Student SGPA & Course Breakdown Modal */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-teal-800">
                  {inspectedRow.student.rollNumber} ·{' '}
                  {programMap.get(inspectedRow.student.programId)?.code ||
                    inspectedRow.student.programId}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">
                  {inspectedRow.student.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{t.cgpComputedCgpa}</p>
                  <p className="mt-1 text-lg font-semibold text-teal-800 tabular-nums">
                    {inspectedRow.report.gradedCoursesCount > 0
                      ? `${inspectedRow.report.cgpa.toFixed(2)} / 4.00`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{t.cgpCreditsEarned}</p>
                  <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {inspectedRow.report.earnedCredits} / {inspectedRow.report.attemptedCredits}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{t.cgpQualityPoints}</p>
                  <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {inspectedRow.report.totalQualityPoints.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{t.cgpStanding}</p>
                  <p
                    className={`mt-1 text-sm font-semibold ${standingColor(
                      inspectedRow.report.standing,
                    )}`}
                  >
                    {standingLabel(inspectedRow.report.standing)}
                  </p>
                </div>
              </div>

              {inspectedRow.report.courses.length === 0 ? (
                <p className="text-sm text-slate-500">{t.cgpEmptyStudentDesc}</p>
              ) : (
                <>
                  {/* Semester SGPA Summary */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      {t.cgpSemesterSgpTitle}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {inspectedRow.report.semesters.map((sem) => (
                        <div
                          key={sem.semesterId}
                          className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-mono text-xs font-semibold text-teal-800">
                              {sem.semesterCode}
                            </p>
                            <p className="text-sm font-medium text-slate-900">
                              {language === 'ur' ? sem.semesterTitleUr : sem.semesterTitleEn}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {sem.earnedCredits} / {sem.attemptedCredits} CH ·{' '}
                              {sem.totalQualityPoints.toFixed(2)} QP
                            </p>
                          </div>
                          <div className="text-end">
                            <p className="text-[11px] text-slate-500">{t.cgpSgpaLabel}</p>
                            <p className="text-lg font-semibold text-slate-900 tabular-nums">
                              {sem.sgpa.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Course Grade Breakdown */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      {t.cgpCourseBreakdownTitle}
                    </h3>
                    <div className="rounded-lg border border-slate-200 overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2.5 text-start font-medium">{t.exmSubject}</th>
                            <th className="px-3 py-2.5 text-end font-medium">{t.subCreditHours}</th>
                            <th className="px-3 py-2.5 text-end font-medium">
                              {t.mrkObtainedMarks}
                            </th>
                            <th className="px-3 py-2.5 text-end font-medium">{t.mrkPercentage}</th>
                            <th className="px-3 py-2.5 text-end font-medium">{t.mrkGrade}</th>
                            <th className="px-3 py-2.5 text-end font-medium">{t.mrkGradePoint}</th>
                            <th className="px-3 py-2.5 text-end font-medium">
                              {t.cgpQualityPoints}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {inspectedRow.report.courses.map((c) => (
                            <tr key={c.key}>
                              <td className="px-3 py-2.5">
                                <span className="font-mono font-semibold text-teal-800">
                                  {c.subjectCode}
                                </span>
                                <span className="ms-1.5 text-slate-700">
                                  {language === 'ur' ? c.subjectTitleUr : c.subjectTitleEn}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-end tabular-nums">{c.creditHours}</td>
                              <td className="px-3 py-2.5 text-end tabular-nums">
                                {c.obtainedMarks} / {c.maxMarks}
                              </td>
                              <td className="px-3 py-2.5 text-end tabular-nums">{c.percentage}%</td>
                              <td
                                className={`px-3 py-2.5 text-end font-semibold ${
                                  c.isPassed ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {c.gradeLetter}
                              </td>
                              <td className="px-3 py-2.5 text-end tabular-nums">
                                {c.gradePoint.toFixed(2)}
                              </td>
                              <td className="px-3 py-2.5 text-end tabular-nums font-medium">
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
          </div>
        </div>
      )}
    </div>
  );
};
