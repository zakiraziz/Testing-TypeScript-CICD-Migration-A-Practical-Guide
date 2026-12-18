import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'America/Los_Angeles' });

test('the user can search, edit, complete, and persist a task', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T20:00:00.000Z') });
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Task title' }).fill('Review the release plan');
  await page.getByLabel('Task priority').selectOption('high');
  await page.getByLabel('Task due date').fill('2000-01-01');
  await page.getByRole('button', { name: 'Add task' }).click();

  const task = page.getByRole('listitem');
  await expect(task).toContainText('Review the release plan');
  await expect(task).toContainText('High priority');
  await expect(task).toContainText('Overdue by');
  await expect(page.getByText('1 task left')).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('RELEASE');
  await expect(task).toContainText('Review the release plan');
  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('missing');
  await expect(page.getByText('No tasks match "missing".')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('');

  await page.getByRole('button', { name: 'Edit "Review the release plan"' }).click();
  await page.getByRole('textbox', { name: 'Edit task title' }).fill('Review the launch plan');
  await page.getByLabel('Edit task priority').selectOption('low');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(task).toContainText('Review the launch plan');
  await expect(task).toContainText('Low priority');
  await expect(task).toContainText('Overdue');

  await page.getByRole('textbox', { name: 'Task title' }).fill('Prepare next release');
  await page.getByLabel('Task priority').selectOption('high');
  const tomorrow = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  });
  await page.getByLabel('Task due date').fill(tomorrow);
  await page.getByRole('button', { name: 'Add task' }).click();

  const releaseTask = page.getByRole('listitem').filter({ hasText: 'Review the launch plan' });
  const nextTask = page.getByRole('listitem').filter({ hasText: 'Prepare next release' });
  await expect(nextTask).toContainText('Due tomorrow');
  await expect(page.getByRole('listitem').nth(0)).toContainText('Prepare next release');
  await expect(page.getByRole('listitem').nth(1)).toContainText('Review the launch plan');

  await releaseTask.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(releaseTask).toContainText('Review the launch plan');
  await expect(releaseTask).not.toContainText('Overdue');
  await expect(releaseTask).toContainText('Completed');
  await expect(page.getByText('1 task left')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(releaseTask).toContainText('Review the launch plan');
  await expect(releaseTask).toContainText('Low priority');
  await expect(releaseTask).not.toContainText('Overdue');
  await expect(releaseTask).toContainText('Completed');
  await page.getByRole('button', { name: 'Delete "Review the launch plan"' }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await nextTask.getByRole('button', { name: 'Delete "Prepare next release"' }).click();
  await expect(page.getByText('No tasks yet. Add one above to get started.')).toBeVisible();
});

test('unsupported saved data is reported and protected from edits', async ({ page }) => {
  const storageKey = 'z9-task-tracker.tasks.v1';
  const futureData = '{"schemaVersion":2,"tasks":[]}';
  await page.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, value);
  }, { key: storageKey, value: futureData });
  await page.goto('/');

  await expect(page.locator('#notice')).toContainText(
    'Saved tasks use an unsupported schema version.'
  );
  await expect(page.locator('#notice')).toContainText(
    'Editing is disabled to protect your saved data.'
  );
  await expect(page.getByRole('textbox', { name: 'Task title' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Clear completed' })).toBeDisabled();

  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('#task-form');
    const input = document.querySelector<HTMLInputElement>('#task-input');

    if (form === null || input === null) {
      throw new Error('Task form is missing.');
    }

    input.value = 'Attempted replacement';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  await page.locator('#clear-completed').evaluate((button) => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.getByRole('listitem')).toHaveCount(0);
  const savedData = await page.evaluate((key) => window.localStorage.getItem(key), storageKey);
  expect(savedData).toBe(futureData);
});

test('the app remains usable on a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.getByRole('navigation', { name: 'Page navigation' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Task title' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible();

  await page.getByRole('link', { name: 'View tasks' }).click();
  await expect(page.getByRole('heading', { name: 'Your tasks' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Task title' }).fill('Mobile task');
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('listitem')).toContainText('Mobile task');
});
