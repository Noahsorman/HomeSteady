import { t, type TKey } from '../i18n/index.js';
import { ROUTES, routeHref, type Route } from '../router.js';
import { esc } from '../ui/escape.js';

// Five items on the phone bar; More is reached from the top bar.
const BOTTOM_NAV: Route[] = ['home', 'upkeep', 'money', 'projects', 'house'];

const LABEL_KEYS: Record<Route, TKey> = {
  home: 'nav.home',
  upkeep: 'nav.upkeep',
  money: 'nav.money',
  projects: 'nav.projects',
  house: 'nav.house',
  more: 'nav.more',
};

function navLink(route: Route, active: Route): string {
  const current = route === active;
  return `<a class="nav-link${current ? ' is-active' : ''}" href="${routeHref(route)}"${current ? ' aria-current="page"' : ''}>${esc(t(LABEL_KEYS[route]))}</a>`;
}

export function renderShell(active: Route, body: string): string {
  return `
    <div class="app">
      <aside class="sidebar">
        <div class="brand"><img class="logo" src="./icons/logo.svg" alt="" width="32" height="32">${esc(t('app.name'))}</div>
        <nav class="sidebar-nav" aria-label="Main">${ROUTES.map((route) => navLink(route, active)).join('')}</nav>
      </aside>
      <div class="main">
        <header class="topbar">
          <h1><img class="logo topbar-logo" src="./icons/logo.svg" alt="" width="28" height="28">${esc(t(LABEL_KEYS[active]))}</h1>
          <a class="icon-btn" href="${routeHref('more')}" aria-label="${esc(t('nav.more'))}">⋯</a>
        </header>
        <main class="content">${body}</main>
      </div>
      <nav class="bottomnav" aria-label="Main">${BOTTOM_NAV.map((route) => navLink(route, active)).join('')}</nav>
    </div>`;
}
