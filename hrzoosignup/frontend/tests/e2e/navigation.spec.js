const { test, expect } = require('@playwright/test');
const { login } = require('./helpers/session');

test('authenticated user opens personal information from the navigation', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'My info', exact: true }).click();
  await expect(page).toHaveURL(/\/ui\/my-info$/);
  await expect(page.getByRole('heading', { name: 'My service status, digital identity and CroRIS metadata', exact: true })).toBeVisible();
  await expect(page.locator('#hzsi-contentwrap')).toContainText('Browser Test Institute');
  await expect(page).toHaveTitle(/My service status, digital identity and CroRIS metadata/);
  await expect(page.locator('head title')).toHaveCount(1);
});

test('staff can load the protected requests page and its real API data', async ({ page }) => {
  await login(page, 'staff');
  await expect(page.getByRole('heading', { name: 'Requests management', exact: true })).toBeVisible();
  await expect(page.getByText('Browser test project', { exact: true })).toBeVisible();
  const response = await page.request.get('/api/v1/internal/projects/all');
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).some(project => project.identifier === 'e2e-project')).toBe(true);
});

test('new request loads eligibility from Django and opens the selected form', async ({ page }) => {
  await login(page);
  const eligibility = page.waitForResponse(response => response.url().includes('/can-submit-institute-project/'));
  await page.getByRole('link', { name: 'New request', exact: true }).click();
  expect((await eligibility).ok()).toBeTruthy();
  await expect(page.getByRole('textbox', { name: 'requestName', exact: true })).toBeDisabled();
  await page.getByRole('combobox', { name: 'requestType' }).click();
  await page.getByText('Practical class', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL(/\/ui\/new-request\/practical-class$/);
  const name = page.getByRole('textbox', { name: 'requestName', exact: true });
  await expect(name).toBeEditable();
  await name.fill('Browser draft');
  await expect(name).toHaveValue('Browser draft');
});
