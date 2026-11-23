import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';
import { errorCode } from './lib/errors';

export type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; user: User };

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  useEffect(
    () => onAuthStateChanged(auth, (user) => setState(user ? { status: 'signedIn', user } : { status: 'signedOut' })),
    [],
  );
  return state;
}

// 手機瀏覽器常擋彈出視窗，被擋時改用整頁重新導向登入。
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = errorCode(error);
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    throw error;
  }
}

export function signOutUser() {
  return signOut(auth);
}

// 重新導向登入回來後才知道成功與否；失敗時回傳錯誤讓登入頁顯示。
export async function redirectSignInError(): Promise<boolean> {
  try {
    await getRedirectResult(auth);
    return false;
  } catch {
    return true;
  }
}
