import type { ReactNode } from 'react';
import { Disclaimer, Logo } from '../Logo';
import { hrefOf, type Route } from './route';

const LINKS: { route: Route; label: string }[] = [
  { route: 'learn', label: 'Learn' },
  { route: 'analyzer', label: 'Hand Analyzer' },
  { route: 'experiment', label: 'Experiment' },
  { route: 'play', label: 'Play' },
];

export function Page({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-3 sm:px-5">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
        <a href={hrefOf('home')} aria-label="Home">
          <Logo as="span" />
        </a>
        <nav
          aria-label="Main"
          className="border-ink bg-paper flex overflow-hidden rounded-xl border-3"
        >
          {LINKS.map((l) => (
            <a
              key={l.route}
              href={hrefOf(l.route)}
              aria-current={l.route === route ? 'page' : undefined}
              className="border-ink hover:bg-mustard/60 aria-[current]:bg-ink aria-[current]:text-paper border-r-3 px-2.5 py-1.5 text-sm font-bold whitespace-nowrap last:border-r-0 sm:px-4 sm:text-base"
            >
              {l.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="flex-1 pb-8">{children}</main>
      <footer className="pb-3 text-center">
        <Disclaimer />
      </footer>
    </div>
  );
}
