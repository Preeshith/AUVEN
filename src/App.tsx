import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase.ts';
import {
  createMealLog,
  createWorkoutLog,
  fetchUserProfile,
  fetchWaterLog,
  listRecentMeals,
  listRecentWorkouts,
  listWeightEntries,
  removeMealLog,
  removeWorkoutLog,
  saveNewUserProfile,
  updateUserProfile,
  upsertWaterLog,
  upsertWeightEntry,
} from './lib/db.ts';
import {
  calculateMifflinTargets,
  formatDateLabel,
  getDateKeyInTimezone,
  shiftDateKey,
} from './shared/calculations.ts';
import type { MealLog, UserProfile, WeightEntry, WorkoutLog } from './shared/types.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { ProfileGoalForm } from './components/ProfileGoalForm.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { FoodLoggerView } from './components/FoodLoggerView.tsx';
import { WorkoutLoggerView } from './components/WorkoutLoggerView.tsx';
import { TrendsProfileView } from './components/TrendsProfileView.tsx';

type NavTab = 'overview' | 'food' | 'workouts' | 'trends';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'food', label: 'Nutrition', icon: UtensilsCrossed },
  { id: 'workouts', label: 'Workouts', icon: Activity },
  { id: 'trends', label: 'Trends & Goals', icon: TrendingUp },
];

function AuvenApp() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('auven_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      window.localStorage.setItem('auven_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getDateKeyInTimezone(new Date(), 'Asia/Kolkata')
  );

  const [meals, setMeals] = useState<MealLog[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [waterMl, setWaterMl] = useState<number>(0);

  const tz = profile?.timezone || 'Asia/Kolkata';
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const loadUserWorkspace = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const prof = await fetchUserProfile(uid);
      setProfile(prof);
      if (!prof) {
        setMeals([]);
        setWorkouts([]);
        setWeights([]);
        setWaterMl(0);
        return;
      }
      const userToday = getDateKeyInTimezone(new Date(), prof.timezone || 'Asia/Kolkata');
      setSelectedDate(userToday);

      const [m, w, wt, wa] = await Promise.all([
        listRecentMeals(uid, 120),
        listRecentWorkouts(uid, 100),
        listWeightEntries(uid, 60),
        fetchWaterLog(uid, userToday),
      ]);
      setMeals(m);
      setWorkouts(w);
      setWeights(wt);
      setWaterMl(wa?.ml ?? 0);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load your records.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void loadUserWorkspace(fbUser.uid);
      } else {
        setProfile(null);
        setMeals([]);
        setWorkouts([]);
        setWeights([]);
        setWaterMl(0);
      }
    });
    return unsub;
  }, [loadUserWorkspace]);

  // Reload hydration log whenever selected date changes
  useEffect(() => {
    if (!user || !profile) return;
    let active = true;
    fetchWaterLog(user.uid, selectedDate)
      .then((res) => {
        if (active) setWaterMl(res?.ml ?? 0);
      })
      .catch(() => {
        if (active) setWaterMl(0);
      });
    return () => {
      active = false;
    };
  }, [user, profile, selectedDate]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCompleteOnboarding = async (
    values: Pick<
      UserProfile,
      | 'displayName'
      | 'age'
      | 'sex'
      | 'heightCm'
      | 'currentWeightKg'
      | 'targetWeightKg'
      | 'activityLevel'
      | 'dailyCalorieGoal'
      | 'calorieGoalMode'
      | 'proteinGoalG'
      | 'carbsGoalG'
      | 'fatGoalG'
      | 'waterGoalMl'
      | 'timezone'
    >
  ) => {
    if (!user) return;
    const payload = {
      userId: user.uid,
      email: user.email || `${user.uid}@local.user`,
      ...values,
      onboardingComplete: true,
    };
    await saveNewUserProfile(payload);
    const dk = getDateKeyInTimezone(new Date(), values.timezone);
    const wtEntry = await upsertWeightEntry(user.uid, dk, values.currentWeightKg, 'Starting weight');
    setProfile(payload);
    setSelectedDate(dk);
    setWeights([wtEntry]);
    setWaterMl(0);
  };

  const handleUpdateProfile = async (
    updates: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'age'
        | 'sex'
        | 'heightCm'
        | 'currentWeightKg'
        | 'targetWeightKg'
        | 'activityLevel'
        | 'dailyCalorieGoal'
        | 'calorieGoalMode'
        | 'proteinGoalG'
        | 'carbsGoalG'
        | 'fatGoalG'
        | 'waterGoalMl'
        | 'timezone'
      >
    >
  ) => {
    if (!user || !profile) return;
    await updateUserProfile(user.uid, updates);
    setProfile({ ...profile, ...updates });
  };

  const handleSaveMeal = async (meal: Omit<MealLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;
    const created = await createMealLog(user.uid, meal);
    setMeals((prev) => [created, ...prev]);
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (!user) return;
    await removeMealLog(user.uid, mealId);
    setMeals((prev) => prev.filter((m) => m.id !== mealId));
  };

  const handleSaveWorkout = async (
    wk: Omit<WorkoutLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const created = await createWorkoutLog(user.uid, wk);
    setWorkouts((prev) => [created, ...prev]);
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    if (!user) return;
    await removeWorkoutLog(user.uid, workoutId);
    setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
  };

  const handleUpdateWater = async (nextMl: number) => {
    if (!user) return;
    const clamped = Math.max(0, Math.min(15000, Math.round(nextMl)));
    setWaterMl(clamped);
    await upsertWaterLog(user.uid, selectedDate, clamped);
  };

  const handleLogWeight = async (dateKey: string, weightKg: number, note: string) => {
    if (!user || !profile) return;
    const entry = await upsertWeightEntry(user.uid, dateKey, weightKg, note);
    setWeights((prev) => {
      const rest = prev.filter((w) => w.dateKey !== dateKey);
      return [entry, ...rest].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    });
    await updateUserProfile(user.uid, { currentWeightKg: entry.weightKg });
    setProfile({ ...profile, currentWeightKg: entry.weightKg });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0D10] flex items-center justify-center">
        <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading AUVEN…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onSignIn={handleSignIn}
        error={authError}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
      />
    );
  }

  if (loadingData && !profile) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0D10] flex items-center justify-center">
        <p className="text-sm text-neutral-500 dark:text-neutral-400">Preparing your workspace…</p>
      </div>
    );
  }

  if (!profile || !profile.onboardingComplete) {
    const defaultTargets = calculateMifflinTargets({
      age: 26,
      sex: 'male',
      heightCm: 174,
      currentWeightKg: 74,
      targetWeightKg: 70,
      activityLevel: 'moderate',
    });

    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0D10] px-6 py-10">
        <div className="max-w-3xl mx-auto mb-6 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            AUVEN
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="h-9 px-3 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
        <ProfileGoalForm
          initial={{
            displayName: user.displayName || 'Athlete',
            email: user.email || '',
            age: 26,
            sex: 'male',
            heightCm: 174,
            currentWeightKg: 74,
            targetWeightKg: 70,
            activityLevel: 'moderate',
            dailyCalorieGoal: defaultTargets.recommendedCalories,
            calorieGoalMode: 'auto',
            waterGoalMl: defaultTargets.waterGoalMl,
            timezone: 'Asia/Kolkata',
          }}
          title="Set up your baseline"
          subtitle="We use Mifflin-St Jeor and your timezone (default Asia/Kolkata) to calibrate daily energy targets."
          submitLabel="Finish setup"
          onSave={handleCompleteOnboarding}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0D10] text-neutral-900 dark:text-neutral-100 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1116]">
        <div className="h-16 px-6 flex items-center border-b border-neutral-100 dark:border-neutral-800/80">
          <span className="font-display text-lg font-bold tracking-tight">AUVEN</span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F766E]/10 dark:bg-[#2DD4BF]/12 text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800/80 space-y-3">
          <div className="px-1">
            <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
              {profile.displayName}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {profile.timezone}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-[#0E1116]/90 backdrop-blur-sm sticky top-0 z-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight shrink-0">
              AUVEN
            </span>
            <h1 className="hidden sm:block text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Date switcher */}
            <div className="inline-flex items-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#0B0D10]">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                aria-label="Previous day"
                className="h-8 w-8 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayKey)}
                className="px-2.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap cursor-pointer"
              >
                {formatDateLabel(selectedDate, todayKey)}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                aria-label="Next day"
                className="h-8 w-8 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile tab strip */}
        <nav className="lg:hidden px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1116] flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F766E]/10 dark:bg-[#2DD4BF]/12 text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="ml-auto px-2.5 py-1.5 rounded-lg text-xs text-neutral-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign out
          </button>
        </nav>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {dataError && (
            <div className="mb-6 p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300">
              {dataError}
            </div>
          )}

          {activeTab === 'overview' && (
            <DashboardView
              profile={profile}
              selectedDate={selectedDate}
              meals={meals}
              workouts={workouts}
              waterMl={waterMl}
              dark={dark}
              onUpdateWater={handleUpdateWater}
              onDeleteMeal={handleDeleteMeal}
              onDeleteWorkout={handleDeleteWorkout}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'food' && (
            <FoodLoggerView
              selectedDate={selectedDate}
              meals={meals}
              onSaveMeal={handleSaveMeal}
              onDeleteMeal={handleDeleteMeal}
            />
          )}

          {activeTab === 'workouts' && (
            <WorkoutLoggerView
              profile={profile}
              selectedDate={selectedDate}
              workouts={workouts}
              onSaveWorkout={handleSaveWorkout}
              onDeleteWorkout={handleDeleteWorkout}
            />
          )}

          {activeTab === 'trends' && (
            <TrendsProfileView
              profile={profile}
              selectedDate={selectedDate}
              meals={meals}
              workouts={workouts}
              weights={weights}
              dark={dark}
              onLogWeight={handleLogWeight}
              onUpdateProfile={handleUpdateProfile}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuvenApp />
    </ErrorBoundary>
  );
}
