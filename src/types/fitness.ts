import type { Timestamp } from 'firebase/firestore';

export type FitnessCategory =
  | 'running'
  | 'strength'
  | 'cycling'
  | 'swimming'
  | 'mobility'
  | 'steps'
  | 'calories'
  | 'hydration';

export type GoalPeriod = 'daily' | 'weekly' | 'monthly' | 'total';
export type GoalStatus = 'active' | 'completed' | 'archived';
export type ActivityIntensity = 'low' | 'moderate' | 'high' | 'peak';
export type UnitSystem = 'metric' | 'imperial';
export type WorkspaceTab = 'overview' | 'goals' | 'activities' | 'analytics';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  unitSystem: UnitSystem;
  weeklyWorkoutTarget: number;
  dailyCalorieTarget: number;
  hasSeededDemo: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FitnessGoal {
  id: string;
  userId: string;
  title: string;
  category: FitnessCategory;
  metricUnit: string;
  targetValue: number;
  currentValue: number;
  period: GoalPeriod;
  status: GoalStatus;
  deadline?: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FitnessActivity {
  id: string;
  userId: string;
  goalId?: string;
  title: string;
  category: FitnessCategory;
  value: number;
  unit: string;
  durationMinutes: number;
  caloriesBurned: number;
  intensity: ActivityIntensity;
  performedDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

/**
 * Verbatim validation constants synchronized with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  ID_MAX_LENGTH: 128,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 254,
  TITLE_MAX: 100,
  UNIT_MAX: 24,
  NOTES_MAX: 300,
  VALUE_MAX: 1000000,
  DURATION_MAX: 1440,
  CALORIES_MAX: 20000,
  WEEKLY_WORKOUT_MIN: 1,
  WEEKLY_WORKOUT_MAX: 21,
  DAILY_CALORIE_MIN: 100,
  DAILY_CALORIE_MAX: 10000,
} as const;

export interface CategoryMeta {
  id: FitnessCategory;
  label: string;
  defaultUnitMetric: string;
  defaultUnitImperial: string;
  chartColor: string;
}

export const CATEGORY_META: Record<FitnessCategory, CategoryMeta> = {
  running: {
    id: 'running',
    label: 'Running',
    defaultUnitMetric: 'km',
    defaultUnitImperial: 'mi',
    chartColor: '#0D9488',
  },
  strength: {
    id: 'strength',
    label: 'Strength',
    defaultUnitMetric: 'sessions',
    defaultUnitImperial: 'sessions',
    chartColor: '#EA580C',
  },
  cycling: {
    id: 'cycling',
    label: 'Cycling',
    defaultUnitMetric: 'km',
    defaultUnitImperial: 'mi',
    chartColor: '#2563EB',
  },
  swimming: {
    id: 'swimming',
    label: 'Swimming',
    defaultUnitMetric: 'm',
    defaultUnitImperial: 'yd',
    chartColor: '#0284C7',
  },
  mobility: {
    id: 'mobility',
    label: 'Mobility',
    defaultUnitMetric: 'min',
    defaultUnitImperial: 'min',
    chartColor: '#7C3AED',
  },
  steps: {
    id: 'steps',
    label: 'Steps',
    defaultUnitMetric: 'steps',
    defaultUnitImperial: 'steps',
    chartColor: '#16A34A',
  },
  calories: {
    id: 'calories',
    label: 'Active Energy',
    defaultUnitMetric: 'kcal',
    defaultUnitImperial: 'kcal',
    chartColor: '#D97706',
  },
  hydration: {
    id: 'hydration',
    label: 'Hydration',
    defaultUnitMetric: 'L',
    defaultUnitImperial: 'oz',
    chartColor: '#0891B2',
  },
};

export const CATEGORIES_LIST: CategoryMeta[] = Object.values(CATEGORY_META);

export const INTENSITY_META: Record<
  ActivityIntensity,
  { label: string; color: string; textClass: string }
> = {
  low: {
    label: 'Low',
    color: '#64748B',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
  moderate: {
    label: 'Moderate',
    color: '#0D9488',
    textClass: 'text-teal-700 dark:text-teal-400',
  },
  high: {
    label: 'High',
    color: '#D97706',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  peak: {
    label: 'Peak',
    color: '#DC2626',
    textClass: 'text-red-700 dark:text-red-400',
  },
};

export const PERIOD_LABELS: Record<GoalPeriod, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  total: 'Milestone',
};

export const STATUS_LABELS: Record<GoalStatus, string> = {
  active: 'Active',
  completed: 'Completed',
  archived: 'Archived',
};
