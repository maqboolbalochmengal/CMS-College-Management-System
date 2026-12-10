import {computeGradeFromMarks} from '../firebase/marksService';
import {
  AcademicSemester,
  EnrollmentRecord,
  ExamRecord,
  MarkRecord,
  StudentRecord,
  SubjectRecord,
} from '../types/cms';

export interface CourseGradeSummary {
  key: string;
  subjectId: string;
  subjectCode: string;
  subjectTitleEn: string;
  subjectTitleUr: string;
  semesterId: string;
  semesterNumber: number;
  semesterCode: string;
  semesterTitleEn: string;
  semesterTitleUr: string;
  creditHours: number;
  obtainedMarks: number;
  maxMarks: number;
  percentage: number;
  gradeLetter: string;
  gradePoint: number;
  qualityPoints: number;
  assessmentCount: number;
  isPassed: boolean;
}

export interface SemesterGpaSummary {
  semesterId: string;
  semesterNumber: number;
  semesterCode: string;
  semesterTitleEn: string;
  semesterTitleUr: string;
  courses: CourseGradeSummary[];
  attemptedCredits: number;
  earnedCredits: number;
  totalQualityPoints: number;
  sgpa: number;
}

export interface StudentCgpaReport {
  studentId: string;
  semesters: SemesterGpaSummary[];
  courses: CourseGradeSummary[];
  gradedCoursesCount: number;
  attemptedCredits: number;
  earnedCredits: number;
  totalQualityPoints: number;
  cgpa: number;
  standing: 'good' | 'probation' | 'pending';
}

export function buildStudentCgpaReport(params: {
  studentId: string;
  marks: MarkRecord[];
  exams: ExamRecord[];
  subjects: SubjectRecord[];
  semesters: AcademicSemester[];
  enrollments?: EnrollmentRecord[];
  passingGpa: number;
  publishedOnly: boolean;
}): StudentCgpaReport {
  const {
    studentId,
    marks,
    exams,
    subjects,
    semesters,
    enrollments = [],
    passingGpa,
    publishedOnly,
  } = params;

  const examMap = new Map<string, ExamRecord>();
  for (const ex of exams) examMap.set(ex.id, ex);

  const subjectMap = new Map<string, SubjectRecord>();
  for (const s of subjects) subjectMap.set(s.id, s);

  const semesterMap = new Map<string, AcademicSemester>();
  for (const sem of semesters) semesterMap.set(sem.id, sem);

  // Lookup enrollment semesterId for (studentId, subjectId) as fallback if exam missing
  const enrollmentSemMap = new Map<string, string>();
  for (const enr of enrollments) {
    if (enr.studentId === studentId && enr.status !== 'dropped') {
      enrollmentSemMap.set(enr.subjectId, enr.semesterId);
    }
  }

  // Filter marks relevant to this student
  const relevantMarks = marks.filter((m) => {
    if (m.studentId !== studentId) return false;
    if (publishedOnly && !m.isPublished) return false;
    return true;
  });

  // Aggregate assessments per (subjectId, semesterId)
  const courseBuckets = new Map<
    string,
    {
      subjectId: string;
      semesterId: string;
      obtainedMarks: number;
      maxMarks: number;
      assessmentCount: number;
    }
  >();

  for (const m of relevantMarks) {
    const ex = examMap.get(m.examId);
    const sub = subjectMap.get(m.subjectId);
    const semesterId =
      ex?.semesterId || enrollmentSemMap.get(m.subjectId) || `sem-${sub?.semesterNumber || 1}`;
    const bucketKey = `${m.subjectId}__${semesterId}`;

    const cur = courseBuckets.get(bucketKey) || {
      subjectId: m.subjectId,
      semesterId,
      obtainedMarks: 0,
      maxMarks: 0,
      assessmentCount: 0,
    };
    cur.obtainedMarks += Number(m.obtainedMarks) || 0;
    cur.maxMarks += Number(m.maxMarks) || 0;
    cur.assessmentCount += 1;
    courseBuckets.set(bucketKey, cur);
  }

  const courseSummaries: CourseGradeSummary[] = [];
  for (const [key, bucket] of courseBuckets.entries()) {
    const sub = subjectMap.get(bucket.subjectId);
    const sem = semesterMap.get(bucket.semesterId);
    const creditHours = sub?.creditHours ?? 3;
    const semesterNumber = sem?.semesterNumber ?? sub?.semesterNumber ?? 1;
    const {gradeLetter, gradePoint, percentage} = computeGradeFromMarks(
      bucket.obtainedMarks,
      bucket.maxMarks,
    );
    const qualityPoints = Math.round(gradePoint * creditHours * 100) / 100;
    const isPassed = gradePoint > 0;

    courseSummaries.push({
      key,
      subjectId: bucket.subjectId,
      subjectCode: sub?.code || bucket.subjectId,
      subjectTitleEn: sub?.titleEn?.trim() || sub?.titleUr?.trim() || bucket.subjectId,
      subjectTitleUr: sub?.titleUr?.trim() || sub?.titleEn?.trim() || bucket.subjectId,
      semesterId: bucket.semesterId,
      semesterNumber,
      semesterCode: sem?.code || `SEM-${semesterNumber}`,
      semesterTitleEn: sem?.titleEn || `Semester ${semesterNumber}`,
      semesterTitleUr: sem?.titleUr || `سمسٹر ${semesterNumber}`,
      creditHours,
      obtainedMarks: Math.round(bucket.obtainedMarks * 100) / 100,
      maxMarks: Math.round(bucket.maxMarks * 100) / 100,
      percentage,
      gradeLetter,
      gradePoint,
      qualityPoints,
      assessmentCount: bucket.assessmentCount,
      isPassed,
    });
  }

  courseSummaries.sort(
    (a, b) => a.semesterNumber - b.semesterNumber || a.subjectCode.localeCompare(b.subjectCode),
  );

  // Group into semesters
  const semBuckets = new Map<string, SemesterGpaSummary>();
  for (const course of courseSummaries) {
    const existing = semBuckets.get(course.semesterId) || {
      semesterId: course.semesterId,
      semesterNumber: course.semesterNumber,
      semesterCode: course.semesterCode,
      semesterTitleEn: course.semesterTitleEn,
      semesterTitleUr: course.semesterTitleUr,
      courses: [],
      attemptedCredits: 0,
      earnedCredits: 0,
      totalQualityPoints: 0,
      sgpa: 0,
    };
    existing.courses.push(course);
    existing.attemptedCredits += course.creditHours;
    if (course.isPassed) existing.earnedCredits += course.creditHours;
    existing.totalQualityPoints =
      Math.round((existing.totalQualityPoints + course.qualityPoints) * 100) / 100;
    semBuckets.set(course.semesterId, existing);
  }

  const semesterSummaries = Array.from(semBuckets.values())
    .map((s) => ({
      ...s,
      sgpa:
        s.attemptedCredits > 0
          ? Math.round((s.totalQualityPoints / s.attemptedCredits) * 100) / 100
          : 0,
    }))
    .sort((a, b) => a.semesterNumber - b.semesterNumber || a.semesterCode.localeCompare(b.semesterCode));

  const attemptedCredits = semesterSummaries.reduce((sum, s) => sum + s.attemptedCredits, 0);
  const earnedCredits = semesterSummaries.reduce((sum, s) => sum + s.earnedCredits, 0);
  const totalQualityPoints =
    Math.round(semesterSummaries.reduce((sum, s) => sum + s.totalQualityPoints, 0) * 100) / 100;
  const cgpa =
    attemptedCredits > 0 ? Math.round((totalQualityPoints / attemptedCredits) * 100) / 100 : 0;

  const standing: 'good' | 'probation' | 'pending' =
    courseSummaries.length === 0 ? 'pending' : cgpa >= passingGpa ? 'good' : 'probation';

  return {
    studentId,
    semesters: semesterSummaries,
    courses: courseSummaries,
    gradedCoursesCount: courseSummaries.length,
    attemptedCredits,
    earnedCredits,
    totalQualityPoints,
    cgpa,
    standing,
  };
}

export function buildInstitutionalCgpaLedger(params: {
  students: StudentRecord[];
  marks: MarkRecord[];
  exams: ExamRecord[];
  subjects: SubjectRecord[];
  semesters: AcademicSemester[];
  enrollments: EnrollmentRecord[];
  passingGpa: number;
  publishedOnly: boolean;
}): Array<{student: StudentRecord; report: StudentCgpaReport}> {
  const {students, marks, exams, subjects, semesters, enrollments, passingGpa, publishedOnly} =
    params;
  return students.map((student) => ({
    student,
    report: buildStudentCgpaReport({
      studentId: student.id,
      marks,
      exams,
      subjects,
      semesters,
      enrollments,
      passingGpa,
      publishedOnly,
    }),
  }));
}
