import { ApolloProvider } from '@apollo/client/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import { App } from '@/app/app';
import { createApolloClient } from '@/lib/apollo-client';

import '@fontsource-variable/inter/wght.css';
import '@/styles/globals.css';

const application = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.DEV ? (
      <ApolloProvider client={createApolloClient()}>
        {application}
      </ApolloProvider>
    ) : (
      application
    )}
  </StrictMode>,
);
