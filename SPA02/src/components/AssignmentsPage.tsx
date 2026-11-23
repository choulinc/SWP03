import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { groupAssignments, localDateString, type Assignment, type AssignmentInput } from '../lib/assignments';
import {
  addAssignment,
  deleteAssignment,
  setAssignmentDone,
  updateAssignment,
  watchAssignments,
} from '../lib/assignmentStore';
import { errorCode } from '../lib/errors';
import { signOutUser } from '../useAuth';
import { AssignmentForm } from './AssignmentForm';
import { AssignmentItem } from './AssignmentItem';

function errorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code.includes('permission-denied')) return '沒有權限存取這筆資料，請重新登入後再試。';
  if (code.includes('unavailable') || code.includes('network')) return '目前無法連線，請檢查網路後再試。';
  return '操作沒有成功，請稍後再試。';
}

export function AssignmentsPage({ user }: { user: User }) {
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const today = useToday();

  useEffect(
    () =>
      watchAssignments(
        user.uid,
        (next) => {
          setItems(next);
          setError('');
        },
        (watchError) => setError(errorMessage(watchError)),
      ),
    [user.uid],
  );

  const { pending, done } = useMemo(() => groupAssignments(items ?? []), [items]);
  const editing = items?.find((item) => item.id === editingId) ?? null;

  // Firestore 會先寫入本機快取並立即更新畫面，伺服器確認可能很久（離線時不會回來），
  // 所以不等待寫入完成；失敗時再顯示錯誤。
  function writeReportingErrors(write: () => Promise<unknown>) {
    setError('');
    write().catch((writeError) => setError(errorMessage(writeError)));
  }

  async function save(input: AssignmentInput) {
    if (editing) {
      writeReportingErrors(() => updateAssignment(user.uid, editing.id, input));
      setEditingId(null);
    } else {
      writeReportingErrors(() => addAssignment(user.uid, input));
    }
  }

  const renderItem = (assignment: Assignment) => (
    <AssignmentItem
      key={assignment.id}
      assignment={assignment}
      today={today}
      isEditing={assignment.id === editingId}
      onToggle={(value) => writeReportingErrors(() => setAssignmentDone(user.uid, assignment.id, value))}
      onEdit={() => {
        setEditingId(assignment.id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onDelete={() => {
        if (assignment.id === editingId) setEditingId(null);
        writeReportingErrors(() => deleteAssignment(user.uid, assignment.id));
      }}
    />
  );

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">✓</span>
          作業清單
        </div>
        <div className="account">
          <span className="account-name">{user.displayName ?? user.email}</span>
          <button type="button" className="button ghost small" onClick={() => signOutUser().catch(() => setError('登出沒有成功，請再試一次。'))}>
            登出
          </button>
        </div>
      </header>

      <main className="content">
        <AssignmentForm key={editing?.id ?? 'new'} editing={editing} onSubmit={save} onCancelEdit={() => setEditingId(null)} />

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <section aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="section-title">
            待完成 <span className="count">{pending.length}</span>
          </h2>
          {items === null && error ? (
            <p className="empty">
              清單載入失敗。
              <button type="button" className="button ghost small" onClick={() => window.location.reload()}>
                重新載入
              </button>
            </p>
          ) : items === null ? (
            <p className="empty">載入中…</p>
          ) : pending.length === 0 ? (
            <p className="empty">{done.length ? '全部完成了，辛苦了！' : '還沒有作業，從上面新增第一筆吧。'}</p>
          ) : (
            <ul className="assignment-list">{pending.map(renderItem)}</ul>
          )}
        </section>

        {done.length > 0 && (
          <section aria-labelledby="done-heading">
            <h2 id="done-heading" className="section-title">
              已完成 <span className="count">{done.length}</span>
            </h2>
            <ul className="assignment-list">{done.map(renderItem)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}

// 每分鐘與切回分頁時更新「今天」，頁面開著跨過午夜時，逾期與「今天」標示也會跟著更新。
function useToday(): string {
  const [today, setToday] = useState(localDateString);
  useEffect(() => {
    const refresh = () => setToday(localDateString());
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}
