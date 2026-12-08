import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check } from 'lucide-react';
import {
  type FitnessActivity,
  INTENSITY_META,
  SCHEMA_LIMITS,
  type UnitSystem,
  type UserProfile,
} from '../types/fitness';
import {
  buildCategoryBreakdown,
  buildConsistencyHeatmap,
  buildDailySeries,
} from '../lib/analytics';

interface AnalyticsViewProps {
  profile: UserProfile | null;
  activities: FitnessActivity[];
  loading: boolean;
  isDark: boolean;
  onUpdatePreferences: (updates: {
    displayName: string;
    unitSystem: UnitSystem;
    weeklyWorkoutTarget: number;
    dailyCalorieTarget: number;
  }) => Promise<boolean>;
}

export function AnalyticsView({
  profile,
  activities,
  loading,
  isDark,
  onUpdatePreferences,
}: AnalyticsViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(profile?.unitSystem ?? 'metric');
  const [weeklyTarget, setWeeklyTarget] = useState(String(profile?.weeklyWorkoutTarget ?? 5));
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(
    String(profile?.dailyCalorieTarget ?? 550)
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [hoveredCellDate, setHoveredCellDate] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUnitSystem(profile.unitSystem);
    setWeeklyTarget(String(profile.weeklyWorkoutTarget));
    setDailyCalorieTarget(String(profile.dailyCalorieTarget));
  }, [profile]);

  const series30 = useMemo(() => buildDailySeries(activities, 30), [activities]);
  const series14 = useMemo(() => series30.slice(-14), [series30]);
  const breakdown = useMemo(() => buildCategoryBreakdown(activities), [activities]);
  const heatmap = useMemo(() => buildConsistencyHeatmap(activities), [activities]);

  const activeCell = useMemo(
    () => heatmap.find((c) => c.date === hoveredCellDate) ?? heatmap[heatmap.length - 1],
    [heatmap, hoveredCellDate]
  );

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setSavedToast(false);
    try {
      const changed = await onUpdatePreferences({
        displayName,
        unitSystem,
        weeklyWorkoutTarget: Number(weeklyTarget) || 5,
        dailyCalorieTarget: Number(dailyCalorieTarget) || 550,
      });
      if (changed) {
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2500);
      }
    } finally {
      setSavingPrefs(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
          <div className="h-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
        </div>
        <div className="h-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const levelBg = (level: 0 | 1 | 2 | 3 | 4) => {
    switch (level) {
      case 0:
        return 'bg-slate-100 dark:bg-slate-800/80';
      case 1:
        return 'bg-teal-200 dark:bg-teal-900/70';
      case 2:
        return 'bg-teal-400 dark:bg-teal-700';
      case 3:
        return 'bg-teal-600 dark:bg-teal-500';
      case 4:
        return 'bg-orange-500 dark:bg-orange-500';
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: 30-Day Rolling Average Energy + 14-Day Intensity Zone Load */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              30-Day Rolling Energy Average
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              7-day smoothed moving average (kcal/day) against raw daily output
            </p>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series30} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="rollingFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EA580C" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#EA580C" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                  minTickGap={26}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="calories"
                  name="Daily kcal"
                  stroke="#94A3B8"
                  strokeWidth={1.25}
                  fill="transparent"
                />
                <Area
                  type="monotone"
                  dataKey="rollingAvgCalories"
                  name="7-Day Avg kcal"
                  stroke="#EA580C"
                  strokeWidth={2.25}
                  fill="url(#rollingFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              14-Day Intensity Zone Load
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stacked training minutes segmented by Low, Moderate, High, and Peak effort
            </p>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series14} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="low" stackId="z" name="Low (min)" fill={INTENSITY_META.low.color} />
                <Bar
                  dataKey="moderate"
                  stackId="z"
                  name="Moderate (min)"
                  fill={INTENSITY_META.moderate.color}
                />
                <Bar dataKey="high" stackId="z" name="High (min)" fill={INTENSITY_META.high.color} />
                <Bar
                  dataKey="peak"
                  stackId="z"
                  name="Peak (min)"
                  fill={INTENSITY_META.peak.color}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2: Discipline Breakdown Donut + 28-Day Consistency Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="mb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Discipline Energy Allocation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribution of total active kilocalories and time across logged categories
            </p>
          </div>

          {breakdown.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-10">
              Log activities across one or more disciplines to visualize category distribution.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdown}
                      dataKey="calories"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {breakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-7 divide-y divide-slate-100 dark:divide-slate-800/80">
                {breakdown.map((item) => (
                  <div
                    key={item.category}
                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        ({item.sessions})
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {item.calories.toLocaleString()} kcal · {item.sharePercent}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  28-Day Consistency Matrix
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily effort intensity over the past four weeks
                </p>
              </div>
              {activeCell && (
                <div className="text-right text-xs font-mono tabular-nums">
                  <p className="font-semibold text-slate-900 dark:text-white">{activeCell.label}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {activeCell.sessions}x · {activeCell.minutes}m · {activeCell.calories} kcal
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-7 gap-2 mt-4">
              {heatmap.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHoveredCellDate(cell.date)}
                  onFocus={() => setHoveredCellDate(cell.date)}
                  onClick={() => setHoveredCellDate(cell.date)}
                  aria-label={`${cell.label}: ${cell.sessions} sessions, ${cell.calories} kcal`}
                  className={`aspect-square rounded-md transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-teal-600 cursor-pointer flex items-end justify-end p-1 ${levelBg(cell.level)} ${
                    activeCell?.date === cell.date
                      ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-1 dark:ring-offset-slate-900'
                      : ''
                  }`}
                >
                  <span className="font-mono text-[10px] leading-none text-slate-700/75 dark:text-slate-200/80">
                    {cell.date.slice(8)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Rest</span>
            <div className="flex items-center gap-1.5">
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span key={lvl} className={`w-3.5 h-3.5 rounded-xs ${levelBg(lvl)}`} />
              ))}
            </div>
            <span>Peak Load</span>
          </div>
        </section>
      </div>

      {/* Row 3: Personal Target & Profile Calibration */}
      {profile && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Baseline Targets &amp; Measurement Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Updates reference lines across your real-time charts and default goal units
            </p>
          </div>

          <form
            onSubmit={(e) => void handleSavePrefs(e)}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Athlete Name
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Unit System
              </label>
              <select
                value={unitSystem}
                onChange={(e) => setUnitSystem(e.target.value as UnitSystem)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              >
                <option value="metric">Metric (km, kg, L)</option>
                <option value="imperial">Imperial (mi, lb, oz)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Weekly Sessions Goal
              </label>
              <input
                type="number"
                min={SCHEMA_LIMITS.WEEKLY_WORKOUT_MIN}
                max={SCHEMA_LIMITS.WEEKLY_WORKOUT_MAX}
                required
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Daily Calorie Target
              </label>
              <input
                type="number"
                min={SCHEMA_LIMITS.DAILY_CALORIE_MIN}
                max={SCHEMA_LIMITS.DAILY_CALORIE_MAX}
                required
                value={dailyCalorieTarget}
                onChange={(e) => setDailyCalorieTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {savedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>{savingPrefs ? 'Saving...' : 'Save Targets'}</span>
                )}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
