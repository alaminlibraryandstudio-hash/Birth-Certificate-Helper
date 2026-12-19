import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  type ApplicationStatus,
  type BirthApplicationFields,
  type BirthApplicationRecord,
  sanitizeFieldsForFirestore,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const COLLECTION_NAME = 'applications';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function docToRecord(id: string, data: Record<string, unknown>): BirthApplicationRecord {
  const str = (key: string): string => (typeof data[key] === 'string' ? (data[key] as string) : '');
  const genderRaw = str('applicantGender');
  const applicantGender =
    genderRaw === 'পুরুষ' || genderRaw === 'মহিলা' || genderRaw === 'অন্যান্য' ? genderRaw : '';
  const statusRaw = str('status');
  const status: ApplicationStatus = statusRaw === 'submitted' ? 'submitted' : 'draft';

  return {
    id,
    ownerId: str('ownerId'),
    applicantNameBn: str('applicantNameBn'),
    applicantNameEn: str('applicantNameEn'),
    childOrder: str('childOrder'),
    applicantDob: str('applicantDob'),
    applicantNid: str('applicantNid'),
    applicantGender,
    fatherNameBn: str('fatherNameBn'),
    fatherNameEn: str('fatherNameEn'),
    fatherDob: str('fatherDob'),
    fatherNid: str('fatherNid'),
    fatherBrn: str('fatherBrn'),
    motherNameBn: str('motherNameBn'),
    motherNameEn: str('motherNameEn'),
    motherDob: str('motherDob'),
    motherNid: str('motherNid'),
    motherBrn: str('motherBrn'),
    divisionBn: str('divisionBn'),
    divisionEn: str('divisionEn'),
    districtBn: str('districtBn'),
    districtEn: str('districtEn'),
    upazilaBn: str('upazilaBn'),
    upazilaEn: str('upazilaEn'),
    wardNo: str('wardNo'),
    unionBn: str('unionBn'),
    unionEn: str('unionEn'),
    postOfficeBn: str('postOfficeBn'),
    postOfficeEn: str('postOfficeEn'),
    postCode: str('postCode'),
    villageBn: str('villageBn'),
    villageEn: str('villageEn'),
    houseRoadBn: str('houseRoadBn'),
    houseRoadEn: str('houseRoadEn'),
    notes: str('notes'),
    status,
    docCount: typeof data.docCount === 'number' ? data.docCount : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function listUserApplications(uid: string): Promise<BirthApplicationRecord[]> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snapshot = await getDocs(q);
    const records = snapshot.docs.map((snap) =>
      docToRecord(snap.id, snap.data() as Record<string, unknown>),
    );
    return records.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function createApplication(
  fields: BirthApplicationFields,
  docCount: number,
  status: ApplicationStatus = 'draft',
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('সংরক্ষণ করতে অনুগ্রহ করে আগে Google দিয়ে সাইন ইন করুন।');
  }
  const clean = sanitizeFieldsForFirestore(fields);
  const safeDocCount = Math.min(20, Math.max(0, Math.floor(docCount)));
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ownerId: uid,
      ...clean,
      status,
      docCount: safeDocCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

export async function updateApplication(
  id: string,
  fields: BirthApplicationFields,
  docCount: number,
  status: ApplicationStatus,
): Promise<void> {
  const clean = sanitizeFieldsForFirestore(fields);
  const safeDocCount = Math.min(20, Math.max(0, Math.floor(docCount)));
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...clean,
      status,
      docCount: safeDocCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateApplicationStatus(
  id: string,
  status: ApplicationStatus,
): Promise<void> {
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApplication(id: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
