import React, { StrictMode, useContext, useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { IntlProvider } from 'react-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import enMessages from '../src/compiled-lang/en.json';
import { ProjectTypeLabel } from 'Config/map-projecttypes';
import ReferrerTracker from 'Components/ReferrerTracker';
import { AuthContext, AuthContextProvider } from 'Components/AuthContextProvider';
import { CustomReactSelect } from 'Components/CustomReactSelect';
import ModalAreYouSure from 'Components/ModalAreYouSure';

const intl = children => <IntlProvider locale="hr" defaultLocale="hr">{children}</IntlProvider>;

beforeEach(() => localStorage.clear());

test('project labels tolerate changing list length and locale under StrictMode', () => {
  const list = (types, locale = 'hr') => <StrictMode><IntlProvider locale={locale} defaultLocale="hr" messages={locale === "en" ? enMessages : undefined}>
    {types.map(type => <div key={type}><ProjectTypeLabel type={type} /></div>)}
  </IntlProvider></StrictMode>;
  const { rerender } = render(list(['thesis']));
  expect(screen.getByText(/Izrada/)).toBeInTheDocument();
  rerender(list(['thesis', 'practical', 'internal']));
  expect(screen.getByText(/Interni/)).toBeInTheDocument();
  rerender(list(['internal'], 'en'));
  expect(screen.queryByText(/Izrada/)).not.toBeInTheDocument();
});

function NavigateButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/ui/my-info')}>next</button>;
}

test('referrers follow committed routes and are idempotent in StrictMode', async () => {
  localStorage.setItem('referrer', 'malformed');
  render(<StrictMode><MemoryRouter initialEntries={['/ui/my-accounting']}>
    <ReferrerTracker /><NavigateButton />
  </MemoryRouter></StrictMode>);
  expect(JSON.parse(localStorage.getItem('referrer'))).toEqual(['/ui/my-accounting']);
  await userEvent.click(screen.getByText('next'));
  expect(JSON.parse(localStorage.getItem('referrer'))).toEqual(['/ui/my-accounting', '/ui/my-info']);
});

function LoginButton({ session }) {
  const { login } = useContext(AuthContext);
  const location = useLocation();
  return <><button onClick={() => login(session)}>login</button><output>{location.pathname}</output></>;
}

test.each([[false, '/ui/my-accounting'], [true, '/ui/project-accounting']])(
  'login uses the incoming accounting flag and skips the private login referrer for a leader=%s', async (lead, target) => {
    localStorage.setItem('referrer', JSON.stringify(['/ui/login-priv']));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<StrictMode><MemoryRouter initialEntries={['/ui/login']}><QueryClientProvider client={client}>
      <AuthContextProvider><LoginButton session={{ csrftoken: 'test', config: { enable_accounting: true },
        userdetails: { userproject_set: lead ? [{ role: { name: 'lead' } }] : [] } }} /></AuthContextProvider>
    </QueryClientProvider></MemoryRouter></StrictMode>);
    await userEvent.click(screen.getByText('login'));
    expect(screen.getByRole('status')).toHaveTextContent(target);
    client.clear();
  }
);

test('custom select supports selection and forwarded focus', async () => {
  const ref = React.createRef();
  function SelectForm() {
    const [value, setValue] = useState(null);
    return <CustomReactSelect aria-label="resource" forwardedRef={ref} value={value} onChange={setValue}
      options={[{ value: 'supek', label: 'Supek' }, { value: 'jupyter', label: 'Jupyter' }]} />;
  }
  render(<StrictMode><SelectForm /></StrictMode>);
  act(() => ref.current.focus());
  expect(screen.getByRole('combobox')).toHaveFocus();
  await userEvent.keyboard('[ArrowDown]');
  await userEvent.click(screen.getByText('Jupyter'));
  expect(screen.getByText('Jupyter')).toBeInTheDocument();
});

test('bootstrap modal transitions close cleanly under StrictMode', async () => {
  const yes = jest.fn();
  function Dialog() {
    const [open, setOpen] = useState(false);
    return <><button onClick={() => setOpen(true)}>open</button>
      <ModalAreYouSure isOpen={open} toggle={() => setOpen(previous => !previous)}
        title="Confirm" msg="Continue?" onYes={yes} /></>;
  }
  render(intl(<StrictMode><Dialog /></StrictMode>));
  await userEvent.click(screen.getByText('open'));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Continue?');
  await userEvent.click(screen.getByText('Da'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(yes).toHaveBeenCalledTimes(1);
});

test('locale catalog changes preserve form state and use the final selected locale', async () => {
  const { IntlContextProvider, IntlContext } = require('Components/IntlContextProvider');
  const { FormattedMessage } = require('react-intl');
  function LocaleForm() {
    const { setLocale } = useContext(IntlContext);
    return <><input aria-label="draft" defaultValue="" />
      <button onClick={() => setLocale('en')}>english</button>
      <button onClick={() => { setLocale('hr'); queueMicrotask(() => setLocale('en')); }}>rapid</button>
      <FormattedMessage id="7bXS7I" defaultMessage="Zauzeće pohrane (GB)" />
    </>;
  }
  render(<StrictMode><IntlContextProvider><LocaleForm /></IntlContextProvider></StrictMode>);
  await userEvent.type(await screen.findByRole('textbox', { name: 'draft' }), 'unsaved value');
  await userEvent.click(screen.getByText('english'));
  expect(await screen.findByText('Storage used (GB)')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('unsaved value');
  await userEvent.click(screen.getByText('rapid'));
  await waitFor(() => expect(screen.getByText('Storage used (GB)')).toBeInTheDocument());
  expect(screen.getByRole('textbox')).toHaveValue('unsaved value');
});
