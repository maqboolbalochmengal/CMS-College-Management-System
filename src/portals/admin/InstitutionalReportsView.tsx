import {BarChart3, Download, Printer} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {listAdmissions} from '../../firebase/admissionService';
import {listAllAttendanceAdmin} from '../../firebase/attendanceService';
import {
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
} from '../../firebase/examEnrollmentService';
import {listAllMarksAdmin} from '../../firebase/marksService';
import {listStudents} from '../../firebase/studentService';
import {listAllSubjectsAdmin} from '../../firebase/subjectService';
import {listTeachers} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  AdmissionRecord,
  AttendanceRecord,
  BSProgram,
  CollegeSettings,
  EnrollmentRecord,
  ExamRecord,
  LanguageCode,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
  TeacherRecord,
} from '../../types/cms';
import {buildInstitutionalCgpaLedger} from '../../utils/cgpaEngine';

interface InstitutionalReportsViewProps {
  t: TranslationPack;
  language: LanguageCode;
  programs: BSProgram[];
  semesters: AcademicSemester[];
  collegeSettings: CollegeSettings | null;
}

type ReportTab = 'programs' | 'attendance' | 'results' | 'admissions_faculty';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const GRADE_ORDER = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F'];

export const InstitutionalReportsView: React.FC<InstitutionalReportsViewProps> = ({
  t,
  language,
  programs,
  semesters,
  collegeSettings,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('programs');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);

  const [shortageOnly, setShortageOnly] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stus, tchs, adms, subs, enrs, att, exms, mrks] = await Promise.all([
        listStudents(),
        listTeachers(),
        listAdmissions(),
        listAllSubjectsAdmin(),
        listAllEnrollmentsAdmin(),
        listAllAttendanceAdmin(),
        listAllExamsAdmin(),
        listAllMarksAdmin(),
      ]);
      setStudents(stus);
      setTeachers(tchs);
      setAdmissions(adms);
      setSubjects(subs);
      setEnrollments(enrs);
      setAttendance(att);
      setExams(exms);
      setMarks(mrks);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load report data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const passingGpa = collegeSettings?.passingGpa ?? 2.0;

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const programMap = useMemo(() => {
    const map = new Map<string, BSProgram>();
    for (const p of programs) map.set(p.id, p);
    return map;
  }, [programs]);

  const cgpaLedger = useMemo(
    () =>
      buildInstitutionalCgpaLedger({
        students,
        marks,
        exams,
        subjects,
        semesters,
        enrollments,
        passingGpa,
        publishedOnly: true,
      }),
    [students, marks, exams, subjects, semesters, enrollments, passingGpa],
  );

  // Executive KPIs
  const executiveKpis = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active').length;
    const assessed = cgpaLedger.filter((row) => row.report.gradedCoursesCount > 0);
    const avgCgpa =
      assessed.length > 0
        ? Math.round(
            (assessed.reduce((sum, r) => sum + r.report.cgpa, 0) / assessed.length) * 100,
          ) / 100
        : 0;

    const totalAtt = attendance.length;
    const attended = attendance.filter((a) => a.status !== 'absent').length;
    const attRate = totalAtt > 0 ? Math.round((attended / totalAtt) * 100) : 0;

    const totalAdm = admissions.length;
    const enrolledAdm = admissions.filter((a) => a.status === 'enrolled').length;
    const admRate = totalAdm > 0 ? Math.round((enrolledAdm / totalAdm) * 100) : 0;

    return {
      activeStudents,
      totalStudents: students.length,
      avgCgpa,
      attRate,
      totalAtt,
      admRate,
      enrolledAdm,
      totalAdm,
    };
  }, [students, cgpaLedger, attendance, admissions]);

  // Tab 1: Programs & Cohorts Report
  const programRows = useMemo(() => {
    return programs.map((prog) => {
      const progStudents = students.filter((s) => s.programId === prog.id);
      const active = progStudents.filter((s) => s.status === 'active').length;
      const probation = progStudents.filter((s) => s.status === 'probation').length;
      const other = progStudents.length - active - probation;

      const progSubjects = subjects.filter((s) => s.programId === prog.id);
      const subIds = new Set(progSubjects.map((s) => s.id));
      const activeEnrollments = enrollments.filter(
        (e) => subIds.has(e.subjectId) && e.status === 'enrolled',
      ).length;

      const assessed = cgpaLedger.filter(
        (r) => r.student.programId === prog.id && r.report.gradedCoursesCount > 0,
      );
      const avgCgpa =
        assessed.length > 0
          ? Math.round(
              (assessed.reduce((sum, r) => sum + r.report.cgpa, 0) / assessed.length) * 100,
            ) / 100
          : 0;

      return {
        program: prog,
        totalStudents: progStudents.length,
        active,
        probation,
        other,
        subjectsCount: progSubjects.length,
        activeEnrollments,
        avgCgpa,
        hasAssessed: assessed.length > 0,
      };
    });
  }, [programs, students, subjects, enrollments, cgpaLedger]);

  // Tab 2: Attendance Compliance Report (per student + course)
  const attendanceComplianceRows = useMemo(() => {
    const buckets = new Map<
      string,
      {studentId: string; subjectId: string; total: number; attended: number; absent: number}
    >();

    for (const rec of attendance) {
      const key = `${rec.studentId}__${rec.subjectId}`;
      const cur = buckets.get(key) || {
        studentId: rec.studentId,
        subjectId: rec.subjectId,
        total: 0,
        attended: 0,
        absent: 0,
      };
      cur.total += 1;
      if (rec.status === 'absent') cur.absent += 1;
      else cur.attended += 1;
      buckets.set(key, cur);
    }

    const rows = Array.from(buckets.values()).map((b) => {
      const stu = studentMap.get(b.studentId);
      const sub = subjectMap.get(b.subjectId);
      const percentage = b.total > 0 ? Math.round((b.attended / b.total) * 100) : 0;
      return {
        key: `${b.studentId}__${b.subjectId}`,
        rollNumber: stu?.rollNumber || b.studentId,
        studentName: stu?.fullName || b.studentId,
        subjectCode: sub?.code || b.subjectId,
        subjectTitle: sub ? (language === 'ur' ? sub.titleUr : sub.titleEn) : '',
        total: b.total,
        attended: b.attended,
        absent: b.absent,
        percentage,
        eligible: percentage >= 75,
      };
    });

    rows.sort((a, b) => a.percentage - b.percentage || a.rollNumber.localeCompare(b.rollNumber));
    return shortageOnly ? rows.filter((r) => !r.eligible) : rows;
  }, [attendance, studentMap, subjectMap, language, shortageOnly]);

  // Tab 3: Grade Distribution & Probation Risk List
  const gradeDistribution = useMemo(() => {
    const publishedMarks = marks.filter((m) => m.isPublished);
    const total = publishedMarks.length;
    const counts = new Map<string, number>();
    for (const g of GRADE_ORDER) counts.set(g, 0);
    for (const m of publishedMarks) {
      counts.set(m.gradeLetter, (counts.get(m.gradeLetter) || 0) + 1);
    }
    return GRADE_ORDER.map((grade) => {
      const count = counts.get(grade) || 0;
      const sharePct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
      return {grade, count, sharePct};
    });
  }, [marks]);

  const probationRiskStudents = useMemo(
    () =>
      cgpaLedger
        .filter((r) => r.report.standing === 'probation')
        .sort((a, b) => a.report.cgpa - b.report.cgpa),
    [cgpaLedger],
  );

  // Tab 4: Admissions Funnel & Faculty Workload
  const admissionsFunnelRows = useMemo(() => {
    return programs.map((prog) => {
      const list = admissions.filter((a) => a.programId === prog.id);
      const total = list.length;
      const pendingReview = list.filter(
        (a) => a.status === 'submitted' || a.status === 'under_review',
      ).length;
      const approved = list.filter((a) => a.status === 'approved').length;
      const rejected = list.filter((a) => a.status === 'rejected').length;
      const enrolled = list.filter((a) => a.status === 'enrolled').length;
      const avgMerit =
        total > 0
          ? Math.round((list.reduce((sum, a) => sum + a.meritScore, 0) / total) * 10) / 10
          : 0;
      const conversionPct = total > 0 ? Math.round((enrolled / total) * 100) : 0;
      return {
        program: prog,
        total,
        pendingReview,
        approved,
        rejected,
        enrolled,
        avgMerit,
        conversionPct,
      };
    });
  }, [programs, admissions]);

  const facultyWorkloadRows = useMemo(() => {
    return teachers.map((tch) => {
      const assigned = subjects.filter((s) => tch.userUid && s.teacherUid === tch.userUid);
      const assignedIds = new Set(assigned.map((s) => s.id));
      const credits = assigned.reduce((sum, s) => sum + s.creditHours, 0);
      const rosterSize = enrollments.filter(
        (e) => assignedIds.has(e.subjectId) && e.status === 'enrolled',
      ).length;

      return {
        teacher: tch,
        coursesCount: assigned.length,
        credits,
        rosterSize,
      };
    });
  }, [teachers, subjects, enrollments]);

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (activeTab === 'programs') {
      downloadCsvFile(
        `programs-cohort-report-${dateStamp}.csv`,
        [
          'Program Code',
          'Program Title',
          'Department',
          'Total Students',
          'Active',
          'Probation',
          'Courses',
          'Active Enrollments',
          'Avg CGPA',
        ],
        programRows.map((r) => [
          r.program.code,
          language === 'ur' ? r.program.nameUr : r.program.nameEn,
          r.program.department,
          r.totalStudents,
          r.active,
          r.probation,
          r.subjectsCount,
          r.activeEnrollments,
          r.hasAssessed ? r.avgCgpa.toFixed(2) : '',
        ]),
      );
      return;
    }

    if (activeTab === 'attendance') {
      downloadCsvFile(
        `attendance-compliance-${dateStamp}.csv`,
        ['Roll Number', 'Student Name', 'Course Code', 'Sessions Marked', 'Attended', 'Absent', 'Percentage', 'Eligibility'],
        attendanceComplianceRows.map((r) => [
          r.rollNumber,
          r.studentName,
          r.subjectCode,
          r.total,
          r.attended,
          r.absent,
          `${r.percentage}%`,
          r.eligible ? 'Eligible (75%+)' : 'Shortage (<75%)',
        ]),
      );
      return;
    }

    if (activeTab === 'results') {
      downloadCsvFile(
        `grade-distribution-${dateStamp}.csv`,
        ['Grade', 'Assessments Count', 'Share %'],
        gradeDistribution.map((g) => [g.grade, g.count, `${g.sharePct}%`]),
      );
      return;
    }

    downloadCsvFile(
      `admissions-funnel-${dateStamp}.csv`,
      ['Program Code', 'Applications', 'Pending Review', 'Approved', 'Rejected', 'Enrolled', 'Avg Merit %', 'Enrolled %'],
      admissionsFunnelRows.map((r) => [
        r.program.code,
        r.total,
        r.pendingReview,
        r.approved,
        r.rejected,
        r.enrolled,
        `${r.avgMerit}%`,
        `${r.conversionPct}%`,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.repTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.repSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>{t.repExportCsv}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{t.repPrintReport}</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-lg font-bold text-slate-900">
          {language === 'ur'
            ? collegeSettings?.collegeNameUr || t.brandName
            : collegeSettings?.collegeNameEn || t.brandName}{' '}
          — {t.repTitle}
        </h1>
        <p className="text-xs text-slate-600">{collegeSettings?.currentAcademicSession || 'Fall 2026'}</p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.repKpiActiveStudents}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : `${executiveKpis.activeStudents} / ${executiveKpis.totalStudents}`}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.cgpAvgCgpaKpi}</p>
          <p className="mt-1.5 text-2xl font-semibold text-teal-800 tabular-nums">
            {loading ? '—' : `${executiveKpis.avgCgpa.toFixed(2)} / 4.00`}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.repKpiOverallAttendance}</p>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums ${
              executiveKpis.totalAtt === 0
                ? 'text-slate-900'
                : executiveKpis.attRate >= 75
                  ? 'text-emerald-700'
                  : 'text-red-700'
            }`}
          >
            {loading ? '—' : `${executiveKpis.attRate}%`}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{t.repKpiAdmissionConversion}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading
              ? '—'
              : `${executiveKpis.admRate}% (${executiveKpis.enrolledAdm}/${executiveKpis.totalAdm})`}
          </p>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit print:hidden">
        {(
          [
            {id: 'programs', label: t.repTabPrograms},
            {id: 'attendance', label: t.repTabAttendance},
            {id: 'results', label: t.repTabResults},
            {id: 'admissions_faculty', label: t.repTabAdmissionsFaculty},
          ] as Array<{id: ReportTab; label: string}>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'programs' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">{t.repTabPrograms}</h2>
          </div>
          {programRows.length === 0 ? (
            <p className="p-8 text-sm text-slate-500 text-center">{t.repNoRecordsYet}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.pmProgramCode}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.smProgram}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.kpiEnrolledStudents}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmStatusActive}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.cgpStandingProbation}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.repCourseCount}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.exmActiveRostersKpi}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.cgpAvgCgpaKpi}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {programRows.map((row) => (
                    <tr key={row.program.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                        {row.program.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {language === 'ur' ? row.program.nameUr : row.program.nameEn}
                        </div>
                        <div className="text-xs text-slate-500">{row.program.department}</div>
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                        {row.totalStudents}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums text-emerald-700 font-medium">
                        {row.active}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums text-red-700 font-medium">
                        {row.probation}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                        {row.subjectsCount}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                        {row.activeEnrollments}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums font-semibold text-teal-800">
                        {row.hasAssessed ? row.avgCgpa.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : activeTab === 'attendance' ? (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 print:hidden">
            <button
              type="button"
              onClick={() => setShortageOnly(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                !shortageOnly ? 'bg-teal-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.repAllCourses}
            </button>
            <button
              type="button"
              onClick={() => setShortageOnly(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                shortageOnly ? 'bg-red-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.repShortageOnly}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {attendanceComplianceRows.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">{t.repNoRecordsYet}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.repSessionsMarked}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.repAttended}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.attAbsent}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.attPercentage}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.tmStatus}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceComplianceRows.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {row.rollNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{row.studentName}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <span className="font-mono font-semibold text-slate-900">
                            {row.subjectCode}
                          </span>
                          {row.subjectTitle && (
                            <span className="ms-2 text-slate-500">{row.subjectTitle}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {row.total}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-emerald-700 font-medium">
                          {row.attended}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-red-700 font-medium">
                          {row.absent}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                          {row.percentage}%
                        </td>
                        <td
                          className={`px-4 py-3 text-end text-xs font-semibold whitespace-nowrap ${
                            row.eligible ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {row.eligible ? t.attEligible : t.attShortage}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'results' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Grade Distribution */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">{t.repGradeDistribution}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.mrkGrade}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.repGradeCount}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.repSharePct}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradeDistribution.map((g) => (
                    <tr key={g.grade}>
                      <td
                        className={`px-4 py-2.5 font-semibold ${
                          g.grade === 'F' ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {g.grade}
                      </td>
                      <td className="px-4 py-2.5 text-end tabular-nums text-slate-800">
                        {g.count}
                      </td>
                      <td className="px-4 py-2.5 text-end tabular-nums text-slate-600">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span className="w-20 h-2 rounded bg-slate-100 overflow-hidden inline-block">
                            <span
                              className={`block h-full ${
                                g.grade === 'F' ? 'bg-red-600' : 'bg-teal-700'
                              }`}
                              style={{width: `${Math.min(100, g.sharePct)}%`}}
                            />
                          </span>
                          <span className="w-12 text-end">{g.sharePct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Probation Risk List */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">{t.repProbationRiskList}</h2>
            </div>
            {probationRiskStudents.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">{t.repNoRecordsYet}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.smProgram}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.cgpComputedCgpa}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {probationRiskStudents.map(({student, report}) => (
                      <tr key={student.id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {student.rollNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{student.fullName}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {programMap.get(student.programId)?.code || student.programId}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-semibold text-red-700">
                          {report.cgpa.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tab 4: Admissions Funnel & Faculty Workload */
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">{t.repAdmissionsFunnel}</h2>
            </div>
            {admissionsFunnelRows.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">{t.repNoRecordsYet}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.smProgram}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.admTotalApplications}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.admUnderReviewCount}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.admApprovedCount}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.admStatusRejected}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.admEnrolledCount}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.repAvgMerit}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.repConversionRate}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {admissionsFunnelRows.map((row) => (
                      <tr key={row.program.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-xs">
                          <span className="font-mono font-semibold text-teal-800">
                            {row.program.code}
                          </span>
                          <span className="ms-2 text-slate-700">
                            {language === 'ur' ? row.program.nameUr : row.program.nameEn}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-semibold">
                          {row.total}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {row.pendingReview}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-sky-700">
                          {row.approved}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-red-700">
                          {row.rejected}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-emerald-700 font-semibold">
                          {row.enrolled}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {row.total > 0 ? `${row.avgMerit}%` : '—'}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                          {row.total > 0 ? `${row.conversionPct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">{t.repFacultyWorkload}</h2>
            </div>
            {facultyWorkloadRows.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">{t.repNoRecordsYet}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.tmEmployeeCode}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmFullName}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmDepartment}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.repCourseCount}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.subTotalCredits}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.clsTotalStudentsInRoster}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {facultyWorkloadRows.map((row) => (
                      <tr key={row.teacher.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {row.teacher.employeeCode}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{row.teacher.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {row.teacher.designation || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {row.teacher.department || '—'}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums font-medium text-slate-900">
                          {row.coursesCount}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {row.credits}
                        </td>
                        <td className="px-4 py-3 text-end tabular-nums text-slate-700">
                          {row.rosterSize}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
