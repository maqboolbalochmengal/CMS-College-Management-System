import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './client';
import {AttendanceRecord, AttendanceStatus, FIELD_LIMITS, VALID_ID_REGEX} from '../types/cms';

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildAttendanceDocId(
  subjectId: string,
  studentId: string,
  sessionDate: string,
): string {
  const cleanDate = sessionDate.replace(/[^0-9-]/g, '').slice(0, 12);
  const hash = stableShortHash(`${subjectId}|${studentId}|${sessionDate}`);
  const candidate = `att_${cleanDate}_${studentId.slice(0, 16)}_${hash}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `att_${hash}_${Date.now()}`;
}

export async function listAllAttendanceAdmin(): Promise<AttendanceRecord[]> {
  try {
    const q = query(collection(db, 'attendance'), orderBy('sessionDate', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export async function listAttendanceForTeacher(teacherUid: string): Promise<AttendanceRecord[]> {
  try {
    const q = query(
      collection(db, 'attendance'),
      where('teacherUid', '==', teacherUid),
      limit(250),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));
    return list.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export async function listAttendanceForStudent(studentUid: string): Promise<AttendanceRecord[]> {
  try {
    const q = query(
      collection(db, 'attendance'),
      where('studentUid', '==', studentUid),
      limit(250),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));
    return list.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export interface SessionAttendanceEntry {
  studentId: string;
  studentUid: string;
  status: AttendanceStatus;
  existingRecord?: AttendanceRecord;
}

export async function saveSessionAttendanceBatch(params: {
  subjectId: string;
  teacherUid: string;
  sessionDate: string;
  entries: SessionAttendanceEntry[];
}): Promise<number> {
  const {subjectId, teacherUid, sessionDate, entries} = params;

  if (!VALID_ID_REGEX.test(subjectId) || !VALID_ID_REGEX.test(teacherUid)) {
    throw new Error('Valid subject and faculty UID are required to mark attendance.');
  }
  const cleanDate = sessionDate.trim().slice(0, 20);
  if (cleanDate.length < 8) {
    throw new Error('Please choose a valid session date.');
  }

  const batch = writeBatch(db);
  let writeCount = 0;

  for (const item of entries) {
    if (!VALID_ID_REGEX.test(item.studentId)) continue;

    if (item.existingRecord) {
      if (item.existingRecord.status === item.status) {
        continue; // Skip no-op write for quota efficiency
      }
      batch.update(doc(db, 'attendance', item.existingRecord.id), {
        status: item.status,
        updatedAt: serverTimestamp(),
      });
      writeCount++;
    } else {
      const attId = buildAttendanceDocId(subjectId, item.studentId, cleanDate);
      batch.set(doc(db, 'attendance', attId), {
        subjectId,
        teacherUid,
        studentId: item.studentId,
        studentUid: (item.studentUid || '').slice(0, FIELD_LIMITS.uidMax),
        sessionDate: cleanDate,
        status: item.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount++;
    }
  }

  if (writeCount === 0) {
    return 0;
  }

  try {
    await batch.commit();
    return writeCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance-batch');
  }
}

export async function deleteAttendanceRecord(attendanceId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(attendanceId)) {
    throw new Error('Invalid attendance record ID.');
  }
  const path = `attendance/${attendanceId}`;
  try {
    await deleteDoc(doc(db, 'attendance', attendanceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
