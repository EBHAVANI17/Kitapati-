import { createRoot } from 'react-dom/client';
import { App } from './App';
import './ui/style.css';

createRoot(document.getElementById('root')!).render(<App />);

// Offline play in the browser. The Android app already carries every file.
if (import.meta.env.PROD && !(window as any).MittiApp && 'serviceWorker' in navigator) {
  // Registered by hand: a new version waits for the next visit and never reloads the page during play.
  navigator.serviceWorker.register('./sw.js').catch(() => { /* online play still works */ });
}
