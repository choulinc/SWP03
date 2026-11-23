/** 作業的核心規則：驗證、截止狀態與排序。不依賴 React 與 Firebase，方便單元測試。 */
// 與 firestore.rules 相同：上限以 UTF-16 單位計算（String.length、規則的 size()），中文一字算 1，emoji 算 2。
export const TITLE_MAX = 100;
export const COURSE_MAX = 50;

export type Assignment = {
  id: string;
  title: string;
  course: string;
  dueDate: string | null;
  done: boolean;
  createdAt: number;
  updatedAt: number;
};

export type AssignmentInput = Pick<Assignment, 'title' | 'course' | 'dueDate'>;
export type AssignmentFormValues = { title: string; course: string; dueDate: string };
export type FieldErrors = Partial<Record<keyof AssignmentFormValues, string>>;
export type ValidationResult = { ok: true; value: AssignmentInput } | { ok: false; errors: FieldErrors };
export type DueStatus = 'overdue' | 'today' | 'upcoming' | 'none';

export function validateAssignmentInput(form: AssignmentFormValues): ValidationResult {
  const title = form.title.trim();
  const course = form.course.trim();
  const dueDate = form.dueDate.trim() || null;
  const errors: FieldErrors = {};
  if (!title) errors.title = '請輸入作業名稱。';
  else if (title.length > TITLE_MAX) errors.title = `作業名稱最多 ${TITLE_MAX} 字。`;
  if (course.length > COURSE_MAX) errors.course = `課程名稱最多 ${COURSE_MAX} 字。`;
  if (dueDate !== null && !isCalendarDate(dueDate)) errors.dueDate = '截止日期格式不正確。';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { title, course, dueDate } };
}

export function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

// 以 YYYY-MM-DD 字串比較即可，字典序與日期順序相同。
export function dueStatus(dueDate: string | null, today: string): DueStatus {
  if (!dueDate) return 'none';
  if (dueDate < today) return 'overdue';
  return dueDate === today ? 'today' : 'upcoming';
}

export function groupAssignments(items: Assignment[]): { pending: Assignment[]; done: Assignment[] } {
  const pending = items.filter((item) => !item.done).sort(comparePending);
  const done = items.filter((item) => item.done).sort((a, b) => b.updatedAt - a.updatedAt);
  return { pending, done };
}

function comparePending(a: Assignment, b: Assignment): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return a.createdAt - b.createdAt;
}

export function localDateString(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
