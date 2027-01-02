import { lazy, Suspense, useEffect } from 'react';
import { Stage } from './Stage';
import { useUI } from './store';
import { t } from './engine/i18n.js';
import { IconSheet } from './ui/Icons';
import { Loading } from './ui/Loading';
import { Title } from './ui/Title';
import { Hud } from './ui/Hud';
import { Talk } from './ui/Talk';
import { Menu } from './ui/Menu';
import { DayEnd } from './ui/DayEnd';
import { Album } from './ui/Album';
import { Rest } from './ui/Rest';

const Explore = lazy(() => import('./ui/Explore'));
const Panels = lazy(() => import('./ui/Panels'));
const Together = lazy(() => import('./ui/Together')); // the online part is downloaded only when it is opened

export function App() {
  const lang = useUI(s => s.lang);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return <>
    <Stage />
    <IconSheet />
    <Title />
    <Hud />
    <Talk />
    <SkipButton />
    <DayEnd />
    <div id="flash" />
    <Menu />
    <Album />
    <WideWorld />
    <OnlineVillage />
    <OwnPages />
    <Rest />
    <Loading />
  </>;
}

const WideWorld = () => useUI(s => s.exploring) ? <Suspense><Explore /></Suspense> : null;
const OnlineVillage = () => useUI(s => s.together) ? <Suspense><Together /></Suspense> : null;
const OwnPages = () => useUI(s => s.panel) ? <Suspense><Panels /></Suspense> : null;

function SkipButton() {
  useUI(s => s.lang);
  const skip = useUI(s => s.skip);
  return <button id="skip" hidden={!skip} onClick={() => skip?.()}>{t('skip')}</button>;
}
