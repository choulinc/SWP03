import { useEffect, useState } from 'react';
import { AssignmentsPage } from './components/AssignmentsPage';
import { firebaseConfigured } from './firebase';
import { redirectSignInError, signInWithGoogle, useAuth } from './useAuth';

function SignInPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!firebaseConfigured) return;
    redirectSignInError().then((failed) => {
      if (failed) setError('登入沒有成功，請再試一次。');
    });
  }, []);

  async function signIn() {
    setBusy(true);
    setError('');
    try {
      await signInWithGoogle();
    } catch {
      setError('登入沒有成功，請再試一次。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sign-in">
      <div className="sign-in-card">
        <span className="brand-mark large" aria-hidden="true">✓</span>
        <h1>作業清單</h1>
        <p>記下每一份作業的截止日，<br />最急的永遠排在最上面。</p>
        <ul className="features">
          <li>依截止日自動排序，逾期標紅</li>
          <li>手機、電腦即時同步</li>
          <li>只有你看得到自己的作業</li>
        </ul>
        {firebaseConfigured ? (
          <button type="button" className="button primary google" onClick={signIn} disabled={busy}>
            {busy ? '登入中…' : '使用 Google 登入'}
          </button>
        ) : (
          <p className="alert">尚未設定 Firebase，請建立 .env.local。</p>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

export default function App() {
  const auth = useAuth();
  if (auth.status === 'loading') return <p className="splash">載入中…</p>;
  if (auth.status === 'signedOut') return <SignInPage />;
  return <AssignmentsPage user={auth.user} />;
}
