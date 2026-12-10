import {
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  buildEnrollmentDocId,
  bulkEnrollStudentsForSubject,
  createExam,
  deleteEnrollment,
  deleteExam,
  ExamInput,
  listAllEnrollmentsAdmin,
  listAllExamsAdmin,
  updateEnrollmentStatus,
  updateExam,
  upsertEnrollment,
} from '../../firebase/examEnrollmentService';
import {listStudents} from '../../firebase/studentService';
import {listAllSubjectsAdmin} from '../../firebase/subjectService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  EnrollmentRecord,
  EnrollmentStatus,
  ExamRecord,
  ExamType,
  formatSemesterOptionLabel,
  getSubjectDisplayTitle,
  LanguageCode,
  StudentRecord,
  SubjectRecord,
} from '../../types/cms';

interface ExaminationsManagementViewProps {
  t: TranslationPack;
  language: LanguageCode;
  semesters: AcademicSemester[];
  onDataChanged: () => Promise<void>;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export const ExaminationsManagementView: React.FC<ExaminationsManagementViewProps> = ({
  t,
  language,
  semesters,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'exams' | 'rosters'>('exams');
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ExamType>('all');

  // Exam Modal
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [examForm, setExamForm] = useState<ExamInput>({
    subjectId: '',
    semesterId: '',
    teacherUid: '',
    examType: 'midterm',
    maxMarks: 100,
    examDate: TODAY_ISO,
    isPublished: true,
  });
  const [savingExam, setSavingExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);

  // Enroll Modal (Single)
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollSubjectId, setEnrollSubjectId] = useState('');
  const [enrollSemesterId, setEnrollSemesterId] = useState('');
  const [enrollStudentId, setEnrollStudentId] = useState('');
  const [enrollStatus, setEnrollStatus] = useState<EnrollmentStatus>('enrolled');
  const [savingEnroll, setSavingEnroll] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [confirmDeleteEnrollId, setConfirmDeleteEnrollId] = useState<string | null>(null);

  // Bulk Enroll Modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkSubjectId, setBulkSubjectId] = useState('');
  const [bulkSemesterId, setBulkSemesterId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [examList, enrList, subList, stuList] = await Promise.all([
        listAllExamsAdmin(),
        listAllEnrollmentsAdmin(),
        listAllSubjectsAdmin(),
        listStudents(),
      ]);
      setExams(examList);
      setEnrollments(enrList);
      setSubjects(subList);
      setStudents(stuList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const semesterMap = useMemo(() => {
    const map = new Map<string, AcademicSemester>();
    for (const sem of semesters) map.set(sem.id, sem);
    return map;
  }, [semesters]);

  const existingEnrollmentIds = useMemo(
    () => new Set(enrollments.map((e) => e.id)),
    [enrollments],
  );

  const summary = useMemo(() => {
    const publishedExams = exams.filter((e) => e.isPublished).length;
    const activeEnrolled = enrollments.filter((e) => e.status === 'enrolled').length;
    return {
      totalExams: exams.length,
      publishedExams,
      totalEnrollments: enrollments.length,
      activeEnrolled,
    };
  }, [exams, enrollments]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exams.filter((ex) => {
      if (subjectFilter !== 'all' && ex.subjectId !== subjectFilter) return false;
      if (semesterFilter !== 'all' && ex.semesterId !== semesterFilter) return false;
      if (typeFilter !== 'all' && ex.examType !== typeFilter) return false;
      if (!q) return true;
      const sub = subjectMap.get(ex.subjectId);
      return (
        ex.examDate.includes(q) ||
        ex.examType.toLowerCase().includes(q) ||
        (sub?.code || '').toLowerCase().includes(q) ||
        (sub?.titleEn || '').toLowerCase().includes(q) ||
        (sub?.titleUr || '').toLowerCase().includes(q)
      );
    });
  }, [exams, searchTerm, subjectFilter, semesterFilter, typeFilter, subjectMap]);

  const filteredEnrollments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrollments.filter((enr) => {
      if (subjectFilter !== 'all' && enr.subjectId !== subjectFilter) return false;
      if (semesterFilter !== 'all' && enr.semesterId !== semesterFilter) return false;
      if (!q) return true;
      const sub = subjectMap.get(enr.subjectId);
      return (
        enr.rollNumber.toLowerCase().includes(q) ||
        enr.studentName.toLowerCase().includes(q) ||
        (sub?.code || '').toLowerCase().includes(q) ||
        (sub?.titleEn || '').toLowerCase().includes(q) ||
        (sub?.titleUr || '').toLowerCase().includes(q)
      );
    });
  }, [enrollments, searchTerm, subjectFilter, semesterFilter, subjectMap]);

  const bulkEligibleCount = useMemo(() => {
    const sub = subjectMap.get(bulkSubjectId);
    if (!sub || !bulkSemesterId) return 0;
    const sProg = (sub.programId || '').trim().toLowerCase();
    return students.filter((s) => {
      const active = !s.status || s.status.toLowerCase() === 'active';
      const stuProg = (s.programId || '').trim().toLowerCase();
      const progMatch = !sProg || !stuProg || sProg === stuProg;
      const semMatch = Number(s.currentSemester) === Number(sub.semesterNumber);
      const docId = buildEnrollmentDocId(s.id, sub.id, bulkSemesterId);
      return active && progMatch && semMatch && !existingEnrollmentIds.has(docId);
    }).length;
  }, [bulkSubjectId, bulkSemesterId, subjectMap, students, existingEnrollmentIds]);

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

  const enrollmentStatusLabel = (status: EnrollmentStatus) => {
    switch (status) {
      case 'enrolled':
        return t.clsStatusEnrolled;
      case 'dropped':
        return t.clsStatusDropped;
      case 'completed':
        return t.clsStatusCompleted;
    }
  };

  const openAddExamModal = () => {
    const firstSub = subjects[0];
    const firstSem = semesters.find((s) => s.status === 'active') || semesters[0];
    setEditingExam(null);
    setExamError(null);
    setExamForm({
      subjectId: firstSub?.id || '',
      semesterId: firstSem?.id || '',
      teacherUid: firstSub?.teacherUid || '',
      examType: 'midterm',
      maxMarks: 100,
      examDate: TODAY_ISO,
      isPublished: true,
    });
    setExamModalOpen(true);
  };

  const openEditExamModal = (ex: ExamRecord) => {
    setEditingExam(ex);
    setExamError(null);
    setExamForm({
      subjectId: ex.subjectId,
      semesterId: ex.semesterId,
      teacherUid: ex.teacherUid,
      examType: ex.examType,
      maxMarks: ex.maxMarks,
      examDate: ex.examDate,
      isPublished: ex.isPublished,
    });
    setExamModalOpen(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExam(true);
    setExamError(null);
    try {
      const sub = subjectMap.get(examForm.subjectId);
      const payload: ExamInput = {
        ...examForm,
        teacherUid: sub?.teacherUid || examForm.teacherUid || '',
      };
      if (editingExam) {
        await updateExam(editingExam.id, payload);
      } else {
        await createExam(payload);
      }
      setExamModalOpen(false);
      await loadData();
      await onDataChanged();
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Failed to save examination.');
    } finally {
      setSavingExam(false);
    }
  };

  const handleDeleteExam = async (examId: string) => {
    await deleteExam(examId);
    setConfirmDeleteExamId(null);
    await loadData();
    await onDataChanged();
  };

  const openSingleEnrollModal = () => {
    const firstSub = subjects[0];
    const firstSem = semesters.find((s) => s.status === 'active') || semesters[0];
    const firstStu = students[0];
    setEnrollSubjectId(firstSub?.id || '');
    setEnrollSemesterId(firstSem?.id || '');
    setEnrollStudentId(firstStu?.id || '');
    setEnrollStatus('enrolled');
    setEnrollError(null);
    setEnrollModalOpen(true);
  };

  const handleSaveSingleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEnroll(true);
    setEnrollError(null);
    try {
      const sub = subjectMap.get(enrollSubjectId);
      const stu = students.find((s) => s.id === enrollStudentId);
      if (!sub || !stu || !enrollSemesterId) {
        throw new Error('Select a valid student, subject, and semester.');
      }
      await upsertEnrollment({
        studentId: stu.id,
        studentUid: stu.userUid || '',
        studentName: stu.fullName.trim() || stu.rollNumber,
        rollNumber: stu.rollNumber,
        subjectId: sub.id,
        teacherUid: sub.teacherUid || '',
        semesterId: enrollSemesterId,
        status: enrollStatus,
      });
      setEnrollModalOpen(false);
      await loadData();
    } catch (err) {
      setEnrollError(err instanceof Error ? err.message : 'Failed to enroll student.');
    } finally {
      setSavingEnroll(false);
    }
  };

  const openBulkEnrollModal = () => {
    const firstSub = subjects[0];
    const firstSem = semesters.find((s) => s.status === 'active') || semesters[0];
    setBulkSubjectId(firstSub?.id || '');
    setBulkSemesterId(firstSem?.id || '');
    setBulkFeedback(null);
    setBulkModalOpen(true);
  };

  const handleBulkEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjectMap.get(bulkSubjectId);
    if (!sub || !bulkSemesterId) return;
    setBulkBusy(true);
    setBulkFeedback(null);
    try {
      const added = await bulkEnrollStudentsForSubject(
        sub,
        bulkSemesterId,
        students,
        existingEnrollmentIds,
      );
      await loadData();
      setBulkFeedback(`${added} ${t.kpiEnrolledStudents}`);
      if (added > 0) {
        setTimeout(() => setBulkModalOpen(false), 700);
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeleteEnrollment = async (enrollmentId: string) => {
    await deleteEnrollment(enrollmentId);
    setConfirmDeleteEnrollId(null);
    await loadData();
  };

  const hasPrerequisites = subjects.length > 0 && semesters.length > 0;

  return (
    <div className="space-y-6">
      {/* Header & Contextual Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{t.exmTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.exmSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'rosters' && (
            <button
              type="button"
              onClick={openBulkEnrollModal}
              disabled={!hasPrerequisites || students.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>{t.clsBulkEnrollBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={activeTab === 'exams' ? openAddExamModal : openSingleEnrollModal}
            disabled={!hasPrerequisites || (activeTab === 'rosters' && students.length === 0)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{activeTab === 'exams' ? t.exmAddExam : t.clsEnrollStudent}</span>
          </button>
        </div>
      </div>

      {/* Prerequisite Notice */}
      {!loading && !hasPrerequisites && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm text-amber-900">{t.exmNeedPrereqNotice}</p>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {label: t.exmTotalExamsKpi, value: summary.totalExams},
          {label: t.exmPublishedExamsKpi, value: summary.publishedExams},
          {label: t.exmTotalEnrollmentsKpi, value: summary.totalEnrollments},
          {label: t.exmActiveRostersKpi, value: summary.activeEnrolled},
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Segmented Switcher & Search/Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('exams')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'exams'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.exmTabExams} ({exams.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rosters')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'rosters'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.exmTabRosters} ({enrollments.length})
            </button>
          </div>

          <div className="flex-1 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5 relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  activeTab === 'exams' ? t.subSearchPlaceholder : t.smSearchPlaceholder
                }
                className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className={activeTab === 'exams' ? 'sm:col-span-3' : 'sm:col-span-4'}>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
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

            <div className={activeTab === 'exams' ? 'sm:col-span-2' : 'sm:col-span-3'}>
              <select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
              >
                <option value="all">{t.smAllSemesters}</option>
                {semesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.code}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === 'exams' && (
              <div className="sm:col-span-2">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | ExamType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
                >
                  <option value="all">{t.smAllStatuses}</option>
                  <option value="sessional">{t.exmTypeSessional}</option>
                  <option value="midterm">{t.exmTypeMidterm}</option>
                  <option value="final">{t.exmTypeFinal}</option>
                  <option value="practical">{t.exmTypePractical}</option>
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : activeTab === 'exams' ? (
          filteredExams.length === 0 ? (
            <div className="p-10 text-center max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{t.exmEmptyTitle}</h2>
              <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.exmEmptyDesc}</p>
              {hasPrerequisites && (
                <button
                  type="button"
                  onClick={openAddExamModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.exmAddExam}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmSemester}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmType}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.exmExamDate}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.exmMaxMarks}</th>
                      <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                      <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExams.map((ex) => {
                      const sub = subjectMap.get(ex.subjectId);
                      const sem = semesterMap.get(ex.semesterId);
                      return (
                        <tr key={ex.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs font-semibold text-teal-800">
                              {sub?.code || ex.subjectId}
                            </span>
                            <div className="font-medium text-slate-900">
                              {sub ? getSubjectDisplayTitle(sub, language) : ex.subjectId}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            {sem
                              ? formatSemesterOptionLabel(sem, language)
                              : ex.semesterId}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-900">
                            {examTypeLabel(ex.examType)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">
                            {ex.examDate}
                          </td>
                          <td className="px-4 py-3 text-end tabular-nums font-semibold text-slate-900">
                            {ex.maxMarks}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs font-semibold ${
                                ex.isPublished ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {ex.isPublished ? t.exmPublished : t.exmDraft}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-end whitespace-nowrap">
                            {confirmDeleteExamId === ex.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteExam(ex.id)}
                                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                                >
                                  {t.smConfirmDelete}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteExamId(null)}
                                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                                >
                                  {t.smCancel}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditExamModal(ex)}
                                  title={t.exmEditExam}
                                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteExamId(ex.id)}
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

              <div className="md:hidden divide-y divide-slate-200">
                {filteredExams.map((ex) => {
                  const sub = subjectMap.get(ex.subjectId);
                  return (
                    <div key={ex.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-semibold text-teal-800">
                            {sub?.code || ex.subjectId}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {sub ? getSubjectDisplayTitle(sub, language) : ex.subjectId}
                          </h3>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            ex.isPublished ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {ex.isPublished ? t.exmPublished : t.exmDraft}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                        <span>{examTypeLabel(ex.examType)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{ex.examDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.exmMaxMarks}: {ex.maxMarks}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditExamModal(ex)}
                          className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                        >
                          {t.exmEditExam}
                        </button>
                        {confirmDeleteExamId === ex.id ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteExam(ex.id)}
                            className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                          >
                            {t.smConfirmDelete}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExamId(ex.id)}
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
          )
        ) : filteredEnrollments.length === 0 ? (
          <div className="p-10 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t.clsEmptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{t.clsEmptyDesc}</p>
            {hasPrerequisites && students.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openBulkEnrollModal}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>{t.clsBulkEnrollBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={openSingleEnrollModal}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.clsEnrollStudent}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t.smRollNumber}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.clsStudent}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.exmSubject}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.exmSemester}</th>
                    <th className="px-4 py-3 text-start font-medium">{t.tmStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.tmActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEnrollments.map((enr) => {
                    const sub = subjectMap.get(enr.subjectId);
                    const sem = semesterMap.get(enr.semesterId);
                    return (
                      <tr key={enr.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {enr.rollNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{enr.studentName}</td>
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
                        <td className="px-4 py-3">
                          <select
                            value={enr.status}
                            onChange={(e) =>
                              void updateEnrollmentStatus(
                                enr.id,
                                e.target.value as EnrollmentStatus,
                              ).then(loadData)
                            }
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                          >
                            <option value="enrolled">{t.clsStatusEnrolled}</option>
                            <option value="completed">{t.clsStatusCompleted}</option>
                            <option value="dropped">{t.clsStatusDropped}</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          {confirmDeleteEnrollId === enr.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleDeleteEnrollment(enr.id)}
                                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                {t.smConfirmDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEnrollId(null)}
                                className="text-xs text-slate-500 hover:underline cursor-pointer"
                              >
                                {t.smCancel}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEnrollId(enr.id)}
                              title={t.smDelete}
                              className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200">
              {filteredEnrollments.map((enr) => {
                const sub = subjectMap.get(enr.subjectId);
                return (
                  <div key={enr.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">
                          {enr.rollNumber}
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900">{enr.studentName}</h3>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700">
                        {enrollmentStatusLabel(enr.status)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {sub ? `${sub.code} · ${getSubjectDisplayTitle(sub, language)}` : enr.subjectId}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Exam Modal */}
      {examModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 my-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingExam ? t.exmEditExam : t.exmAddExam}
              </h2>
              <button
                type="button"
                onClick={() => setExamModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExam} className="mt-5 space-y-4">
              {examError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {examError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmSubject}
                  </label>
                  <select
                    required
                    value={examForm.subjectId}
                    onChange={(e) => {
                      const sub = subjectMap.get(e.target.value);
                      setExamForm({
                        ...examForm,
                        subjectId: e.target.value,
                        teacherUid: sub?.teacherUid || '',
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.code} · {getSubjectDisplayTitle(sub, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmSemester}
                  </label>
                  <select
                    required
                    value={examForm.semesterId}
                    onChange={(e) => setExamForm({...examForm, semesterId: e.target.value})}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    {semesters.map((sem) => (
                      <option key={sem.id} value={sem.id}>
                        {formatSemesterOptionLabel(sem, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmType}
                  </label>
                  <select
                    value={examForm.examType}
                    onChange={(e) =>
                      setExamForm({...examForm, examType: e.target.value as ExamType})
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="sessional">{t.exmTypeSessional}</option>
                    <option value="midterm">{t.exmTypeMidterm}</option>
                    <option value="final">{t.exmTypeFinal}</option>
                    <option value="practical">{t.exmTypePractical}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmExamDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={examForm.examDate}
                    onChange={(e) => setExamForm({...examForm, examDate: e.target.value})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmMaxMarks}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={examForm.maxMarks}
                    onChange={(e) => setExamForm({...examForm, maxMarks: Number(e.target.value)})}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={examForm.isPublished}
                  onChange={(e) => setExamForm({...examForm, isPublished: e.target.checked})}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>{t.exmPublishToggle}</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setExamModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={savingExam}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.exmSaveExam}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Enroll Modal */}
      {enrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">{t.clsEnrollStudent}</h2>
              <button
                type="button"
                onClick={() => setEnrollModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSingleEnroll} className="mt-5 space-y-4">
              {enrollError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {enrollError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.clsStudent}
                </label>
                <select
                  required
                  value={enrollStudentId}
                  onChange={(e) => setEnrollStudentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.rollNumber}
                      {stu.fullName ? ` · ${stu.fullName}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.exmSubject}
                </label>
                <select
                  required
                  value={enrollSubjectId}
                  onChange={(e) => setEnrollSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} · {getSubjectDisplayTitle(sub, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.exmSemester}
                  </label>
                  <select
                    required
                    value={enrollSemesterId}
                    onChange={(e) => setEnrollSemesterId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    {semesters.map((sem) => (
                      <option key={sem.id} value={sem.id}>
                        {sem.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.tmStatus}
                  </label>
                  <select
                    value={enrollStatus}
                    onChange={(e) => setEnrollStatus(e.target.value as EnrollmentStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="enrolled">{t.clsStatusEnrolled}</option>
                    <option value="completed">{t.clsStatusCompleted}</option>
                    <option value="dropped">{t.clsStatusDropped}</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEnrollModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={savingEnroll}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {t.clsEnrollStudent}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Enroll Modal */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">{t.clsBulkEnrollTitle}</h2>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBulkEnroll} className="mt-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">{t.clsBulkEnrollDesc}</p>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.exmSubject}
                </label>
                <select
                  required
                  value={bulkSubjectId}
                  onChange={(e) => setBulkSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} ({t.smSemesterPrefix} {sub.semesterNumber}) ·{' '}
                      {language === 'ur' ? sub.titleUr : sub.titleEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.exmSemester}
                </label>
                <select
                  required
                  value={bulkSemesterId}
                  onChange={(e) => setBulkSemesterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {formatSemesterOptionLabel(sem, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                Matching un-enrolled active students:{' '}
                <strong className="tabular-nums text-teal-800">{bulkEligibleCount}</strong>
              </div>

              {bulkFeedback && <p className="text-xs font-medium text-emerald-700">{bulkFeedback}</p>}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.smCancel}
                </button>
                <button
                  type="submit"
                  disabled={bulkBusy || bulkEligibleCount === 0}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                >
                  {t.clsBulkEnrollBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
