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
import {FIELD_LIMITS, TeacherRecord, TeacherStatus, VALID_ID_REGEX} from '../types/cms';

export interface TeacherInput {
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  department: string;
  qualification?: string;
  status: TeacherStatus;
  userUid?: string;
}

function buildTeacherDocId(employeeCode: string): string {
  const slug = employeeCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  const candidate = `tea_${slug || 'faculty'}_${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `tea_${Date.now()}_${rand}`;
}

function sanitizeTeacherPayload(input: TeacherInput) {
  const employeeCode = input.employeeCode.trim().slice(0, FIELD_LIMITS.employeeCodeMax);
  const fullName = input.fullName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const email = (input.email || '').trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const designation = (input.designation || '').trim().slice(0, FIELD_LIMITS.designationMax);
  const department = (input.department || '').trim().slice(0, FIELD_LIMITS.departmentMax);
  const qualification = (input.qualification || '').trim().slice(0, FIELD_LIMITS.qualificationMax);
  const userUid = (input.userUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const validStatuses: TeacherStatus[] = ['active', 'on_leave', 'inactive'];
  const status: TeacherStatus = validStatuses.includes(input.status) ? input.status : 'active';

  if (employeeCode.length < 2 || fullName.length < 2) {
    throw new Error('Employee code and full name are required (at least 2 characters each).');
  }

  return {
    employeeCode,
    fullName,
    email,
    designation,
    department,
    qualification,
    status,
    userUid,
  };
}

export async function listTeachers(): Promise<TeacherRecord[]> {
  try {
    const q = query(collection(db, 'teachers'), orderBy('employeeCode'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TeacherRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teachers');
  }
}

export async function getMyTeacherRecord(
  uid: string,
  email: string,
): Promise<TeacherRecord | null> {
  try {
    const byUid = query(collection(db, 'teachers'), where('userUid', '==', uid), limit(1));
    const uidSnap = await getDocs(byUid);
    if (!uidSnap.empty) {
      const docSnap = uidSnap.docs[0];
      return {id: docSnap.id, ...(docSnap.data() as Omit<TeacherRecord, 'id'>)};
    }
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail) {
      const byEmail = query(collection(db, 'teachers'), where('email', '==', cleanEmail), limit(1));
      const emailSnap = await getDocs(byEmail);
      if (!emailSnap.empty) {
        const docSnap = emailSnap.docs[0];
        return {id: docSnap.id, ...(docSnap.data() as Omit<TeacherRecord, 'id'>)};
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teachers');
  }
}

export async function createTeacher(
  adminUid: string,
  input: TeacherInput,
  options?: {inviteToPortal?: boolean},
): Promise<string> {
  const clean = sanitizeTeacherPayload(input);
  const teacherId = buildTeacherDocId(clean.employeeCode);
  const path = `teachers/${teacherId}`;

  try {
    await setDoc(doc(db, 'teachers', teacherId), {
      employeeCode: clean.employeeCode,
      fullName: clean.fullName,
      email: clean.email,
      designation: clean.designation,
      department: clean.department,
      ...(clean.qualification ? {qualification: clean.qualification} : {}),
      status: clean.status,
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
        role: 'teacher',
        recordId: teacherId,
        fullName: clean.fullName,
        email: clean.email,
        department: clean.department,
        userUid: clean.userUid,
        isInactive: clean.status === 'inactive',
        createInviteIfMissing: Boolean(options?.inviteToPortal),
      });
      if (matchedUid && matchedUid !== clean.userUid) {
        await updateDoc(doc(db, 'teachers', teacherId), {
          userUid: matchedUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking if access sync fails on optional metadata
    }
  }

  return teacherId;
}

export async function batchCreateTeachers(
  adminUid: string,
  inputs: TeacherInput[],
  options?: {
    inviteToPortal?: boolean;
    existingEmployeeCodes?: Set<string>;
    existingInviteEmails?: Set<string>;
  },
): Promise<{createdCount: number; skippedCount: number}> {
  const seenCodes = new Set<string>(
    Array.from(options?.existingEmployeeCodes || []).map((c) => c.trim().toLowerCase()),
  );
  const preparedItems: Array<{teacherId: string; item: ReturnType<typeof sanitizeTeacherPayload>}> = [];
  let skippedCount = 0;

  for (const raw of inputs) {
    const clean = sanitizeTeacherPayload(raw);
    const codeKey = clean.employeeCode.toLowerCase();
    if (seenCodes.has(codeKey)) {
      skippedCount++;
      continue;
    }
    seenCodes.add(codeKey);
    preparedItems.push({
      teacherId: buildTeacherDocId(clean.employeeCode),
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
    for (const {teacherId, item} of chunk) {
      batch.set(doc(db, 'teachers', teacherId), {
        employeeCode: item.employeeCode,
        fullName: item.fullName,
        email: item.email,
        designation: item.designation,
        department: item.department,
        ...(item.qualification ? {qualification: item.qualification} : {}),
        status: item.status,
        ...(item.userUid ? {userUid: item.userUid} : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'teachers-batch-import');
    }
  }

  const existingEmails = new Set<string>(
    Array.from(options?.existingInviteEmails || []).map((e) => e.trim().toLowerCase()),
  );
  for (const {teacherId, item} of preparedItems) {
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
          role: 'teacher',
          recordId: teacherId,
          fullName: item.fullName,
          email: item.email,
          department: item.department,
          userUid: item.userUid,
          isInactive: item.status === 'inactive',
          createInviteIfMissing: shouldCreateInvite,
        });
        if (matchedUid && matchedUid !== item.userUid) {
          await updateDoc(doc(db, 'teachers', teacherId), {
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

export async function updateTeacher(
  teacherId: string,
  input: TeacherInput,
  adminUid?: string,
  options?: {inviteToPortal?: boolean},
): Promise<void> {
  if (!VALID_ID_REGEX.test(teacherId)) {
    throw new Error('Invalid teacher record ID.');
  }
  const clean = sanitizeTeacherPayload(input);
  const path = `teachers/${teacherId}`;

  try {
    await updateDoc(doc(db, 'teachers', teacherId), {
      employeeCode: clean.employeeCode,
      fullName: clean.fullName,
      email: clean.email,
      designation: clean.designation,
      department: clean.department,
      qualification: clean.qualification ? clean.qualification : deleteField(),
      status: clean.status,
      userUid: clean.userUid ? clean.userUid : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (adminUid && (clean.email.length >= 3 || clean.userUid)) {
    try {
      const matchedUid = await syncPortalAccessForRecord(adminUid, {
        role: 'teacher',
        recordId: teacherId,
        fullName: clean.fullName,
        email: clean.email,
        department: clean.department,
        userUid: clean.userUid,
        isInactive: clean.status === 'inactive',
        createInviteIfMissing: Boolean(options?.inviteToPortal),
      });
      if (matchedUid && matchedUid !== clean.userUid) {
        await updateDoc(doc(db, 'teachers', teacherId), {
          userUid: matchedUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking access sync
    }
  }
}

export async function setTeacherStatusAndSync(
  adminUid: string,
  teacher: TeacherRecord,
  nextStatus: TeacherStatus,
  createInviteIfActivating = true,
): Promise<void> {
  if (!VALID_ID_REGEX.test(teacher.id)) {
    throw new Error('Invalid teacher record ID.');
  }
  const path = `teachers/${teacher.id}`;
  const isInactive = nextStatus === 'inactive';
  let matchedUid = teacher.userUid || '';

  if (teacher.email.trim().length >= 3 || matchedUid) {
    const syncedUid = await syncPortalAccessForRecord(adminUid, {
      role: 'teacher',
      recordId: teacher.id,
      fullName: teacher.fullName,
      email: teacher.email,
      department: teacher.department,
      userUid: matchedUid,
      isInactive,
      createInviteIfMissing: !isInactive && createInviteIfActivating,
    });
    if (syncedUid) {
      matchedUid = syncedUid;
    }
  }

  try {
    await updateDoc(doc(db, 'teachers', teacher.id), {
      status: nextStatus,
      ...(matchedUid ? {userUid: matchedUid} : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnTeacherQualification(
  teacherId: string,
  qualification: string,
): Promise<void> {
  if (!VALID_ID_REGEX.test(teacherId)) {
    throw new Error('Invalid teacher record ID.');
  }
  const cleanQual = qualification.trim().slice(0, FIELD_LIMITS.qualificationMax);
  const path = `teachers/${teacherId}`;

  try {
    await updateDoc(doc(db, 'teachers', teacherId), {
      qualification: cleanQual,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkTeacherUserAccount(teacherId: string, userUid: string): Promise<void> {
  if (!VALID_ID_REGEX.test(teacherId)) {
    throw new Error('Invalid teacher record ID.');
  }
  const path = `teachers/${teacherId}`;
  try {
    await updateDoc(doc(db, 'teachers', teacherId), {
      userUid: userUid.trim().slice(0, FIELD_LIMITS.uidMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkTeacherUserByEmail(email: string, userUid: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanUid = userUid.trim().slice(0, FIELD_LIMITS.uidMax);
  if (!cleanEmail || !cleanUid) return false;
  try {
    const q = query(collection(db, 'teachers'), where('email', '==', cleanEmail), limit(5));
    const snap = await getDocs(q);
    if (snap.empty) return false;
    let updated = false;
    for (const d of snap.docs) {
      const data = d.data() as Omit<TeacherRecord, 'id'>;
      if (data.userUid !== cleanUid) {
        await updateDoc(doc(db, 'teachers', d.id), {
          userUid: cleanUid,
          updatedAt: serverTimestamp(),
        });
        updated = true;
      }
    }
    return updated;
  } catch {
    return false;
  }
}

export async function deleteTeacher(teacherId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(teacherId)) {
    throw new Error('Invalid teacher record ID.');
  }
  const path = `teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchDeleteTeachers(teacherIds: string[]): Promise<number> {
  if (teacherIds.length === 0) return 0;
  const validIds = teacherIds.filter((id) => VALID_ID_REGEX.test(id));
  if (validIds.length === 0) return 0;

  let deletedCount = 0;
  const chunkSize = 400;
  for (let i = 0; i < validIds.length; i += chunkSize) {
    const chunk = validIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const tid of chunk) {
      batch.delete(doc(db, 'teachers', tid));
    }
    try {
      await batch.commit();
      deletedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'teachers-batch-delete');
    }
  }
  return deletedCount;
}
