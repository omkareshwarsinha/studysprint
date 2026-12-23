import { ROUTES } from '../config.js';
import { h, icon } from './components.js';

export function renderNavigation(container, currentRoute = 'dashboard', onNavigate = () => {}, { mobileOnly = [], className = '' } = {}) {
  if (!container) return;
  while (container.firstChild) container.removeChild(container.firstChild);
  const allowed = mobileOnly.length ? mobileOnly : ROUTES.map((route) => route.id);
  const routes = ROUTES.filter((route) => allowed.includes(route.id));
  if (mobileOnly.length && !allowed.includes('more') && !allowed.includes('settings')) {
    routes.push({ id: 'settings', label: 'More', icon: 'settings', more: true });
  }
  const secondaryRoutes = ['more', 'history', 'goals', 'insights', 'topics', 'plan', 'settings', 'about'];
  for (const route of routes) {
    const active = route.id === currentRoute || (route.more && ['settings', 'about'].includes(currentRoute)) || (route.id === 'more' && secondaryRoutes.includes(currentRoute));
    const link = h('a', {
      className: `nav-link ${active ? 'active' : ''} ${className}`.trim(),
      href: `#${route.id}`,
      'aria-label': route.label,
      'aria-current': active ? 'page' : null,
      title: route.label,
      onClick: (event) => {
        event.preventDefault();
        onNavigate(route.id);
      },
    }, [icon(route.icon, 'nav-icon'), h('span', { className: 'nav-label', text: mobileOnly.length ? (route.shortLabel || route.label) : route.label })]);
    container.appendChild(link);
  }
}

export function renderBrand() {
  const brand = h('a', { className: 'brand', href: '#dashboard' }, [
    h('span', { className: 'brand-mark', 'aria-hidden': 'true' }, [icon('spark')]),
    h('span', { className: 'brand-text' }, [h('strong', { text: 'StudySprint' }), h('small', { text: 'Smart study analytics' })]),
  ]);
  return brand;
}

export function routeName(route) {
  return ROUTES.find((item) => item.id === route)?.label || 'Dashboard';
}
