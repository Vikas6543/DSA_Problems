import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Gallery from './Gallery.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
