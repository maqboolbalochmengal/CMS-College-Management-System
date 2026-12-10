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
  where,
  writeBatch,
} from 'firebase/firestore';
import {syncTeacherAssignmentForSubject} from './examEnrollmentService';
import {db, handleFirestoreError, OperationType} from './client';
import {FIELD_LIMITS, SubjectRecord, VALID_ID_REGEX} from '../types/cms';

export interface SubjectInput {
  code: string;
  titleEn: string;
  titleUr: string;
  programId: string;
  semesterNumber: number;
  creditHours: number;
  teacherUid: string;
  isActive: boolean;
}

function buildSubjectDocId(code: string): string {
  const slug = code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 6);
  const candidate = `sub-${slug || 'course'}-${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `sub_${Date.now()}_${rand}`;
}

function sanitizeSubjectPayload(input: SubjectInput) {
  const code = input.code.trim().toUpperCase().slice(0, FIELD_LIMITS.subjectCodeMax);
  const rawTitleEn = (input.titleEn || '').trim().slice(0, FIELD_LIMITS.subjectTitleMax);
  const rawTitleUr = (input.titleUr || '').trim().slice(0, FIELD_LIMITS.subjectTitleMax);
  const programId = (input.programId || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const semesterNumber = Math.min(12, Math.max(1, Math.trunc(Number(input.semesterNumber) || 1)));
  const creditHours = Math.min(8, Math.max(1, Math.trunc(Number(input.creditHours) || 3)));
  const teacherUid = (input.teacherUid || '').trim().slice(0, FIELD_LIMITS.uidMax);

  if (code.length < 2 || (rawTitleEn.length < 2 && rawTitleUr.length < 2)) {
    throw new Error('Course code and at least one title (English or Urdu) are required.');
  }
  if (!VALID_ID_REGEX.test(programId)) {
    throw new Error('Please select a valid BS Program.');
  }

  const titleEn = rawTitleEn.length >= 2 ? rawTitleEn : rawTitleUr;
  const titleUr = rawTitleUr.length >= 2 ? rawTitleUr : rawTitleEn;

  return {
    code,
    titleEn,
    titleUr,
    programId,
    semesterNumber,
    creditHours,
    teacherUid,
    isActive: Boolean(input.isActive),
  };
}

export async function listAllSubjectsAdmin(): Promise<SubjectRecord[]> {
  try {
    const q = query(collection(db, 'subjects'), orderBy('code'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubjectRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }
}

export async function listAssignedSubjectsForTeacher(
  teacherUid: string,
): Promise<SubjectRecord[]> {
  try {
    const q = query(
      collection(db, 'subjects'),
      where('teacherUid', '==', teacherUid),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubjectRecord, 'id'>),
    }));
    return items.sort(
      (a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }
}

export async function listActiveSubjectsForStudent(): Promise<SubjectRecord[]> {
  try {
    const q = query(
      collection(db, 'subjects'),
      where('isActive', '==', true),
      limit(150),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubjectRecord, 'id'>),
    }));
    return items.sort(
      (a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }
}

export async function createSubject(input: SubjectInput): Promise<string> {
  const clean = sanitizeSubjectPayload(input);
  const subjectId = buildSubjectDocId(clean.code);
  const path = `subjects/${subjectId}`;

  try {
    await setDoc(doc(db, 'subjects', subjectId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return subjectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubject(subjectId: string, input: SubjectInput): Promise<void> {
  if (!VALID_ID_REGEX.test(subjectId)) {
    throw new Error('Invalid subject ID.');
  }
  const clean = sanitizeSubjectPayload(input);
  const path = `subjects/${subjectId}`;

  try {
    await updateDoc(doc(db, 'subjects', subjectId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignSubjectTeacher(
  subjectId: string,
  teacherUid: string,
): Promise<void> {
  if (!VALID_ID_REGEX.test(subjectId)) {
    throw new Error('Invalid subject ID.');
  }
  const cleanUid = (teacherUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const path = `subjects/${subjectId}`;

  try {
    await updateDoc(doc(db, 'subjects', subjectId), {
      teacherUid: cleanUid,
      updatedAt: serverTimestamp(),
    });
    await syncTeacherAssignmentForSubject(subjectId, cleanUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function batchCreateSubjects(
  inputs: SubjectInput[],
  existingKeys?: Set<string>,
): Promise<{createdCount: number; skippedCount: number}> {
  const seenKeys = new Set<string>(Array.from(existingKeys || []));
  const sanitizedItems: Array<ReturnType<typeof sanitizeSubjectPayload>> = [];
  let skippedCount = 0;

  for (const raw of inputs) {
    const clean = sanitizeSubjectPayload(raw);
    const dedupeKey = `${clean.programId}::${clean.code}`;
    if (seenKeys.has(dedupeKey)) {
      skippedCount++;
      continue;
    }
    seenKeys.add(dedupeKey);
    sanitizedItems.push(clean);
  }

  if (sanitizedItems.length === 0) {
    return {createdCount: 0, skippedCount};
  }

  const chunkSize = 200;
  for (let i = 0; i < sanitizedItems.length; i += chunkSize) {
    const chunk = sanitizedItems.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const subjectId = buildSubjectDocId(item.code);
      batch.set(doc(db, 'subjects', subjectId), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'subjects-batch-import');
    }
  }

  return {
    createdCount: sanitizedItems.length,
    skippedCount,
  };
}

export async function deleteSubject(subjectId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(subjectId)) {
    throw new Error('Invalid subject ID.');
  }
  const path = `subjects/${subjectId}`;
  try {
    await deleteDoc(doc(db, 'subjects', subjectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchDeleteSubjects(subjectIds: string[]): Promise<number> {
  if (subjectIds.length === 0) return 0;
  const validIds = subjectIds.filter((id) => VALID_ID_REGEX.test(id));
  if (validIds.length === 0) return 0;

  let deletedCount = 0;
  const chunkSize = 400;
  for (let i = 0; i < validIds.length; i += chunkSize) {
    const chunk = validIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const sid of chunk) {
      batch.delete(doc(db, 'subjects', sid));
    }
    try {
      await batch.commit();
      deletedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'subjects-batch-delete');
    }
  }
  return deletedCount;
}
