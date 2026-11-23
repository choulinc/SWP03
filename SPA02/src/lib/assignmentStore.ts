/** Firestore 存取：每位使用者的作業存在 users/{uid}/assignments。 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Assignment, AssignmentInput } from './assignments';

const assignmentsOf = (uid: string) => collection(db, 'users', uid, 'assignments');
const assignmentDoc = (uid: string, id: string) => doc(db, 'users', uid, 'assignments', id);

export function watchAssignments(uid: string, onChange: (items: Assignment[]) => void, onError: (error: Error) => void) {
  return onSnapshot(
    assignmentsOf(uid),
    (snapshot) => onChange(snapshot.docs.map(toAssignment)),
    onError,
  );
}

export function addAssignment(uid: string, input: AssignmentInput) {
  return addDoc(assignmentsOf(uid), { ...input, done: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export function updateAssignment(uid: string, id: string, input: AssignmentInput) {
  return updateDoc(assignmentDoc(uid, id), { ...input, updatedAt: serverTimestamp() });
}

export function setAssignmentDone(uid: string, id: string, done: boolean) {
  return updateDoc(assignmentDoc(uid, id), { done, updatedAt: serverTimestamp() });
}

export function deleteAssignment(uid: string, id: string) {
  return deleteDoc(assignmentDoc(uid, id));
}

// 剛寫入、尚未取得伺服器時間的文件，時間先以現在估計，確保排序穩定。
function toAssignment(snapshot: QueryDocumentSnapshot<DocumentData>): Assignment {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id,
    title: data.title,
    course: data.course ?? '',
    dueDate: data.dueDate ?? null,
    done: Boolean(data.done),
    createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
  };
}
