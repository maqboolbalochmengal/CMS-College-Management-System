import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './client';
import {ExamRecord, FIELD_LIMITS, MarkRecord, VALID_ID_REGEX} from '../types/cms';

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildMarkDocId(examId: string, studentId: string): string {
  const hash = stableShortHash(`${examId}|${studentId}`);
  const candidate = `mrk_${examId.slice(0, 20)}_${studentId.slice(0, 20)}_${hash}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `mrk_${hash}_${Date.now()}`;
}

export function computeGradeFromMarks(
  obtainedMarks: number,
  maxMarks: number,
): {gradeLetter: string; gradePoint: number; percentage: number} {
  const safeMax = maxMarks > 0 ? maxMarks : 100;
  const clamped = Math.min(safeMax, Math.max(0, Number(obtainedMarks) || 0));
  const percentage = Math.round((clamped / safeMax) * 1000) / 10;

  if (percentage >= 85) return {gradeLetter: 'A', gradePoint: 4.0, percentage};
  if (percentage >= 80) return {gradeLetter: 'A-', gradePoint: 3.7, percentage};
  if (percentage >= 75) return {gradeLetter: 'B+', gradePoint: 3.3, percentage};
  if (percentage >= 70) return {gradeLetter: 'B', gradePoint: 3.0, percentage};
  if (percentage >= 65) return {gradeLetter: 'B-', gradePoint: 2.7, percentage};
  if (percentage >= 60) return {gradeLetter: 'C+', gradePoint: 2.3, percentage};
  if (percentage >= 55) return {gradeLetter: 'C', gradePoint: 2.0, percentage};
  if (percentage >= 50) return {gradeLetter: 'C-', gradePoint: 1.7, percentage};
  if (percentage >= 40) return {gradeLetter: 'D', gradePoint: 1.0, percentage};
  return {gradeLetter: 'F', gradePoint: 0.0, percentage};
}

export async function listAllMarksAdmin(): Promise<MarkRecord[]> {
  try {
    const q = query(collection(db, 'marks'), limit(350));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MarkRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marks');
  }
}

export async function listMarksForTeacher(teacherUid: string): Promise<MarkRecord[]> {
  try {
    const q = query(collection(db, 'marks'), where('teacherUid', '==', teacherUid), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MarkRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marks');
  }
}

export async function listPublishedMarksForStudent(studentUid: string): Promise<MarkRecord[]> {
  try {
    const q = query(
      collection(db, 'marks'),
      where('studentUid', '==', studentUid),
      where('isPublished', '==', true),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MarkRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marks');
  }
}

export interface MarkEntryInput {
  studentId: string;
  studentUid: string;
  obtainedMarks: number;
  existingRecord?: MarkRecord;
}

export async function saveExamMarksBatch(params: {
  exam: ExamRecord;
  entries: MarkEntryInput[];
  actorRole: 'admin' | 'teacher';
  actorUid: string;
  lockOnSave: boolean;
}): Promise<number> {
  const {exam, entries, actorRole, actorUid, lockOnSave} = params;
  const effectiveTeacherUid =
    actorRole === 'teacher' ? actorUid : exam.teacherUid || actorUid;

  if (!VALID_ID_REGEX.test(exam.id) || !VALID_ID_REGEX.test(effectiveTeacherUid)) {
    throw new Error('Valid exam and assigned faculty UID are required.');
  }

  const createBatch = writeBatch(db);
  const createIdsToLock: Array<{id: string; obtainedMarks: number; gradeLetter: string; gradePoint: number}> = [];
  let createCount = 0;

  const updateBatch = writeBatch(db);
  let updateCount = 0;

  for (const entry of entries) {
    if (!VALID_ID_REGEX.test(entry.studentId)) continue;
    const cleanObtained = Math.min(
      exam.maxMarks,
      Math.max(0, Math.round(Number(entry.obtainedMarks) * 100) / 100),
    );
    const {gradeLetter, gradePoint} = computeGradeFromMarks(cleanObtained, exam.maxMarks);

    if (!entry.existingRecord) {
      const markId = buildMarkDocId(exam.id, entry.studentId);
      // Firestore rule requires teachers creating marks to start with isLocked=false and isPublished=false
      const initialLocked = actorRole === 'admin' ? lockOnSave : false;
      createBatch.set(doc(db, 'marks', markId), {
        examId: exam.id,
        subjectId: exam.subjectId,
        studentId: entry.studentId,
        studentUid: (entry.studentUid || '').slice(0, FIELD_LIMITS.uidMax),
        teacherUid: effectiveTeacherUid,
        obtainedMarks: cleanObtained,
        maxMarks: exam.maxMarks,
        gradeLetter,
        gradePoint,
        isPublished: false,
        isLocked: initialLocked,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createCount++;
      if (actorRole === 'teacher' && lockOnSave) {
        createIdsToLock.push({id: markId, obtainedMarks: cleanObtained, gradeLetter, gradePoint});
      }
    } else {
      const rec = entry.existingRecord;
      if (actorRole === 'teacher' && rec.isLocked) {
        continue; // Teachers cannot modify already-locked marks
      }
      const nextLocked = lockOnSave ? true : rec.isLocked;
      const changed =
        rec.obtainedMarks !== cleanObtained ||
        rec.gradeLetter !== gradeLetter ||
        rec.gradePoint !== gradePoint ||
        rec.isLocked !== nextLocked;

      if (!changed) continue;

      if (actorRole === 'teacher') {
        // Teacher updates must only touch these 5 keys per firestore.rules
        updateBatch.update(doc(db, 'marks', rec.id), {
          obtainedMarks: cleanObtained,
          gradeLetter,
          gradePoint,
          isLocked: nextLocked,
          updatedAt: serverTimestamp(),
        });
      } else {
        updateBatch.update(doc(db, 'marks', rec.id), {
          obtainedMarks: cleanObtained,
          gradeLetter,
          gradePoint,
          isLocked: nextLocked,
          studentUid: (entry.studentUid || rec.studentUid || '').slice(0, FIELD_LIMITS.uidMax),
          updatedAt: serverTimestamp(),
        });
      }
      updateCount++;
    }
  }

  try {
    if (createCount > 0) {
      await createBatch.commit();
    }
    if (updateCount > 0) {
      await updateBatch.commit();
    }
    // Second pass for teachers locking newly created docs
    if (createIdsToLock.length > 0) {
      const lockBatch = writeBatch(db);
      for (const item of createIdsToLock) {
        lockBatch.update(doc(db, 'marks', item.id), {
          obtainedMarks: item.obtainedMarks,
          gradeLetter: item.gradeLetter,
          gradePoint: item.gradePoint,
          isLocked: true,
          updatedAt: serverTimestamp(),
        });
      }
      await lockBatch.commit();
    }
    return createCount + updateCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'marks-batch');
  }
}

export async function adminSetExamMarksStatus(params: {
  records: MarkRecord[];
  isPublished: boolean;
  isLocked: boolean;
}): Promise<number> {
  const {records, isPublished, isLocked} = params;
  const batch = writeBatch(db);
  let count = 0;

  for (const rec of records) {
    if (rec.isPublished === isPublished && rec.isLocked === isLocked) continue;
    batch.update(doc(db, 'marks', rec.id), {
      isPublished,
      isLocked,
      updatedAt: serverTimestamp(),
    });
    count++;
  }

  if (count === 0) return 0;

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'marks-publish');
  }
}

export async function deleteMarkRecord(markId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(markId)) {
    throw new Error('Invalid mark record ID.');
  }
  const path = `marks/${markId}`;
  try {
    await deleteDoc(doc(db, 'marks', markId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
