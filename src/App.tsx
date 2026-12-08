import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  type ActivityFormInput,
  createGoal,
  deleteActivityWithGoalSync,
  deleteGoal,
  ensureUserProfile,
  type GoalFormInput,
  logActivityWithGoalSync,
  seedSampleFitnessData,
  setGoalTerminalStatus,
  updateActivityWithGoalSync,
  updateGoalDetails,
  updateUserPreferences,
} from './lib/fitnessService';
import type {
  FitnessActivity,
  FitnessGoal,
  UnitSystem,
  UserProfile,
  WorkspaceTab,
} from './types/fitness';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import { OverviewView } from './components/OverviewView';
import { GoalsView } from './components/GoalsView';
import { ActivityLogView } from './components/ActivityLogView';
import { AnalyticsView } from './components/AnalyticsView';
import { GoalModal } from './components/GoalModal';
import { ActivityModal } from './components/ActivityModal';

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'activities', label: 'Activity Log', icon: Activity },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

function CadenceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [goals, setGoals] = useState<FitnessGoal[]>([]);
  const [activities, setActivities] = useState<FitnessActivity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Modals
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FitnessGoal | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<FitnessActivity | null>(null);
  const [preselectedGoalId, setPreselectedGoalId] = useState<string | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('cadence_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [isDark]);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setGoals([]);
        setActivities([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore subscriptions strictly gated on authReady & uid
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;

    let cancelled = false;
    setDataLoading(true);

    void ensureUserProfile(user)
      .then((initialProfile) => {
        if (!cancelled) setProfile(initialProfile);
      })
      .catch((err) => {
        if (!cancelled) setRuntimeError(err instanceof Error ? err : new Error(String(err)));
      });

    let goalsLoaded = false;
    let activitiesLoaded = false;
    const checkDone = () => {
      if (goalsLoaded && activitiesLoaded && !cancelled) {
        setDataLoading(false);
      }
    };

    // 1. Live User Profile listener
    const profileUnsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          setRuntimeError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    // 2. Live Goals listener (bounded with limit)
    const goalsQuery = query(collection(db, 'goals'), where('userId', '==', uid), limit(50));
    const goalsUnsub = onSnapshot(
      goalsQuery,
      (snapshot) => {
        const list: FitnessGoal[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FitnessGoal, 'id'>),
        }));
        // Sort client-side: active first, then newest createdAt
        list.sort((a, b) => {
          const rank = (s: string) => (s === 'active' ? 0 : s === 'completed' ? 1 : 2);
          const diff = rank(a.status) - rank(b.status);
          if (diff !== 0) return diff;
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setGoals(list);
        goalsLoaded = true;
        checkDone();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'goals');
        } catch (wrapped) {
          setRuntimeError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    // 3. Live Activities listener (bounded with limit)
    const activitiesQuery = query(
      collection(db, 'activities'),
      where('userId', '==', uid),
      limit(150)
    );
    const activitiesUnsub = onSnapshot(
      activitiesQuery,
      (snapshot) => {
        const list: FitnessActivity[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FitnessActivity, 'id'>),
        }));
        // Sort client-side by performedDate descending, then createdAt descending
        list.sort((a, b) => {
          if (a.performedDate !== b.performedDate) {
            return b.performedDate.localeCompare(a.performedDate);
          }
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setActivities(list);
        activitiesLoaded = true;
        checkDone();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'activities');
        } catch (wrapped) {
          setRuntimeError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => {
      cancelled = true;
      profileUnsub();
      goalsUnsub();
      activitiesUnsub();
    };
  }, [authReady, uid, user]);

  // Surface any async Firestore error to the ErrorBoundary
  if (runtimeError) {
    throw runtimeError;
  }

  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);
  const unitSystem: UnitSystem = profile?.unitSystem ?? 'metric';

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveGoal = async (input: GoalFormInput, editing: FitnessGoal | null) => {
    if (!uid) return;
    if (editing) {
      await updateGoalDetails(editing, input);
    } else {
      await createGoal(uid, input);
    }
  };

  const handleSaveActivity = async (
    input: ActivityFormInput,
    linkedGoal: FitnessGoal | null,
    editing: FitnessActivity | null
  ) => {
    if (!uid) return;
    if (editing) {
      const matchedGoal = editing.goalId
        ? goals.find((g) => g.id === editing.goalId) ?? null
        : null;
      await updateActivityWithGoalSync(editing, input, matchedGoal);
    } else {
      await logActivityWithGoalSync(uid, input, linkedGoal);
    }
  };

  const handleDeleteActivity = async (activity: FitnessActivity) => {
    const matchedGoal = activity.goalId
      ? goals.find((g) => g.id === activity.goalId) ?? null
      : null;
    await deleteActivityWithGoalSync(activity, matchedGoal);
  };

  const handleSeedDemo = async () => {
    if (!uid || !profile || profile.hasSeededDemo) return;
    setSeedingDemo(true);
    try {
      await seedSampleFitnessData(uid, profile);
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleUpdatePreferences = async (updates: {
    displayName: string;
    unitSystem: UnitSystem;
    weeklyWorkoutTarget: number;
    dailyCalorieTarget: number;
  }) => {
    if (!uid || !profile) return false;
    return updateUserPreferences(uid, profile, updates);
  };

  const openNewGoalModal = () => {
    setEditingGoal(null);
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: FitnessGoal) => {
    setEditingGoal(goal);
    setGoalModalOpen(true);
  };

  const openLogActivityModal = (goalId?: string) => {
    setEditingActivity(null);
    setPreselectedGoalId(goalId ?? null);
    setActivityModalOpen(true);
  };

  const openEditActivityModal = (activity: FitnessActivity) => {
    setEditingActivity(activity);
    setPreselectedGoalId(activity.goalId ?? null);
    setActivityModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0B1120]">
        <div className="text-center">
          <p className="font-display text-xl font-bold text-slate-900 dark:text-white">Cadence</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <WelcomeAuthScreen
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />
    );
  }

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];
  const userInitials = (profile?.displayName || user.displayName || user.email || 'A')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          Cadence
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCurrent = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isCurrent
                  ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {profile && !profile.hasSeededDemo && (
          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={seedingDemo}
              onClick={() => void handleSeedDemo()}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>{seedingDemo ? 'Loading sample...' : 'Load Sample Data'}</span>
            </button>
          </div>
        )}
      </nav>

      {/* Bottom Profile & Theme Controls */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
        <div className="flex items-center gap-3">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={profile?.displayName || 'Athlete avatar'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-900 dark:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {profile?.displayName || user.displayName || 'Athlete'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[82vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* SaaS Top Bar: Contextual Breadcrumb + 1 Primary Action */}
        <header className="sticky top-0 z-30 h-16 px-5 md:px-8 bg-[#F7F8FA]/95 dark:bg-[#0B1120]/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">Cadence</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-base text-slate-900 dark:text-white truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeTab === 'goals' ? (
              <button
                type="button"
                onClick={openNewGoalModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>New Goal</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openLogActivityModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Log Activity</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-8 py-6 md:py-8">
          {activeTab === 'overview' && (
            <OverviewView
              profile={profile}
              goals={goals}
              activities={activities}
              loading={dataLoading}
              isDark={isDark}
              seedingDemo={seedingDemo}
              onSeedDemo={handleSeedDemo}
              onOpenNewGoal={openNewGoalModal}
              onOpenLogActivity={openLogActivityModal}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsView
              goals={goals}
              activities={activities}
              loading={dataLoading}
              onCreateGoal={openNewGoalModal}
              onEditGoal={openEditGoalModal}
              onLogForGoal={openLogActivityModal}
              onSetStatus={setGoalTerminalStatus}
              onDeleteGoal={deleteGoal}
            />
          )}

          {activeTab === 'activities' && (
            <ActivityLogView
              activities={activities}
              goals={goals}
              loading={dataLoading}
              onLogActivity={() => openLogActivityModal()}
              onEditActivity={openEditActivityModal}
              onDeleteActivity={handleDeleteActivity}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              profile={profile}
              activities={activities}
              loading={dataLoading}
              isDark={isDark}
              onUpdatePreferences={handleUpdatePreferences}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <GoalModal
        open={goalModalOpen}
        editingGoal={editingGoal}
        unitSystem={unitSystem}
        onClose={() => setGoalModalOpen(false)}
        onSubmit={handleSaveGoal}
      />

      <ActivityModal
        open={activityModalOpen}
        editingActivity={editingActivity}
        preselectedGoalId={preselectedGoalId}
        activeGoals={activeGoals}
        unitSystem={unitSystem}
        onClose={() => setActivityModalOpen(false)}
        onSubmit={handleSaveActivity}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CadenceWorkspace />
    </ErrorBoundary>
  );
}
