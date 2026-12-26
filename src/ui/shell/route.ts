import { useEffect, useState } from 'react';

export const ROUTES = ['home', 'learn', 'analyzer', 'experiment', 'play'] as const;
export type Route = (typeof ROUTES)[number];

/** Hash routes keep deep links working on GitHub Pages, which has no server rewrites. */
export const hrefOf = (route: Route): string => (route === 'home' ? '#/' : `#/${route}`);

const read = (): Route => ROUTES.find((r) => location.hash === `#/${r}`) ?? 'home';

export const go = (route: Route): void => {
  location.hash = hrefOf(route);
};

export function useRoute(): Route {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
