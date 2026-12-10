import {
  collection,
  deleteDoc,
  deleteField,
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
import {syncPortalAccessForRecord} from './authService';
import {db, handleFirestoreError, OperationType} from './client';
import {
  FIELD_LIMITS,
  PreviousRecordType,
  StudentEntryType,
  StudentRecord,
  StudentStatus,
  VALID_ID_REGEX,
} from '../types/cms';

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
  entryType?: StudentEntryType;
  previousRecordType?: PreviousRecordType;
  previousAcademicValue?: number;
  previousCollegeName?: string;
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
  const validStatuses: StudentStatus[] = ['active', 'probation', 'graduated', 'withdrawn', 'inactive'];
  const status: StudentStatus = validStatuses.includes(input.status) ? input.status : 'active';
  const entryType: StudentEntryType = input.entryType === 'migrated' ? 'migrated' : 'new';
  let previousRecordType: PreviousRecordType | undefined;
  let previousAcademicValue: number | undefined;
  let previousCollegeName = '';

  if (entryType === 'migrated') {
    previousRecordType = input.previousRecordType === 'percentage' ? 'percentage' : 'cgpa';
    const rawVal = input.previousAcademicValue;
    const maxVal = previousRecordType === 'cgpa' ? 4 : 100;
    if (
      rawVal === undefined ||
      rawVal === null ||
      !Number.isFinite(Number(rawVal)) ||
      Number(rawVal) < 0 ||
      Number(rawVal) > maxVal
    ) {
      throw new Error(
        previousRecordType === 'cgpa'
          ? 'Please enter a valid previous college CGPA (0.00 to 4.00) for the migrated student.'
          : 'Please enter a valid previous college Percentage (0 to 100%) for the migrated student.',
      );
    }
    previousAcademicValue = Number(Number(rawVal).toFixed(2));
    previousCollegeName = (input.previousCollegeName || '')
      .trim()
      .slice(0, FIELD_LIMITS.previousCollegeMax);
  }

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
    phone,
    programId,
    currentSemester,
    batch,
    cgpa,
    status,
    entryType,
    previousRecordType,
    previousAcademicValue,
    previousCollegeName,
    userUid,
  };
}

export async function listStudents(): Promise<StudentRecord[]> {
  try {
    const q = query(collection(db, 'students'), orderBy('rollNumber'), limit(500));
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
      rollNumber: clean.rollNumber,
      fullName: clean.fullName,
      fatherName: clean.fatherName,
      email: clean.email,
      ...(clean.phone ? {phone: clean.phone} : {}),
      programId: clean.programId,
      currentSemester: clean.currentSemester,
      batch: clean.batch,
      cgpa: clean.cgpa,
      status: clean.status,
      entryType: clean.entryType,
      ...(clean.entryType === 'migrated' && clean.previousRecordType
        ? {previousRecordType: clean.previousRecordType}
        : {}),
      ...(clean.entryType === 'migrated' && clean.previousAcademicValue !== undefined
        ? {previousAcademicValue: clean.previousAcademicValue}
        : {}),
      ...(clean.entryType === 'migrated' && clean.previousCollegeName
        ? {previousCollegeName: clean.previousCollegeName}
        : {}),
      ...(clean.userUid ? {userUid: clean.userUid} : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  if (clean.email.length >= 3 || clean.userUid) {
    try {
      const matchedUid = await syncPortalAccessForRecord(adminUid, {
        role: 'student',
        recordId: studentId,
        fullName: clean.fullName,
        email: clean.email,
        userUid: clean.userUid,
        isInactive: clean.status === 'inactive' || clean.status === 'withdrawn',
        createInviteIfMissing: Boolean(options?.inviteToPortal),
      });
      if (matchedUid && matchedUid !== clean.userUid) {
        await updateDoc(doc(db, 'students', studentId), {
          userUid: matchedUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking access sync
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
  const preparedItems: Array<{studentId: string; item: ReturnType<typeof sanitizeStudentPayload>}> = [];
  let skippedCount = 0;

  for (const raw of inputs) {
    const clean = sanitizeStudentPayload(raw);
    const rollKey = clean.rollNumber.toLowerCase();
    if (seenRolls.has(rollKey)) {
      skippedCount++;
      continue;
    }
    seenRolls.add(rollKey);
    preparedItems.push({
      studentId: buildStudentDocId(clean.rollNumber),
      item: clean,
    });
  }

  if (preparedItems.length === 0) {
    return {createdCount: 0, skippedCount};
  }

  const chunkSize = 200;
  for (let i = 0; i < preparedItems.length; i += chunkSize) {
    const chunk = preparedItems.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const {studentId, item} of chunk) {
      batch.set(doc(db, 'students', studentId), {
        rollNumber: item.rollNumber,
        fullName: item.fullName,
        fatherName: item.fatherName,
        email: item.email,
        ...(item.phone ? {phone: item.phone} : {}),
        programId: item.programId,
        currentSemester: item.currentSemester,
        batch: item.batch,
        cgpa: item.cgpa,
        status: item.status,
        entryType: item.entryType,
        ...(item.userUid ? {userUid: item.userUid} : {}),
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

  const existingEmails = new Set<string>(
    Array.from(options?.existingInviteEmails || []).map((e) => e.trim().toLowerCase()),
  );
  for (const {studentId, item} of preparedItems) {
    if (item.email.length >= 3 || item.userUid) {
      const shouldCreateInvite = Boolean(
        options?.inviteToPortal &&
          item.email.length >= 3 &&
          !existingEmails.has(item.email),
      );
      if (item.email.length >= 3) {
        existingEmails.add(item.email);
      }
      try {
        const matchedUid = await syncPortalAccessForRecord(adminUid, {
          role: 'student',
          recordId: studentId,
          fullName: item.fullName,
          email: item.email,
          userUid: item.userUid,
          isInactive: item.status === 'inactive' || item.status === 'withdrawn',
          createInviteIfMissing: shouldCreateInvite,
        });
        if (matchedUid && matchedUid !== item.userUid) {
          await updateDoc(doc(db, 'students', studentId), {
            userUid: matchedUid,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking per-row sync
      }
    }
  }

  return {
    createdCount: preparedItems.length,
    skippedCount,
  };
}

export async function updateStudent(
  studentId: string,
  input: StudentInput,
  adminUid?: string,
  options?: {inviteToPortal?: boolean},
): Promise<void> {
  if (!VALID_ID_REGEX.test(studentId)) {
    throw new Error('Invalid student record ID.');
  }
  const clean = sanitizeStudentPayload(input);
  const path = `students/${studentId}`;

  try {
    await updateDoc(doc(db, 'students', studentId), {
      rollNumber: clean.rollNumber,
      fullName: clean.fullName,
      fatherName: clean.fatherName,
      email: clean.email,
      phone: clean.phone ? clean.phone : deleteField(),
      programId: clean.programId,
      currentSemester: clean.currentSemester,
      batch: clean.batch,
      cgpa: clean.cgpa,
      status: clean.status,
      entryType: clean.entryType,
      previousRecordType:
        clean.entryType === 'migrated' && clean.previousRecordType
          ? clean.previousRecordType
          : deleteField(),
      previousAcademicValue:
        clean.entryType === 'migrated' && clean.previousAcademicValue !== undefined
          ? clean.previousAcademicValue
          : deleteField(),
      previousCollegeName:
        clean.entryType === 'migrated' && clean.previousCollegeName
          ? clean.previousCollegeName
          : deleteField(),
      userUid: clean.userUid ? clean.userUid : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (adminUid && (clean.email.length >= 3 || clean.userUid)) {
    try {
      const matchedUid = await syncPortalAccessForRecord(adminUid, {
        role: 'student',
        recordId: studentId,
        fullName: clean.fullName,
        email: clean.email,
        userUid: clean.userUid,
        isInactive: clean.status === 'inactive' || clean.status === 'withdrawn',
        createInviteIfMissing: Boolean(options?.inviteToPortal),
      });
      if (matchedUid && matchedUid !== clean.userUid) {
        await updateDoc(doc(db, 'students', studentId), {
          userUid: matchedUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking access sync
    }
  }
}

export async function setStudentStatusAndSync(
  adminUid: string,
  student: StudentRecord,
  nextStatus: StudentStatus,
  createInviteIfActivating = true,
): Promise<void> {
  if (!VALID_ID_REGEX.test(student.id)) {
    throw new Error('Invalid student record ID.');
  }
  const path = `students/${student.id}`;
  const isInactive = nextStatus === 'inactive' || nextStatus === 'withdrawn';
  let matchedUid = student.userUid || '';

  if (student.email.trim().length >= 3 || matchedUid) {
    const syncedUid = await syncPortalAccessForRecord(adminUid, {
      role: 'student',
      recordId: student.id,
      fullName: student.fullName,
      email: student.email,
      userUid: matchedUid,
      isInactive,
      createInviteIfMissing: !isInactive && createInviteIfActivating,
    });
    if (syncedUid) {
      matchedUid = syncedUid;
    }
  }

  try {
    await updateDoc(doc(db, 'students', student.id), {
      status: nextStatus,
      ...(matchedUid ? {userUid: matchedUid} : {}),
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

export async function batchDeleteStudents(studentIds: string[]): Promise<number> {
  if (studentIds.length === 0) return 0;
  const validIds = studentIds.filter((id) => VALID_ID_REGEX.test(id));
  if (validIds.length === 0) return 0;

  let deletedCount = 0;
  const chunkSize = 400;
  for (let i = 0; i < validIds.length; i += chunkSize) {
    const chunk = validIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const sid of chunk) {
      batch.delete(doc(db, 'students', sid));
    }
    try {
      await batch.commit();
      deletedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'students-batch-delete');
    }
  }
  return deletedCount;
}
