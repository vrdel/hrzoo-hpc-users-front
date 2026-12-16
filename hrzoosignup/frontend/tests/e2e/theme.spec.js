const { test, expect } = require('@playwright/test');
const { login } = require('./helpers/session');

test('navbar dark mode persists through reloads, languages and navigation with readable SVG logos', async ({ page }, testInfo) => {
  await login(page);
  const root = page.locator('html');
  const toggle = page.locator('#hzsi-theme-button');
  await expect(toggle).toHaveAccessibleName('Dark mode');
  await expect(toggle.locator('svg')).toHaveAttribute('data-icon', 'moon');
  await expect(root).toHaveAttribute('data-bs-theme', 'light');
  const language = page.locator('#hzsi-nav').getByRole('button', { name: 'HR', exact: true });
  expect(await toggle.evaluate((input, button) => Boolean(input.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING), await language.elementHandle())).toBe(true);

  const logo = page.locator('#hzsi-nav .hzsi-brand-logo:visible');
  const lightLogo = await logo.getAttribute('src');
  await toggle.click();
  await expect(root).toHaveAttribute('data-bs-theme', 'dark');
  await expect(toggle).toHaveAccessibleName('Light mode');
  await expect(toggle.locator('svg')).toHaveAttribute('data-icon', 'sun');
  await expect(logo).not.toHaveAttribute('src', lightLogo);
  await expect(page.locator('#hzsi-nav')).toHaveCSS('background-color', 'rgb(33, 37, 41)');
  await expect(page.locator('#hzsi-contentwrap')).toHaveCSS('background-color', 'rgb(33, 37, 41)');

  const checkLogo = async (selector, red) => {
    const image = page.locator(selector);
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    const source = await (await page.request.get(await image.getAttribute('src'))).text();
    expect(source).toContain('#f1f3f5');
    expect(source).toContain(red);
    expect(await image.evaluate(img => getComputedStyle(img).filter)).toBe('none');
  };
  await checkLogo('#hzsi-nav .hzsi-brand-logo:visible', '#d51f36');
  await checkLogo('#hzsi-footer .hzsi-brand-logo', '#d71635');
  await page.screenshot({ path: testInfo.outputPath('dark-desktop.png'), fullPage: true });

  await page.reload();
  await expect(toggle).toHaveAccessibleName('Light mode');
  await language.click();
  await expect(toggle).toHaveAccessibleName('Svijetli način');
  await checkLogo('#hzsi-nav .hzsi-brand-logo:visible', '#d51f36');
  await checkLogo('#hzsi-footer .hzsi-brand-logo', '#d71635');
  await page.locator('#hzsi-nav').getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('link', { name: 'My info', exact: true }).click();
  await expect(page.locator('#hzsi-contentwrap')).toContainText('Browser Test Institute');
  await expect(root).toHaveAttribute('data-bs-theme', 'dark');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toBeVisible();
  for (const control of [toggle, language]) {
    expect(await control.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= innerWidth;
    })).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('dark-mobile.png'), fullPage: true });
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(root).toHaveAttribute('data-bs-theme', 'light');
  await page.reload();
  await expect(toggle).toHaveAccessibleName('Dark mode');
  await expect(toggle.locator('svg')).toHaveAttribute('data-icon', 'moon');
  await expect(root).toHaveAttribute('data-bs-theme', 'light');
});

test('dark mode covers login logos, form controls, select menus, calendars and modals', async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('hzsi-theme', 'dark'));
  await page.goto('/ui/login-priv');
  const loginLogo = page.locator('#hzsi-loginheader .hzsi-brand-logo');
  await expect(loginLogo).toBeVisible();
  const logoSource = await (await page.request.get(await loginLogo.getAttribute('src'))).text();
  expect(logoSource).toContain('#f1f3f5');
  expect(logoSource).toContain('#d51f36');
  await login(page);
  await page.getByRole('link', { name: 'New request', exact: true }).click();
  const type = page.getByRole('combobox', { name: 'requestType' });
  await type.click();
  const option = page.getByRole('option', { name: 'Practical class', exact: true });
  await expect(option).toHaveCSS('color', 'rgb(222, 226, 230)');
  await option.click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'requestName', exact: true })).toHaveCSS('background-color', 'rgb(33, 37, 41)');
  await page.locator('.react-date-picker__calendar-button').first().click();
  await expect(page.locator('.react-calendar')).toBeVisible();
  await expect(page.locator('.react-calendar')).toHaveCSS('background-color', 'rgb(33, 37, 41)');
  await page.screenshot({ path: testInfo.outputPath('dark-form-calendar.png'), fullPage: true });
  await page.locator('.react-date-picker__calendar-button').first().click();
  await page.getByRole('button', { name: 'Odjava', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.modal-content')).toHaveCSS('background-color', 'rgb(33, 37, 41)');
  await page.getByRole('dialog').getByRole('button', { name: 'No', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
