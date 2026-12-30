import { useUI } from '../store';

export function Talk() {
  const talk = useUI(s => s.talk), advance = useUI(s => s.advance);
  return <div id="talk" hidden={!talk} onClick={() => advance?.()}><b id="who2">{talk?.who}</b><p id="line">{talk?.line}</p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></div>;
}
