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
import {db, handleFirestoreError, OperationType} from './client';
import {
  EnrollmentRecord,
  EnrollmentStatus,
  ExamRecord,
  ExamType,
  FIELD_LIMITS,
  StudentRecord,
  SubjectRecord,
  VALID_ID_REGEX,
} from '../types/cms';

export interface ExamInput {
  subjectId: string;
  semesterId: string;
  teacherUid: string;
  examType: ExamType;
  maxMarks: number;
  examDate: string;
  isPublished: boolean;
}

export interface EnrollmentInput {
  studentId: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  subjectId: string;
  teacherUid: string;
  semesterId: string;
  status: EnrollmentStatus;
}

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function buildExamDocId(subjectId: string, examType: ExamType): string {
  const rand = Math.random().toString(36).slice(2, 7);
  const candidate = `exm_${subjectId.slice(0, 28)}_${examType}_${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `exm_${Date.now()}_${rand}`;
}

export function buildEnrollmentDocId(
  studentId: string,
  subjectId: string,
  semesterId: string,
): string {
  const hash = stableShortHash(`${studentId}|${subjectId}|${semesterId}`);
  const candidate = `enr_${studentId.slice(0, 20)}_${subjectId.slice(0, 20)}_${hash}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `enr_${hash}_${Date.now()}`;
}

function sanitizeExamPayload(input: ExamInput) {
  const subjectId = input.subjectId.trim().slice(0, FIELD_LIMITS.uidMax);
  const semesterId = input.semesterId.trim().slice(0, FIELD_LIMITS.uidMax);
  const teacherUid = (input.teacherUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const maxMarks = Math.min(200, Math.max(1, Number(input.maxMarks) || 100));
  const examDate = input.examDate.trim().slice(0, 20);

  if (!VALID_ID_REGEX.test(subjectId) || !VALID_ID_REGEX.test(semesterId)) {
    throw new Error('Valid subject and academic semester are required.');
  }
  if (examDate.length < 8 || examDate.length > 20) {
    throw new Error('Please choose a valid examination date (YYYY-MM-DD).');
  }

  return {
    subjectId,
    semesterId,
    teacherUid,
    examType: input.examType,
    maxMarks,
    examDate,
    isPublished: Boolean(input.isPublished),
  };
}

function sanitizeEnrollmentPayload(input: EnrollmentInput) {
  const studentId = input.studentId.trim().slice(0, FIELD_LIMITS.uidMax);
  const studentUid = (input.studentUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const studentName = input.studentName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const rollNumber = input.rollNumber.trim().slice(0, FIELD_LIMITS.rollNumberMax);
  const subjectId = input.subjectId.trim().slice(0, FIELD_LIMITS.uidMax);
  const teacherUid = (input.teacherUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  const semesterId = input.semesterId.trim().slice(0, FIELD_LIMITS.uidMax);

  if (
    !VALID_ID_REGEX.test(studentId) ||
    !VALID_ID_REGEX.test(subjectId) ||
    !VALID_ID_REGEX.test(semesterId)
  ) {
    throw new Error('Valid student, subject, and semester selections are required.');
  }
  if (studentName.length < 2 || rollNumber.length < 2) {
    throw new Error('Student name and roll number are required.');
  }

  return {
    studentId,
    studentUid,
    studentName,
    rollNumber,
    subjectId,
    teacherUid,
    semesterId,
    status: input.status,
  };
}

// ==================== EXAMS ====================

export async function listAllExamsAdmin(): Promise<ExamRecord[]> {
  try {
    const q = query(collection(db, 'exams'), orderBy('examDate'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ExamRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams');
  }
}

export async function listExamsForTeacher(teacherUid: string): Promise<ExamRecord[]> {
  try {
    const q = query(collection(db, 'exams'), where('teacherUid', '==', teacherUid), limit(80));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ExamRecord, 'id'>),
    }));
    return list.sort((a, b) => a.examDate.localeCompare(b.examDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams');
  }
}

export async function listPublishedExamsForStudent(): Promise<ExamRecord[]> {
  try {
    const q = query(collection(db, 'exams'), where('isPublished', '==', true), limit(150));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ExamRecord, 'id'>),
    }));
    return list.sort((a, b) => b.examDate.localeCompare(a.examDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams');
  }
}

export async function setExamPublishedState(examId: string, isPublished: boolean): Promise<void> {
  if (!VALID_ID_REGEX.test(examId)) {
    throw new Error('Invalid exam ID.');
  }
  const path = `exams/${examId}`;
  try {
    await updateDoc(doc(db, 'exams', examId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createExam(input: ExamInput): Promise<string> {
  const clean = sanitizeExamPayload(input);
  const examId = buildExamDocId(clean.subjectId, clean.examType);
  const path = `exams/${examId}`;
  try {
    await setDoc(doc(db, 'exams', examId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return examId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExam(examId: string, input: ExamInput): Promise<void> {
  if (!VALID_ID_REGEX.test(examId)) {
    throw new Error('Invalid exam ID.');
  }
  const clean = sanitizeExamPayload(input);
  const path = `exams/${examId}`;
  try {
    await updateDoc(doc(db, 'exams', examId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExam(examId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(examId)) {
    throw new Error('Invalid exam ID.');
  }
  const path = `exams/${examId}`;
  try {
    await deleteDoc(doc(db, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== ENROLLMENTS / CLASS LISTS ====================

export async function listAllEnrollmentsAdmin(): Promise<EnrollmentRecord[]> {
  try {
    const q = query(collection(db, 'enrollments'), orderBy('rollNumber'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EnrollmentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enrollments');
  }
}

export async function listEnrollmentsForTeacher(
  teacherUid: string,
): Promise<EnrollmentRecord[]> {
  try {
    const q = query(
      collection(db, 'enrollments'),
      where('teacherUid', '==', teacherUid),
      limit(200),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EnrollmentRecord, 'id'>),
    }));
    return list.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enrollments');
  }
}

export async function upsertEnrollment(input: EnrollmentInput): Promise<string> {
  const clean = sanitizeEnrollmentPayload(input);
  const enrollmentId = buildEnrollmentDocId(clean.studentId, clean.subjectId, clean.semesterId);
  const path = `enrollments/${enrollmentId}`;
  try {
    await setDoc(doc(db, 'enrollments', enrollmentId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return enrollmentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEnrollmentStatus(
  enrollmentId: string,
  status: EnrollmentStatus,
): Promise<void> {
  if (!VALID_ID_REGEX.test(enrollmentId)) {
    throw new Error('Invalid enrollment ID.');
  }
  const path = `enrollments/${enrollmentId}`;
  try {
    await updateDoc(doc(db, 'enrollments', enrollmentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEnrollment(enrollmentId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(enrollmentId)) {
    throw new Error('Invalid enrollment ID.');
  }
  const path = `enrollments/${enrollmentId}`;
  try {
    await deleteDoc(doc(db, 'enrollments', enrollmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkEnrollStudentsForSubject(
  subject: SubjectRecord,
  semesterId: string,
  students: StudentRecord[],
  existingEnrollmentIds: Set<string>,
): Promise<number> {
  if (!VALID_ID_REGEX.test(subject.id) || !VALID_ID_REGEX.test(semesterId)) {
    throw new Error('Valid subject and semester are required.');
  }

  const eligible = students.filter((s) => {
    const active = !s.status || s.status.toLowerCase() === 'active';
    const sProg = (subject.programId || '').trim().toLowerCase();
    const stuProg = (s.programId || '').trim().toLowerCase();
    const progMatch = !sProg || !stuProg || sProg === stuProg;
    const semMatch = Number(s.currentSemester) === Number(subject.semesterNumber);
    const docId = buildEnrollmentDocId(s.id, subject.id, semesterId);
    return active && progMatch && semMatch && !existingEnrollmentIds.has(docId);
  });

  if (eligible.length === 0) {
    return 0;
  }

  // Firestore batch limit is 500 writes
  const chunk = eligible.slice(0, 200);
  const batch = writeBatch(db);
  for (const stu of chunk) {
    const enrollmentId = buildEnrollmentDocId(stu.id, subject.id, semesterId);
    batch.set(doc(db, 'enrollments', enrollmentId), {
      studentId: stu.id,
      studentUid: (stu.userUid || '').slice(0, FIELD_LIMITS.uidMax),
      studentName: (stu.fullName.trim() || stu.rollNumber).slice(0, FIELD_LIMITS.displayNameMax),
      rollNumber: stu.rollNumber.slice(0, FIELD_LIMITS.rollNumberMax),
      subjectId: subject.id,
      teacherUid: (subject.teacherUid || '').slice(0, FIELD_LIMITS.uidMax),
      semesterId,
      status: 'enrolled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return chunk.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'enrollments-bulk');
  }
}

export async function syncTeacherAssignmentForSubject(
  subjectId: string,
  teacherUid: string,
): Promise<void> {
  if (!VALID_ID_REGEX.test(subjectId)) return;
  const cleanUid = (teacherUid || '').trim().slice(0, FIELD_LIMITS.uidMax);
  try {
    const [enrSnap, exmSnap] = await Promise.all([
      getDocs(query(collection(db, 'enrollments'), where('subjectId', '==', subjectId), limit(250))),
      getDocs(query(collection(db, 'exams'), where('subjectId', '==', subjectId), limit(100))),
    ]);

    const batch = writeBatch(db);
    let count = 0;

    for (const d of enrSnap.docs) {
      if ((d.data().teacherUid || '') !== cleanUid) {
        batch.update(doc(db, 'enrollments', d.id), {
          teacherUid: cleanUid,
          updatedAt: serverTimestamp(),
        });
        count++;
      }
    }

    for (const d of exmSnap.docs) {
      if ((d.data().teacherUid || '') !== cleanUid) {
        batch.update(doc(db, 'exams', d.id), {
          teacherUid: cleanUid,
          updatedAt: serverTimestamp(),
        });
        count++;
      }
    }

    if (count > 0) {
      await batch.commit();
    }
  } catch {
    // Non-blocking sync
  }
}

export async function migrateTeacherAssignmentsToUid(
  teacherId: string,
  userUid: string,
): Promise<void> {
  const cleanTeacherId = teacherId.trim();
  const cleanUid = userUid.trim().slice(0, FIELD_LIMITS.uidMax);
  if (!cleanTeacherId || !cleanUid || cleanTeacherId === cleanUid) return;
  if (!VALID_ID_REGEX.test(cleanTeacherId) || !VALID_ID_REGEX.test(cleanUid)) return;

  try {
    const [subSnap, enrSnap, exmSnap, attSnap, mrkSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'subjects'), where('teacherUid', '==', cleanTeacherId), limit(250)),
      ),
      getDocs(
        query(collection(db, 'enrollments'), where('teacherUid', '==', cleanTeacherId), limit(250)),
      ),
      getDocs(
        query(collection(db, 'exams'), where('teacherUid', '==', cleanTeacherId), limit(150)),
      ),
      getDocs(
        query(collection(db, 'attendance'), where('teacherUid', '==', cleanTeacherId), limit(250)),
      ),
      getDocs(
        query(collection(db, 'marks'), where('teacherUid', '==', cleanTeacherId), limit(250)),
      ),
    ]);

    const refs = [
      ...subSnap.docs.map((d) => doc(db, 'subjects', d.id)),
      ...enrSnap.docs.map((d) => doc(db, 'enrollments', d.id)),
      ...exmSnap.docs.map((d) => doc(db, 'exams', d.id)),
      ...attSnap.docs.map((d) => doc(db, 'attendance', d.id)),
      ...mrkSnap.docs.map((d) => doc(db, 'marks', d.id)),
    ];

    for (let i = 0; i < refs.length; i += 350) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 350)) {
        batch.update(ref, {
          teacherUid: cleanUid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch {
    // Non-blocking sync
  }
}
