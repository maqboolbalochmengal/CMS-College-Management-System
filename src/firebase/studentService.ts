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
import {createRoleInvite} from './authService';
import {db, handleFirestoreError, OperationType} from './client';
import {FIELD_LIMITS, StudentRecord, StudentStatus, VALID_ID_REGEX} from '../types/cms';

export interface StudentInput {
  rollNumber: string;
  fullName: string;
  fatherName: string;
  email: string;
  phone?: string;
  programId: string;
  currentSemester: number;
  batch: string;
  cgpa: number;
  status: StudentStatus;
  userUid?: string;
}

function buildStudentDocId(rollNumber: string): string {
  const slug = rollNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  const candidate = `stu_${slug || 'record'}_${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `stu_${Date.now()}_${rand}`;
}

function sanitizeStudentPayload(input: StudentInput) {
  const rollNumber = input.rollNumber.trim().slice(0, FIELD_LIMITS.rollNumberMax);
  const fullName = input.fullName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const fatherName = (input.fatherName || '').trim().slice(0, FIELD_LIMITS.fatherNameMax);
  const email = (input.email || '').trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const phone = (input.phone || '').trim().slice(0, FIELD_LIMITS.phoneMax);
  const programId = (input.programId || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const currentSemester = Math.min(12, Math.max(1, Math.trunc(Number(input.currentSemester) || 1)));
  const batch = (input.batch || '').trim().slice(0, FIELD_LIMITS.batchMax);
  const cgpa = Math.min(4, Math.max(0, Number(Number(input.cgpa || 0).toFixed(2))));
  const userUid = (input.userUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const validStatuses: StudentStatus[] = ['active', 'probation', 'graduated', 'withdrawn'];
  const status: StudentStatus = validStatuses.includes(input.status) ? input.status : 'active';

  if (rollNumber.length < 2 || fullName.length < 2) {
    throw new Error('Roll number and student full name are required (at least 2 characters each).');
  }
  if (!VALID_ID_REGEX.test(programId)) {
    throw new Error('Please select a valid BS Program.');
  }

  return {
    rollNumber,
    fullName,
    fatherName,
    email,
    ...(phone ? {phone} : {}),
    programId,
    currentSemester,
    batch,
    cgpa,
    status,
    ...(userUid ? {userUid} : {}),
  };
}

export async function listStudents(): Promise<StudentRecord[]> {
  try {
    const q = query(collection(db, 'students'), orderBy('rollNumber'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StudentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }
}

export async function getMyStudentRecord(
  uid: string,
  email: string,
): Promise<StudentRecord | null> {
  try {
    const byUid = query(collection(db, 'students'), where('userUid', '==', uid), limit(1));
    const uidSnap = await getDocs(byUid);
    if (!uidSnap.empty) {
      const docSnap = uidSnap.docs[0];
      return {id: docSnap.id, ...(docSnap.data() as Omit<StudentRecord, 'id'>)};
    }
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail) {
      const byEmail = query(collection(db, 'students'), where('email', '==', cleanEmail), limit(1));
      const emailSnap = await getDocs(byEmail);
      if (!emailSnap.empty) {
        const docSnap = emailSnap.docs[0];
        return {id: docSnap.id, ...(docSnap.data() as Omit<StudentRecord, 'id'>)};
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }
}

export async function createStudent(
  adminUid: string,
  input: StudentInput,
  options?: {inviteToPortal?: boolean},
): Promise<string> {
  const clean = sanitizeStudentPayload(input);
  const studentId = buildStudentDocId(clean.rollNumber);
  const path = `students/${studentId}`;

  try {
    await setDoc(doc(db, 'students', studentId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  if (options?.inviteToPortal && !clean.userUid && clean.email.length >= 3) {
    try {
      await createRoleInvite(adminUid, {
        email: clean.email,
        fullName: clean.fullName,
        role: 'student',
      });
    } catch {
      // Non-blocking if invite already exists or failed
    }
  }

  return studentId;
}

export interface BatchCreateResult {
  createdCount: number;
  skippedCount: number;
}

export async function batchCreateStudents(
  adminUid: string,
  inputs: StudentInput[],
  options?: {
    inviteToPortal?: boolean;
    existingRollNumbers?: Set<string>;
    existingInviteEmails?: Set<string>;
  },
): Promise<BatchCreateResult> {
  const seenRolls = new Set<string>(
    Array.from(options?.existingRollNumbers || []).map((r) => r.trim().toLowerCase()),
  );
  const sanitizedItems: Array<ReturnType<typeof sanitizeStudentPayload>> = [];
  let skippedCount = 0;

  for (const raw of inputs) {
    const clean = sanitizeStudentPayload(raw);
    const rollKey = clean.rollNumber.toLowerCase();
    if (seenRolls.has(rollKey)) {
      skippedCount++;
      continue;
    }
    seenRolls.add(rollKey);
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
      const studentId = buildStudentDocId(item.rollNumber);
      batch.set(doc(db, 'students', studentId), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students-batch-import');
    }
  }

  if (options?.inviteToPortal) {
    const existingEmails = new Set<string>(
      Array.from(options.existingInviteEmails || []).map((e) => e.trim().toLowerCase()),
    );
    for (const item of sanitizedItems) {
      if (!item.userUid && item.email.length >= 3 && !existingEmails.has(item.email)) {
        existingEmails.add(item.email);
        try {
          await createRoleInvite(adminUid, {
            email: item.email,
            fullName: item.fullName,
            role: 'student',
          });
        } catch {
          // Non-blocking per-row invite
        }
      }
    }
  }

  return {
    createdCount: sanitizedItems.length,
    skippedCount,
  };
}

export async function updateStudent(studentId: string, input: StudentInput): Promise<void> {
  if (!VALID_ID_REGEX.test(studentId)) {
    throw new Error('Invalid student record ID.');
  }
  const clean = sanitizeStudentPayload(input);
  const path = `students/${studentId}`;

  try {
    await updateDoc(doc(db, 'students', studentId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkStudentUserAccount(studentId: string, userUid: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      userUid: userUid.trim().slice(0, FIELD_LIMITS.uidMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncStudentCgpaBatch(
  updates: Array<{student: StudentRecord; computedCgpa: number; hasGradedCourses: boolean}>,
  passingGpa: number,
): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;

  for (const item of updates) {
    if (!item.hasGradedCourses || !VALID_ID_REGEX.test(item.student.id)) continue;
    const cleanCgpa = Math.min(4, Math.max(0, Number(item.computedCgpa.toFixed(2))));
    let nextStatus: StudentStatus = item.student.status;
    if (item.student.status === 'active' || item.student.status === 'probation') {
      nextStatus = cleanCgpa >= passingGpa ? 'active' : 'probation';
    }

    if (
      Math.abs(item.student.cgpa - cleanCgpa) < 0.005 &&
      item.student.status === nextStatus
    ) {
      continue;
    }

    batch.update(doc(db, 'students', item.student.id), {
      cgpa: cleanCgpa,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    count++;
  }

  if (count === 0) return 0;

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students-cgpa-sync');
  }
}

export async function deleteStudent(studentId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(studentId)) {
    throw new Error('Invalid student record ID.');
  }
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
