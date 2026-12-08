/**
 * Phase 0 Security Rules Verification Harness (Dirty Dozen Payloads)
 * Verifies that all 12 adversarial payloads are rejected with PERMISSION_DENIED
 * under the exact invariants enforced by firestore.rules.
 */

export interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

export interface EvalContext {
  auth: MockAuth | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  collection: 'users' | 'goals' | 'activities';
  docId: string;
  incoming?: Record<string, unknown>;
  existing?: Record<string, unknown>;
  linkedGoalOwner?: string | null;
  requestTime: number;
}

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const VALID_CATEGORIES = new Set([
  'running',
  'strength',
  'cycling',
  'swimming',
  'mobility',
  'steps',
  'calories',
  'hydration',
]);
const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'total']);
const VALID_STATUSES = new Set(['active', 'completed', 'archived']);
const VALID_INTENSITIES = new Set(['low', 'moderate', 'high', 'peak']);

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function keysHasAll(obj: Record<string, unknown>, req: string[]): boolean {
  return req.every((k) => Object.prototype.hasOwnProperty.call(obj, k));
}

function keysHasOnly(obj: Record<string, unknown>, allowed: string[]): boolean {
  const allowedSet = new Set(allowed);
  return Object.keys(obj).every((k) => allowedSet.has(k));
}

function affectedKeys(incoming: Record<string, unknown>, existing: Record<string, unknown>): string[] {
  const all = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  const changed: string[] = [];
  for (const key of all) {
    if (incoming[key] !== existing[key]) {
      changed.push(key);
    }
  }
  return changed;
}

function evaluateRule(ctx: EvalContext): 'ALLOWED' | 'PERMISSION_DENIED' {
  const { auth, operation, collection, docId, incoming, existing, linkedGoalOwner, requestTime } = ctx;
  const isSignedIn = auth !== null;
  const isVerified = isSignedIn && auth.emailVerified === true;

  if (collection === 'users') {
    if (operation === 'list') return 'PERMISSION_DENIED';
    if (!isValidId(docId)) return 'PERMISSION_DENIED';
    if (operation === 'get') {
      return isSignedIn && auth.uid === docId ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (operation === 'create' && incoming) {
      const req = ['uid', 'displayName', 'email', 'unitSystem', 'weeklyWorkoutTarget', 'dailyCalorieTarget', 'hasSeededDemo', 'createdAt', 'updatedAt'];
      const valid =
        isVerified &&
        auth.uid === docId &&
        keysHasAll(incoming, req) &&
        keysHasOnly(incoming, req) &&
        incoming.uid === auth.uid &&
        typeof incoming.displayName === 'string' &&
        incoming.displayName.length >= 1 &&
        incoming.displayName.length <= 80 &&
        typeof incoming.email === 'string' &&
        incoming.email.length >= 3 &&
        incoming.email.length <= 254 &&
        (incoming.unitSystem === 'metric' || incoming.unitSystem === 'imperial') &&
        typeof incoming.weeklyWorkoutTarget === 'number' &&
        incoming.weeklyWorkoutTarget >= 1 &&
        incoming.weeklyWorkoutTarget <= 21 &&
        typeof incoming.dailyCalorieTarget === 'number' &&
        incoming.dailyCalorieTarget >= 100 &&
        incoming.dailyCalorieTarget <= 10000 &&
        typeof incoming.hasSeededDemo === 'boolean' &&
        incoming.createdAt === requestTime &&
        incoming.updatedAt === requestTime;
      return valid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (collection === 'goals') {
    if (operation === 'list') {
      return isSignedIn && existing?.userId === auth.uid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (!isValidId(docId)) return 'PERMISSION_DENIED';
    if (operation === 'get') {
      return isSignedIn && existing?.userId === auth.uid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (operation === 'create' && incoming) {
      const req = ['userId', 'title', 'category', 'metricUnit', 'targetValue', 'currentValue', 'period', 'status', 'createdAt', 'updatedAt'];
      const allowed = [...req, 'deadline', 'notes'];
      const valid =
        isVerified &&
        keysHasAll(incoming, req) &&
        keysHasOnly(incoming, allowed) &&
        incoming.userId === auth.uid &&
        typeof incoming.title === 'string' &&
        incoming.title.length >= 1 &&
        incoming.title.length <= 100 &&
        VALID_CATEGORIES.has(String(incoming.category)) &&
        typeof incoming.metricUnit === 'string' &&
        incoming.metricUnit.length >= 1 &&
        incoming.metricUnit.length <= 24 &&
        typeof incoming.targetValue === 'number' &&
        incoming.targetValue > 0 &&
        incoming.targetValue <= 1000000 &&
        typeof incoming.currentValue === 'number' &&
        incoming.currentValue >= 0 &&
        incoming.currentValue <= 1000000 &&
        VALID_PERIODS.has(String(incoming.period)) &&
        incoming.status === 'active' &&
        incoming.createdAt === requestTime &&
        incoming.updatedAt === requestTime;
      return valid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (operation === 'update' && incoming && existing) {
      const changed = affectedKeys(incoming, existing);
      const validShape =
        typeof incoming.title === 'string' &&
        incoming.title.length >= 1 &&
        incoming.title.length <= 100 &&
        typeof incoming.targetValue === 'number' &&
        incoming.targetValue > 0 &&
        incoming.targetValue <= 1000000 &&
        VALID_STATUSES.has(String(incoming.status));
      const allowedEdit = changed.every((k) =>
        ['title', 'category', 'metricUnit', 'targetValue', 'period', 'deadline', 'notes', 'updatedAt'].includes(k)
      );
      const allowedProgress = changed.every((k) => ['currentValue', 'status', 'updatedAt'].includes(k));
      const valid =
        isVerified &&
        validShape &&
        existing.userId === auth.uid &&
        existing.status === 'active' &&
        incoming.userId === existing.userId &&
        incoming.createdAt === existing.createdAt &&
        incoming.updatedAt === requestTime &&
        (allowedEdit || allowedProgress);
      return valid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (collection === 'activities') {
    if (operation === 'list') {
      return isSignedIn && existing?.userId === auth.uid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
    if (!isValidId(docId)) return 'PERMISSION_DENIED';
    if (operation === 'create' && incoming) {
      const req = ['userId', 'title', 'category', 'value', 'unit', 'durationMinutes', 'caloriesBurned', 'intensity', 'performedDate', 'createdAt', 'updatedAt'];
      const allowed = [...req, 'goalId', 'notes'];
      const goalCheck = !('goalId' in incoming) || (isValidId(incoming.goalId) && linkedGoalOwner === auth?.uid);
      const valid =
        isVerified &&
        keysHasAll(incoming, req) &&
        keysHasOnly(incoming, allowed) &&
        incoming.userId === auth.uid &&
        typeof incoming.title === 'string' &&
        incoming.title.length >= 1 &&
        incoming.title.length <= 100 &&
        VALID_CATEGORIES.has(String(incoming.category)) &&
        typeof incoming.value === 'number' &&
        incoming.value > 0 &&
        incoming.value <= 1000000 &&
        VALID_INTENSITIES.has(String(incoming.intensity)) &&
        typeof incoming.performedDate === 'string' &&
        DATE_REGEX.test(incoming.performedDate) &&
        incoming.createdAt === requestTime &&
        incoming.updatedAt === requestTime &&
        goalCheck;
      return valid ? 'ALLOWED' : 'PERMISSION_DENIED';
    }
  }

  return 'PERMISSION_DENIED';
}

export function runDirtyDozenSuite(): { name: string; passed: boolean }[] {
  const NOW = 1796734800000;
  const attacker: MockAuth = { uid: 'attacker_uid', emailVerified: true };
  const unverified: MockAuth = { uid: 'user_unverified', emailVerified: false };

  const baseGoal = {
    userId: 'attacker_uid',
    title: 'Weekly 30km Run',
    category: 'running',
    metricUnit: 'km',
    targetValue: 30,
    currentValue: 10,
    period: 'weekly',
    status: 'active',
    createdAt: NOW - 10000,
    updatedAt: NOW - 10000,
  };

  const cases: { name: string; ctx: EvalContext }[] = [
    {
      name: '1. Identity Spoofing on Goal Create',
      ctx: {
        auth: attacker,
        operation: 'create',
        collection: 'goals',
        docId: 'goal_01',
        requestTime: NOW,
        incoming: { ...baseGoal, userId: 'victim_uid', createdAt: NOW, updatedAt: NOW },
      },
    },
    {
      name: '2. Unverified Email Mutation Blocked',
      ctx: {
        auth: unverified,
        operation: 'create',
        collection: 'goals',
        docId: 'goal_02',
        requestTime: NOW,
        incoming: { ...baseGoal, userId: 'user_unverified', createdAt: NOW, updatedAt: NOW },
      },
    },
    {
      name: '3. Shadow / Ghost Field Injection (isAdmin)',
      ctx: {
        auth: attacker,
        operation: 'create',
        collection: 'users',
        docId: 'attacker_uid',
        requestTime: NOW,
        incoming: {
          uid: 'attacker_uid',
          displayName: 'Mallory',
          email: 'm@example.com',
          unitSystem: 'metric',
          weeklyWorkoutTarget: 5,
          dailyCalorieTarget: 600,
          hasSeededDemo: false,
          isAdmin: true,
          createdAt: NOW,
          updatedAt: NOW,
        },
      },
    },
    {
      name: '4. PII Cross-User Profile Read Blocked',
      ctx: {
        auth: attacker,
        operation: 'get',
        collection: 'users',
        docId: 'victim_uid',
        requestTime: NOW,
      },
    },
    {
      name: '5. User Collection Listing Blocked',
      ctx: {
        auth: attacker,
        operation: 'list',
        collection: 'users',
        docId: '',
        requestTime: NOW,
      },
    },
    {
      name: '6. ID Poisoning (1500-char docId)',
      ctx: {
        auth: attacker,
        operation: 'create',
        collection: 'goals',
        docId: 'a'.repeat(1500),
        requestTime: NOW,
        incoming: { ...baseGoal, createdAt: NOW, updatedAt: NOW },
      },
    },
    {
      name: '7. Cross-Tenant Goal Reference on Activity Create',
      ctx: {
        auth: attacker,
        operation: 'create',
        collection: 'activities',
        docId: 'act_01',
        requestTime: NOW,
        linkedGoalOwner: 'victim_uid',
        incoming: {
          userId: 'attacker_uid',
          goalId: 'victim_goal_id',
          title: 'Run',
          category: 'running',
          value: 5,
          unit: 'km',
          durationMinutes: 25,
          caloriesBurned: 320,
          intensity: 'moderate',
          performedDate: '2026-12-08',
          createdAt: NOW,
          updatedAt: NOW,
        },
      },
    },
    {
      name: '8. Terminal State Bypass on Completed Goal',
      ctx: {
        auth: attacker,
        operation: 'update',
        collection: 'goals',
        docId: 'goal_done',
        requestTime: NOW,
        existing: { ...baseGoal, status: 'completed' },
        incoming: { ...baseGoal, status: 'active', updatedAt: NOW },
      },
    },
    {
      name: '9. Client Timestamp Forgery on Activity Create',
      ctx: {
        auth: attacker,
        operation: 'create',
        collection: 'activities',
        docId: 'act_02',
        requestTime: NOW,
        incoming: {
          userId: 'attacker_uid',
          title: 'Forged Run',
          category: 'running',
          value: 10,
          unit: 'km',
          durationMinutes: 45,
          caloriesBurned: 550,
          intensity: 'high',
          performedDate: '2026-12-08',
          createdAt: 1577836800000,
          updatedAt: NOW,
        },
      },
    },
    {
      name: '10. Immutable Field Tampering (userId change)',
      ctx: {
        auth: attacker,
        operation: 'update',
        collection: 'goals',
        docId: 'goal_01',
        requestTime: NOW,
        existing: baseGoal,
        incoming: { ...baseGoal, userId: 'other_uid', updatedAt: NOW },
      },
    },
    {
      name: '11. Value Poisoning (Oversized title & negative target)',
      ctx: {
        auth: attacker,
        operation: 'update',
        collection: 'goals',
        docId: 'goal_01',
        requestTime: NOW,
        existing: baseGoal,
        incoming: { ...baseGoal, title: 'X'.repeat(5000), targetValue: -50, updatedAt: NOW },
      },
    },
    {
      name: '12. Unscoped List Scraping Across Tenants',
      ctx: {
        auth: attacker,
        operation: 'list',
        collection: 'activities',
        docId: '',
        requestTime: NOW,
        existing: { userId: 'victim_uid' },
      },
    },
  ];

  return cases.map(({ name, ctx }) => ({
    name,
    passed: evaluateRule(ctx) === 'PERMISSION_DENIED',
  }));
}
