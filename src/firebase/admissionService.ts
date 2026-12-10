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
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './client';
import {createStudent} from './studentService';
import {AdmissionRecord, AdmissionStatus, FIELD_LIMITS, VALID_ID_REGEX} from '../types/cms';

export interface AdmissionInput {
  applicantName: string;
  email: string;
  phone?: string;
  programId: string;
  meritScore: number;
  status: AdmissionStatus;
}

function buildAdmissionDocId(applicantName: string): string {
  const slug = applicantName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 42);
  const rand = Math.random().toString(36).slice(2, 7);
  const candidate = `adm_${slug || 'applicant'}_${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate : `adm_${Date.now()}_${rand}`;
}

function sanitizeAdmissionPayload(input: AdmissionInput) {
  const applicantName = input.applicantName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const email = input.email.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const phone = (input.phone || '').trim().slice(0, FIELD_LIMITS.phoneMax);
  const programId = input.programId.trim().slice(0, FIELD_LIMITS.uidMax);
  const meritScore = Math.min(100, Math.max(0, Number(Number(input.meritScore || 0).toFixed(2))));

  if (applicantName.length < 2 || email.length < 3) {
    throw new Error('Applicant name and valid email address are required.');
  }
  if (!VALID_ID_REGEX.test(programId)) {
    throw new Error('Please select a valid BS Program.');
  }

  return {
    applicantName,
    email,
    phone,
    programId,
    meritScore,
    status: input.status,
  };
}

export async function listAdmissions(): Promise<AdmissionRecord[]> {
  try {
    const q = query(collection(db, 'admissions'), orderBy('meritScore', 'desc'), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdmissionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admissions');
  }
}

export async function createAdmission(input: AdmissionInput): Promise<string> {
  const clean = sanitizeAdmissionPayload(input);
  const admissionId = buildAdmissionDocId(clean.applicantName);
  const path = `admissions/${admissionId}`;

  try {
    await setDoc(doc(db, 'admissions', admissionId), {
      applicantName: clean.applicantName,
      email: clean.email,
      ...(clean.phone ? {phone: clean.phone} : {}),
      programId: clean.programId,
      meritScore: clean.meritScore,
      status: clean.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return admissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdmission(admissionId: string, input: AdmissionInput): Promise<void> {
  if (!VALID_ID_REGEX.test(admissionId)) {
    throw new Error('Invalid admission application ID.');
  }
  const clean = sanitizeAdmissionPayload(input);
  const path = `admissions/${admissionId}`;

  try {
    await updateDoc(doc(db, 'admissions', admissionId), {
      applicantName: clean.applicantName,
      email: clean.email,
      phone: clean.phone ? clean.phone : deleteField(),
      programId: clean.programId,
      meritScore: clean.meritScore,
      status: clean.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdmissionStatus(
  admissionId: string,
  status: AdmissionStatus,
): Promise<void> {
  if (!VALID_ID_REGEX.test(admissionId)) {
    throw new Error('Invalid admission application ID.');
  }
  const path = `admissions/${admissionId}`;
  try {
    await updateDoc(doc(db, 'admissions', admissionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdmission(admissionId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(admissionId)) {
    throw new Error('Invalid admission application ID.');
  }
  const path = `admissions/${admissionId}`;
  try {
    await deleteDoc(doc(db, 'admissions', admissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function enrollAdmissionAsStudent(
  adminUid: string,
  admission: AdmissionRecord,
  details: {
    rollNumber: string;
    fatherName: string;
    batch: string;
    userUid?: string;
    inviteToPortal?: boolean;
  },
): Promise<string> {
  const studentId = await createStudent(
    adminUid,
    {
      rollNumber: details.rollNumber,
      fullName: admission.applicantName,
      fatherName: details.fatherName,
      email: admission.email,
      phone: admission.phone || '',
      programId: admission.programId,
      currentSemester: 1,
      batch: details.batch,
      cgpa: 0,
      status: 'active',
      userUid: details.userUid || '',
    },
    {inviteToPortal: details.inviteToPortal},
  );

  await updateAdmissionStatus(admission.id, 'enrolled');
  return studentId;
}
