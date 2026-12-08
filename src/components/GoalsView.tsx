import { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORIES_LIST,
  CATEGORY_META,
  type FitnessActivity,
  type FitnessCategory,
  type FitnessGoal,
  type GoalStatus,
  PERIOD_LABELS,
  STATUS_LABELS,
} from '../types/fitness';
import {
  computeGoalPaceForecast,
  computeGoalProgressPercent,
  formatNumber,
} from '../lib/analytics';

interface GoalsViewProps {
  goals: FitnessGoal[];
  activities: FitnessActivity[];
  loading: boolean;
  onCreateGoal: () => void;
  onEditGoal: (goal: FitnessGoal) => void;
  onLogForGoal: (goalId: string) => void;
  onSetStatus: (goalId: string, status: 'completed' | 'archived') => Promise<void>;
  onDeleteGoal: (goalId: string) => Promise<void>;
}

export function GoalsView({
  goals,
  activities,
  loading,
  onCreateGoal,
  onEditGoal,
  onLogForGoal,
  onSetStatus,
  onDeleteGoal,
}: GoalsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('active');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FitnessCategory>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyGoalId, setBusyGoalId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = goals.filter((g) => g.status === 'active').length;
    const completed = goals.filter((g) => g.status === 'completed').length;
    const archived = goals.filter((g) => g.status === 'archived').length;
    return { all: goals.length, active, completed, archived };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      return true;
    });
  }, [goals, statusFilter, categoryFilter]);

  const handleStatusChange = async (goalId: string, status: 'completed' | 'archived') => {
    setBusyGoalId(goalId);
    try {
      await onSetStatus(goalId, status);
    } finally {
      setBusyGoalId(null);
    }
  };

  const handleDelete = async (goalId: string) => {
    setBusyGoalId(goalId);
    try {
      await onDeleteGoal(goalId);
      setConfirmDeleteId(null);
    } finally {
      setBusyGoalId(null);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar: Status Segmented Tabs + Category Select */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg self-start"
          role="tablist"
          aria-label="Filter goals by status"
        >
          {(['active', 'completed', 'archived', 'all'] as const).map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {status === 'all' ? 'All' : STATUS_LABELS[status]} ({counts[status]})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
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

          <button
            type="button"
            onClick={onCreateGoal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
        </div>
      </div>

      {/* Goals Grid or Empty State */}
      {filteredGoals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-left">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
            No {statusFilter === 'all' ? '' : `${STATUS_LABELS[statusFilter].toLowerCase()} `}goals found
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 max-w-md">
            Define concrete numeric targets for running distance, weekly strength sessions, cycling
            volume, or daily steps.
          </p>
          <button
            type="button"
            onClick={onCreateGoal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Fitness Goal</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => {
            const pct = computeGoalProgressPercent(goal);
            const forecast = computeGoalPaceForecast(goal, activities);
            const catMeta = CATEGORY_META[goal.category];
            const isActive = goal.status === 'active';
            const isBusy = busyGoalId === goal.id;
            const linkedCount = activities.filter((a) => a.goalId === goal.id).length;

            return (
              <article
                key={goal.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span>{catMeta.label}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{PERIOD_LABELS[goal.period]}</span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            goal.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : goal.status === 'archived'
                                ? 'text-slate-500 dark:text-slate-500'
                                : 'text-teal-700 dark:text-teal-400 font-medium'
                          }
                        >
                          {STATUS_LABELS[goal.status]}
                        </span>
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                        {goal.title}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
                        {pct}%
                      </p>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div className="mt-4">
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-2">
                      <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                        {formatNumber(goal.currentValue)} / {formatNumber(goal.targetValue)}{' '}
                        {goal.metricUnit}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{forecast}</span>
                    </div>

                    <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            goal.status === 'completed' ? '#16A34A' : catMeta.chartColor,
                        }}
                      />
                    </div>
                  </div>

                  {goal.notes && (
                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {goal.notes}
                    </p>
                  )}

                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {linkedCount} linked {linkedCount === 1 ? 'session' : 'sessions'}
                    {goal.deadline ? ` · Target date ${goal.deadline}` : ''}
                  </p>
                </div>

                {/* Action Footer */}
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  {isActive ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onLogForGoal(goal.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log Progress</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEditGoal(goal)}
                        aria-label={`Edit ${goal.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {goal.status === 'completed'
                        ? 'Milestone locked upon completion'
                        : 'Goal archived'}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {isActive && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(goal.id, 'completed')}
                          title="Mark as completed"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(goal.id, 'archived')}
                          title="Archive goal"
                          className="inline-flex items-center justify-center w-8 h-8 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {confirmDeleteId === goal.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(goal.id)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(goal.id)}
                        title="Delete goal"
                        aria-label={`Delete ${goal.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
