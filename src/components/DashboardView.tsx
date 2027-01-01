import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Droplets,
  Flame,
  Minus,
  Plus,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { shiftDateKey } from '../shared/calculations.ts';
import type { MealLog, UserProfile, WorkoutLog } from '../shared/types.ts';

interface DashboardViewProps {
  profile: UserProfile;
  selectedDate: string;
  meals: MealLog[];
  workouts: WorkoutLog[];
  waterMl: number;
  dark: boolean;
  onUpdateWater: (nextMl: number) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
  onNavigate: (tab: 'food' | 'workouts' | 'trends') => void;
}

const FEATURED_SHOTS = [
  {
    title: 'Idli & Sambar',
    meta: 'South Indian breakfast',
    img: '/src/assets/images/food_idli_sambar_1798822242516.jpg',
    tab: 'food' as const,
  },
  {
    title: 'Paneer Tikka Bowl',
    meta: 'High-protein lunch',
    img: '/src/assets/images/food_paneer_bowl_1798822243273.jpg',
    tab: 'food' as const,
  },
  {
    title: 'Dal Tadka & Rotis',
    meta: 'Balanced home meal',
    img: '/src/assets/images/food_dal_roti_1798822919629.jpg',
    tab: 'food' as const,
  },
  {
    title: 'Strength & Mobility',
    meta: 'Track sets & MET burn',
    img: '/src/assets/images/workout_hero_minimal_1798822918737.jpg',
    tab: 'workouts' as const,
  },
];

export function DashboardView({
  profile,
  selectedDate,
  meals,
  workouts,
  waterMl,
  dark,
  onUpdateWater,
  onDeleteMeal,
  onDeleteWorkout,
  onNavigate,
}: DashboardViewProps) {
  const [bannerErr, setBannerErr] = useState(false);

  const dayMeals = useMemo(
    () => meals.filter((m) => m.dateKey === selectedDate),
    [meals, selectedDate]
  );
  const dayWorkouts = useMemo(
    () => workouts.filter((w) => w.dateKey === selectedDate),
    [workouts, selectedDate]
  );

  const totals = useMemo(() => {
    const consumed = Math.round(dayMeals.reduce((s, m) => s + m.totalCalories, 0));
    const protein = Math.round(dayMeals.reduce((s, m) => s + m.totalProteinG, 0) * 10) / 10;
    const carbs = Math.round(dayMeals.reduce((s, m) => s + m.totalCarbsG, 0) * 10) / 10;
    const fat = Math.round(dayMeals.reduce((s, m) => s + m.totalFatG, 0) * 10) / 10;
    const fiber = Math.round(dayMeals.reduce((s, m) => s + m.totalFiberG, 0) * 10) / 10;
    const burned = Math.round(dayWorkouts.reduce((s, w) => s + w.totalCaloriesBurned, 0));
    const durationMin = Math.round(dayWorkouts.reduce((s, w) => s + w.totalDurationMin, 0));
    const netTarget = profile.dailyCalorieGoal + burned;
    const remaining = netTarget - consumed;
    return { consumed, protein, carbs, fat, fiber, burned, durationMin, netTarget, remaining };
  }, [dayMeals, dayWorkouts, profile.dailyCalorieGoal]);

  const ringData = useMemo(() => {
    const used = Math.min(totals.consumed, totals.netTarget);
    const left = Math.max(0, totals.netTarget - totals.consumed);
    return [
      { name: 'Consumed', value: used || (left === 0 ? 1 : 0) },
      { name: 'Remaining', value: left },
    ];
  }, [totals.consumed, totals.netTarget]);

  const weeklyData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dk = shiftDateKey(selectedDate, i - 6);
      const cal = Math.round(
        meals.filter((m) => m.dateKey === dk).reduce((s, m) => s + m.totalCalories, 0)
      );
      const burn = Math.round(
        workouts.filter((w) => w.dateKey === dk).reduce((s, w) => s + w.totalCaloriesBurned, 0)
      );
      const [, mm, dd] = dk.split('-');
      return {
        dateKey: dk,
        label: `${Number(dd)}/${Number(mm)}`,
        intake: cal,
        burned: burn,
      };
    });
  }, [meals, workouts, selectedDate]);

  const accentColor = dark ? '#2DD4BF' : '#0F766E';
  const burnColor = dark ? '#34D399' : '#059669';
  const overColor = dark ? '#FB7185' : '#BE123C';
  const ringTrack = dark ? '#1E242C' : '#E2E8F0';
  const isOver = totals.remaining < 0;

  const macroRows = [
    {
      label: 'Protein',
      value: totals.protein,
      goal: profile.proteinGoalG,
      color: dark ? '#60A5FA' : '#2563EB',
      textClass: 'text-[#2563EB] dark:text-blue-400',
      trackClass: 'bg-blue-500/12 dark:bg-blue-500/15',
    },
    {
      label: 'Carbs',
      value: totals.carbs,
      goal: profile.carbsGoalG,
      color: dark ? '#FBBF24' : '#D97706',
      textClass: 'text-[#D97706] dark:text-amber-400',
      trackClass: 'bg-amber-500/12 dark:bg-amber-500/15',
    },
    {
      label: 'Fat',
      value: totals.fat,
      goal: profile.fatGoalG,
      color: dark ? '#FB7185' : '#E11D48',
      textClass: 'text-[#E11D48] dark:text-rose-400',
      trackClass: 'bg-rose-500/12 dark:bg-rose-500/15',
    },
  ];

  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, profile.waterGoalMl)) * 100));

  return (
    <div className="space-y-6">
      {/* Editorial Overview Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 min-h-[168px] flex items-end">
        {!bannerErr ? (
          <img
            src="/src/assets/images/overview_banner_studio_1798822919323.jpg"
            alt="Sunlit wellness counter with lemon water carafe, berries, mango, and eucalyptus"
            referrerPolicy="no-referrer"
            onError={() => setBannerErr(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F766E] via-[#0E7490] to-[#115E59]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/78 via-neutral-950/52 to-neutral-950/25" />

        <div className="relative z-10 w-full p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
          <div>
            <p className="text-xs font-medium text-teal-200">
              {selectedDate} · {profile.timezone}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {profile.displayName.split(' ')[0]}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-white/85 font-mono tabular-nums">
              {totals.consumed} kcal consumed · {totals.burned} kcal active burn · {waterPct}% hydrated
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('food')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2DD4BF] text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              Log meal
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-white/15 backdrop-blur-xs border border-white/25 text-white hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              Log workout
            </button>
          </div>
        </div>
      </section>

      {/* Top Hero Row: Daily Balance + Macros + Hydration */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Dominant Focal Anchor: Energy Balance */}
        <section className="xl:col-span-7 bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-teal-500/12 dark:bg-teal-400/15 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Daily energy balance
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Goal {profile.dailyCalorieGoal} kcal + {totals.burned} kcal active burn
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('food')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Log meal</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-5 relative h-[184px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height={184}>
                <PieChart>
                  <Pie
                    data={ringData}
                    innerRadius={62}
                    outerRadius={80}
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    stroke="none"
                    isAnimationActive={false}
                  >
                    <Cell fill={isOver ? overColor : accentColor} />
                    <Cell fill={ringTrack} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span
                  className={`font-mono text-2xl font-semibold tabular-nums ${
                    isOver
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#0F766E] dark:text-[#2DD4BF]'
                  }`}
                >
                  {Math.abs(totals.remaining)}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {isOver ? 'kcal over' : 'kcal left'}
                </span>
              </div>
            </div>

            <div className="sm:col-span-7 space-y-4">
              {macroRows.map((m) => {
                const pct = Math.min(100, Math.round((m.value / Math.max(1, m.goal)) * 100));
                return (
                  <div key={m.label}>
                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className={`font-semibold ${m.textClass}`}>{m.label}</span>
                      <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                        <strong className="text-neutral-900 dark:text-neutral-100">
                          {m.value}g
                        </strong>{' '}
                        / {m.goal}g
                      </span>
                    </div>
                    <div className={`h-2.5 w-full rounded-full overflow-hidden ${m.trackClass}`}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-teal-500/8 dark:bg-teal-400/10 p-2.5">
                  <p className="text-neutral-600 dark:text-neutral-400">Consumed</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#0F766E] dark:text-[#2DD4BF]">
                    {totals.consumed} kcal
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-500/10 dark:bg-emerald-400/10 p-2.5">
                  <p className="text-neutral-600 dark:text-neutral-400">Active burn</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {totals.burned} kcal
                  </p>
                </div>
                <div className="rounded-lg bg-amber-500/10 dark:bg-amber-400/10 p-2.5">
                  <p className="text-neutral-600 dark:text-neutral-400">Fiber</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {totals.fiber} g
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Stack: 7-Day Dual Bar Chart + Hydration */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          <section className="flex-1 bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 flex flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  7-day intake & burn
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Teal intake · Emerald active burn · Target {profile.dailyCalorieGoal} kcal
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('trends')}
                className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Full trends
              </button>
            </div>
            <div className="mt-4 flex-1 min-h-[160px]">
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={weeklyData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={dark ? '#1E242C' : '#F1F5F9'} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: dark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: dark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: dark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                    contentStyle={{
                      backgroundColor: dark ? '#13171D' : '#FFFFFF',
                      border: `1px solid ${dark ? '#262D38' : '#E5E7EB'}`,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={profile.dailyCalorieGoal}
                    stroke={dark ? '#475569' : '#94A3B8'}
                    strokeDasharray="4 4"
                  />
                  <Bar
                    dataKey="intake"
                    name="Intake (kcal)"
                    fill={accentColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                  <Bar
                    dataKey="burned"
                    name="Burned (kcal)"
                    fill={burnColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-gradient-to-br from-sky-50/90 via-white to-blue-50/60 dark:from-sky-950/35 dark:via-[#13171D] dark:to-blue-950/25 border border-sky-200/70 dark:border-sky-900/50 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-500/15 dark:bg-sky-400/15 flex items-center justify-center shrink-0">
                  <Droplets className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Hydration
                  </h2>
                  <p className="font-mono text-xs tabular-nums text-sky-800 dark:text-sky-300">
                    {waterMl} / {profile.waterGoalMl} ml ({waterPct}%)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void onUpdateWater(Math.max(0, waterMl - 250))}
                  aria-label="Remove 250 ml water"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-sky-200 dark:border-sky-800 bg-white/80 dark:bg-[#0B0D10]/70 text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void onUpdateWater(waterMl + 250)}
                  className="h-9 px-3 inline-flex items-center gap-1 rounded-lg bg-sky-600 dark:bg-sky-400 text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>250 ml</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onUpdateWater(waterMl + 500)}
                  className="h-9 px-3 rounded-lg border border-sky-200 dark:border-sky-800 bg-white/80 dark:bg-[#0B0D10]/70 text-sky-800 dark:text-sky-200 text-xs font-medium hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  +500
                </button>
              </div>
            </div>
            <div className="mt-4 h-2.5 w-full rounded-full bg-sky-200/60 dark:bg-sky-900/40 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600 dark:from-sky-400 dark:to-blue-400 transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Curated Visual Shortcuts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Quick visual shortcuts
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('food')}
            className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline cursor-pointer"
          >
            Browse all meals
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_SHOTS.map((shot) => (
            <button
              key={shot.title}
              type="button"
              onClick={() => onNavigate(shot.tab)}
              className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 text-left bg-neutral-200 dark:bg-neutral-800 cursor-pointer"
            >
              <img
                src={shot.img}
                alt={shot.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                <p className="text-sm font-semibold leading-tight">{shot.title}</p>
                <p className="mt-0.5 text-xs text-white/80">{shot.meta}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Split: Today's Meals & Today's Workouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-800/80">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/12 dark:bg-amber-400/15 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Meals logged
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                  {dayMeals.length} {dayMeals.length === 1 ? 'entry' : 'entries'} · {totals.consumed} kcal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('food')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Add meal
            </button>
          </div>

          {dayMeals.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                No meals logged for this day yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('food')}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
              >
                Log first meal
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {dayMeals.map((meal) => (
                <li key={meal.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                      {meal.title}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 truncate capitalize">
                      {meal.mealType} · {meal.items.length} {meal.items.length === 1 ? 'item' : 'items'} ·{' '}
                      <span className="font-mono tabular-nums normal-case">
                        {meal.totalProteinG}g P · {meal.totalCarbsG}g C · {meal.totalFatG}g F
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                      {meal.totalCalories} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteMeal(meal.id)}
                      aria-label={`Delete ${meal.title}`}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-800/80">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/12 dark:bg-emerald-400/15 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Training sessions
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                  {dayWorkouts.length} {dayWorkouts.length === 1 ? 'session' : 'sessions'} · {totals.durationMin} min · {totals.burned} kcal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Add workout
            </button>
          </div>

          {dayWorkouts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                No workouts recorded for this day.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('workouts')}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 transition-opacity cursor-pointer"
              >
                Log first workout
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {dayWorkouts.map((wk) => (
                <li key={wk.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                      {wk.title}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 truncate capitalize">
                      {wk.category} ·{' '}
                      <span className="font-mono tabular-nums normal-case">
                        {wk.totalDurationMin} min
                        {wk.totalVolumeKg > 0 ? ` · ${wk.totalVolumeKg.toLocaleString()} kg vol` : ''}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      -{wk.totalCaloriesBurned} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteWorkout(wk.id)}
                      aria-label={`Delete ${wk.title}`}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
