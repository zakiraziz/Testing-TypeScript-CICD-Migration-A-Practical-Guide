import {
  addTask,
  clearCompletedTasks,
  countActiveTasks,
  filterTasks,
  formatRelativeDueDate,
  isTaskOverdue,
  MAX_TASK_TITLE_LENGTH,
  parseTasks,
  removeTask,
  serializeTasks,
  sortTasks,
  toggleTask,
  type Task,
  type TaskFilter,
  type TaskPriority,
  updateTaskDetails
} from './core/tasks';

function getRequiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (element === null) {
    throw new Error(`Task tracker UI is missing ${selector}.`);
  }

  return element;
}

const taskForm = getRequiredElement<HTMLFormElement>('#task-form');
const taskInput = getRequiredElement<HTMLInputElement>('#task-input');
const priorityInput = getRequiredElement<HTMLSelectElement>('#task-priority');
const dueDateInput = getRequiredElement<HTMLInputElement>('#task-due-date');
const taskList = getRequiredElement<HTMLUListElement>('#task-list');
const taskSummary = getRequiredElement<HTMLParagraphElement>('#task-summary');
const emptyState = getRequiredElement<HTMLParagraphElement>('#empty-state');
const notice = getRequiredElement<HTMLParagraphElement>('#notice');
const searchInput = getRequiredElement<HTMLInputElement>('#task-search');
const clearCompletedButton =
  getRequiredElement<HTMLButtonElement>('#clear-completed');
const filterButtons = [
  ...document.querySelectorAll<HTMLButtonElement>('[data-filter]')
];

if (filterButtons.length === 0) {
  throw new Error('Task tracker UI is missing filter buttons.');
}

taskInput.maxLength = MAX_TASK_TITLE_LENGTH;

const storageKey = 'z9-task-tracker.tasks.v1';
let readOnlyMessage: string | null = null;
let tasks = loadTasks();
let activeFilter: TaskFilter = 'all';
let searchTerm = '';
let editingTaskId: string | null = null;

function loadTasks(): Task[] {
  try {
    return parseTasks(window.localStorage.getItem(storageKey));
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : 'Saved tasks could not be loaded.';
    readOnlyMessage = `${reason} Editing is disabled to protect your saved data.`;
    notice.textContent = readOnlyMessage;

    for (const control of taskForm.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLButtonElement
    >('input, select, button')) {
      control.disabled = true;
    }

    clearCompletedButton.disabled = true;
    return [];
  }
}

function canWriteTasks(): boolean {
  if (readOnlyMessage === null) {
    return true;
  }

  notice.textContent = readOnlyMessage;
  return false;
}

function saveTasks(): void {
  if (!canWriteTasks()) {
    return;
  }

  try {
    window.localStorage.setItem(storageKey, serializeTasks(tasks));
    notice.textContent = '';
  } catch {
    notice.textContent =
      'Changes could not be saved in this browser. They will be lost when you leave this page.';
  }
}

function createPrioritySelect(
  priority: TaskPriority,
  label: string
): HTMLSelectElement {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);

  for (const value of ['low', 'medium', 'high'] as const) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = `${value[0]?.toUpperCase()}${value.slice(1)}`;
    select.append(option);
  }

  select.value = priority;
  return select;
}

function readPriority(value: string): TaskPriority {
  if (value === 'low' || value === 'medium' || value === 'high') {
    return value;
  }

  throw new Error('Choose a valid priority.');
}

function getLocalDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDueDate(dueDate: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
    new Date(`${dueDate}T12:00:00`)
  );
}

function renderTasks(): void {
  const visibleTasks = sortTasks(filterTasks(tasks, activeFilter, searchTerm));
  const today = getLocalDate();
  taskList.replaceChildren();

  for (const task of visibleTasks) {
    const item = document.createElement('li');
    item.className = 'task-item';

    if (task.id === editingTaskId) {
      const editForm = document.createElement('form');
      editForm.className = 'edit-form';

      const editInput = document.createElement('input');
      editInput.className = 'edit-input';
      editInput.type = 'text';
      editInput.value = task.title;
      editInput.maxLength = MAX_TASK_TITLE_LENGTH;
      editInput.required = true;
      editInput.setAttribute('aria-label', 'Edit task title');

      const editPriority = createPrioritySelect(task.priority, 'Edit task priority');
      const editDueDate = document.createElement('input');
      editDueDate.type = 'date';
      editDueDate.value = task.dueDate ?? '';
      editDueDate.setAttribute('aria-label', 'Edit task due date');

      const saveButton = document.createElement('button');
      saveButton.type = 'submit';
      saveButton.textContent = 'Save';

      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'cancel-button';
      cancelButton.textContent = 'Cancel';
      cancelButton.addEventListener('click', () => {
        editingTaskId = null;
        renderTasks();
      });

      editForm.addEventListener('submit', (event) => {
        event.preventDefault();

        if (!canWriteTasks()) {
          return;
        }

        try {
          tasks = updateTaskDetails(tasks, task.id, {
            title: editInput.value,
            priority: readPriority(editPriority.value),
            dueDate: editDueDate.value || null
          });
          editingTaskId = null;
          saveTasks();
          renderTasks();
        } catch (error) {
          notice.textContent =
            error instanceof Error ? error.message : 'The task could not be updated.';
          editInput.focus();
        }
      });

      editForm.append(editInput, editPriority, editDueDate, saveButton, cancelButton);
      item.append(editForm);
      taskList.append(item);
      editInput.focus();
      continue;
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', `Mark "${task.title}" completed`);
    checkbox.addEventListener('change', () => {
      if (!canWriteTasks()) {
        return;
      }

      tasks = toggleTask(tasks, task.id);
      saveTasks();
      renderTasks();
    });

    const title = document.createElement('span');
    title.className = task.completed ? 'task-title is-complete' : 'task-title';
    title.textContent = task.title;

    const details = document.createElement('div');
    details.className = 'task-details';
    const metadata = document.createElement('div');
    metadata.className = 'task-metadata';

    const priorityBadge = document.createElement('span');
    priorityBadge.className = `priority-badge priority-${task.priority}`;
    priorityBadge.textContent = `${task.priority[0]?.toUpperCase()}${task.priority.slice(1)} priority`;
    metadata.append(priorityBadge);

    if (task.dueDate !== null) {
      const dueDateBadge = document.createElement('span');
      const overdue = isTaskOverdue(task, today);
      dueDateBadge.className = overdue ? 'due-date-badge is-overdue' : 'due-date-badge';
      dueDateBadge.textContent = task.completed
        ? `Completed · Due ${formatDueDate(task.dueDate)}`
        : `${formatRelativeDueDate(task.dueDate, today)} · ${formatDueDate(task.dueDate)}`;
      metadata.append(dueDateBadge);
    }

    details.append(title, metadata);

    const editButton = document.createElement('button');
    editButton.className = 'edit-button';
    editButton.type = 'button';
    editButton.textContent = 'Edit';
    editButton.setAttribute('aria-label', `Edit "${task.title}"`);
    editButton.addEventListener('click', () => {
      editingTaskId = task.id;
      renderTasks();
    });

    const removeButton = document.createElement('button');
    removeButton.className = 'remove-button';
    removeButton.type = 'button';
    removeButton.textContent = 'Delete';
    removeButton.setAttribute('aria-label', `Delete "${task.title}"`);
    removeButton.addEventListener('click', () => {
      if (!canWriteTasks()) {
        return;
      }

      tasks = removeTask(tasks, task.id);
      saveTasks();
      renderTasks();
    });

    item.append(checkbox, details, editButton, removeButton);
    taskList.append(item);
  }

  const activeCount = countActiveTasks(tasks);
  taskSummary.textContent = `${activeCount} ${activeCount === 1 ? 'task' : 'tasks'} left`;
  emptyState.hidden = visibleTasks.length > 0;
  emptyState.textContent =
    tasks.length === 0
      ? 'No tasks yet. Add one above to get started.'
      : searchTerm.trim().length > 0
        ? `No tasks match "${searchTerm.trim()}".`
        : `No ${activeFilter} tasks.`;

  const completedCount = tasks.length - activeCount;
  clearCompletedButton.disabled = completedCount === 0;

  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter));
  }
}

taskForm.addEventListener('submit', (event) => {
  event.preventDefault();

  if (!canWriteTasks()) {
    return;
  }

  try {
    tasks = addTask(tasks, taskInput.value, crypto.randomUUID(), {
      priority: readPriority(priorityInput.value),
      dueDate: dueDateInput.value || null
    });
    taskInput.value = '';
    priorityInput.value = 'medium';
    dueDateInput.value = '';
    saveTasks();
    renderTasks();
    taskInput.focus();
  } catch (error) {
    notice.textContent =
      error instanceof Error ? error.message : 'The task could not be added.';
  }
});

for (const button of filterButtons) {
  const filter = button.dataset.filter;

  if (filter !== 'all' && filter !== 'active' && filter !== 'completed') {
    throw new Error('Task tracker has an unsupported filter.');
  }

  button.addEventListener('click', () => {
    activeFilter = filter;
    renderTasks();
  });
}

clearCompletedButton.addEventListener('click', () => {
  if (!canWriteTasks()) {
    return;
  }

  tasks = clearCompletedTasks(tasks);
  saveTasks();
  renderTasks();
});

searchInput.addEventListener('input', () => {
  searchTerm = searchInput.value;
  renderTasks();
});

renderTasks();
