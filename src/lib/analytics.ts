import {
  type ActivityIntensity,
  CATEGORY_META,
  type FitnessActivity,
  type FitnessCategory,
  type FitnessGoal,
} from '../types/fitness';
import { getLocalIsoDate } from './fitnessService';

export interface DailySeriesPoint {
  date: string;
  shortLabel: string;
  calories: number;
  durationMinutes: number;
  sessions: number;
  rollingAvgCalories: number;
  low: number;
  moderate: number;
  high: number;
  peak: number;
}

export interface CategoryBreakdownItem {
  category: FitnessCategory;
  label: string;
  color: string;
  sessions: number;
  durationMinutes: number;
  calories: number;
  sharePercent: number;
}

export interface DashboardMetrics {
  weeklyCalories: number;
  prevWeeklyCalories: number;
  weeklyCaloriesDeltaPct: number | null;
  weeklyMinutes: number;
  weeklySessions: number;
  activeGoalsCount: number;
  completedGoalsCount: number;
  avgGoalCompletionPct: number;
  currentStreakDays: number;
  todayCalories: number;
}

export interface HeatmapCell {
  date: string;
  dayName: string;
  label: string;
  sessions: number;
  minutes: number;
  calories: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDayShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'short' });
}

export function computeDashboardMetrics(
  goals: FitnessGoal[],
  activities: FitnessActivity[]
): DashboardMetrics {
  const today = getLocalIsoDate(0);
  const sevenDaysAgo = getLocalIsoDate(-6);
  const fourteenDaysAgo = getLocalIsoDate(-13);
  const eightDaysAgo = getLocalIsoDate(-7);

  let weeklyCalories = 0;
  let prevWeeklyCalories = 0;
  let weeklyMinutes = 0;
  let weeklySessions = 0;
  let todayCalories = 0;

  const activeDates = new Set<string>();

  for (const act of activities) {
    activeDates.add(act.performedDate);
    if (act.performedDate === today) {
      todayCalories += act.caloriesBurned;
    }
    if (act.performedDate >= sevenDaysAgo && act.performedDate <= today) {
      weeklyCalories += act.caloriesBurned;
      weeklyMinutes += act.durationMinutes;
      weeklySessions += 1;
    } else if (act.performedDate >= fourteenDaysAgo && act.performedDate <= eightDaysAgo) {
      prevWeeklyCalories += act.caloriesBurned;
    }
  }

  // Consecutive days streak ending today or yesterday
  let streak = 0;
  const startOffset = activeDates.has(today) ? 0 : -1;
  for (let i = startOffset; i >= -365; i--) {
    if (activeDates.has(getLocalIsoDate(i))) {
      streak += 1;
    } else {
      break;
    }
  }

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  const avgGoalCompletionPct =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((acc, g) => {
            const pct = g.targetValue > 0 ? Math.min(100, (g.currentValue / g.targetValue) * 100) : 0;
            return acc + pct;
          }, 0) / activeGoals.length
        )
      : completedGoals.length > 0
        ? 100
        : 0;

  const weeklyCaloriesDeltaPct =
    prevWeeklyCalories > 0
      ? Math.round(((weeklyCalories - prevWeeklyCalories) / prevWeeklyCalories) * 100)
      : null;

  return {
    weeklyCalories,
    prevWeeklyCalories,
    weeklyCaloriesDeltaPct,
    weeklyMinutes,
    weeklySessions,
    activeGoalsCount: activeGoals.length,
    completedGoalsCount: completedGoals.length,
    avgGoalCompletionPct,
    currentStreakDays: streak,
    todayCalories,
  };
}

export function buildDailySeries(
  activities: FitnessActivity[],
  days: number
): DailySeriesPoint[] {
  const map = new Map<
    string,
    {
      calories: number;
      durationMinutes: number;
      sessions: number;
      intensity: Record<ActivityIntensity, number>;
    }
  >();

  for (let i = days - 1; i >= 0; i--) {
    const iso = getLocalIsoDate(-i);
    map.set(iso, {
      calories: 0,
      durationMinutes: 0,
      sessions: 0,
      intensity: { low: 0, moderate: 0, high: 0, peak: 0 },
    });
  }

  for (const act of activities) {
    const bucket = map.get(act.performedDate);
    if (!bucket) continue;
    bucket.calories += act.caloriesBurned;
    bucket.durationMinutes += act.durationMinutes;
    bucket.sessions += 1;
    bucket.intensity[act.intensity] += act.durationMinutes;
  }

  const ordered = Array.from(map.entries()).map(([date, val]) => ({
    date,
    shortLabel: formatShortDate(date),
    calories: Math.round(val.calories),
    durationMinutes: Math.round(val.durationMinutes),
    sessions: val.sessions,
    rollingAvgCalories: 0,
    low: Math.round(val.intensity.low),
    moderate: Math.round(val.intensity.moderate),
    high: Math.round(val.intensity.high),
    peak: Math.round(val.intensity.peak),
  }));

  for (let i = 0; i < ordered.length; i++) {
    const windowStart = Math.max(0, i - 6);
    let sum = 0;
    const count = i - windowStart + 1;
    for (let j = windowStart; j <= i; j++) {
      sum += ordered[j].calories;
    }
    ordered[i].rollingAvgCalories = Math.round(sum / count);
  }

  return ordered;
}

export function buildCategoryBreakdown(
  activities: FitnessActivity[]
): CategoryBreakdownItem[] {
  const totals = new Map<
    FitnessCategory,
    { sessions: number; durationMinutes: number; calories: number }
  >();

  let totalCalories = 0;
  let totalMinutes = 0;

  for (const act of activities) {
    const prev = totals.get(act.category) ?? {
      sessions: 0,
      durationMinutes: 0,
      calories: 0,
    };
    prev.sessions += 1;
    prev.durationMinutes += act.durationMinutes;
    prev.calories += act.caloriesBurned;
    totals.set(act.category, prev);
    totalCalories += act.caloriesBurned;
    totalMinutes += act.durationMinutes;
  }

  const denominator = totalCalories > 0 ? totalCalories : totalMinutes || 1;

  return Array.from(totals.entries())
    .map(([category, stat]) => {
      const meta = CATEGORY_META[category];
      const numerator = totalCalories > 0 ? stat.calories : stat.durationMinutes;
      return {
        category,
        label: meta.label,
        color: meta.chartColor,
        sessions: stat.sessions,
        durationMinutes: Math.round(stat.durationMinutes),
        calories: Math.round(stat.calories),
        sharePercent: Math.round((numerator / denominator) * 100),
      };
    })
    .sort((a, b) => b.calories - a.calories || b.durationMinutes - a.durationMinutes);
}

export function buildConsistencyHeatmap(activities: FitnessActivity[]): HeatmapCell[] {
  const map = new Map<string, { sessions: number; minutes: number; calories: number }>();
  for (const act of activities) {
    const prev = map.get(act.performedDate) ?? { sessions: 0, minutes: 0, calories: 0 };
    prev.sessions += 1;
    prev.minutes += act.durationMinutes;
    prev.calories += act.caloriesBurned;
    map.set(act.performedDate, prev);
  }

  const cells: HeatmapCell[] = [];
  for (let i = 27; i >= 0; i--) {
    const date = getLocalIsoDate(-i);
    const stat = map.get(date) ?? { sessions: 0, minutes: 0, calories: 0 };
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (stat.calories >= 700 || stat.minutes >= 75) level = 4;
    else if (stat.calories >= 450 || stat.minutes >= 45) level = 3;
    else if (stat.calories >= 200 || stat.minutes >= 25) level = 2;
    else if (stat.sessions > 0) level = 1;

    cells.push({
      date,
      dayName: formatDayShort(date),
      label: formatShortDate(date),
      sessions: stat.sessions,
      minutes: stat.minutes,
      calories: stat.calories,
      level,
    });
  }
  return cells;
}

export function computeGoalProgressPercent(goal: FitnessGoal): number {
  if (goal.targetValue <= 0) return 0;
  return Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
}

export function computeGoalPaceForecast(
  goal: FitnessGoal,
  activities: FitnessActivity[]
): string {
  if (goal.status === 'completed') return 'Milestone reached';
  if (goal.status === 'archived') return 'Archived';

  const remaining = Math.max(0, goal.targetValue - goal.currentValue);
  if (remaining <= 0) return 'Target achieved';

  const linked = activities.filter((a) => a.goalId === goal.id);
  const fourteenDaysAgo = getLocalIsoDate(-13);
  const recentVolume = linked
    .filter((a) => a.performedDate >= fourteenDaysAgo)
    .reduce((sum, a) => sum + a.value, 0);

  if (recentVolume <= 0) {
    return `${formatNumber(remaining)} ${goal.metricUnit} remaining`;
  }

  const dailyRate = recentVolume / 14;
  const estDays = Math.ceil(remaining / dailyRate);
  if (estDays <= 1) return 'On pace to finish tomorrow';
  if (estDays > 180) return `${formatNumber(remaining)} ${goal.metricUnit} left`;
  return `Est. ${estDays} days at current pace`;
}

export function formatNumber(val: number): string {
  if (Number.isInteger(val)) return val.toLocaleString('en-US');
  return val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function exportActivitiesToCsv(activities: FitnessActivity[]): void {
  const headers = [
    'Date',
    'Title',
    'Category',
    'Value',
    'Unit',
    'Duration (min)',
    'Calories (kcal)',
    'Intensity',
    'Notes',
  ];

  const escapeCell = (v: string | number) => {
    const str = String(v ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = activities.map((a) =>
    [
      a.performedDate,
      a.title,
      CATEGORY_META[a.category].label,
      a.value,
      a.unit,
      a.durationMinutes,
      a.caloriesBurned,
      a.intensity,
      a.notes ?? '',
    ]
      .map(escapeCell)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `cadence-activities-${getLocalIsoDate(0)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
