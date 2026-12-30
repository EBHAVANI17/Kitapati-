import { useEffect, useRef } from 'react';

export interface Option { value: string; label: string; lang?: string }

/** A row of pill buttons that behaves as a radio group and keeps the chosen one in view. */
export function Choice({ id, label, options, value, onPick, className = 'row' }: { id: string; label: string; options: Option[]; value: string; onPick: (v: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, on = el?.querySelector<HTMLElement>('[aria-checked=true]');
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div className={className} id={id} role="radiogroup" aria-label={label} ref={box}>
      {options.map(o => <button key={o.value} type="button" role="radio" data-v={o.value} lang={o.lang} aria-checked={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  );
}
