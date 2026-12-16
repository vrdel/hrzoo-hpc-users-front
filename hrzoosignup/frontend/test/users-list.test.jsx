import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { IntlProvider } from 'react-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SharedData } from 'Pages/root';
import { UsersList, UsersInactiveList } from 'Pages/users/list';
import * as api from 'Api/users';
import { copyToClipboard } from 'Utils/copy-clipboard';
import messages from '../src/compiled-lang/en.json';

jest.mock('Api/users');
jest.mock('Utils/copy-clipboard', () => ({ copyToClipboard: jest.fn() }));

const users = [{
  username: 'former@example.hr', person_username: 'oldaccount',
  first_name: 'Former', last_name: 'User', person_mail: 'former@example.hr',
  person_institution: 'Test Institute', date_joined: '2026-01-01 12:00:00',
  projects: [], ssh_key: false, n_ssh_key: 0,
}, {
  username: 'unassigned@example.hr', person_username: '',
  first_name: 'Unassigned', last_name: 'User', person_mail: 'unassigned@example.hr',
  person_institution: 'Test Institute', date_joined: '2026-01-02 12:00:00',
  projects: [], ssh_key: false, n_ssh_key: 0,
}];

test.each([UsersList, UsersInactiveList])('%p shows, copies and searches the account username', async Page => {
  api.fetchUsers.mockResolvedValue(users);
  api.fetchUsersInactive.mockResolvedValue(users);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<MemoryRouter><QueryClientProvider client={client}>
    <IntlProvider locale="en" defaultLocale="hr" messages={messages}>
      <SharedData.Provider value={{ LinkTitles: () => 'Users' }}><Page /></SharedData.Provider>
    </IntlProvider>
  </QueryClientProvider></MemoryRouter>);
  const username = await screen.findByText('oldaccount');
  const accountCell = username.closest('td');
  expect(within(accountCell).getByText('former@example.hr')).toBeInTheDocument();
  await userEvent.click(within(username.closest('.row')).getByRole('button'));
  expect(copyToClipboard.mock.calls[0][1]).toBe('oldaccount');
  const input = document.querySelector('input[name="searchEmail"]');
  await userEvent.type(input, 'OLDACCOUNT');
  expect(screen.getByText('oldaccount')).toBeInTheDocument();
  expect(screen.queryByText('Unassigned User')).not.toBeInTheDocument();
  await userEvent.clear(input);
  await userEvent.type(input, 'UNASSIGNED@EXAMPLE.HR');
  expect(screen.queryByText('oldaccount')).not.toBeInTheDocument();
  expect(screen.getByText('Unassigned User')).toBeInTheDocument();
  client.clear();
});
