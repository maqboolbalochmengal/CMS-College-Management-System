import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './client';
import {
  AcademicSemester,
  BSProgram,
  FIELD_LIMITS,
  SemesterStatus,
  VALID_ID_REGEX,
  VALID_PROGRAM_CODE_REGEX,
} from '../types/cms';

export interface ProgramInput {
  code: string;
  nameEn: string;
  nameUr: string;
  department: string;
  totalSemesters: number;
  totalCreditHours: number;
  isActive: boolean;
}

export interface SemesterInput {
  code: string;
  titleEn: string;
  titleUr: string;
  semesterNumber: number;
  status: SemesterStatus;
}

function buildProgramDocId(code: string): string {
  const slug = code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 6);
  const candidate = `${slug || 'program'}-${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `prog_${Date.now()}_${rand}`;
}

function buildSemesterDocId(code: string): string {
  const slug = code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 6);
  const candidate = `sem-${slug || 'term'}-${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `sem_${Date.now()}_${rand}`;
}

function sanitizeProgramPayload(input: ProgramInput) {
  const code = input.code.trim().toUpperCase().slice(0, FIELD_LIMITS.programCodeMax);
  const rawNameEn = input.nameEn.trim().slice(0, FIELD_LIMITS.programNameMax);
  const rawNameUr = input.nameUr.trim().slice(0, FIELD_LIMITS.programNameMax);
  const department = input.department.trim().slice(0, FIELD_LIMITS.departmentMax);
  const totalSemesters = Math.min(12, Math.max(1, Math.trunc(Number(input.totalSemesters) || 8)));
  const totalCreditHours = Math.min(
    220,
    Math.max(1, Math.trunc(Number(input.totalCreditHours) || 130)),
  );

  if (code.length < 2 || !VALID_PROGRAM_CODE_REGEX.test(code)) {
    throw new Error('Program code must be 2–20 uppercase letters, numbers, or hyphens (e.g. BS-CS).');
  }
  if (department.length < 2 || (rawNameEn.length < 2 && rawNameUr.length < 2)) {
    throw new Error('Program department and at least one title (English or Urdu) are required.');
  }

  const nameEn = rawNameEn.length >= 2 ? rawNameEn : rawNameUr;
  const nameUr = rawNameUr.length >= 2 ? rawNameUr : rawNameEn;

  return {
    code,
    nameEn,
    nameUr,
    department,
    totalSemesters,
    totalCreditHours,
    isActive: Boolean(input.isActive),
  };
}

function sanitizeSemesterPayload(input: SemesterInput) {
  const code = input.code.trim().slice(0, FIELD_LIMITS.semesterCodeMax);
  const rawTitleEn = input.titleEn.trim().slice(0, FIELD_LIMITS.titleMax);
  const rawTitleUr = input.titleUr.trim().slice(0, FIELD_LIMITS.titleMax);
  const semesterNumber = Math.min(12, Math.max(1, Math.trunc(Number(input.semesterNumber) || 1)));

  if (code.length < 2 || (rawTitleEn.length < 2 && rawTitleUr.length < 2)) {
    throw new Error('Semester code and at least one title (English or Urdu) are required.');
  }

  const titleEn = rawTitleEn.length >= 2 ? rawTitleEn : rawTitleUr;
  const titleUr = rawTitleUr.length >= 2 ? rawTitleUr : rawTitleEn;

  return {
    code,
    titleEn,
    titleUr,
    semesterNumber,
    status: input.status,
  };
}

export async function listAllProgramsAdmin(): Promise<BSProgram[]> {
  try {
    const q = query(collection(db, 'programs'), orderBy('code'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BSProgram, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'programs');
  }
}

export async function createProgram(input: ProgramInput): Promise<string> {
  const clean = sanitizeProgramPayload(input);
  const programId = buildProgramDocId(clean.code);
  const path = `programs/${programId}`;
  try {
    await setDoc(doc(db, 'programs', programId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return programId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProgram(programId: string, input: ProgramInput): Promise<void> {
  if (!VALID_ID_REGEX.test(programId)) {
    throw new Error('Invalid program ID.');
  }
  const clean = sanitizeProgramPayload(input);
  const path = `programs/${programId}`;
  try {
    await updateDoc(doc(db, 'programs', programId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProgram(programId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(programId)) {
    throw new Error('Invalid program ID.');
  }
  const path = `programs/${programId}`;
  try {
    await deleteDoc(doc(db, 'programs', programId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchDeletePrograms(programIds: string[]): Promise<number> {
  if (programIds.length === 0) return 0;
  const validIds = programIds.filter((id) => VALID_ID_REGEX.test(id));
  if (validIds.length === 0) return 0;

  let deletedCount = 0;
  const chunkSize = 400;
  for (let i = 0; i < validIds.length; i += chunkSize) {
    const chunk = validIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const pid of chunk) {
      batch.delete(doc(db, 'programs', pid));
    }
    try {
      await batch.commit();
      deletedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'programs-batch-delete');
    }
  }
  return deletedCount;
}

export async function listAllSemestersAdmin(): Promise<AcademicSemester[]> {
  try {
    const q = query(collection(db, 'semesters'), orderBy('semesterNumber'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AcademicSemester, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'semesters');
  }
}

export async function createSemester(input: SemesterInput): Promise<string> {
  const clean = sanitizeSemesterPayload(input);
  const semesterId = buildSemesterDocId(clean.code);
  const path = `semesters/${semesterId}`;
  try {
    await setDoc(doc(db, 'semesters', semesterId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return semesterId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSemester(semesterId: string, input: SemesterInput): Promise<void> {
  if (!VALID_ID_REGEX.test(semesterId)) {
    throw new Error('Invalid semester ID.');
  }
  const clean = sanitizeSemesterPayload(input);
  const path = `semesters/${semesterId}`;
  try {
    await updateDoc(doc(db, 'semesters', semesterId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSemester(semesterId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(semesterId)) {
    throw new Error('Invalid semester ID.');
  }
  const path = `semesters/${semesterId}`;
  try {
    await deleteDoc(doc(db, 'semesters', semesterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchDeleteSemesters(semesterIds: string[]): Promise<number> {
  if (semesterIds.length === 0) return 0;
  const validIds = semesterIds.filter((id) => VALID_ID_REGEX.test(id));
  if (validIds.length === 0) return 0;

  let deletedCount = 0;
  const chunkSize = 400;
  for (let i = 0; i < validIds.length; i += chunkSize) {
    const chunk = validIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const sid of chunk) {
      batch.delete(doc(db, 'semesters', sid));
    }
    try {
      await batch.commit();
      deletedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'semesters-batch-delete');
    }
  }
  return deletedCount;
}
