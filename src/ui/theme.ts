// The one theme mechanism: "light" or "dark" sets data-theme on <html>; "system" removes it and CSS
// follows the device. A signed-out visitor's choice lives in localStorage under THEME_KEY. For a
// signed-in user the server renders the account's choice as data-account-theme, which wins and is
// copied to localStorage, so the preference follows the account to every device.
export const THEME_KEY = 'theme';
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

// Runs in <head> before first paint, so the chosen theme never flashes the other one.
export const THEME_SCRIPT = `(function(){var d=document.documentElement,a=d.dataset.accountTheme,t=a;try{if(!a)t=localStorage.getItem('${THEME_KEY}');else if(a==='system')localStorage.removeItem('${THEME_KEY}');else localStorage.setItem('${THEME_KEY}',a)}catch(e){}if(t==='light'||t==='dark')d.dataset.theme=t})()`;
