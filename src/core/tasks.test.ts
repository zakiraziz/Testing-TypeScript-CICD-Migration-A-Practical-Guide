import { describe, expect, it } from 'vitest';
import {
  addTask,
  clearCompletedTasks,
  countActiveTasks,
  filterTasks,
  formatRelativeDueDate,
  isTaskOverdue,
  parseTasks,
  removeTask,
  serializeTasks,
  sortTasks,
  toggleTask,
  updateTaskDetails,
  updateTaskTitle,
  type Task
} from './tasks';

const overdueTask: Task = {
  id: 'one',
  title: 'Write tests',
  completed: false,
  priority: 'high',
  dueDate: '2026-12-20'
};
const completedTask: Task = {
  id: 'two',
  title: 'Review changes',
  completed: true,
  priority: 'low',
  dueDate: null
};
const sampleTasks: Task[] = [overdueTask, completedTask];

describe('addTask', () => {
  it('trims the title and adds an active task', () => {
    expect(addTask([], '  Read the guide  ', 'new')).toEqual([
      {
        id: 'new',
        title: 'Read the guide',
        completed: false,
        priority: 'medium',
        dueDate: null
      }
    ]);
  });

  it('stores the chosen priority and due date', () => {
    expect(
      addTask([], 'Prepare release', 'new', {
        priority: 'high',
        dueDate: '2026-12-31'
      })
    ).toEqual([
      {
        id: 'new',
        title: 'Prepare release',
        completed: false,
        priority: 'high',
        dueDate: '2026-12-31'
      }
    ]);
  });

  it('rejects empty titles and IDs', () => {
    expect(() => addTask([], '  ', 'new')).toThrow('Task title cannot be empty.');
    expect(() => addTask([], 'A task', '  ')).toThrow('Task ID cannot be empty.');
  });

  it('rejects titles longer than the limit', () => {
    expect(() => addTask([], 'a'.repeat(121), 'new')).toThrow(
      'Task title cannot exceed 120 characters.'
    );
  });

  it('rejects impossible due dates', () => {
    expect(() => addTask([], 'Prepare release', 'new', {
      dueDate: '2026-02-31'
    })).toThrow('Choose a valid due date.');
  });
});

describe('task updates', () => {
  it('updates and trims a task title without changing its completion state', () => {
    expect(updateTaskTitle(sampleTasks, 'two', '  Review the release  ')).toEqual([
      overdueTask,
      {
        id: 'two',
        title: 'Review the release',
        completed: true,
        priority: 'low',
        dueDate: null
      }
    ]);
  });

  it('rejects empty and overly long replacement titles', () => {
    expect(() => updateTaskTitle(sampleTasks, 'one', '  ')).toThrow(
      'Task title cannot be empty.'
    );
    expect(() => updateTaskTitle(sampleTasks, 'one', 'a'.repeat(121))).toThrow(
      'Task title cannot exceed 120 characters.'
    );
  });

  it('returns the original tasks when the task to edit does not exist', () => {
    expect(updateTaskTitle(sampleTasks, 'missing', 'A title')).toBe(sampleTasks);
  });

  it('updates priority and due date while preserving completion state', () => {
    expect(updateTaskDetails(sampleTasks, 'two', {
      title: 'Review changes',
      priority: 'high',
      dueDate: '2026-12-25'
    })[1]).toEqual({
      id: 'two',
      title: 'Review changes',
      completed: true,
      priority: 'high',
      dueDate: '2026-12-25'
    });
  });

  it('toggles completion without mutating the original task', () => {
    const updatedTasks = toggleTask(sampleTasks, 'one');

    expect(updatedTasks[0]?.completed).toBe(true);
    expect(sampleTasks[0]?.completed).toBe(false);
  });

  it('returns the original tasks when a task to toggle is missing', () => {
    expect(toggleTask(sampleTasks, 'missing')).toBe(sampleTasks);
  });

  it('removes a task and clears completed tasks', () => {
    expect(removeTask(sampleTasks, 'one')).toEqual([sampleTasks[1]]);
    expect(clearCompletedTasks(sampleTasks)).toEqual([sampleTasks[0]]);
  });
});

describe('task queries', () => {
  it('filters by completion, searches case-insensitively, and counts active tasks', () => {
    expect(filterTasks(sampleTasks, 'active')).toEqual([sampleTasks[0]]);
    expect(filterTasks(sampleTasks, 'completed')).toEqual([sampleTasks[1]]);
    expect(filterTasks(sampleTasks, 'all')).toEqual(sampleTasks);
    expect(filterTasks(sampleTasks, 'all', 'WRITE')).toEqual([sampleTasks[0]]);
    expect(filterTasks(sampleTasks, 'active', 'review')).toEqual([]);
    expect(countActiveTasks(sampleTasks)).toBe(1);
  });

  it('treats today as on time and completed past-due tasks as not overdue', () => {
    expect(isTaskOverdue(overdueTask, '2026-12-22')).toBe(true);
    expect(isTaskOverdue(completedTask, '2026-12-22')).toBe(false);
    expect(
      isTaskOverdue({ ...overdueTask, dueDate: '2026-12-22' }, '2026-12-22')
    ).toBe(false);
    expect(
      isTaskOverdue({ ...overdueTask, completed: true }, '2026-12-22')
    ).toBe(false);
  });

  it('formats relative due dates across day and month boundaries', () => {
    expect(formatRelativeDueDate('2026-12-22', '2026-12-22')).toBe('Due today');
    expect(formatRelativeDueDate('2026-12-23', '2026-12-22')).toBe('Due tomorrow');
    expect(formatRelativeDueDate('2026-12-25', '2026-12-22')).toBe('Due in 3 days');
    expect(formatRelativeDueDate('2026-12-21', '2026-12-22')).toBe('Overdue by 1 day');
    expect(formatRelativeDueDate('2026-12-20', '2026-12-22')).toBe('Overdue by 2 days');
    expect(formatRelativeDueDate('2028-03-01', '2028-02-28')).toBe('Due in 2 days');
    expect(formatRelativeDueDate('2026-03-09', '2026-03-07')).toBe('Due in 2 days');
    expect(formatRelativeDueDate('2026-11-02', '2026-10-31')).toBe('Due in 2 days');
  });

  it('sorts active tasks by priority, due date, and original order', () => {
    const tasks: Task[] = [
      { ...completedTask, id: 'done', priority: 'high', dueDate: '2026-12-01' },
      { ...overdueTask, id: 'no-date', priority: 'high', dueDate: null },
      { ...overdueTask, id: 'later', priority: 'high', dueDate: '2026-12-31' },
      { ...overdueTask, id: 'first-same-day', priority: 'high', dueDate: '2026-12-20' },
      { ...overdueTask, id: 'second-same-day', priority: 'high', dueDate: '2026-12-20' },
      { ...overdueTask, id: 'medium', priority: 'medium', dueDate: '2026-12-10' }
    ];

    expect(sortTasks(tasks).map((task) => task.id)).toEqual([
      'first-same-day',
      'second-same-day',
      'later',
      'no-date',
      'medium',
      'done'
    ]);
    expect(tasks[0]?.id).toBe('done');
  });
});

describe('parseTasks', () => {
  it('loads an empty list when no saved value exists', () => {
    expect(parseTasks(null)).toEqual([]);
  });

  it('parses valid saved tasks', () => {
    expect(parseTasks(serializeTasks(sampleTasks))).toEqual(sampleTasks);
  });

  it('upgrades previously saved tasks with default priority and no due date', () => {
    const migratedTasks = parseTasks(
      '[{"id":"old","title":"Old task","completed":false}]'
    );
    const expectedTasks = [{
      id: 'old',
      title: 'Old task',
      completed: false,
      priority: 'medium',
      dueDate: null
    }];

    expect(migratedTasks).toEqual(expectedTasks);
    const currentSavedTasks = serializeTasks(migratedTasks);
    expect(JSON.parse(currentSavedTasks)).toEqual({
      schemaVersion: 1,
      tasks: expectedTasks
    });
    expect(parseTasks(currentSavedTasks)).toEqual(migratedTasks);
    expect(serializeTasks(parseTasks(currentSavedTasks))).toBe(currentSavedTasks);
  });

  it('rejects malformed or invalid saved data', () => {
    expect(() => parseTasks('{')).toThrow();
    expect(() => parseTasks('{"title":"not a list"}')).toThrow(
      'Saved tasks have an invalid format.'
    );
    expect(() => parseTasks('[{"id":"","title":"No ID","completed":false}]')).toThrow(
      'Saved tasks have an invalid format.'
    );
    expect(() => parseTasks(
      '[{"id":"bad","title":"Bad date","completed":false,"priority":"high","dueDate":"2026-02-31"}]'
    )).toThrow('Saved tasks have an invalid format.');
    expect(() => parseTasks(
      '[{"id":"bad","title":"Bad priority","completed":false,"priority":"urgent"}]'
    )).toThrow('Saved tasks have an invalid format.');
    expect(() => parseTasks('{"schemaVersion":2,"tasks":[]}')).toThrow(
      'Saved tasks use an unsupported schema version.'
    );
    expect(() => parseTasks(
      '{"schemaVersion":1,"tasks":[{"id":"old","title":"Old task","completed":false}]}'
    )).toThrow('Saved tasks have an invalid format.');
  });
});
