import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-homework-list',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

function validAssignment(overrides: Record<string, unknown> = {}) {
  return {
    title: '期中報告',
    course: '人工智慧應用開發實務',
    dueDate: '2026-12-01',
    done: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const guest = () => env.unauthenticatedContext().firestore();
const aliceDoc = (db: ReturnType<typeof alice>) => doc(db, 'users/alice/assignments/a1');

async function seedAliceAssignment() {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/alice/assignments/a1'), validAssignment());
  });
}

describe('owner access', () => {
  it('lets a user create, read, list, update and delete their own assignment', async () => {
    const db = alice();
    await assertSucceeds(setDoc(aliceDoc(db), validAssignment()));
    await assertSucceeds(getDoc(aliceDoc(db)));
    await assertSucceeds(getDocs(collection(db, 'users/alice/assignments')));
    await assertSucceeds(updateDoc(aliceDoc(db), { done: true, updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(aliceDoc(db)));
  });

  it('accepts an assignment with no course and no due date', async () => {
    await assertSucceeds(setDoc(aliceDoc(alice()), validAssignment({ course: '', dueDate: null })));
  });
});

describe('other users and guests', () => {
  it('blocks another signed-in user from reading, listing, writing or deleting', async () => {
    await seedAliceAssignment();
    const db = bob();
    await assertFails(getDoc(aliceDoc(db)));
    await assertFails(getDocs(collection(db, 'users/alice/assignments')));
    await assertFails(setDoc(doc(db, 'users/alice/assignments/b1'), validAssignment()));
    await assertFails(updateDoc(aliceDoc(db), { done: true, updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(aliceDoc(db)));
  });

  it('blocks signed-out visitors entirely', async () => {
    await seedAliceAssignment();
    await assertFails(getDoc(aliceDoc(guest())));
    await assertFails(setDoc(doc(guest(), 'users/alice/assignments/g1'), validAssignment()));
  });

  it('denies every path outside a user\'s own assignments', async () => {
    await assertFails(setDoc(doc(alice(), 'users/alice'), { name: 'Alice' }));
    await assertFails(setDoc(doc(alice(), 'public/notes'), { text: 'hi' }));
  });
});

describe('field validation', () => {
  it.each([
    ['an empty title', { title: '' }],
    ['a whitespace-only title', { title: '   ' }],
    ['a title over 100 characters', { title: 'x'.repeat(101) }],
    ['a course over 50 characters', { course: 'x'.repeat(51) }],
    ['a malformed due date', { dueDate: '2026/12/01' }],
    ['a non-boolean done flag', { done: 'yes' }],
    ['a client-chosen timestamp', { createdAt: new Date(0) }],
    ['an extra field', { owner: 'bob' }],
  ])('rejects %s', async (_label, overrides) => {
    await assertFails(setDoc(aliceDoc(alice()), validAssignment(overrides)));
  });

  it('rejects a missing field', async () => {
    const { course: _course, ...withoutCourse } = validAssignment();
    await assertFails(setDoc(aliceDoc(alice()), withoutCourse));
  });

  it('keeps createdAt unchanged on update', async () => {
    await seedAliceAssignment();
    await assertFails(updateDoc(aliceDoc(alice()), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });

  it('requires updatedAt to be refreshed on update', async () => {
    await seedAliceAssignment();
    await assertFails(updateDoc(aliceDoc(alice()), { done: true }));
  });
});
