import React, { StrictMode } from 'react';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { IntlProvider } from 'react-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from 'Components/AuthContextProvider';
import ProjectLeaderRoute from 'Components/ProjectLeaderRoute';
import HeadTitle from 'Components/HeadTitle';
import { SharedData } from 'Pages/root';
import { MyAccounting, ProjectAccounting, ProjectUsersAccounting } from 'Pages/accounting';
import * as api from 'Api/accounting';
import messages from '../src/compiled-lang/en.json';

jest.mock('Api/accounting');
// jsdom provides no dimensions. Keep the actual Recharts charts, fix only layout.
jest.mock('recharts', () => {
  const actual = jest.requireActual('recharts');
  const react = jest.requireActual('react');
  return { ...actual, ResponsiveContainer: ({ children }) => react.cloneElement(children, { width: 800, height: 300 }) };
});

const now = new Date();
const month = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-15`;
const modes = Object.fromEntries(['monthly', 'cumulative', 'weekly', 'weekly_cumulative'].map((mode, index) => [mode, {
  cpuh: [{ month, week: date, 'project-1': index + 1 }], gpuh: [{ month, week: date, 'project-1': 2 }]
}]));
const usage = { supek: modes, projects_mapping: { 'project-1': 'Project One' }, storage: { supek: [
  { date, month, storage_user_mb: 2048, storage_user_nfiles: 10 }
] } };

function mount(children, user = { username: 'member', userproject_set: [] }, backendConfig = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<StrictMode><MemoryRouter><QueryClientProvider client={client}>
    <IntlProvider locale="en" defaultLocale="hr" messages={messages}>
      <SharedData.Provider value={{ LinkTitles: () => 'Usage' }}>
        <AuthContext.Provider value={{ userDetails: user, backendConfig }}>{children}</AuthContext.Provider>
      </SharedData.Provider>
    </IntlProvider>
  </QueryClientProvider></MemoryRouter></StrictMode>);
  return { ...view, client };
}

const leader = { username: 'leader', userproject_set: [{ role: { name: 'lead' } }] };

test.each([
  [MyAccounting, () => api.fetchAccountingData.mockResolvedValue(usage)],
  [ProjectAccounting, () => api.fetchProjectAccountingData.mockResolvedValue(usage)],
  [ProjectUsersAccounting, () => api.fetchProjectUserAccountingData.mockResolvedValue({
    'project-1': { supek: modes }, projects_mapping: usage.projects_mapping
  })]
])('%p switches monthly, weekly and cumulative modes under StrictMode', async (Page, prepare) => {
  prepare();
  const { client } = mount(<Page />, leader);
  expect(await screen.findByRole('heading', { name: 'Usage - monthly' })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: 'Supek' })).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByRole('combobox'), 'weekly');
  expect(screen.getByRole('heading', { name: 'Usage - weekly' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cumulative' }));
  expect(screen.getByRole('heading', { name: 'Usage - cumulative weekly' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cumulative' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.selectOptions(screen.getByRole('combobox'), 'monthly');
  expect(screen.getByRole('heading', { name: 'Usage - cumulative monthly' })).toBeInTheDocument();
  client.clear();
});

test('enabled storage renders GB and file counts inside the resource card', async () => {
  api.fetchAccountingData.mockResolvedValue(usage);
  const { client } = mount(<MyAccounting />, undefined, { enable_storage_accounting: true });
  const card = await screen.findByRole('region', { name: 'Supek' });
  expect(within(card).getByRole('heading', { name: 'Storage used (GB)' })).toBeInTheDocument();
  expect(within(card).getByRole('heading', { name: 'Number of files' })).toBeInTheDocument();
  expect(within(card).getAllByText('2').length).toBeGreaterThan(0);
  expect(screen.queryByText('Leader view - projects')).not.toBeInTheDocument();
  client.clear();
});

test.each([{}, { enable_storage_accounting: false }])('storage stays hidden for configuration %j while compute graphs remain visible', async backendConfig => {
  api.fetchAccountingData.mockResolvedValue({ ...usage, storage: {
    ...usage.storage,
    archive: [{ date: '1999-01-15', month: '01/1999', storage_user_mb: 1024 }]
  } });
  const { client } = mount(<MyAccounting />, undefined, backendConfig);
  const card = await screen.findByRole('region', { name: 'Supek' });
  expect(within(card).getByRole('heading', { name: 'CPUH' })).toBeInTheDocument();
  expect(within(card).getByRole('heading', { name: 'GPUH' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Storage used (GB)' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Number of files' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'archive' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Years' }));
  expect(screen.queryByText('1999')).not.toBeInTheDocument();
  client.clear();
});

test.each([false, true])('leader guard mounts accounting only for lead membership: %s', async lead => {
  const page = jest.fn(() => <p>leader graphs</p>);
  const user = { is_staff: true, userproject_set: lead ? leader.userproject_set : [] };
  function LeaderPage() { return page(); }
  const { client } = mount(<Routes>
    <Route path="/" element={<ProjectLeaderRoute><LeaderPage /></ProjectLeaderRoute>} />
    <Route path="/ui/my-accounting" element={<p>personal graphs</p>} />
  </Routes>, user);
  if (lead) expect(screen.getByText('leader graphs')).toBeInTheDocument();
  else {
    expect(await screen.findByText('personal graphs')).toBeInTheDocument();
    expect(page).not.toHaveBeenCalled();
  }
  client.clear();
});

test('native route title is hoisted once and removed on unmount', async () => {
  const { unmount, client } = mount(<HeadTitle />);
  await waitFor(() => expect(document.title).toBe('Advanced computing | Usage'));
  expect(document.head.querySelectorAll('title')).toHaveLength(1);
  unmount();
  expect(document.head.querySelectorAll('title')).toHaveLength(0);
  client.clear();
});
