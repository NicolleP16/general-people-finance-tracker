import { useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import Sidebar from './Sidebar';

/** Estructura común de las páginas: menú lateral, encabezado, título y botón principal. */
export default function PageLayout({
  title,
  description,
  actionLabel,
  onAction,
  headerControl = null,
  refreshKey = 0,
  children,
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeItem={title}
        refreshKey={refreshKey}
      />

      <div className="min-h-screen lg:pl-60">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="grid size-9 place-items-center rounded-[0.4rem] border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-primary-dark lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm font-semibold text-foreground">{title}</span>
          </div>
          {headerControl}
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-7 md:px-8 md:py-9">
          <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-heading md:text-4xl">
                {title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
            </div>
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-[2.6rem] items-center justify-center gap-2 self-start rounded-[0.4rem] bg-primary-dark px-4 py-[0.65rem] text-[0.83rem] font-bold text-primary-foreground shadow-xs transition hover:bg-heading sm:self-auto"
            >
              <Plus size={18} />
              {actionLabel}
            </button>
          </section>
          {children}
        </main>
      </div>
    </div>
  );
}
