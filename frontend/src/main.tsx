import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css'; // or your existing CSS import
import "./motion.css";
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
