export type UserRole = 'admin' | 'teacher' | 'student' | 'pending';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type StudentStatus = 'active' | 'probation' | 'graduated' | 'withdrawn' | 'inactive';
export type StudentEntryType = 'new' | 'migrated';
export type PreviousRecordType = 'cgpa' | 'percentage';
export type TeacherStatus = 'active' | 'on_leave' | 'inactive';
export type SemesterStatus = 'upcoming' | 'active' | 'completed' | 'archived';
export type AdmissionStatus = 'submitted' | 'under_review' | 'approved' | 'rejected' | 'enrolled';
export type EnrollmentStatus = 'enrolled' | 'dropped' | 'completed';
export type ExamType = 'sessional' | 'midterm' | 'final' | 'practical';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type LanguageCode = 'en' | 'ur';
export type PortalViewMode = 'admin' | 'teacher' | 'student';

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const VALID_PROGRAM_CODE_REGEX = /^[A-Z0-9-]+$/;

export const FIELD_LIMITS = {
  uidMax: 128,
  emailMax: 200,
  displayNameMax: 120,
  phoneMax: 30,
  departmentMax: 100,
  collegeNameMax: 160,
  sessionMax: 40,
  programCodeMax: 20,
  programNameMax: 140,
  titleMax: 120,
  notificationTitleMax: 160,
  notificationBodyMax: 1000,
  rollNumberMax: 40,
  fatherNameMax: 120,
  genderMax: 20,
  batchMax: 30,
  employeeCodeMax: 40,
  designationMax: 80,
  qualificationMax: 120,
  semesterCodeMax: 30,
  subjectCodeMax: 24,
  subjectTitleMax: 140,
  previousCollegeMax: 140,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  preferredLanguage: LanguageCode;
  phone?: string;
  department?: string;
  linkedRecordId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoleInvite {
  inviteId: string;
  email: string;
  fullName: string;
  role: 'admin' | 'teacher' | 'student';
  department?: string;
  status: 'pending' | 'claimed' | 'revoked';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CollegeSettings {
  collegeNameEn: string;
  collegeNameUr: string;
  cityEn?: string;
  cityUr?: string;
  currentAcademicSession: string;
  passingGpa: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface BSProgram {
  id: string;
  code: string;
  nameEn: string;
  nameUr: string;
  department: string;
  totalSemesters: number;
  totalCreditHours: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getProgramDisplayTitle(
  prog: Pick<BSProgram, 'code' | 'nameEn' | 'nameUr'>,
  language: LanguageCode,
): string {
  const primary = language === 'ur' ? prog.nameUr?.trim() : prog.nameEn?.trim();
  const secondary = language === 'ur' ? prog.nameEn?.trim() : prog.nameUr?.trim();
  return primary || secondary || prog.code;
}

export function formatProgramOptionLabel(
  prog: Pick<BSProgram, 'code' | 'nameEn' | 'nameUr'>,
  language: LanguageCode,
): string {
  const primary = language === 'ur' ? prog.nameUr?.trim() : prog.nameEn?.trim();
  const secondary = language === 'ur' ? prog.nameEn?.trim() : prog.nameUr?.trim();
  const title = primary || secondary;
  return title ? `${prog.code} · ${title}` : prog.code;
}

export interface AcademicSemester {
  id: string;
  code: string;
  titleEn: string;
  titleUr: string;
  semesterNumber: number;
  status: SemesterStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getSemesterDisplayTitle(
  sem: Pick<AcademicSemester, 'code' | 'titleEn' | 'titleUr' | 'semesterNumber'>,
  language: LanguageCode,
): string {
  const primary = language === 'ur' ? sem.titleUr?.trim() : sem.titleEn?.trim();
  const secondary = language === 'ur' ? sem.titleEn?.trim() : sem.titleUr?.trim();
  return (
    primary ||
    secondary ||
    (language === 'ur' ? `سمسٹر ${sem.semesterNumber}` : `Semester ${sem.semesterNumber}`)
  );
}

export function formatSemesterOptionLabel(
  sem: Pick<AcademicSemester, 'code' | 'titleEn' | 'titleUr' | 'semesterNumber'>,
  language: LanguageCode,
): string {
  return `${sem.code} · ${getSemesterDisplayTitle(sem, language)}`;
}

export interface SubjectRecord {
  id: string;
  code: string;
  titleEn: string;
  titleUr: string;
  programId: string;
  semesterNumber: number;
  creditHours: number;
  teacherUid: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getSubjectDisplayTitle(
  sub: Pick<SubjectRecord, 'code' | 'titleEn' | 'titleUr'>,
  language: LanguageCode,
): string {
  const primary = language === 'ur' ? sub.titleUr?.trim() : sub.titleEn?.trim();
  const secondary = language === 'ur' ? sub.titleEn?.trim() : sub.titleUr?.trim();
  return primary || secondary || sub.code;
}

export interface PortalNotification {
  id: string;
  titleEn: string;
  titleUr: string;
  bodyEn: string;
  bodyUr: string;
  targetRole: 'all' | 'admin' | 'teacher' | 'student';
  targetUid?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentRecord {
  id: string;
  userUid?: string;
  rollNumber: string;
  fullName: string;
  fatherName: string;
  gender?: string;
  email: string;
  phone?: string;
  programId: string;
  currentSemester: number;
  batch: string;
  cgpa: number;
  status: StudentStatus;
  entryType?: StudentEntryType;
  previousRecordType?: PreviousRecordType;
  previousAcademicValue?: number;
  previousCollegeName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherRecord {
  id: string;
  userUid?: string;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  department: string;
  qualification?: string;
  status: TeacherStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdmissionRecord {
  id: string;
  applicantName: string;
  email: string;
  phone?: string;
  programId: string;
  meritScore: number;
  status: AdmissionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EnrollmentRecord {
  id: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  subjectId: string;
  teacherUid: string;
  semesterId: string;
  status: EnrollmentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamRecord {
  id: string;
  subjectId: string;
  semesterId: string;
  teacherUid: string;
  examType: ExamType;
  maxMarks: number;
  examDate: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  subjectId: string;
  teacherUid: string;
  studentId: string;
  studentUid: string;
  sessionDate: string;
  status: AttendanceStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarkRecord {
  id: string;
  examId: string;
  subjectId: string;
  studentId: string;
  studentUid: string;
  teacherUid: string;
  obtainedMarks: number;
  maxMarks: number;
  gradeLetter: string;
  gradePoint: number;
  isPublished: boolean;
  isLocked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
