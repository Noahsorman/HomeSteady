export const ROUTES = ['home', 'upkeep', 'money', 'projects', 'house', 'more'] as const;

export type Route = (typeof ROUTES)[number];

export function getRoute(): Route {
  const name = location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'home';
}

export function routeHref(route: Route): string {
  return `#/${route}`;
}
