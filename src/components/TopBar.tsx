import type { ActiveView } from '../types';

interface TopBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  isBusy: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'seleksi', label: 'Seleksi' },
  { id: 'detail', label: 'Kritik Detail' },
  { id: 'matriks', label: 'Matriks' },
  { id: 'putusan', label: 'Putusan' },
];

export function TopBar({
  activeView,
  onSelectView,
  onPrimaryAction,
  primaryActionLabel,
  isBusy,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--color-line)] bg-[var(--color-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-5 py-3.5 sm:gap-8 sm:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('seleksi')}
          className="font-display shrink-0 whitespace-nowrap text-xl font-semibold tracking-tight text-[var(--color-ink)] transition-opacity hover:opacity-80"
        >
          Layar Juri
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--color-ink)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-[2px] left-0 h-[2px] bg-[var(--color-accent)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            disabled={isBusy}
            onClick={onPrimaryAction}
            className="shrink-0 whitespace-nowrap bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:text-sm"
          >
            {primaryActionLabel}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row keeping aggregate sticky height well below 15% */}
      <nav
        aria-label="Navigasi seluler"
        className="flex items-center justify-around border-t border-[var(--color-line)] px-2 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(item.id)}
              className={`shrink-0 whitespace-nowrap px-2.5 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'text-[var(--color-ink-muted)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
