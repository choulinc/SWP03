import { useState, type FormEvent } from 'react';
import {
  COURSE_MAX,
  TITLE_MAX,
  validateAssignmentInput,
  type Assignment,
  type AssignmentForm as FormValues,
  type AssignmentInput,
  type FieldErrors,
} from '../lib/assignments';

type Props = {
  editing: Assignment | null;
  onSubmit: (input: AssignmentInput) => Promise<void>;
  onCancelEdit: () => void;
};

const EMPTY: FormValues = { title: '', course: '', dueDate: '' };

export function AssignmentForm({ editing, onSubmit, onCancelEdit }: Props) {
  // 父元件以作業 ID 作為 key，換一筆作業時整個表單重新掛載，初始值直接來自 props。
  const [values, setValues] = useState<FormValues>(() =>
    editing ? { title: editing.title, course: editing.course, dueDate: editing.dueDate ?? '' } : EMPTY,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = validateAssignmentInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.value);
      if (!editing) setValues(EMPTY);
      setErrors({});
    } catch {
      // 錯誤訊息由頁面顯示；保留輸入內容讓使用者重試。
    } finally {
      setSaving(false);
    }
  }

  const field = (name: keyof FormValues) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: event.target.value })),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  return (
    <form className={`assignment-form${editing ? ' is-editing' : ''}`} onSubmit={submit} noValidate>
      <h2>{editing ? '修改作業' : '新增作業'}</h2>
      <label className="field">
        <span>作業名稱</span>
        <input {...field('title')} maxLength={TITLE_MAX + 20} placeholder="例如：SPA02 期末專題" autoComplete="off" />
        {errors.title && <small id="title-error" className="field-error">{errors.title}</small>}
      </label>
      <div className="field-row">
        <label className="field">
          <span>課程（選填）</span>
          <input {...field('course')} maxLength={COURSE_MAX + 20} placeholder="例如：人工智慧應用開發" autoComplete="off" />
          {errors.course && <small id="course-error" className="field-error">{errors.course}</small>}
        </label>
        <label className="field">
          <span>截止日（選填）</span>
          <input {...field('dueDate')} type="date" />
          {errors.dueDate && <small id="dueDate-error" className="field-error">{errors.dueDate}</small>}
        </label>
      </div>
      <div className="form-actions">
        {editing && (
          <button type="button" className="button ghost" onClick={onCancelEdit} disabled={saving}>
            取消
          </button>
        )}
        <button type="submit" className="button primary" disabled={saving}>
          {saving ? '儲存中…' : editing ? '儲存修改' : '新增'}
        </button>
      </div>
    </form>
  );
}
