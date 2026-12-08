import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  type ActivityIntensity,
  type FitnessActivity,
  type FitnessCategory,
  type FitnessGoal,
  type GoalPeriod,
  type GoalStatus,
  SCHEMA_LIMITS,
  type UnitSystem,
  type UserProfile,
} from '../types/fitness';

function createValidId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const raw = `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, SCHEMA_LIMITS.ID_MAX_LENGTH);
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampNumber(value: number, min: number, max: number): number {
  const num = Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function getLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizeIsoDate(dateStr?: string): string | undefined {
  if (!dateStr) return undefined;
  const trimmed = dateStr.trim();
  return SCHEMA_LIMITS.ISO_DATE_PATTERN.test(trimmed) ? trimmed : undefined;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'Athlete',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    );
    const email = clampString(user.email || 'athlete@example.com', SCHEMA_LIMITS.EMAIL_MAX);

    const payload = {
      uid: user.uid,
      displayName: displayName || 'Athlete',
      email,
      unitSystem: 'metric' as UnitSystem,
      weeklyWorkoutTarget: 5,
      dailyCalorieTarget: 550,
      hasSeededDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  current: UserProfile,
  updates: {
    displayName: string;
    unitSystem: UnitSystem;
    weeklyWorkoutTarget: number;
    dailyCalorieTarget: number;
  }
): Promise<boolean> {
  const cleanName = clampString(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || current.displayName;
  const cleanWeekly = Math.round(
    clampNumber(updates.weeklyWorkoutTarget, SCHEMA_LIMITS.WEEKLY_WORKOUT_MIN, SCHEMA_LIMITS.WEEKLY_WORKOUT_MAX)
  );
  const cleanCalories = Math.round(
    clampNumber(updates.dailyCalorieTarget, SCHEMA_LIMITS.DAILY_CALORIE_MIN, SCHEMA_LIMITS.DAILY_CALORIE_MAX)
  );

  // Skip no-op writes to conserve Firestore quota
  if (
    cleanName === current.displayName &&
    updates.unitSystem === current.unitSystem &&
    cleanWeekly === current.weeklyWorkoutTarget &&
    cleanCalories === current.dailyCalorieTarget
  ) {
    return false;
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      unitSystem: updates.unitSystem,
      weeklyWorkoutTarget: cleanWeekly,
      dailyCalorieTarget: cleanCalories,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface GoalFormInput {
  title: string;
  category: FitnessCategory;
  metricUnit: string;
  targetValue: number;
  currentValue?: number;
  period: GoalPeriod;
  deadline?: string;
  notes?: string;
}

export async function createGoal(uid: string, input: GoalFormInput): Promise<string> {
  const goalId = createValidId('goal');
  const path = `goals/${goalId}`;
  const cleanTitle = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const cleanUnit = clampString(input.metricUnit, SCHEMA_LIMITS.UNIT_MAX);
  const cleanTarget = clampNumber(input.targetValue, 0.1, SCHEMA_LIMITS.VALUE_MAX);
  const cleanCurrent = clampNumber(input.currentValue ?? 0, 0, SCHEMA_LIMITS.VALUE_MAX);
  const cleanDeadline = sanitizeIsoDate(input.deadline);
  const cleanNotes = input.notes ? clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX) : '';

  const payload: Record<string, unknown> = {
    userId: uid,
    title: cleanTitle || 'Untitled Goal',
    category: input.category,
    metricUnit: cleanUnit || 'units',
    targetValue: cleanTarget,
    currentValue: cleanCurrent,
    period: input.period,
    status: 'active' as GoalStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanDeadline) payload.deadline = cleanDeadline;
  if (cleanNotes.length > 0) payload.notes = cleanNotes;

  try {
    await setDoc(doc(db, 'goals', goalId), payload);
    return goalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGoalDetails(goal: FitnessGoal, input: GoalFormInput): Promise<void> {
  if (goal.status !== 'active') return;
  const path = `goals/${goal.id}`;
  const cleanTitle = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX) || goal.title;
  const cleanUnit = clampString(input.metricUnit, SCHEMA_LIMITS.UNIT_MAX) || goal.metricUnit;
  const cleanTarget = clampNumber(input.targetValue, 0.1, SCHEMA_LIMITS.VALUE_MAX);
  const cleanDeadline = sanitizeIsoDate(input.deadline);
  const cleanNotes = input.notes !== undefined ? clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX) : goal.notes;

  const updatePayload: Record<string, unknown> = {
    title: cleanTitle,
    category: input.category,
    metricUnit: cleanUnit,
    targetValue: cleanTarget,
    period: input.period,
    updatedAt: serverTimestamp(),
  };

  if (cleanDeadline) {
    updatePayload.deadline = cleanDeadline;
  }
  if (cleanNotes !== undefined) {
    updatePayload.notes = cleanNotes;
  }

  try {
    await updateDoc(doc(db, 'goals', goal.id), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGoalTerminalStatus(
  goalId: string,
  nextStatus: 'completed' | 'archived'
): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'goals', goalId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(goalId: string): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ActivityFormInput {
  goalId?: string;
  title: string;
  category: FitnessCategory;
  value: number;
  unit: string;
  durationMinutes: number;
  caloriesBurned: number;
  intensity: ActivityIntensity;
  performedDate: string;
  notes?: string;
}

export async function logActivityWithGoalSync(
  uid: string,
  input: ActivityFormInput,
  linkedGoal?: FitnessGoal | null
): Promise<string> {
  const activityId = createValidId('act');
  const path = `activities/${activityId}`;

  const cleanTitle = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX) || 'Workout Session';
  const cleanUnit = clampString(input.unit, SCHEMA_LIMITS.UNIT_MAX) || 'units';
  const cleanValue = clampNumber(input.value, 0.1, SCHEMA_LIMITS.VALUE_MAX);
  const cleanDuration = Math.round(clampNumber(input.durationMinutes, 0, SCHEMA_LIMITS.DURATION_MAX));
  const cleanCalories = Math.round(clampNumber(input.caloriesBurned, 0, SCHEMA_LIMITS.CALORIES_MAX));
  const cleanDate = sanitizeIsoDate(input.performedDate) || getLocalIsoDate(0);
  const cleanNotes = input.notes ? clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX) : '';

  const activityPayload: Record<string, unknown> = {
    userId: uid,
    title: cleanTitle,
    category: input.category,
    value: cleanValue,
    unit: cleanUnit,
    durationMinutes: cleanDuration,
    caloriesBurned: cleanCalories,
    intensity: input.intensity,
    performedDate: cleanDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (linkedGoal && SCHEMA_LIMITS.ID_PATTERN.test(linkedGoal.id)) {
    activityPayload.goalId = linkedGoal.id;
  }
  if (cleanNotes.length > 0) {
    activityPayload.notes = cleanNotes;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'activities', activityId), activityPayload);

    if (linkedGoal && linkedGoal.status === 'active') {
      const nextCurrent = clampNumber(
        linkedGoal.currentValue + cleanValue,
        0,
        SCHEMA_LIMITS.VALUE_MAX
      );
      const nextStatus: GoalStatus =
        nextCurrent >= linkedGoal.targetValue ? 'completed' : 'active';
      batch.update(doc(db, 'goals', linkedGoal.id), {
        currentValue: nextCurrent,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return activityId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActivityWithGoalSync(
  existing: FitnessActivity,
  input: ActivityFormInput,
  linkedGoal?: FitnessGoal | null
): Promise<void> {
  const path = `activities/${existing.id}`;
  const cleanTitle = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX) || existing.title;
  const cleanUnit = clampString(input.unit, SCHEMA_LIMITS.UNIT_MAX) || existing.unit;
  const cleanValue = clampNumber(input.value, 0.1, SCHEMA_LIMITS.VALUE_MAX);
  const cleanDuration = Math.round(clampNumber(input.durationMinutes, 0, SCHEMA_LIMITS.DURATION_MAX));
  const cleanCalories = Math.round(clampNumber(input.caloriesBurned, 0, SCHEMA_LIMITS.CALORIES_MAX));
  const cleanDate = sanitizeIsoDate(input.performedDate) || existing.performedDate;
  const cleanNotes = input.notes !== undefined ? clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX) : existing.notes;

  const updatePayload: Record<string, unknown> = {
    title: cleanTitle,
    category: input.category,
    value: cleanValue,
    unit: cleanUnit,
    durationMinutes: cleanDuration,
    caloriesBurned: cleanCalories,
    intensity: input.intensity,
    performedDate: cleanDate,
    updatedAt: serverTimestamp(),
  };

  if (cleanNotes !== undefined) {
    updatePayload.notes = cleanNotes;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'activities', existing.id), updatePayload);

    const delta = cleanValue - existing.value;
    if (linkedGoal && linkedGoal.status === 'active' && Math.abs(delta) > 0.001) {
      const nextCurrent = clampNumber(
        Math.max(0, linkedGoal.currentValue + delta),
        0,
        SCHEMA_LIMITS.VALUE_MAX
      );
      const nextStatus: GoalStatus =
        nextCurrent >= linkedGoal.targetValue ? 'completed' : 'active';
      batch.update(doc(db, 'goals', linkedGoal.id), {
        currentValue: nextCurrent,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteActivityWithGoalSync(
  activity: FitnessActivity,
  linkedGoal?: FitnessGoal | null
): Promise<void> {
  const path = `activities/${activity.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'activities', activity.id));

    if (linkedGoal && linkedGoal.status === 'active') {
      const nextCurrent = clampNumber(
        Math.max(0, linkedGoal.currentValue - activity.value),
        0,
        SCHEMA_LIMITS.VALUE_MAX
      );
      batch.update(doc(db, 'goals', linkedGoal.id), {
        currentValue: nextCurrent,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Guarded one-time sample data seeder (<= 10 docs total: 3 goals + 7 activities).
 * Triggered strictly by an explicit user click and locked via hasSeededDemo sentinel.
 */
export async function seedSampleFitnessData(uid: string, profile: UserProfile): Promise<void> {
  if (profile.hasSeededDemo) return;

  const runGoalId = createValidId('goal_run');
  const strengthGoalId = createValidId('goal_str');
  const cycleGoalId = createValidId('goal_cyc');
  const isImperial = profile.unitSystem === 'imperial';
  const distUnit = isImperial ? 'mi' : 'km';

  try {
    const batch = writeBatch(db);

    // 3 Goals
    batch.set(doc(db, 'goals', runGoalId), {
      userId: uid,
      title: isImperial ? 'Monthly 40 mi Endurance Block' : 'Monthly 65 km Endurance Block',
      category: 'running',
      metricUnit: distUnit,
      targetValue: isImperial ? 40 : 65,
      currentValue: isImperial ? 24.5 : 39.2,
      period: 'monthly',
      status: 'active',
      deadline: getLocalIsoDate(18),
      notes: 'Steady Zone 2 aerobic base with one weekly threshold tempo run.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'goals', strengthGoalId), {
      userId: uid,
      title: 'Weekly Compound Strength Volume',
      category: 'strength',
      metricUnit: 'sessions',
      targetValue: 4,
      currentValue: 3,
      period: 'weekly',
      status: 'active',
      deadline: getLocalIsoDate(3),
      notes: 'Upper/lower split prioritizing progressive overload and posterior chain.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'goals', cycleGoalId), {
      userId: uid,
      title: isImperial ? '75 mi Coastal Tempo Cycling' : '120 km Coastal Tempo Cycling',
      category: 'cycling',
      metricUnit: distUnit,
      targetValue: isImperial ? 75 : 120,
      currentValue: isImperial ? 52 : 84,
      period: 'monthly',
      status: 'active',
      deadline: getLocalIsoDate(14),
      notes: 'Sustained cadence intervals at 88-94 RPM.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 7 Multi-day Activities across the last 10 days (total 10 docs)
    const sampleActivities: Array<{
      goalId?: string;
      title: string;
      category: FitnessCategory;
      value: number;
      unit: string;
      durationMinutes: number;
      caloriesBurned: number;
      intensity: ActivityIntensity;
      dayOffset: number;
      notes: string;
    }> = [
      {
        goalId: runGoalId,
        title: 'Threshold Tempo Run',
        category: 'running',
        value: isImperial ? 6.2 : 10.0,
        unit: distUnit,
        durationMinutes: 46,
        caloriesBurned: 640,
        intensity: 'high',
        dayOffset: 0,
        notes: 'Negative splits on final 3 intervals, strong cadence.',
      },
      {
        goalId: strengthGoalId,
        title: 'Lower Body Power & Core',
        category: 'strength',
        value: 1,
        unit: 'sessions',
        durationMinutes: 55,
        caloriesBurned: 420,
        intensity: 'high',
        dayOffset: -1,
        notes: 'Back squats, Romanian deadlifts, and weighted carries.',
      },
      {
        goalId: cycleGoalId,
        title: 'Endurance Road Ride',
        category: 'cycling',
        value: isImperial ? 28.0 : 45.0,
        unit: distUnit,
        durationMinutes: 95,
        caloriesBurned: 890,
        intensity: 'moderate',
        dayOffset: -2,
        notes: 'Steady aerodynamic posture with rolling climbs.',
      },
      {
        goalId: runGoalId,
        title: 'Morning Aerobic Base Run',
        category: 'running',
        value: isImperial ? 5.1 : 8.2,
        unit: distUnit,
        durationMinutes: 42,
        caloriesBurned: 510,
        intensity: 'moderate',
        dayOffset: -3,
        notes: 'Relaxed nasal breathing pace in Zone 2.',
      },
      {
        goalId: strengthGoalId,
        title: 'Upper Body Push / Pull',
        category: 'strength',
        value: 1,
        unit: 'sessions',
        durationMinutes: 50,
        caloriesBurned: 380,
        intensity: 'moderate',
        dayOffset: -5,
        notes: 'Weighted pull-ups, incline press, and scapular stability.',
      },
      {
        title: 'Hip & Thoracic Mobility Flow',
        category: 'mobility',
        value: 30,
        unit: 'min',
        durationMinutes: 30,
        caloriesBurned: 135,
        intensity: 'low',
        dayOffset: -6,
        notes: 'Active recovery decompression session.',
      },
      {
        goalId: cycleGoalId,
        title: 'VO2 Max Hill Repeats',
        category: 'cycling',
        value: isImperial ? 24.0 : 39.0,
        unit: distUnit,
        durationMinutes: 74,
        caloriesBurned: 785,
        intensity: 'peak',
        dayOffset: -8,
        notes: '6 x 4 min climbs at 105% FTP with full recovery spins.',
      },
    ];

    for (const item of sampleActivities) {
      const actId = createValidId('act');
      const payload: Record<string, unknown> = {
        userId: uid,
        title: item.title,
        category: item.category,
        value: item.value,
        unit: item.unit,
        durationMinutes: item.durationMinutes,
        caloriesBurned: item.caloriesBurned,
        intensity: item.intensity,
        performedDate: getLocalIsoDate(item.dayOffset),
        notes: item.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.goalId) {
        payload.goalId = item.goalId;
      }
      batch.set(doc(db, 'activities', actId), payload);
    }

    // Mark sentinel flag atomically so sample data is seeded at most once
    batch.update(doc(db, 'users', uid), {
      hasSeededDemo: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch:seedSampleFitnessData');
  }
}
