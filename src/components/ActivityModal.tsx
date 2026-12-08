import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  type ActivityIntensity,
  CATEGORIES_LIST,
  CATEGORY_META,
  type FitnessActivity,
  type FitnessCategory,
  type FitnessGoal,
  INTENSITY_META,
  SCHEMA_LIMITS,
  type UnitSystem,
} from '../types/fitness';
import { type ActivityFormInput, getLocalIsoDate } from '../lib/fitnessService';

interface ActivityModalProps {
  open: boolean;
  editingActivity: FitnessActivity | null;
  preselectedGoalId?: string | null;
  activeGoals: FitnessGoal[];
  unitSystem: UnitSystem;
  onClose: () => void;
  onSubmit: (
    input: ActivityFormInput,
    linkedGoal: FitnessGoal | null,
    editingActivity: FitnessActivity | null
  ) => Promise<void>;
}

export function ActivityModal({
  open,
  editingActivity,
  preselectedGoalId,
  activeGoals,
  unitSystem,
  onClose,
  onSubmit,
}: ActivityModalProps) {
  const [goalId, setGoalId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FitnessCategory>('running');
  const [value, setValue] = useState('5');
  const [unit, setUnit] = useState('km');
  const [durationMinutes, setDurationMinutes] = useState('35');
  const [caloriesBurned, setCaloriesBurned] = useState('380');
  const [intensity, setIntensity] = useState<ActivityIntensity>('moderate');
  const [performedDate, setPerformedDate] = useState(getLocalIsoDate(0));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingActivity) {
      setGoalId(editingActivity.goalId ?? '');
      setTitle(editingActivity.title);
      setCategory(editingActivity.category);
      setValue(String(editingActivity.value));
      setUnit(editingActivity.unit);
      setDurationMinutes(String(editingActivity.durationMinutes));
      setCaloriesBurned(String(editingActivity.caloriesBurned));
      setIntensity(editingActivity.intensity);
      setPerformedDate(editingActivity.performedDate);
      setNotes(editingActivity.notes ?? '');
      return;
    }

    const matchedGoal = preselectedGoalId
      ? activeGoals.find((g) => g.id === preselectedGoalId) ?? null
      : null;

    if (matchedGoal) {
      setGoalId(matchedGoal.id);
      setCategory(matchedGoal.category);
      setUnit(matchedGoal.metricUnit);
      setTitle(`${CATEGORY_META[matchedGoal.category].label} Session`);
      setValue(matchedGoal.metricUnit === 'sessions' ? '1' : '5');
    } else {
      const defaultUnit =
        unitSystem === 'imperial'
          ? CATEGORY_META.running.defaultUnitImperial
          : CATEGORY_META.running.defaultUnitMetric;
      setGoalId('');
      setCategory('running');
      setUnit(defaultUnit);
      setTitle('');
      setValue('5');
    }

    setDurationMinutes('40');
    setCaloriesBurned('420');
    setIntensity('moderate');
    setPerformedDate(getLocalIsoDate(0));
    setNotes('');
  }, [open, editingActivity, preselectedGoalId, activeGoals, unitSystem]);

  if (!open) return null;

  const handleGoalChange = (nextGoalId: string) => {
    setGoalId(nextGoalId);
    const matched = activeGoals.find((g) => g.id === nextGoalId);
    if (matched) {
      setCategory(matched.category);
      setUnit(matched.metricUnit);
      if (matched.metricUnit === 'sessions') {
        setValue('1');
      }
    }
  };

  const handleCategoryChange = (nextCategory: FitnessCategory) => {
    setCategory(nextCategory);
    if (!goalId) {
      const meta = CATEGORY_META[nextCategory];
      setUnit(unitSystem === 'imperial' ? meta.defaultUnitImperial : meta.defaultUnitMetric);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedUnit = unit.trim();
    const parsedVal = Number(value);
    const parsedDuration = Number(durationMinutes || '0');
    const parsedCalories = Number(caloriesBurned || '0');

    if (!trimmedTitle || trimmedTitle.length > SCHEMA_LIMITS.TITLE_MAX) {
      setError(`Activity title must be between 1 and ${SCHEMA_LIMITS.TITLE_MAX} characters.`);
      return;
    }
    if (!trimmedUnit || trimmedUnit.length > SCHEMA_LIMITS.UNIT_MAX) {
      setError(`Unit must be between 1 and ${SCHEMA_LIMITS.UNIT_MAX} characters.`);
      return;
    }
    if (!Number.isFinite(parsedVal) || parsedVal <= 0 || parsedVal > SCHEMA_LIMITS.VALUE_MAX) {
      setError('Logged value must be greater than 0.');
      return;
    }
    if (
      !Number.isFinite(parsedDuration) ||
      parsedDuration < 0 ||
      parsedDuration > SCHEMA_LIMITS.DURATION_MAX
    ) {
      setError(`Duration must be between 0 and ${SCHEMA_LIMITS.DURATION_MAX} minutes.`);
      return;
    }
    if (
      !Number.isFinite(parsedCalories) ||
      parsedCalories < 0 ||
      parsedCalories > SCHEMA_LIMITS.CALORIES_MAX
    ) {
      setError(`Calories must be between 0 and ${SCHEMA_LIMITS.CALORIES_MAX.toLocaleString()} kcal.`);
      return;
    }
    if (!SCHEMA_LIMITS.ISO_DATE_PATTERN.test(performedDate)) {
      setError('Please select a valid activity date.');
      return;
    }

    const linkedGoal = activeGoals.find((g) => g.id === goalId) ?? null;

    setSubmitting(true);
    try {
      await onSubmit(
        {
          goalId: linkedGoal?.id,
          title: trimmedTitle,
          category,
          value: parsedVal,
          unit: trimmedUnit,
          durationMinutes: parsedDuration,
          caloriesBurned: parsedCalories,
          intensity,
          performedDate,
          notes: notes.trim().slice(0, SCHEMA_LIMITS.NOTES_MAX) || undefined,
        },
        linkedGoal,
        editingActivity
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save activity.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="activity-modal-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-white"
          >
            {editingActivity ? 'Edit Activity Entry' : 'Log Fitness Activity'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {!editingActivity && activeGoals.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Link to Active Goal (Updates Progress Automatically)
              </label>
              <select
                value={goalId}
                onChange={(e) => handleGoalChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              >
                <option value="">Standalone activity (no linked goal)</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.currentValue} / {g.targetValue} {g.metricUnit})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Session Title
            </label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning Threshold Tempo Run"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Discipline
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as FitnessCategory)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              >
                {CATEGORIES_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={performedDate}
                onChange={(e) => setPerformedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Output
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                max={SCHEMA_LIMITS.VALUE_MAX}
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Unit
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.UNIT_MAX}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Minutes
              </label>
              <input
                type="number"
                min="0"
                max={SCHEMA_LIMITS.DURATION_MAX}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Calories
              </label>
              <input
                type="number"
                min="0"
                max={SCHEMA_LIMITS.CALORIES_MAX}
                required
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Intensity Zone
            </label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(['low', 'moderate', 'high', 'peak'] as ActivityIntensity[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setIntensity(level)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    intensity === level
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {INTENSITY_META[level].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Session Notes (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Heart rate feel, split pace, or recovery notes..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Saving...' : editingActivity ? 'Update Activity' : 'Log Activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
