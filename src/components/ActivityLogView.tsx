import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import {
  type ActivityIntensity,
  CATEGORIES_LIST,
  CATEGORY_META,
  type FitnessActivity,
  type FitnessCategory,
  type FitnessGoal,
  INTENSITY_META,
} from '../types/fitness';
import { exportActivitiesToCsv, formatNumber } from '../lib/analytics';

interface ActivityLogViewProps {
  activities: FitnessActivity[];
  goals: FitnessGoal[];
  loading: boolean;
  onLogActivity: () => void;
  onEditActivity: (activity: FitnessActivity) => void;
  onDeleteActivity: (activity: FitnessActivity) => Promise<void>;
}

export function ActivityLogView({
  activities,
  goals,
  loading,
  onLogActivity,
  onEditActivity,
  onDeleteActivity,
}: ActivityLogViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FitnessCategory>('all');
  const [intensityFilter, setIntensityFilter] = useState<'all' | ActivityIntensity>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const goalTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of goals) {
      map.set(g.id, g.title);
    }
    return map;
  }, [goals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((act) => {
      if (categoryFilter !== 'all' && act.category !== categoryFilter) return false;
      if (intensityFilter !== 'all' && act.intensity !== intensityFilter) return false;
      if (q) {
        const goalTitle = act.goalId ? (goalTitleMap.get(act.goalId) ?? '') : '';
        const haystack = `${act.title} ${CATEGORY_META[act.category].label} ${act.notes ?? ''} ${goalTitle}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activities, search, categoryFilter, intensityFilter, goalTitleMap]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, act) => ({
        sessions: acc.sessions + 1,
        minutes: acc.minutes + act.durationMinutes,
        calories: acc.calories + act.caloriesBurned,
      }),
      { sessions: 0, minutes: 0, calories: 0 }
    );
  }, [filtered]);

  const handleConfirmDelete = async (act: FitnessActivity) => {
    setDeletingId(act.id);
    try {
      await onDeleteActivity(act);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3 animate-pulse">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-10 rounded-md bg-slate-100 dark:bg-slate-800/70" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter & Export Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sessions, goals, notes..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
            />
          </div>

          <select
            aria-label="Filter by discipline"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | FitnessCategory)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          >
            <option value="all">All Disciplines</option>
            {CATEGORIES_LIST.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by intensity"
            value={intensityFilter}
            onChange={(e) => setIntensityFilter(e.target.value as 'all' | ActivityIntensity)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          >
            <option value="all">All Intensities</option>
            {(['low', 'moderate', 'high', 'peak'] as ActivityIntensity[]).map((lvl) => (
              <option key={lvl} value={lvl}>
                {INTENSITY_META[lvl].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() => exportActivitiesToCsv(filtered)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogActivity}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Activity</span>
          </button>
        </div>
      </div>

      {/* Inline Filtered Totals Strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing{' '}
          <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.sessions}
          </strong>{' '}
          {summary.sessions === 1 ? 'session' : 'sessions'}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Total duration:{' '}
          <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.minutes.toLocaleString()} min
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Active energy:{' '}
          <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.calories.toLocaleString()} kcal
          </strong>
        </span>
      </div>

      {/* High-Density Data Table */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
            {activities.length === 0 ? 'No activities logged yet' : 'No matching sessions'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 max-w-md">
            {activities.length === 0
              ? 'Record your first workout or daily wellness check-in to start building your training ledger.'
              : 'Try clearing your search or adjusting the discipline and intensity filters.'}
          </p>
          {activities.length === 0 && (
            <button
              type="button"
              onClick={onLogActivity}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Log First Activity</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Session</th>
                  <th className="py-3 px-4">Discipline</th>
                  <th className="py-3 px-4">Intensity</th>
                  <th className="py-3 px-4 text-right">Output</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Calories</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((act) => {
                  const linkedTitle = act.goalId ? goalTitleMap.get(act.goalId) : undefined;
                  const isDeleting = deletingId === act.id;

                  return (
                    <tr
                      key={act.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {act.performedDate}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {act.title}
                        </p>
                        {(linkedTitle || act.notes) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                            {linkedTitle ? `Goal: ${linkedTitle}` : act.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {CATEGORY_META[act.category].label}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={`font-medium ${INTENSITY_META[act.intensity].textClass}`}>
                          {INTENSITY_META[act.intensity].label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatNumber(act.value)} {act.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {act.durationMinutes} min
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {act.caloriesBurned.toLocaleString()} kcal
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === act.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleConfirmDelete(act)}
                              className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditActivity(act)}
                              aria-label={`Edit ${act.title}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(act.id)}
                              aria-label={`Delete ${act.title}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
