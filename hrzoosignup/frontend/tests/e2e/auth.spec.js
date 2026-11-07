const { test, expect } = require('@playwright/test');
const { login } = require('./helpers/session');

test('private login creates a real Django session with CSRF protection', async ({ page }) => {
  const account = await login(page);
  const response = await page.request.get('/api/v1/sessionactive');
  const session = await response.json();
  expect(session.active).toBe(true);
  expect(session.userdetails.username).toBe(account.username);
  expect(session.csrftoken).toBeTruthy();
  const cookies = await page.context().cookies();
  expect(cookies.some(cookie => cookie.name === 'sessionid' && cookie.httpOnly)).toBe(true);
  const denied = await page.request.post('/api/v1/internal/keys/', { data: {} });
  expect(denied.status()).toBe(403);
  expect((await denied.json()).detail).toContain('CSRF');
});

test('unauthenticated protected page redirects to the normal login page', async ({ page }) => {
  await page.context().addCookies([{ name: 'hzsi-lang', value: 'en', url: 'http://127.0.0.1:8001' }]);
  await page.goto('/ui/my-info');
  await expect(page).toHaveURL(/\/ui\/login$/);
  await expect(page.getByRole('button', { name: 'AAI@EduHR', exact: true })).toBeVisible();
  const response = await page.request.get('/api/v1/sessionactive');
  expect((await response.json()).active).toBe(false);
});
