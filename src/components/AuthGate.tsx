import { useState } from 'react';
import { Moon, Sun, ArrowRight } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  dark: boolean;
  onToggleDark: () => void;
}

export function AuthGate({ onSignIn, error, dark, onToggleDark }: AuthGateProps) {
  const [busy, setBusy] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      await onSignIn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0D10] text-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="h-16 px-6 lg:px-10 border-b border-neutral-200 dark:border-neutral-800/80 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          AUVEN
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-neutral-600 dark:text-neutral-400">
          <a href="#workflow" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0">
            How it works
          </a>
          <a href="#nutrition" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0">
            Nutrition engine
          </a>
          <a href="#training" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0">
            Training logs
          </a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleClick}
            disabled={busy}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">
            Nutrition · Training · Deterministic tracking
          </p>
          <h1 className="mt-3 text-4xl lg:text-5xl font-bold tracking-tight leading-[1.08] text-neutral-900 dark:text-neutral-100">
            Log meals in plain language. Trust every calorie.
          </h1>
          <p className="mt-5 text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-lg">
            Describe what you ate or trained in natural language. AUVEN extracts structured items,
            then calculates calories, macros, cooking oil, and workout burn against a verified
            Indian and global reference dataset.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={handleClick}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{busy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <p className="mt-4 text-sm text-rose-700 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-3 gap-6">
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                50+
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Indian & global verified foods
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                0%
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                LLM macro guesswork
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                MET
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Deterministic burn math
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex">
          <div className="relative w-full min-h-[340px] lg:min-h-[480px] rounded-2xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_auven_table_1798822242123.jpg"
                alt="Steamed idlis with sambar, soft-boiled eggs, avocado, and morning coffee"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-neutral-200 to-neutral-300 dark:from-neutral-800 dark:to-neutral-900 flex items-center justify-center p-8 text-center">
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Morning breakfast spread — idli, sambar, eggs, avocado
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 sm:p-8 text-white">
              <p className="text-xs font-medium text-white/80">
                Example extraction · Breakfast
              </p>
              <p className="mt-1 text-sm sm:text-base font-medium">
                “Two steamed idlis, one katori sambar, two boiled eggs, and filter coffee”
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-white/90">
                <span>467 kcal</span>
                <span aria-hidden="true">·</span>
                <span>21.2g protein</span>
                <span aria-hidden="true">·</span>
                <span>51.4g carbs</span>
                <span aria-hidden="true">·</span>
                <span>17.8g fat</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Clean unboxed workflow overview */}
      <section
        id="workflow"
        className="max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 md:grid-cols-3 gap-8"
      >
        <div id="nutrition">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            01. Structured extraction
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Natural-language descriptions return exact food names, gram weights, and added oil
            teaspoons with no fabricated calorie math.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            02. Deterministic nutrition
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Every entry resolves against verified Indian and global foods—including idli, dosa,
            sambar, roti, dal tadka, paneer, and staples.
          </p>
        </div>
        <div id="training">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            03. Training & Mifflin-St Jeor goals
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Track strength volume and cardio sessions using MET-based burn estimates alongside daily
            targets tailored to your timezone.
          </p>
        </div>
      </section>

      <footer className="max-w-7xl w-full mx-auto px-6 lg:px-10 py-6 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
        <span>AUVEN</span>
        <span>Private cloud sync · Timezone-aware daily totals</span>
      </footer>
    </div>
  );
}
