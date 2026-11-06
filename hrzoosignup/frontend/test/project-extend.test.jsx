import React, { StrictMode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProjectExtend } from 'Components/ProjectExtend';
import { AuthContext } from 'Components/AuthContextProvider';
import { IntlContext } from 'Components/IntlContextProvider';
import messages from '../src/compiled-lang/en.json';

jest.mock('Api/projects', () => ({ addExtendProject: jest.fn() }));

test('project extension retains typed explanation across rerenders and renders date bounds', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const project = { identifier: 'project-1', name: 'Example project', date_end: '2026-12-01' };
  const tree = value => <StrictMode><QueryClientProvider client={client}>
    <IntlProvider locale="en" defaultLocale="hr" messages={messages}>
      <IntlContext.Provider value={{ locale: 'en' }}>
        <AuthContext.Provider value={{ csrfToken: 'test', backendConfig: { grace_months: 3 } }}>
          <ProjectExtend isOpen toggle={() => {}} project={value} />
        </AuthContext.Provider>
      </IntlContext.Provider>
    </IntlProvider>
  </QueryClientProvider></StrictMode>;
  const { rerender } = render(tree(project));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('textbox', { name: 'projectName' })).toHaveValue('Example project');
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'requestExplain' }), 'Keep my draft');
  rerender(tree({ ...project, name: 'Renamed project' }));
  expect(within(dialog).getByRole('textbox', { name: 'projectName' })).toHaveValue('Renamed project');
  expect(within(dialog).getByRole('textbox', { name: 'requestExplain' })).toHaveValue('Keep my draft');
  const dateInputs = within(dialog).getAllByDisplayValue('2026-12-01');
  expect(dateInputs[0]).toBeDisabled();
  const dates = dialog.querySelectorAll('input[type="date"]');
  expect(dates).toHaveLength(2);
  expect(dates[1]).toHaveAttribute('min', '2026-12-02');
  expect(dates[1]).toHaveAttribute('max', '2027-03-01');
  client.clear();
});
