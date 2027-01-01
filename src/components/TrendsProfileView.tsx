import { useMemo, useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { shiftDateKey } from '../shared/calculations.ts';
import { ProfileGoalForm } from './ProfileGoalForm.tsx';
import type { MealLog, UserProfile, WeightEntry, WorkoutLog } from '../shared/types.ts';

interface TrendsProfileViewProps {
  profile: UserProfile;
  selectedDate: string;
  meals: MealLog[];
  workouts: WorkoutLog[];
  weights: WeightEntry[];
  dark: boolean;
  onLogWeight: (dateKey: string, weightKg: number, note: string) => Promise<void>;
  onUpdateProfile: (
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
  ) => Promise<void>;
}

export function TrendsProfileView({
  profile,
  selectedDate,
  meals,
  workouts,
  weights,
  dark,
  onLogWeight,
  onUpdateProfile,
}: TrendsProfileViewProps) {
  const [weightInput, setWeightInput] = useState(String(profile.currentWeightKg));
  const [weightNote, setWeightNote] = useState('');
  const [savingWt, setSavingWt] = useState(false);
  const [wtNotice, setWtNotice] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const sorted = [...weights].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return sorted.slice(-30).map((w) => {
      const [, mm, dd] = w.dateKey.split('-');
      return {
        label: `${Number(dd)}/${Number(mm)}`,
        weightKg: w.weightKg,
      };
    });
  }, [weights]);

  const weeklySummary = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dk = shiftDateKey(selectedDate, -i);
      const dm = meals.filter((m) => m.dateKey === dk);
      const dw = workouts.filter((w) => w.dateKey === dk);
      const intake = Math.round(dm.reduce((s, m) => s + m.totalCalories, 0));
      const protein = Math.round(dm.reduce((s, m) => s + m.totalProteinG, 0) * 10) / 10;
      const carbs = Math.round(dm.reduce((s, m) => s + m.totalCarbsG, 0) * 10) / 10;
      const fat = Math.round(dm.reduce((s, m) => s + m.totalFatG, 0) * 10) / 10;
      const burned = Math.round(dw.reduce((s, w) => s + w.totalCaloriesBurned, 0));
      return {
        dateKey: dk,
        intake,
        protein,
        carbs,
        fat,
        burned,
        net: intake - burned,
      };
    });
  }, [meals, workouts, selectedDate]);

  const handleWeightSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val < 25 || val > 350) return;
    setSavingWt(true);
    setWtNotice(null);
    try {
      await onLogWeight(selectedDate, val, weightNote);
      setWeightNote('');
      setWtNotice(`Logged ${val} kg for ${selectedDate}.`);
    } finally {
      setSavingWt(false);
    }
  };

  const accent = dark ? '#2DD4BF' : '#0F766E';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Weight trend chart */}
        <section className="xl:col-span-7 bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Body weight trend
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                Current {profile.currentWeightKg} kg · Target {profile.targetWeightKg} kg
              </p>
            </div>
          </div>

          <div className="mt-4 flex-1 min-h-[200px]">
            {chartData.length < 2 ? (
              <div className="h-[200px] flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400 text-center px-6">
                Log at least two weigh-ins to view your body weight trend line.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={dark ? '#1E242C' : '#F1F5F9'} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: dark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={['dataMin - 2', 'dataMax + 2']}
                    tick={{ fontSize: 11, fill: dark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: dark ? '#13171D' : '#FFFFFF',
                      border: `1px solid ${dark ? '#262D38' : '#E5E7EB'}`,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={profile.targetWeightKg}
                    stroke={dark ? '#475569' : '#94A3B8'}
                    strokeDasharray="4 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight (kg)"
                    stroke={accent}
                    strokeWidth={2}
                    fill={accent}
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Daily weigh-in form */}
        <section className="xl:col-span-5 bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Log weigh-in
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Updates your current weight for {selectedDate} and recalculates MET baselines
          </p>
          <form onSubmit={handleWeightSubmit} className="mt-5 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Weight (kg)
              </span>
              <input
                type="number"
                step="0.1"
                min={25}
                max={350}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Note (optional)
              </span>
              <input
                type="text"
                maxLength={200}
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
                placeholder="Morning fasted check-in"
                className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={savingWt}
              className="w-full py-2.5 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {savingWt ? 'Saving…' : 'Record weight'}
            </button>
            {wtNotice && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{wtNotice}</p>
            )}
          </form>
        </section>
      </div>

      {/* 7-day Nutrition summary table */}
      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 pb-4 border-b border-neutral-100 dark:border-neutral-800/80">
          7-day nutrition summary
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-neutral-800/80">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium text-right">Intake</th>
                <th className="py-2.5 px-3 font-medium text-right">Protein</th>
                <th className="py-2.5 px-3 font-medium text-right">Carbs</th>
                <th className="py-2.5 px-3 font-medium text-right">Fat</th>
                <th className="py-2.5 px-3 font-medium text-right">Burned</th>
                <th className="py-2.5 pl-3 font-medium text-right">Net kcal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80 font-mono tabular-nums">
              {weeklySummary.map((row) => (
                <tr key={row.dateKey}>
                  <td className="py-2.5 pr-4 font-medium text-neutral-900 dark:text-neutral-100">
                    {row.dateKey}
                  </td>
                  <td className="py-2.5 px-3 text-right">{row.intake}</td>
                  <td className="py-2.5 px-3 text-right text-[#2563EB] dark:text-blue-400">
                    {row.protein}g
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#D97706] dark:text-amber-400">
                    {row.carbs}g
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#BE123C] dark:text-rose-400">
                    {row.fat}g
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    -{row.burned}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-semibold text-neutral-900 dark:text-neutral-100">
                    {row.net}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Editable Profile & Mifflin-St Jeor Goals */}
      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
        <ProfileGoalForm
          compact
          initial={{
            displayName: profile.displayName,
            email: profile.email,
            age: profile.age,
            sex: profile.sex,
            heightCm: profile.heightCm,
            currentWeightKg: profile.currentWeightKg,
            targetWeightKg: profile.targetWeightKg,
            activityLevel: profile.activityLevel,
            dailyCalorieGoal: profile.dailyCalorieGoal,
            calorieGoalMode: profile.calorieGoalMode,
            waterGoalMl: profile.waterGoalMl,
            timezone: profile.timezone,
          }}
          title="Profile & goals"
          subtitle="Adjust biometric targets, activity multiplier, or timezone anytime."
          submitLabel="Save changes"
          onSave={async (vals) => {
            await onUpdateProfile(vals);
            setProfileNotice('Profile and daily targets updated.');
          }}
        />
        {profileNotice && (
          <p className="mt-4 text-xs text-emerald-700 dark:text-emerald-400 text-right">
            {profileNotice}
          </p>
        )}
      </section>
    </div>
  );
}
