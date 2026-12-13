// Runs in <head> before the first paint (app/layout.tsx): the stored choice, else the system preference,
// else dark. Kept out of lib/theme.ts, which is a client module and cannot export plain values to the server.
export const THEME_KEY = 'attesta-theme';

export const THEME_SCRIPT = `(function(){var d=document.documentElement,t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='light'&&t!=='dark'){t=window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}d.setAttribute('data-theme',t)})()`;
