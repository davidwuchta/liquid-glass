"use client";

export default function Header() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToPlayground = () => {
    document
      .getElementById("playground")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-6 py-4">
        <button
          type="button"
          onClick={scrollToTop}
          className="cursor-pointer text-lg font-normal text-text-muted transition-opacity hover:opacity-80"
        >
          @davidwuchta/
          <span className="font-bold text-white">liquid-glass</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={scrollToPlayground}
            className="cursor-pointer rounded-full bg-white px-4 py-2 text-sm font-semibold text-background transition-colors hover:bg-neutral-200"
          >
            Playground
          </button>
          <a
            href="https://github.com/davidwuchta/liquid-glass"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-border bg-cell px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-dark-grey"
          >
            GitHub
          </a>
          <a
            href="https://www.npmjs.com/package/@davidwuchta/liquid-glass"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-border bg-cell px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-dark-grey"
          >
            npm
          </a>
        </div>
      </div>
    </header>
  );
}
