import {FileText, GraduationCap, Printer, Search} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
} from '../firebase/examEnrollmentService';
import {listAllMarksAdmin} from '../firebase/marksService';
import {listStudents} from '../firebase/studentService';
import {listAllSubjectsAdmin} from '../firebase/subjectService';
import {TranslationPack} from '../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  CollegeSettings,
  EnrollmentRecord,
  ExamRecord,
  formatProgramOptionLabel,
  LanguageCode,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
} from '../types/cms';
import {buildStudentCgpaReport} from '../utils/cgpaEngine';

interface PrintableTranscriptViewProps {
  t: TranslationPack;
  language: LanguageCode;
  mode: 'admin' | 'student';
  programs: BSProgram[];
  semesters: AcademicSemester[];
  collegeSettings: CollegeSettings | null;
  // Student mode pre-loaded props
  studentRecord?: StudentRecord | null;
  studentMarks?: MarkRecord[];
  studentExams?: ExamRecord[];
  studentSubjects?: SubjectRecord[];
  fallbackName?: string;
  fallbackEmail?: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const PrintableTranscriptView: React.FC<PrintableTranscriptViewProps> = ({
  t,
  language,
  mode,
  programs,
  semesters,
  collegeSettings,
  studentRecord,
  studentMarks = [],
  studentExams = [],
  studentSubjects = [],
  fallbackName,
  fallbackEmail,
}) => {
  const [loading, setLoading] = useState(mode === 'admin');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [publishedOnly, setPublishedOnly] = useState(true);

  const loadAdminData = useCallback(async () => {
    if (mode !== 'admin') return;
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
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load transcript records.');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'admin') {
      void loadAdminData();
    }
  }, [mode, loadAdminData]);

  // Auto-select first student in admin mode
  const filteredAdminStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.rollNumber.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q),
    );
  }, [students, studentSearch]);

  useEffect(() => {
    if (mode !== 'admin') return;
    if (filteredAdminStudents.length === 0) {
      setSelectedStudentId('');
      return;
    }
    if (filteredAdminStudents.some((s) => s.id === selectedStudentId)) return;
    // Prefer a student who has marks entered
    const stuWithMarks = filteredAdminStudents.find((s) => marks.some((m) => m.studentId === s.id));
    setSelectedStudentId((stuWithMarks || filteredAdminStudents[0]).id);
  }, [mode, filteredAdminStudents, selectedStudentId, marks]);

  const activeStudent: StudentRecord | null = useMemo(() => {
    if (mode === 'student') return studentRecord || null;
    return students.find((s) => s.id === selectedStudentId) || null;
  }, [mode, studentRecord, students, selectedStudentId]);

  const activeMarks = mode === 'admin' ? marks : studentMarks;
  const activeExams = mode === 'admin' ? exams : studentExams;
  const activeSubjects = mode === 'admin' ? subjects : studentSubjects;
  const passingGpa = collegeSettings?.passingGpa ?? 2.0;

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) map.set(p.id, p);
    return map;
  }, [programs]);

  const activeProgram = activeStudent ? programMap.get(activeStudent.programId) || null : null;

  const effectiveStudentId = useMemo(() => {
    if (activeStudent) return activeStudent.id;
    if (mode === 'student' && studentMarks.length > 0) return studentMarks[0].studentId;
    return '';
  }, [activeStudent, mode, studentMarks]);

  const report = useMemo(() => {
    if (!effectiveStudentId) return null;
    return buildStudentCgpaReport({
      studentId: effectiveStudentId,
      marks: activeMarks,
      exams: activeExams,
      subjects: activeSubjects,
      semesters,
      enrollments: mode === 'admin' ? enrollments : [],
      passingGpa,
      publishedOnly: mode === 'student' ? true : publishedOnly,
    });
  }, [
    effectiveStudentId,
    activeMarks,
    activeExams,
    activeSubjects,
    semesters,
    mode,
    enrollments,
    passingGpa,
    publishedOnly,
  ]);

  const issueDate = useMemo(getTodayIso, []);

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

  return (
    <div className="space-y-6">
      {/* Screen Toolbar (Hidden during Print / PDF) */}
      <div className="print:hidden space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
              {mode === 'admin' ? t.trnAdminTitle : t.trnStudentTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'admin' ? t.trnAdminSubtitle : t.trnStudentSubtitle}
            </p>
          </div>

          <button
            type="button"
            disabled={!effectiveStudentId && !activeStudent}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{t.trnPrintBtn}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {mode === 'admin' && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-4 relative">
                <Search
                  className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={t.smSearchPlaceholder}
                  className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="md:col-span-5">
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  disabled={filteredAdminStudents.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                >
                  {filteredAdminStudents.length === 0 ? (
                    <option value="">{t.trnNoStudentsDesc}</option>
                  ) : (
                    filteredAdminStudents.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.rollNumber}
                        {stu.fullName ? ` · ${stu.fullName}` : ''} (
                        {programMap.get(stu.programId)?.code || stu.programId})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center">
                <div className="inline-flex w-full rounded-lg border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => setPublishedOnly(true)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      publishedOnly
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.exmPublished}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishedOnly(false)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      !publishedOnly
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.cgpAllMarksScope.split('(')[0].trim()}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Transcript Content Area */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 space-y-4">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : mode === 'admin' && students.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-4 text-sm text-slate-600 leading-relaxed">{t.trnNoStudentsDesc}</p>
        </div>
      ) : !effectiveStudentId && !activeStudent ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
          <p className="text-sm text-slate-600 leading-relaxed">{t.smNoRecordLinked}</p>
        </div>
      ) : (
        <article className="rounded-xl border border-slate-300 bg-white p-6 sm:p-10 print:border-0 print:rounded-none print:p-0 text-slate-900">
          {/* Dual-Language Institutional Letterhead */}
          <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-teal-800 text-white">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  {collegeSettings?.collegeNameEn || 'Al-Qalam Government BS College'}
                </h2>
                <p className="text-xs text-slate-600">
                  {collegeSettings?.cityEn || 'Quetta'} ·{' '}
                  {collegeSettings?.currentAcademicSession || 'Fall 2026'}
                </p>
              </div>
            </div>
            <div className="text-start sm:text-end" dir="rtl">
              <p className="font-urdu-heading text-lg font-bold text-slate-900 leading-snug">
                {collegeSettings?.collegeNameUr || 'القلم گورنمنٹ بی ایس کالج'}
              </p>
              <p className="text-xs text-slate-600">{collegeSettings?.cityUr || 'کوئٹہ'}</p>
            </div>
          </header>

          {/* Official Banner */}
          <div className="border-y-2 border-slate-900 py-2.5 mb-6 text-center">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-slate-900">
              {t.trnOfficialHeading}
            </p>
            {mode === 'admin' && !publishedOnly && (
              <p className="mt-1 text-[11px] font-semibold text-amber-800">{t.trnProvisionalTag}</p>
            )}
          </div>

          {/* Student & Program Particulars */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5 border border-slate-300 rounded-lg print:rounded-none p-4 mb-6 text-xs">
            <div>
              <span className="text-slate-500">{t.smRollNumber}: </span>
              <span className="font-mono font-bold text-slate-900">
                {activeStudent?.rollNumber || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t.smFullName}: </span>
              <span className="font-semibold text-slate-900">
                {activeStudent?.fullName || fallbackName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t.smFatherName}: </span>
              <span className="font-medium text-slate-900">
                {activeStudent?.fatherName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t.smProgram}: </span>
              <span className="font-semibold text-slate-900">
                {activeProgram
                  ? formatProgramOptionLabel(activeProgram, language)
                  : activeStudent?.programId || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t.smBatch}: </span>
              <span className="font-medium text-slate-900 tabular-nums">
                {activeStudent?.batch || collegeSettings?.currentAcademicSession || 'Fall 2026'}
                {activeStudent
                  ? ` (${t.smSemesterPrefix} ${activeStudent.currentSemester})`
                  : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t.trnIssueDate}: </span>
              <span className="font-mono tabular-nums text-slate-900">{issueDate}</span>
            </div>
            {fallbackEmail && !activeStudent && (
              <div className="sm:col-span-2">
                <span className="text-slate-500">{t.smEmail}: </span>
                <span className="font-mono text-slate-800">{fallbackEmail}</span>
              </div>
            )}
          </section>

          {/* Semester Tables */}
          {!report || report.semesters.length === 0 ? (
            <div className="border border-slate-300 rounded-lg print:rounded-none p-8 text-center text-sm text-slate-600 mb-6">
              {t.trnNoMarksDesc}
            </div>
          ) : (
            <div className="space-y-5 mb-6">
              {report.semesters.map((sem) => (
                <section
                  key={sem.semesterId}
                  className="break-inside-avoid border border-slate-300 rounded-lg print:rounded-none overflow-hidden"
                >
                  <div className="bg-slate-100 px-4 py-2 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                    <span>
                      <span className="font-mono text-teal-900">{sem.semesterCode}</span>
                      {' · '}
                      {language === 'ur' ? sem.semesterTitleUr : sem.semesterTitleEn}
                    </span>
                    <span className="tabular-nums">
                      {t.cgpSgpaLabel}: <strong>{sem.sgpa.toFixed(2)}</strong> ·{' '}
                      {t.cgpCreditsEarned}: {sem.earnedCredits} / {sem.attemptedCredits}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 text-start font-semibold">{t.subCode}</th>
                          <th className="px-3 py-2 text-start font-semibold">{t.exmSubject}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t.subCreditHours}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t.mrkObtainedMarks}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t.mrkPercentage}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t.mrkGrade}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t.mrkGradePoint}</th>
                          <th className="px-3 py-2 text-end font-semibold">
                            {t.cgpQualityPoints}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {sem.courses.map((c) => (
                          <tr key={c.key}>
                            <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {c.subjectCode}
                            </td>
                            <td className="px-3 py-2 text-slate-900">
                              {language === 'ur' ? c.subjectTitleUr : c.subjectTitleEn}
                            </td>
                            <td className="px-3 py-2 text-end tabular-nums">{c.creditHours}</td>
                            <td className="px-3 py-2 text-end tabular-nums">
                              {c.obtainedMarks} / {c.maxMarks}
                            </td>
                            <td className="px-3 py-2 text-end tabular-nums">{c.percentage}%</td>
                            <td
                              className={`px-3 py-2 text-end font-bold ${
                                c.isPassed ? 'text-slate-900' : 'text-red-700'
                              }`}
                            >
                              {c.gradeLetter}
                            </td>
                            <td className="px-3 py-2 text-end tabular-nums">
                              {c.gradePoint.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-end tabular-nums font-medium">
                              {c.qualityPoints.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* Cumulative Summary & HEC Grading Legend */}
          <section className="break-inside-avoid border border-slate-300 bg-slate-50 rounded-lg print:rounded-none p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-slate-500">{t.trnAttemptedCredits}</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {report?.attemptedCredits ?? 0}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{t.trnEarnedCredits}</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {report?.earnedCredits ?? 0}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{t.cgpQualityPoints}</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {(report?.totalQualityPoints ?? 0).toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{t.cgpComputedCgpa}</p>
                <p className="mt-0.5 text-base font-bold text-teal-900 tabular-nums">
                  {report && report.gradedCoursesCount > 0
                    ? `${report.cgpa.toFixed(2)} / 4.00 (${standingLabel(report.standing)})`
                    : '—'}
                </p>
              </div>
            </div>

            <p className="pt-2 border-t border-slate-200 text-[11px] text-slate-600 leading-relaxed tabular-nums">
              {t.trnGradingLegend}
            </p>
          </section>

          {/* Verification Signatories */}
          <footer className="break-inside-avoid pt-12 pb-2 grid grid-cols-2 gap-12 text-center text-xs text-slate-700">
            <div>
              <div className="border-t border-slate-400 pt-2 mx-auto max-w-[220px] font-medium">
                {t.trnControllerSign}
              </div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-2 mx-auto max-w-[220px] font-medium">
                {t.trnPrincipalSign}
              </div>
            </div>
          </footer>
        </article>
      )}
    </div>
  );
};
