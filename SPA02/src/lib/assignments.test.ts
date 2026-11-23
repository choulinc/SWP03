import { describe, expect, it } from 'vitest';
import { dueStatus, groupAssignments, localDateString, validateAssignmentInput, type Assignment } from './assignments';

function assignment(overrides: Partial<Assignment>): Assignment {
  return { id: 'a', title: '作業', course: '', dueDate: null, done: false, createdAt: 0, updatedAt: 0, ...overrides };
}

describe('validateAssignmentInput', () => {
  it('trims fields and accepts a title with no course or due date', () => {
    expect(validateAssignmentInput({ title: '  期中報告 ', course: ' ', dueDate: '' })).toEqual({
      ok: true,
      value: { title: '期中報告', course: '', dueDate: null },
    });
  });

  it('keeps a valid course and due date', () => {
    expect(validateAssignmentInput({ title: 'GAS10', course: '人工智慧應用開發實務', dueDate: '2026-12-01' })).toEqual({
      ok: true,
      value: { title: 'GAS10', course: '人工智慧應用開發實務', dueDate: '2026-12-01' },
    });
  });

  it('rejects a blank title', () => {
    expect(validateAssignmentInput({ title: '   ', course: '', dueDate: '' })).toEqual({
      ok: false,
      errors: { title: '請輸入作業名稱。' },
    });
  });

  it('rejects a title longer than 100 characters and a course longer than 50', () => {
    expect(validateAssignmentInput({ title: '字'.repeat(101), course: '課'.repeat(51), dueDate: '' })).toEqual({
      ok: false,
      errors: { title: '作業名稱最多 100 字。', course: '課程名稱最多 50 字。' },
    });
  });

  it('accepts exactly 100 and 50 characters', () => {
    const result = validateAssignmentInput({ title: '字'.repeat(100), course: '課'.repeat(50), dueDate: '' });
    expect(result.ok).toBe(true);
  });

  it('counts length the same way as the Firestore rules (an emoji counts as 2)', () => {
    expect(validateAssignmentInput({ title: '😀'.repeat(50), course: '', dueDate: '' }).ok).toBe(true);
    expect(validateAssignmentInput({ title: '😀'.repeat(51), course: '', dueDate: '' })).toEqual({
      ok: false,
      errors: { title: '作業名稱最多 100 字。' },
    });
  });

  it('rejects an impossible date', () => {
    expect(validateAssignmentInput({ title: '作業', course: '', dueDate: '2026-02-30' })).toEqual({
      ok: false,
      errors: { dueDate: '截止日期格式不正確。' },
    });
  });
});

describe('dueStatus', () => {
  const today = '2026-11-23';

  it('marks a date before today as overdue', () => {
    expect(dueStatus('2026-11-22', today)).toBe('overdue');
  });

  it('marks today as today, not overdue', () => {
    expect(dueStatus('2026-11-23', today)).toBe('today');
  });

  it('marks a later date as upcoming', () => {
    expect(dueStatus('2026-11-24', today)).toBe('upcoming');
  });

  it('reports none when there is no due date', () => {
    expect(dueStatus(null, today)).toBe('none');
  });
});

describe('groupAssignments', () => {
  it('sorts pending by due date, puts undated last and moves done items to their own list', () => {
    const items = [
      assignment({ id: 'undated', dueDate: null, createdAt: 1 }),
      assignment({ id: 'late', dueDate: '2026-12-10', createdAt: 2 }),
      assignment({ id: 'finished', dueDate: '2026-11-01', done: true, updatedAt: 5 }),
      assignment({ id: 'soon', dueDate: '2026-11-25', createdAt: 3 }),
    ];
    const grouped = groupAssignments(items);
    expect(grouped.pending.map((item) => item.id)).toEqual(['soon', 'late', 'undated']);
    expect(grouped.done.map((item) => item.id)).toEqual(['finished']);
  });

  it('orders same-day and undated items by creation time', () => {
    const items = [
      assignment({ id: 'b', dueDate: '2026-11-25', createdAt: 20 }),
      assignment({ id: 'a', dueDate: '2026-11-25', createdAt: 10 }),
      assignment({ id: 'y', dueDate: null, createdAt: 40 }),
      assignment({ id: 'x', dueDate: null, createdAt: 30 }),
    ];
    expect(groupAssignments(items).pending.map((item) => item.id)).toEqual(['a', 'b', 'x', 'y']);
  });

  it('lists the most recently completed first', () => {
    const items = [
      assignment({ id: 'old', done: true, updatedAt: 1 }),
      assignment({ id: 'new', done: true, updatedAt: 9 }),
    ];
    expect(groupAssignments(items).done.map((item) => item.id)).toEqual(['new', 'old']);
  });
});

describe('localDateString', () => {
  it('formats the local calendar date with zero padding', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
