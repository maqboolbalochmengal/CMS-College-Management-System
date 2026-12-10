import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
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
import {
  auth,
  db,
  emailToInviteId,
  googleProvider,
  handleFirestoreError,
  isBootstrapAdminEmail,
  OperationType,
} from './client';
import {
  AcademicSemester,
  BSProgram,
  CollegeSettings,
  FIELD_LIMITS,
  LanguageCode,
  PortalNotification,
  RoleInvite,
  UserProfile,
  UserRole,
  UserStatus,
  VALID_ID_REGEX,
} from '../types/cms';

export interface BackendSessionStatus {
  verified: boolean;
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

const inFlightProfileResolutions = new Map<string, Promise<UserProfile>>();

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export function formatFirebaseAuthError(
  err: unknown,
  language: LanguageCode,
): {message: string; isPopupBlocked: boolean} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
    return {
      isPopupBlocked: true,
      message:
        language === 'ur'
          ? 'براؤزر نے سائن ان پاپ اپ ونڈو بلاک کر دی ہے۔ پاپ اپ کی اجازت دیں یا نیچے دیے گئے ری ڈائریکٹ بٹن سے سائن ان کریں۔'
          : 'Your browser blocked the Google sign-in popup. Please allow popups for this site or use Redirect Sign-In below.',
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      isPopupBlocked: false,
      message:
        language === 'ur'
          ? 'سائن ان ونڈو مکمل ہونے سے پہلے بند ہو گئی۔ دوبارہ کوشش کریں۔'
          : 'The sign-in window was closed before completing. Please try again.',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      isPopupBlocked: false,
      message:
        language === 'ur'
          ? 'یہ ڈومین فائربیس آتھ میں مجاز نہیں ہے۔ براہ کرم فائربیس کنسول میں اس ڈومین کو Authorized Domains میں شامل کریں۔'
          : 'This domain is not authorized in Firebase Authentication. Add the current domain in Firebase Console -> Authentication -> Settings -> Authorized domains.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      isPopupBlocked: false,
      message:
        language === 'ur'
          ? 'انٹرنیٹ یا نیٹ ورک کنکشن کا مسئلہ ہے۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔'
          : 'Network error during Google sign-in. Please check your connection and try again.',
    };
  }

  return {
    isPopupBlocked: false,
    message: rawMessage || (language === 'ur' ? 'سائن ان ناکام ہو گیا۔' : 'Failed to sign in with Google.'),
  };
}

function clearCachedAuthStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('firebase:') || k.includes('firebaseLocalStorage'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
  try {
    const sessionKeys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && (k.startsWith('firebase:') || k.includes('firebase'))) {
        sessionKeys.push(k);
      }
    }
    sessionKeys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}

export async function resetAuthSession(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Continue clearing local storage even if signOut fails offline
  }
  clearCachedAuthStorage();
}

export async function signOutPortal(): Promise<void> {
  await resetAuthSession();
}

export async function verifyBackendToken(firebaseUser: User): Promise<BackendSessionStatus | null> {
  try {
    const idToken = await firebaseUser.getIdToken();
    const res = await fetch('/api/auth/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as BackendSessionStatus;
  } catch {
    return null;
  }
}

export async function resolveOrCreateUserProfile(
  firebaseUser: User,
  defaultLanguage: LanguageCode,
): Promise<UserProfile> {
  const existingTask = inFlightProfileResolutions.get(firebaseUser.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const userPath = `users/${firebaseUser.uid}`;
    let existingSnap;
    try {
      existingSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    if (existingSnap.exists()) {
      return existingSnap.data() as UserProfile;
    }

  const email = (firebaseUser.email || '').trim().toLowerCase();
  const displayName = (firebaseUser.displayName || email.split('@')[0] || 'College User').slice(
    0,
    FIELD_LIMITS.displayNameMax,
  );

  let assignedRole: UserRole = 'pending';
  let assignedStatus: UserStatus = 'pending';
  let inviteDepartment: string | undefined;
  let matchedInviteId: string | null = null;

  if (isBootstrapAdminEmail(email) && firebaseUser.emailVerified) {
    assignedRole = 'admin';
    assignedStatus = 'active';
  } else if (email && firebaseUser.emailVerified) {
    const inviteId = emailToInviteId(email);
    try {
      const inviteSnap = await getDoc(doc(db, 'roleInvites', inviteId));
      if (inviteSnap.exists()) {
        const invite = inviteSnap.data() as RoleInvite;
        if (invite.status === 'pending' && invite.email.toLowerCase() === email) {
          assignedRole = invite.role;
          assignedStatus = 'active';
          inviteDepartment = invite.department;
          matchedInviteId = inviteId;
        }
      }
    } catch {
      // No pre-approved invite found or readable; continue as pending
    }
  }

  const payload: UserProfile = {
    uid: firebaseUser.uid,
    email: email.slice(0, FIELD_LIMITS.emailMax),
    displayName,
    role: assignedRole,
    status: assignedStatus,
    preferredLanguage: defaultLanguage,
    ...(inviteDepartment ? {department: inviteDepartment.slice(0, FIELD_LIMITS.departmentMax)} : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', firebaseUser.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  if (matchedInviteId) {
    try {
      await updateDoc(doc(db, 'roleInvites', matchedInviteId), {
        status: 'claimed',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking if already updated
    }
  }

  try {
    const createdSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
    return (createdSnap.data() as UserProfile) || payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
  })();

  inFlightProfileResolutions.set(firebaseUser.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfileResolutions.delete(firebaseUser.uid);
  }
}

export async function updateOwnPreferences(
  uid: string,
  updates: {preferredLanguage?: LanguageCode; displayName?: string; phone?: string},
): Promise<void> {
  const path = `users/${uid}`;
  const cleanUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.preferredLanguage) {
    cleanUpdates.preferredLanguage = updates.preferredLanguage;
  }
  if (typeof updates.displayName === 'string' && updates.displayName.trim().length > 0) {
    cleanUpdates.displayName = updates.displayName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  }
  if (typeof updates.phone === 'string') {
    cleanUpdates.phone = updates.phone.trim().slice(0, FIELD_LIMITS.phoneMax);
  }
  try {
    await updateDoc(doc(db, 'users', uid), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCollegeSettings(): Promise<CollegeSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'college'));
    return snap.exists() ? (snap.data() as CollegeSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/college');
  }
}

export async function saveCollegeSettings(
  adminUid: string,
  data: Omit<CollegeSettings, 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'college'), {
      collegeNameEn: data.collegeNameEn.trim().slice(0, FIELD_LIMITS.collegeNameMax),
      collegeNameUr: data.collegeNameUr.trim().slice(0, FIELD_LIMITS.collegeNameMax),
      cityEn: (data.cityEn || '').trim().slice(0, FIELD_LIMITS.departmentMax),
      cityUr: (data.cityUr || '').trim().slice(0, FIELD_LIMITS.departmentMax),
      currentAcademicSession: data.currentAcademicSession.trim().slice(0, FIELD_LIMITS.sessionMax),
      passingGpa: Number(data.passingGpa),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/college');
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('email'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRole(
  targetUid: string,
  role: UserRole,
  status: UserStatus,
  department?: string,
  linkedRecordId?: string,
): Promise<void> {
  const path = `users/${targetUid}`;
  const payload: Record<string, unknown> = {
    role,
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof department === 'string') {
    payload.department = department.trim().slice(0, FIELD_LIMITS.departmentMax);
  }
  if (typeof linkedRecordId === 'string' && linkedRecordId.trim().length > 0) {
    payload.linkedRecordId = linkedRecordId.trim().slice(0, FIELD_LIMITS.uidMax);
  }
  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listRoleInvites(): Promise<RoleInvite[]> {
  try {
    const q = query(collection(db, 'roleInvites'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RoleInvite);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roleInvites');
  }
}

export async function createRoleInvite(
  adminUid: string,
  input: {email: string; fullName: string; role: 'admin' | 'teacher' | 'student'; department?: string},
  targetStatus: 'pending' | 'claimed' = 'pending',
): Promise<void> {
  const cleanEmail = input.email.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const inviteId = emailToInviteId(cleanEmail);
  const path = `roleInvites/${inviteId}`;
  const cleanName = input.fullName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const cleanDept = input.department?.trim().slice(0, FIELD_LIMITS.departmentMax);

  try {
    const ref = doc(db, 'roleInvites', inviteId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        fullName: cleanName,
        role: input.role,
        ...(cleanDept ? {department: cleanDept} : {}),
        status: targetStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        inviteId,
        email: cleanEmail,
        fullName: cleanName,
        role: input.role,
        ...(cleanDept ? {department: cleanDept} : {}),
        status: targetStatus,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reactivateRoleInvite(
  inviteId: string,
  role?: 'admin' | 'teacher' | 'student',
  status: 'pending' | 'claimed' = 'pending',
): Promise<void> {
  const path = `roleInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'roleInvites', inviteId), {
      status,
      ...(role ? {role} : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRoleInvite(inviteId: string): Promise<void> {
  const path = `roleInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'roleInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function revokeRoleInvite(inviteId: string): Promise<void> {
  const path = `roleInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'roleInvites', inviteId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SyncPortalAccessParams {
  role: 'teacher' | 'student';
  recordId: string;
  fullName: string;
  email: string;
  department?: string;
  userUid?: string;
  isInactive: boolean;
  createInviteIfMissing?: boolean;
}

export async function syncPortalAccessForRecord(
  adminUid: string,
  params: SyncPortalAccessParams,
): Promise<string | undefined> {
  const cleanEmail = (params.email || '').trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const cleanName = (params.fullName || '').trim().slice(0, FIELD_LIMITS.displayNameMax);
  const cleanDept = (params.department || '').trim().slice(0, FIELD_LIMITS.departmentMax);
  const candidateUid = (params.userUid || '').trim().slice(0, FIELD_LIMITS.uidMax);

  let matchedUser: UserProfile | null = null;

  if (candidateUid && VALID_ID_REGEX.test(candidateUid)) {
    try {
      const snap = await getDoc(doc(db, 'users', candidateUid));
      if (snap.exists()) {
        matchedUser = snap.data() as UserProfile;
      }
    } catch {
      // Non-blocking lookup
    }
  }

  if (!matchedUser && cleanEmail.length >= 3) {
    try {
      const q = query(collection(db, 'users'), where('email', '==', cleanEmail), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        matchedUser = snap.docs[0].data() as UserProfile;
      }
    } catch {
      // Non-blocking lookup
    }
  }

  const matchedUid = matchedUser?.uid;

  if (matchedUser && matchedUser.role !== 'admin' && matchedUser.uid !== adminUid) {
    const nextUserRole: UserRole = params.role;
    const nextUserStatus: UserStatus = params.isInactive ? 'suspended' : 'active';
    const userUpdates: Record<string, unknown> = {
      role: nextUserRole,
      status: nextUserStatus,
      linkedRecordId: params.recordId.slice(0, FIELD_LIMITS.uidMax),
      updatedAt: serverTimestamp(),
    };
    if (cleanDept) {
      userUpdates.department = cleanDept;
    }
    try {
      await updateDoc(doc(db, 'users', matchedUser.uid), userUpdates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${matchedUser.uid}`);
    }
  }

  if (cleanEmail.length >= 3 && cleanName.length >= 1) {
    const inviteId = emailToInviteId(cleanEmail);
    const inviteRef = doc(db, 'roleInvites', inviteId);
    const path = `roleInvites/${inviteId}`;
    try {
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists()) {
        const existingInvite = inviteSnap.data() as RoleInvite;
        if (existingInvite.role !== 'admin') {
          const nextInviteStatus: RoleInvite['status'] = params.isInactive
            ? 'revoked'
            : matchedUid
              ? 'claimed'
              : 'pending';
          await updateDoc(inviteRef, {
            fullName: cleanName,
            role: params.role,
            ...(cleanDept ? {department: cleanDept} : {}),
            status: nextInviteStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (params.createInviteIfMissing && !params.isInactive) {
        const nextInviteStatus: RoleInvite['status'] = matchedUid ? 'claimed' : 'pending';
        await setDoc(inviteRef, {
          inviteId,
          email: cleanEmail,
          fullName: cleanName,
          role: params.role,
          ...(cleanDept ? {department: cleanDept} : {}),
          status: nextInviteStatus,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return matchedUid;
}

export async function listActivePrograms(isAdminUser: boolean): Promise<BSProgram[]> {
  try {
    const q = isAdminUser
      ? query(collection(db, 'programs'), limit(30))
      : query(collection(db, 'programs'), where('isActive', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<BSProgram, 'id'>)}));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'programs');
  }
}

export async function listActiveSemesters(isAdminUser: boolean): Promise<AcademicSemester[]> {
  try {
    const q = isAdminUser
      ? query(collection(db, 'semesters'), limit(24))
      : query(collection(db, 'semesters'), where('status', '!=', 'archived'), limit(24));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AcademicSemester, 'id'>)}));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'semesters');
  }
}

function notificationMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as {toMillis: () => number}).toMillis === 'function'
  ) {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

export async function listNotificationsForRole(
  role: UserRole,
  isAdminUser: boolean,
): Promise<PortalNotification[]> {
  try {
    if (isAdminUser) {
      const q = query(collection(db, 'notifications'), limit(50));
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<PortalNotification, 'id'>)}));
      return items.sort((a, b) => notificationMillis(b.createdAt) - notificationMillis(a.createdAt));
    }
    const q = query(
      collection(db, 'notifications'),
      where('targetRole', 'in', ['all', role === 'pending' ? 'student' : role]),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<PortalNotification, 'id'>)}));
    return items.sort((a, b) => notificationMillis(b.createdAt) - notificationMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchCollectionCountsForAdmin(): Promise<{
  users: number;
  programs: number;
  students: number;
  teachers: number;
  admissions: number;
  exams: number;
}> {
  try {
    const [usersC, programsC, studentsC, teachersC, admissionsC, examsC] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'programs')),
      getCountFromServer(collection(db, 'students')),
      getCountFromServer(collection(db, 'teachers')),
      getCountFromServer(collection(db, 'admissions')),
      getCountFromServer(collection(db, 'exams')),
    ]);
    return {
      users: usersC.data().count,
      programs: programsC.data().count,
      students: studentsC.data().count,
      teachers: teachersC.data().count,
      admissions: admissionsC.data().count,
      exams: examsC.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-counts');
  }
}

export async function initializeCollegeStructure(adminUid: string): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'settings', 'college'), {
    collegeNameEn: 'Al-Qalam Government BS College',
    collegeNameUr: 'القلم گورنمنٹ بی ایس کالج',
    cityEn: 'Quetta',
    cityUr: 'کوئٹہ',
    currentAcademicSession: 'Fall 2026',
    passingGpa: 2.0,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });

  const starterPrograms = [
    {
      id: 'bs-cs',
      code: 'BS-CS',
      nameEn: 'BS Computer Science',
      nameUr: 'بی ایس کمپیوٹر سائنس',
      department: 'Computer Science',
      totalSemesters: 8,
      totalCreditHours: 132,
    },
    {
      id: 'bs-eng',
      code: 'BS-ENG',
      nameEn: 'BS English Literature',
      nameUr: 'بی ایس انگریزی ادب',
      department: 'English & Humanities',
      totalSemesters: 8,
      totalCreditHours: 128,
    },
    {
      id: 'bs-math',
      code: 'BS-MATH',
      nameEn: 'BS Mathematics',
      nameUr: 'بی ایس ریاضی',
      department: 'Mathematical Sciences',
      totalSemesters: 8,
      totalCreditHours: 130,
    },
  ];

  for (const prog of starterPrograms) {
    batch.set(doc(db, 'programs', prog.id), {
      code: prog.code,
      nameEn: prog.nameEn,
      nameUr: prog.nameUr,
      department: prog.department,
      totalSemesters: prog.totalSemesters,
      totalCreditHours: prog.totalCreditHours,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'semesters', 'fall-2026-sem1'), {
    code: 'FALL-2026-S1',
    titleEn: 'Fall 2026 — Semester I',
    titleUr: 'خزاں 2026 — سمسٹر اول',
    semesterNumber: 1,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', 'welcome-fall-2026'), {
    titleEn: 'Fall 2026 Academic Session Initialized',
    titleUr: 'خزاں 2026 تعلیمی سیشن کا آغاز',
    bodyEn:
      'BS Computer Science, BS English, and BS Mathematics structures are now live in Firestore. Proceed to Stage 2 to manage student and faculty records.',
    bodyUr:
      'بی ایس کمپیوٹر سائنس، بی ایس انگریزی اور بی ایس ریاضی کے پروگرام فائرسٹور میں فعال ہو چکے ہیں۔ طلباء اور اساتذہ کے ریکارڈ کے لیے مرحلہ دوم پر جائیں۔',
    targetRole: 'all',
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init-college');
  }
}
