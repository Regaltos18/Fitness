import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES_LIST,
  CATEGORY_META,
  type FitnessCategory,
  type FitnessGoal,
  type GoalPeriod,
  PERIOD_LABELS,
  SCHEMA_LIMITS,
  type UnitSystem,
} from '../types/fitness';
import type { GoalFormInput } from '../lib/fitnessService';

interface GoalModalProps {
  open: boolean;
  editingGoal: FitnessGoal | null;
  unitSystem: UnitSystem;
  onClose: () => void;
  onSubmit: (input: GoalFormInput, editingGoal: FitnessGoal | null) => Promise<void>;
}

export function GoalModal({
  open,
  editingGoal,
  unitSystem,
  onClose,
  onSubmit,
}: GoalModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FitnessCategory>('running');
  const [metricUnit, setMetricUnit] = useState('km');
  const [targetValue, setTargetValue] = useState('50');
  const [currentValue, setCurrentValue] = useState('0');
  const [period, setPeriod] = useState<GoalPeriod>('monthly');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingGoal) {
      setTitle(editingGoal.title);
      setCategory(editingGoal.category);
      setMetricUnit(editingGoal.metricUnit);
      setTargetValue(String(editingGoal.targetValue));
      setCurrentValue(String(editingGoal.currentValue));
      setPeriod(editingGoal.period);
      setDeadline(editingGoal.deadline ?? '');
      setNotes(editingGoal.notes ?? '');
    } else {
      const defaultUnit =
        unitSystem === 'imperial'
          ? CATEGORY_META.running.defaultUnitImperial
          : CATEGORY_META.running.defaultUnitMetric;
      setTitle('');
      setCategory('running');
      setMetricUnit(defaultUnit);
      setTargetValue('50');
      setCurrentValue('0');
      setPeriod('monthly');
      setDeadline('');
      setNotes('');
    }
  }, [open, editingGoal, unitSystem]);

  if (!open) return null;

  const handleCategoryChange = (nextCategory: FitnessCategory) => {
    setCategory(nextCategory);
    if (!editingGoal) {
      const meta = CATEGORY_META[nextCategory];
      setMetricUnit(unitSystem === 'imperial' ? meta.defaultUnitImperial : meta.defaultUnitMetric);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedUnit = metricUnit.trim();
    const parsedTarget = Number(targetValue);
    const parsedCurrent = Number(currentValue || '0');

    if (!trimmedTitle || trimmedTitle.length > SCHEMA_LIMITS.TITLE_MAX) {
      setError(`Goal title must be between 1 and ${SCHEMA_LIMITS.TITLE_MAX} characters.`);
      return;
    }
    if (!trimmedUnit || trimmedUnit.length > SCHEMA_LIMITS.UNIT_MAX) {
      setError(`Unit must be between 1 and ${SCHEMA_LIMITS.UNIT_MAX} characters.`);
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0 || parsedTarget > SCHEMA_LIMITS.VALUE_MAX) {
      setError(`Target value must be greater than 0 and up to ${SCHEMA_LIMITS.VALUE_MAX.toLocaleString()}.`);
      return;
    }
    if (
      !editingGoal &&
      (!Number.isFinite(parsedCurrent) || parsedCurrent < 0 || parsedCurrent > SCHEMA_LIMITS.VALUE_MAX)
    ) {
      setError('Starting progress must be 0 or greater.');
      return;
    }
    if (deadline && !SCHEMA_LIMITS.ISO_DATE_PATTERN.test(deadline)) {
      setError('Deadline must be a valid YYYY-MM-DD date.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          title: trimmedTitle,
          category,
          metricUnit: trimmedUnit,
          targetValue: parsedTarget,
          currentValue: editingGoal ? editingGoal.currentValue : parsedCurrent,
          period,
          deadline: deadline || undefined,
          notes: notes.trim().slice(0, SCHEMA_LIMITS.NOTES_MAX) || undefined,
        },
        editingGoal
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="goal-modal-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-white"
          >
            {editingGoal ? 'Edit Fitness Goal' : 'Create Fitness Goal'}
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

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Goal Title
            </label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monthly 80 km Running Block"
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
                Cadence
              </label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as GoalPeriod)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              >
                {(Object.keys(PERIOD_LABELS) as GoalPeriod[]).map((p) => (
                  <option key={p} value={p}>
                    {PERIOD_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Value
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                max={SCHEMA_LIMITS.VALUE_MAX}
                required
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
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
                value={metricUnit}
                onChange={(e) => setMetricUnit(e.target.value)}
                placeholder="km, sessions, min"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
              />
            </div>

            {!editingGoal ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Starting Value
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max={SCHEMA_LIMITS.VALUE_MAX}
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Current Total
                </label>
                <div className="px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                  {editingGoal.currentValue}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Target Date (Optional)
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Training Notes (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key pacing cues, heart rate zone, or split structure..."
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
              {submitting ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
