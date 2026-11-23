import { useState } from 'react';
import { dueStatus, type Assignment } from '../lib/assignments';

type Props = {
  assignment: Assignment;
  today: string;
  isEditing: boolean;
  onToggle: (done: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
};

const STATUS_LABEL = { overdue: '已逾期', today: '今天', upcoming: '', none: '' } as const;

export function AssignmentItem({ assignment, today, isEditing, onToggle, onEdit, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const status = assignment.done ? 'none' : dueStatus(assignment.dueDate, today);

  return (
    <li className={`assignment${assignment.done ? ' is-done' : ''}${isEditing ? ' is-editing' : ''}`}>
      <input
        type="checkbox"
        className="assignment-check"
        checked={assignment.done}
        onChange={(event) => onToggle(event.target.checked)}
        aria-label={`${assignment.done ? '標示為未完成' : '標示為完成'}：${assignment.title}`}
      />
      <div className="assignment-body">
        <p className="assignment-title">{assignment.title}</p>
        <p className="assignment-meta">
          {assignment.course && <span className="course">{assignment.course}</span>}
          {assignment.dueDate && (
            <span className={`due due-${status}`}>
              {assignment.dueDate}
              {STATUS_LABEL[status] && <strong>{STATUS_LABEL[status]}</strong>}
            </span>
          )}
        </p>
      </div>
      {confirming ? (
        <div className="assignment-actions confirm" role="group" aria-label="確認刪除">
          <span>確定刪除？</span>
          <button type="button" className="button danger small" onClick={onDelete}>
            刪除
          </button>
          <button type="button" className="button ghost small" onClick={() => setConfirming(false)}>
            取消
          </button>
        </div>
      ) : (
        <div className="assignment-actions">
          <button type="button" className="button ghost small" onClick={onEdit}>
            編輯
          </button>
          <button type="button" className="button ghost small" onClick={() => setConfirming(true)}>
            刪除
          </button>
        </div>
      )}
    </li>
  );
}
