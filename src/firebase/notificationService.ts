import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './client';
import {FIELD_LIMITS, PortalNotification, VALID_ID_REGEX} from '../types/cms';

export interface NotificationInput {
  titleEn: string;
  titleUr: string;
  bodyEn: string;
  bodyUr: string;
  targetRole: 'all' | 'admin' | 'teacher' | 'student';
}

function buildNotificationDocId(): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `ntc_${Date.now()}_${rand}`;
}

function sanitizeNotificationPayload(input: NotificationInput) {
  const titleEn = input.titleEn.trim().slice(0, FIELD_LIMITS.notificationTitleMax);
  const titleUr = input.titleUr.trim().slice(0, FIELD_LIMITS.notificationTitleMax);
  const bodyEn = input.bodyEn.trim().slice(0, FIELD_LIMITS.notificationBodyMax);
  const bodyUr = input.bodyUr.trim().slice(0, FIELD_LIMITS.notificationBodyMax);

  if (titleEn.length < 2 || titleUr.length < 2 || bodyEn.length < 2 || bodyUr.length < 2) {
    throw new Error('English and Urdu titles and announcement messages are required.');
  }

  return {
    titleEn,
    titleUr,
    bodyEn,
    bodyUr,
    targetRole: input.targetRole,
  };
}

function timestampToMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as {toMillis: () => number}).toMillis === 'function') {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

export async function listAllNotificationsAdmin(): Promise<PortalNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PortalNotification, 'id'>),
    }));
    return items.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function createPortalNotification(
  adminUid: string,
  input: NotificationInput,
): Promise<string> {
  const clean = sanitizeNotificationPayload(input);
  const id = buildNotificationDocId();
  const path = `notifications/${id}`;

  try {
    await setDoc(doc(db, 'notifications', id), {
      ...clean,
      createdBy: adminUid.trim().slice(0, FIELD_LIMITS.uidMax),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePortalNotification(
  notificationId: string,
  input: NotificationInput,
): Promise<void> {
  if (!VALID_ID_REGEX.test(notificationId)) {
    throw new Error('Invalid notification ID.');
  }
  const clean = sanitizeNotificationPayload(input);
  const path = `notifications/${notificationId}`;

  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      ...clean,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePortalNotification(notificationId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(notificationId)) {
    throw new Error('Invalid notification ID.');
  }
  const path = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
