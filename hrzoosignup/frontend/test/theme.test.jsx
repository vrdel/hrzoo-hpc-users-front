import React, { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import ThemeSwitch from 'Components/ThemeSwitch';
import { ThemeContextProvider, initializeTheme, themeStorageKey } from 'Components/ThemeContextProvider';
import enMessages from '../src/compiled-lang/en.json';

const switchView = (locale = 'hr') => (
  <StrictMode>
    <ThemeContextProvider>
      <IntlProvider locale={locale} defaultLocale="hr" messages={locale === 'en' ? enMessages : undefined}>
        <ThemeSwitch />
      </IntlProvider>
    </ThemeContextProvider>
  </StrictMode>
);

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-bs-theme');
});

afterEach(() => jest.restoreAllMocks());

test('defaults to light and restores only valid saved themes before rendering', () => {
  expect(initializeTheme()).toBe('light');
  localStorage.setItem(themeStorageKey, 'dark');
  expect(initializeTheme()).toBe('dark');
  expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark');
  localStorage.setItem(themeStorageKey, 'invalid');
  expect(initializeTheme()).toBe('light');
});

test('keyboard button shows the target mode icon and persists the theme across remounts', async () => {
  const user = userEvent.setup();
  const { unmount } = render(switchView());
  const toggle = screen.getByRole('button', { name: 'Tamni način' });
  expect(toggle.querySelector('svg')).toHaveAttribute('data-icon', 'moon');
  await user.tab();
  expect(toggle).toHaveFocus();
  await user.keyboard(' ');
  expect(toggle).toHaveAccessibleName('Svijetli način');
  expect(toggle.querySelector('svg')).toHaveAttribute('data-icon', 'sun');
  expect(localStorage.getItem(themeStorageKey)).toBe('dark');
  expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark');
  unmount();
  render(switchView());
  expect(screen.getByRole('button')).toHaveAccessibleName('Svijetli način');
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveAccessibleName('Tamni način');
  expect(screen.getByRole('button').querySelector('svg')).toHaveAttribute('data-icon', 'moon');
  expect(localStorage.getItem(themeStorageKey)).toBe('light');
  expect(document.documentElement).toHaveAttribute('data-bs-theme', 'light');
});

test('changing language retains the selected theme and translates the accessible label', async () => {
  const user = userEvent.setup();
  const { rerender } = render(switchView());
  await user.click(screen.getByRole('button'));
  rerender(switchView('en'));
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument();
});

test('theme remains usable when browser storage is blocked', async () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
  expect(initializeTheme()).toBe('light');
  const user = userEvent.setup();
  render(switchView());
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveAccessibleName('Svijetli način');
  expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark');
});

test('synchronizes theme changes and reset from another tab', () => {
  render(switchView());
  act(() => {
    localStorage.setItem(themeStorageKey, 'dark');
    window.dispatchEvent(new StorageEvent('storage', { key: themeStorageKey, newValue: 'dark' }));
  });
  expect(screen.getByRole('button')).toHaveAccessibleName('Svijetli način');
  act(() => {
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
  });
  expect(screen.getByRole('button')).toHaveAccessibleName('Tamni način');
});
