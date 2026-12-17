import React from 'react';
import ReactDOM from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css'
import BaseRoutes from './routes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { IntlContextProvider } from 'Components/IntlContextProvider';
import 'Styles/bootstrap-custom.scss'
import 'Styles/theme.css'
import { ThemeContextProvider, initializeTheme } from 'Components/ThemeContextProvider';
import AccessibilityWidget from 'Components/AccessibilityWidget';

const queryClient = new QueryClient()
initializeTheme()


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeContextProvider>
      <IntlContextProvider>
        <AccessibilityWidget />
        <QueryClientProvider client={queryClient}>
          <ReactQueryDevtools initialIsOpen={false} />
          <BaseRoutes />
        </QueryClientProvider>
      </IntlContextProvider>
    </ThemeContextProvider>
  </React.StrictMode>
)
