import {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const ApiLimitPage = lazy(() => import('./components/ApiLimitPage.tsx'));
const isLimitPage = /^\/admin\/ap-limit\/?$/.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  isLimitPage ? (
    <Suspense>
      <ApiLimitPage />
    </Suspense>
  ) : (
    <App />
  ),
);
