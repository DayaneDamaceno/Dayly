import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StoreProvider } from './store';
import App from './App';
import { installErrorLog, isStandalone, persistStorage } from './device';
import { startSync } from './sync';
import './styles.css';

installErrorLog();
if (isStandalone()) void persistStorage();
startSync();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>
);
