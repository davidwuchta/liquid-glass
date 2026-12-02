export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-6 py-4">
        <p className="text-lg font-normal text-text-muted">
          @davidwuchta/
          <span className="font-bold text-white">liquid-glass</span>
        </p>

        <div className="flex items-center gap-2.5">
          <a
            href="#playground"
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-background transition-colors hover:bg-neutral-200"
          >
            Playground
          </a>
          <a
            href="https://github.com/davidwuchta/liquid-glass"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-border bg-cell px-4 py-2 text-sm font-medium text-neutral-200 transition-colors hover:bg-cell/50"
          >
            GitHub
          </a>
          <a
            href="https://www.npmjs.com/package/@davidwuchta/liquid-glass"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-border bg-cell px-4 py-2 text-sm font-medium text-neutral-200 transition-colors hover:bg-cell/50"
          >
            npm
          </a>
        </div>
      </div>
    </header>
  );
}
