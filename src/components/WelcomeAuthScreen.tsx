import { useState } from 'react';
import { Activity, ArrowRight, BarChart3, Moon, Sun, Target } from 'lucide-react';

interface WelcomeAuthScreenProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/cadence_athletic_hero_1796734650937.jpg';

export function WelcomeAuthScreen({
  onSignIn,
  signingIn,
  authError,
  isDark,
  onToggleTheme,
}: WelcomeAuthScreenProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: Single-row 3-zone header */}
      <header className="w-full max-w-[1360px] mx-auto px-6 md:px-10 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          Cadence
        </span>

        <div className="hidden md:flex items-center gap-8 text-sm text-slate-500 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">Goal Projections</span>
          <span className="whitespace-nowrap shrink-0">Live Activity Ledger</span>
          <span className="whitespace-nowrap shrink-0">Intensity Analytics</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 md:px-10 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left Column: Editorial Headline + Google Sign-In */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 mb-4">
            Personal Fitness Telemetry · Real-Time Cloud Sync
          </p>

          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] mb-5">
            Track every training block with real-time clarity.
          </h1>

          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed mb-8 max-w-lg">
            Define measurable fitness targets across running, strength, cycling, and daily recovery.
            Log sessions in seconds and watch your rolling volume, intensity zones, and completion
            forecasts update instantaneously.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
            >
              {authError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-10">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Private Firestore workspace · Syncs across devices
            </span>
          </div>

          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm mb-1">
                <Target className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Atomic Goals</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Every logged workout automatically updates its linked goal progress and forecast.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm mb-1">
                <BarChart3 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Live Charts</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                7-day rolling energy trends, discipline splits, and 28-day consistency heatmaps.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm mb-1">
                <Activity className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Exportable Log</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Searchable high-density training ledger with instant one-click CSV export.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Editorial Hero Visual */}
        <div className="lg:col-span-7 flex">
          <div className="relative w-full min-h-[340px] lg:min-h-[540px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
            {!imageFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Runner striding along an architectural concrete track at sunrise"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 flex flex-col items-center justify-center p-10 text-center">
                <Activity className="w-12 h-12 text-teal-400 mb-4" />
                <p className="font-display text-2xl font-semibold text-white">Cadence Performance</p>
                <p className="text-sm text-slate-300 mt-2 max-w-sm">
                  Real-time goal tracking and structured training analytics.
                </p>
              </div>
            )}

            {/* Measured dark contrast scrim for caption legibility */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-6 md:p-8">
              <div className="grid grid-cols-3 gap-6 max-w-xl">
                <div>
                  <p className="text-xs text-slate-300">Disciplines</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-white mt-0.5">
                    8 Tracked
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300">Data Sync</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-white mt-0.5">
                    Real-Time
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300">Visual Views</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-white mt-0.5">
                    4 Live Charts
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
