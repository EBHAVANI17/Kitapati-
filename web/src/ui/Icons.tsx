/** Line icons, drawn once and reused with <Icon name="…"/>. */
export const IconSheet = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
<symbol id="i-talk" viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/></symbol><symbol id="i-hand" viewBox="0 0 24 24"><path d="M7 12V6m0 0V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-2.500 6-6 6-3 0-5-1-7-4l-3-5c1-2 3-1 4 1z"/></symbol>
<symbol id="i-water" viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></symbol><symbol id="i-play" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6 10c5 0 7 3 7 9M12 4c0 5 3 7 7 7"/></symbol>
<symbol id="i-swing" viewBox="0 0 24 24"><path d="M3 4h18M8 4l-2 13M16 4l-2 13M4 17h12"/></symbol><symbol id="i-sit" viewBox="0 0 24 24"><path d="M12 21v-8M5 13c-3-6 3-10 7-9 4-1 10 3 7 9zM8 21h8"/></symbol><symbol id="i-jump" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></symbol>
<symbol id="i-sound" viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10zM16 9c2 2 2 4 0 6M18.500 6.500c3.500 3.500 3.500 7.500 0 11"/></symbol><symbol id="i-mute" viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10zM16 10l5 5M21 10l-5 5"/></symbol>
<symbol id="i-flower" viewBox="0 0 24 24"><g fill="#c98a4b" stroke="none"><circle cx="12" cy="6" r="4"/><circle cx="18" cy="11" r="4"/><circle cx="16" cy="18" r="4"/><circle cx="8" cy="18" r="4"/><circle cx="6" cy="11" r="4"/><circle cx="12" cy="12.500" r="4.500" fill="#d95f0e"/></g></symbol>
<symbol id="i-mic" viewBox="0 0 24 24"><path d="M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3"/></symbol><symbol id="i-micoff" viewBox="0 0 24 24"><path d="M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3M4 4l16 16"/></symbol>
<symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/></symbol><symbol id="i-hangup" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
</defs></svg>
);
export const Icon = ({ name, id }: { name: string; id?: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><use id={id} href={`#i-${name}`} /></svg>;
/** Which picture goes on the action button for each action. */
export const ACTION_ICON: Record<string, string> = {
  a_talk: 'talk', a_draw: 'water', a_pull: 'hand', a_give: 'hand', a_take: 'hand', a_feed: 'hand', a_pet: 'hand', a_play: 'play', a_shoot: 'play', a_found: 'hand',
  a_sit: 'sit', a_throw: 'water', a_catch: 'hand', a_swing: 'swing', a_push: 'jump', a_dive: 'water', a_splash: 'water', a_ride: 'hand',
};
