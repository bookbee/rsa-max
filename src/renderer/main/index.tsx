import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_NAME } from '@shared/appInfo';

function App(): React.JSX.Element {
  return (
    <main>
      <h1>{APP_NAME}</h1>
      <p>Scaffold (F0-T02). Sample data only.</p>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('missing #root');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
