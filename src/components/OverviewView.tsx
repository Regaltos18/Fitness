import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Plus, Target } from 'lucide-react';
import {
  CATEGORY_META,
  type FitnessActivity,
  type FitnessGoal,
  INTENSITY_META,
  PERIOD_LABELS,
  type UserProfile,
  type WorkspaceTab,
} from '../types/fitness';
import {
  buildCategoryBreakdown,
  buildDailySeries,
  computeDashboardMetrics,
  computeGoalPaceForecast,
  computeGoalProgressPercent,
  formatNumber,
} from '../lib/analytics';

interface OverviewViewProps {
  profile: UserProfile | null;
  goals: FitnessGoal[];
  activities: FitnessActivity[];
  loading: boolean;
  isDark: boolean;
  seedingDemo: boolean;
  onSeedDemo: () => Promise<void>;
  onOpenNewGoal: () => void;
  onOpenLogActivity: (goalId?: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export function OverviewView({
  profile,
  goals,
  activities,
  loading,
  isDark,
  seedingDemo,
  onSeedDemo,
  onOpenNewGoal,
  onOpenLogActivity,
  onNavigateTab,
}: OverviewViewProps) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);

  const metrics = useMemo(
    () => computeDashboardMetrics(goals, activities),
    [goals, activities]
  );

  const series = useMemo(
    () => buildDailySeries(activities, rangeDays),
    [activities, rangeDays]
  );

  const breakdown = useMemo(() => buildCategoryBreakdown(activities), [activities]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active').slice(0, 4),
    [goals]
  );

  const recentActivities = useMemo(() => activities.slice(0, 6), [activities]);

  const dailyTarget = profile?.dailyCalorieTarget ?? 550;
  const weeklySessionTarget = profile?.weeklyWorkoutTarget ?? 5;
  const weeklyTargetPct = Math.min(
    100,
    Math.round((metrics.weeklySessions / Math.max(1, weeklySessionTarget)) * 100)
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
        <div className="h-[360px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
          <div className="lg:col-span-5 h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
        </div>
      </div>
    );
  }

  const isCompletelyEmpty = goals.length === 0 && activities.length === 0;

  if (isCompletelyEmpty) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 md:p-12 max-w-3xl">
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400 mb-3">
          Welcome, {profile?.displayName ?? 'Athlete'}
        </p>
        <h2 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mb-3">
          Start your real-time fitness telemetry
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-8 max-w-xl">
          Create your first personal fitness goal or log a training session to activate live trend
          charts, pace forecasts, and weekly consistency analytics. You can also load a realistic
          sample training block to explore the workspace right away.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenNewGoal}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Target className="w-4 h-4" />
            <span>Create First Goal</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenLogActivity()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log First Activity</span>
          </button>

          {profile && !profile.hasSeededDemo && (
            <button
              type="button"
              onClick={() => void onSeedDemo()}
              disabled={seedingDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <span>{seedingDemo ? 'Loading sample block...' : 'Load Sample Training Data'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  return (
    <div className="space-y-6">
      {/* KPI Strip: 4-Column Flat Single-Elevation Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            7-Day Active Energy
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {metrics.weeklyCalories.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">kcal</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.weeklyCaloriesDeltaPct !== null ? (
              <span
                className={
                  metrics.weeklyCaloriesDeltaPct >= 0
                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                    : 'text-amber-700 dark:text-amber-400 font-medium'
                }
              >
                {metrics.weeklyCaloriesDeltaPct >= 0 ? '+' : ''}
                {metrics.weeklyCaloriesDeltaPct}% vs prior 7d
              </span>
            ) : (
              <span>Today: {metrics.todayCalories.toLocaleString()} kcal</span>
            )}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Weekly Training Time
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {metrics.weeklyMinutes.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">min</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.weeklySessions} of {weeklySessionTarget} target sessions ({weeklyTargetPct}%)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Goal Progress
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {metrics.avgGoalCompletionPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">avg</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.activeGoalsCount} active · {metrics.completedGoalsCount} completed
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Consistency Streak
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {metrics.currentStreakDays}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {metrics.currentStreakDays === 1 ? 'day' : 'days'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {metrics.currentStreakDays > 0
              ? 'Active consecutive training days'
              : 'Log a session today to start a streak'}
          </p>
        </div>
      </section>

      {/* Primary Focal Anchor: Real-Time Multi-Metric Telemetry Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Real-Time Energy &amp; Duration Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily active kilocalories (area) and workout minutes (bars) vs {dailyTarget} kcal
              target
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg self-start sm:self-auto"
            role="group"
            aria-label="Chart time range"
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  rangeDays === days
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="cadenceEnergyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0D9488" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                minTickGap={18}
              />
              <YAxis
                yAxisId="kcal"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="min"
                orientation="right"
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
                  boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                }}
                labelStyle={{ fontWeight: 600, marginBottom: '4px' }}
              />
              <ReferenceLine
                yAxisId="kcal"
                y={dailyTarget}
                stroke="#EA580C"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Bar
                yAxisId="min"
                dataKey="durationMinutes"
                name="Active Minutes"
                fill={isDark ? '#334155' : '#CBD5E1'}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Area
                yAxisId="kcal"
                type="monotone"
                dataKey="calories"
                name="Calories (kcal)"
                stroke="#0D9488"
                strokeWidth={2.25}
                fill="url(#cadenceEnergyFill)"
                activeDot={{ r: 5, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-teal-600 inline-block" />
              <span>Active Calories (kcal)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-700 inline-block" />
              <span>Duration (min)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 border-t border-dashed border-orange-600 inline-block" />
              <span>Daily Target ({dailyTarget} kcal)</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('analytics')}
            className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors cursor-pointer"
          >
            <span>Open Full Analytics</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Lower Split: Active Goals Progress + Recent Sessions & Discipline Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Goals Progress List */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Active Goals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live progress synced with your logged sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              View All ({goals.length})
            </button>
          </div>

          {activeGoals.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center py-8">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                No active goals right now. Set a measurable distance, session, or duration target.
              </p>
              <button
                type="button"
                onClick={onOpenNewGoal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Goal</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {activeGoals.map((goal) => {
                const pct = computeGoalProgressPercent(goal);
                const forecast = computeGoalPaceForecast(goal, activities);
                const catMeta = CATEGORY_META[goal.category];

                return (
                  <div key={goal.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {goal.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {catMeta.label} · {PERIOD_LABELS[goal.period]} · {forecast}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                            {formatNumber(goal.currentValue)}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                            {' '}
                            / {formatNumber(goal.targetValue)} {goal.metricUnit}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenLogActivity(goal.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Log
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: catMeta.chartColor,
                          }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-medium text-slate-600 dark:text-slate-400 w-9 text-right">
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Discipline Mix & Recent Activity */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Recent Sessions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Latest activity entries across all disciplines
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('activities')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              All Logs
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <div className="py-8">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                No workouts logged yet. Add a session to populate your charts.
              </p>
              <button
                type="button"
                onClick={() => onOpenLogActivity()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Activity</span>
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 mb-6">
                {recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {CATEGORY_META[act.category].label} ·{' '}
                        <span className={INTENSITY_META[act.intensity].textClass}>
                          {INTENSITY_META[act.intensity].label}
                        </span>{' '}
                        · <span className="font-mono tabular-nums">{act.performedDate}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                        {formatNumber(act.value)} {act.unit}
                      </p>
                      <p className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {act.durationMinutes}m · {act.caloriesBurned} kcal
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {breakdown.length > 0 && (
                <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/80">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                    Energy Share by Discipline
                  </p>
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 mb-2.5">
                    {breakdown.map((item) => (
                      <div
                        key={item.category}
                        style={{
                          width: `${Math.max(item.sharePercent, 3)}%`,
                          backgroundColor: item.color,
                        }}
                        title={`${item.label}: ${item.sharePercent}%`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {breakdown.slice(0, 4).map((item) => (
                      <span key={item.category} className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {item.sharePercent}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
