import '@atlaskit/css-reset';
import './fonts.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { enableTheme } from './theme';
import App from './App';
import { ErrorBoundary } from './ErrorBoundary';

// Jira's colours (light/dark), plus Atlassian's shape, spacing and type themes.
void enableTheme();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
