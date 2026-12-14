// The one theme mechanism: "light" or "dark" sets data-theme on <html>; "system" removes it and CSS
// follows the device. The choice lives in localStorage under THEME_KEY; #7 persists it per account
// by rendering the same attribute.
export const THEME_KEY = 'theme';
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

// Runs in <head> before first paint, so a stored choice never flashes the other theme.
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;
