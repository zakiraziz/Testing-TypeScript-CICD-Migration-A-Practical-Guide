export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  dueDate: string | null;
}

export interface TaskDetails {
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
}

export type TaskFilter = 'all' | 'active' | 'completed';

export const MAX_TASK_TITLE_LENGTH = 120;
const CURRENT_TASK_SCHEMA_VERSION = 1;
const priorityOrder: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2
};

export function addTask(
  tasks: Task[],
  rawTitle: string,
  id: string,
  options: { priority?: TaskPriority; dueDate?: string | null } = {}
): Task[] {
  const title = normalizeTaskTitle(rawTitle);

  if (id.trim().length === 0) {
    throw new Error('Task ID cannot be empty.');
  }

  const priority = normalizePriority(options.priority ?? 'medium');
  const dueDate = normalizeDueDate(options.dueDate);

  return [...tasks, { id, title, completed: false, priority, dueDate }];
}

export function updateTaskTitle(tasks: Task[], id: string, rawTitle: string): Task[] {
  const task = tasks.find((item) => item.id === id);

  if (task === undefined) {
    return tasks;
  }

  return updateTaskDetails(tasks, id, {
    title: rawTitle,
    priority: task.priority,
    dueDate: task.dueDate
  });
}

export function updateTaskDetails(
  tasks: Task[],
  id: string,
  details: TaskDetails
): Task[] {
  if (!tasks.some((task) => task.id === id)) {
    return tasks;
  }

  const title = normalizeTaskTitle(details.title);
  const priority = normalizePriority(details.priority);
  const dueDate = normalizeDueDate(details.dueDate);

  return tasks.map((task) =>
    task.id === id ? { ...task, title, priority, dueDate } : task
  );
}

export function toggleTask(tasks: Task[], id: string): Task[] {
  if (!tasks.some((task) => task.id === id)) {
    return tasks;
  }

  return tasks.map((task) =>
    task.id === id ? { ...task, completed: !task.completed } : task
  );
}

export function removeTask(tasks: Task[], id: string): Task[] {
  return tasks.filter((task) => task.id !== id);
}

export function clearCompletedTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => !task.completed);
}

export function filterTasks(
  tasks: Task[],
  filter: TaskFilter,
  searchTerm = ''
): Task[] {
  const normalizedSearch = searchTerm.trim().toLowerCase();

  return tasks.filter((task) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'active' && !task.completed) ||
      (filter === 'completed' && task.completed);
    const matchesSearch = task.title.toLowerCase().includes(normalizedSearch);

    return matchesFilter && matchesSearch;
  });
}

export function sortTasks(tasks: Task[]): Task[] {
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((left, right) => {
      // Keep unfinished work ahead of completed tasks.
      const completionOrder =
        Number(left.task.completed) - Number(right.task.completed);

      if (completionOrder !== 0) {
        return completionOrder;
      }

      const priorityDifference =
        priorityOrder[left.task.priority] - priorityOrder[right.task.priority];

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      const dueDateDifference = compareDueDates(
        left.task.dueDate,
        right.task.dueDate
      );

      return dueDateDifference || left.index - right.index;
    })
    .map(({ task }) => task);
}

export function countActiveTasks(tasks: Task[]): number {
  return tasks.filter((task) => !task.completed).length;
}

export function isTaskOverdue(task: Task, today: string): boolean {
  return !task.completed && task.dueDate !== null && task.dueDate < today;
}

export function formatRelativeDueDate(dueDate: string, today: string): string {
  const dayDifference = dateOrdinal(dueDate) - dateOrdinal(today);

  if (dayDifference === 0) {
    return 'Due today';
  }

  if (dayDifference === 1) {
    return 'Due tomorrow';
  }

  if (dayDifference < 0) {
    const daysOverdue = Math.abs(dayDifference);
    return `Overdue by ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'}`;
  }

  return `Due in ${dayDifference} days`;
}

export function parseTasks(serializedTasks: string | null): Task[] {
  if (serializedTasks === null) {
    return [];
  }

  const parsed: unknown = JSON.parse(serializedTasks);

  if (Array.isArray(parsed)) {
    return parseTaskList(parsed, true);
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('schemaVersion' in parsed)
  ) {
    throw new Error('Saved tasks have an invalid format.');
  }

  if (parsed.schemaVersion !== CURRENT_TASK_SCHEMA_VERSION) {
    throw new Error('Saved tasks use an unsupported schema version.');
  }

  if (!('tasks' in parsed) || !Array.isArray(parsed.tasks)) {
    throw new Error('Saved tasks have an invalid format.');
  }

  return parseTaskList(parsed.tasks, false);
}

export function serializeTasks(tasks: Task[]): string {
  return JSON.stringify({
    schemaVersion: CURRENT_TASK_SCHEMA_VERSION,
    tasks
  });
}

function parseTaskList(values: unknown[], allowLegacyFields: boolean): Task[] {
  const tasks: Task[] = [];

  for (const value of values) {
    const task = parseTask(value, allowLegacyFields);

    if (task === null) {
      throw new Error('Saved tasks have an invalid format.');
    }

    tasks.push(task);
  }

  return tasks;
}

function parseTask(value: unknown, allowLegacyFields: boolean): Task | null {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    value.id.trim().length === 0 ||
    !('title' in value) ||
    typeof value.title !== 'string' ||
    value.title.trim().length === 0 ||
    value.title.length > MAX_TASK_TITLE_LENGTH ||
    !('completed' in value) ||
    typeof value.completed !== 'boolean'
  ) {
    return null;
  }

  const priority =
    'priority' in value
      ? value.priority
      : allowLegacyFields
        ? 'medium'
        : undefined;
  const dueDate =
    'dueDate' in value ? value.dueDate : allowLegacyFields ? null : undefined;

  if (
    !isTaskPriority(priority) ||
    (dueDate !== null && (typeof dueDate !== 'string' || !isValidDateOnly(dueDate)))
  ) {
    return null;
  }

  return {
    id: value.id,
    title: value.title,
    completed: value.completed,
    priority,
    dueDate
  };
}

function isTaskPriority(value: unknown): value is TaskPriority {
  return value === 'low' || value === 'medium' || value === 'high';
}

function normalizePriority(priority: TaskPriority): TaskPriority {
  if (!isTaskPriority(priority)) {
    throw new Error('Choose a valid priority.');
  }

  return priority;
}

function normalizeDueDate(dueDate: string | null | undefined): string | null {
  if (dueDate === undefined || dueDate === null || dueDate === '') {
    return null;
  }

  if (!isValidDateOnly(dueDate)) {
    throw new Error('Choose a valid due date.');
  }

  return dueDate;
}

function compareDueDates(left: string | null, right: string | null): number {
  if (left === null && right === null) {
    return 0;
  }

  if (left === null) {
    return 1;
  }

  if (right === null) {
    return -1;
  }

  return left.localeCompare(right);
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.valueOf()) && parsedDate.toISOString().slice(0, 10) === value;
}

function dateOrdinal(value: string): number {
  if (!isValidDateOnly(value)) {
    throw new Error('Dates must be valid YYYY-MM-DD values.');
  }

  // UTC is only used to count calendar days, never to render a local date.
  return Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;
}

function normalizeTaskTitle(rawTitle: string): string {
  const title = rawTitle.trim();

  if (title.length === 0) {
    throw new Error('Task title cannot be empty.');
  }

  if (title.length > MAX_TASK_TITLE_LENGTH) {
    throw new Error(`Task title cannot exceed ${MAX_TASK_TITLE_LENGTH} characters.`);
  }

  return title;
}
