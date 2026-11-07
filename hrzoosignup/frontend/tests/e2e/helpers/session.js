const { expect } = require('@playwright/test');
const accounts = require('../fixtures/accounts.json');

async function login(page, role = 'regular') {
  const account = accounts[role];
  await page.context().addCookies([{ name: 'hzsi-lang', value: 'en', url: 'http://127.0.0.1:8001' }]);
  await page.goto('/ui/login-priv');
  await page.locator('input[name="username"]').fill(account.username);
  await page.locator('input[name="password"]').fill(account.password);
  const response = page.waitForResponse(response => response.url().endsWith('/auth/login/') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Login username and password' }).click();
  expect((await response).ok()).toBeTruthy();
  await expect(page).toHaveURL(role === 'staff' ? /\/ui\/requests$/ : /\/ui\/my-requests$/);
  return account;
}

module.exports = { login, accounts };
