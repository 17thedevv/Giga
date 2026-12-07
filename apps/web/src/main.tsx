import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App.js';
import { clearLegacyFixtureStorage } from './app/legacy-storage.js';
import './index.css';
import './styles/workspace.css';

clearLegacyFixtureStorage();

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Failed to find root element');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
