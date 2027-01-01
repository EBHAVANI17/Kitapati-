import { store } from '../storage';
import { setUI, ui } from '../store';

const API = ((import.meta.env.VITE_API_URL as string | undefined) || location.origin).replace(/\/$/, '');

/** Looks once, quietly, for an online village. Without one the game is simply the offline game. */
export async function findVillage() {
  if (ui().online || import.meta.env.VITE_API_URL === 'none') return;
  try {
    const r = await fetch(`${API}/v1/status`, { signal: AbortSignal.timeout(60_000), cache: 'no-store' }); if (!r.ok || !r.headers.get('content-type')?.includes('json')) return;
    const s = await r.json(); if (s.service !== 'mitti') return; setUI({ online: true, companion: !!s.companion });
    if (store.get('token')) void (await import('./sync')).start();
  } catch { /* offline */ }
}
addEventListener('online', () => void findVillage());
