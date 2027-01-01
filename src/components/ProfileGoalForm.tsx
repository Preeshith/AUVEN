import { useMemo, useState, type FormEvent } from 'react';
import {
  ACTIVITY_LABELS,
  COMMON_TIMEZONES,
  calculateMifflinTargets,
} from '../shared/calculations.ts';
import type { ActivityLevel, Sex, UserProfile } from '../shared/types.ts';

interface OnboardingFormProps {
  initial: {
    displayName: string;
    email: string;
    age: number;
    sex: Sex;
    heightCm: number;
    currentWeightKg: number;
    targetWeightKg: number;
    activityLevel: ActivityLevel;
    dailyCalorieGoal: number;
    calorieGoalMode: 'auto' | 'custom';
    waterGoalMl: number;
    timezone: string;
  };
  submitLabel: string;
  title: string;
  subtitle: string;
  onSave: (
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
  ) => Promise<void>;
  compact?: boolean;
}

export function ProfileGoalForm({
  initial,
  submitLabel,
  title,
  subtitle,
  onSave,
  compact = false,
}: OnboardingFormProps) {
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [age, setAge] = useState(String(initial.age));
  const [sex, setSex] = useState<Sex>(initial.sex);
  const [heightCm, setHeightCm] = useState(String(initial.heightCm));
  const [currentWeightKg, setCurrentWeightKg] = useState(String(initial.currentWeightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(String(initial.targetWeightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(initial.activityLevel);
  const [calorieGoalMode, setCalorieGoalMode] = useState<'auto' | 'custom'>(initial.calorieGoalMode);
  const [customCalories, setCustomCalories] = useState(String(initial.dailyCalorieGoal));
  const [timezone, setTimezone] = useState(initial.timezone || 'Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mifflin = useMemo(
    () =>
      calculateMifflinTargets({
        age: Number(age) || 26,
        sex,
        heightCm: Number(heightCm) || 172,
        currentWeightKg: Number(currentWeightKg) || 72,
        targetWeightKg: Number(targetWeightKg) || 70,
        activityLevel,
      }),
    [age, sex, heightCm, currentWeightKg, targetWeightKg, activityLevel]
  );

  const activeCalories =
    calorieGoalMode === 'custom'
      ? Math.max(1000, Math.min(8000, Number(customCalories) || mifflin.recommendedCalories))
      : mifflin.recommendedCalories;

  const macroSplit = useMemo(() => {
    const ratio = activeCalories / Math.max(1, mifflin.recommendedCalories);
    const proteinGoalG = Math.max(40, Math.round(mifflin.proteinGoalG * Math.min(1.4, Math.max(0.8, ratio))));
    const fatGoalG = Math.max(30, Math.round((activeCalories * 0.25) / 9));
    const carbsGoalG = Math.max(0, Math.round((activeCalories - proteinGoalG * 4 - fatGoalG * 9) / 4));
    return { proteinGoalG, carbsGoalG, fatGoalG };
  }, [activeCalories, mifflin]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const nAge = Number(age);
    const nHeight = Number(heightCm);
    const nWeight = Number(currentWeightKg);
    const nTarget = Number(targetWeightKg);

    if (!displayName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (nAge < 13 || nAge > 120) {
      setError('Age must be between 13 and 120.');
      return;
    }
    if (nHeight < 100 || nHeight > 250) {
      setError('Height must be between 100 and 250 cm.');
      return;
    }
    if (nWeight < 25 || nWeight > 350 || nTarget < 25 || nTarget > 350) {
      setError('Weights must be between 25 and 350 kg.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        displayName: displayName.trim().slice(0, 100),
        age: Math.round(nAge),
        sex,
        heightCm: Math.round(nHeight * 10) / 10,
        currentWeightKg: Math.round(nWeight * 10) / 10,
        targetWeightKg: Math.round(nTarget * 10) / 10,
        activityLevel,
        dailyCalorieGoal: Math.round(activeCalories),
        calorieGoalMode,
        proteinGoalG: macroSplit.proteinGoalG,
        carbsGoalG: macroSplit.carbsGoalG,
        fatGoalG: macroSplit.fatGoalG,
        waterGoalMl: mifflin.waterGoalMl,
        timezone,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={
        compact
          ? 'space-y-6'
          : 'max-w-3xl w-full mx-auto bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 sm:p-10 space-y-8'
      }
    >
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Name</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={100}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Preferred timezone
          </span>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Age</span>
          <input
            type="number"
            min={13}
            max={120}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm text-neutral-900 dark:text-neutral-100"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Sex</span>
          <select
            value={sex}
            onChange={(e) => setSex(e.target.value as Sex)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Height (cm)
          </span>
          <input
            type="number"
            min={100}
            max={250}
            step="0.5"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm text-neutral-900 dark:text-neutral-100"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Activity level
          </span>
          <select
            value={activityLevel}
            onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
          >
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((key) => (
              <option key={key} value={key}>
                {ACTIVITY_LABELS[key]}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Current weight (kg)
          </span>
          <input
            type="number"
            min={25}
            max={350}
            step="0.1"
            value={currentWeightKg}
            onChange={(e) => setCurrentWeightKg(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm text-neutral-900 dark:text-neutral-100"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Target weight (kg)
          </span>
          <input
            type="number"
            min={25}
            max={350}
            step="0.1"
            value={targetWeightKg}
            onChange={(e) => setTargetWeightKg(e.target.value)}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm text-neutral-900 dark:text-neutral-100"
          />
        </label>
      </div>

      {/* Deterministic Mifflin-St Jeor calculation summary */}
      <div className="pt-6 border-t border-neutral-200 dark:border-neutral-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Daily calorie target · Mifflin-St Jeor ({mifflin.goalType})
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
              {activeCalories} kcal
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
            <button
              type="button"
              onClick={() => setCalorieGoalMode('auto')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calorieGoalMode === 'auto'
                  ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Auto-calculate
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomCalories(String(mifflin.recommendedCalories));
                setCalorieGoalMode('custom');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calorieGoalMode === 'custom'
                  ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Custom goal
            </button>
          </div>
        </div>

        {calorieGoalMode === 'custom' && (
          <label className="block max-w-xs">
            <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Custom daily calories (kcal)
            </span>
            <input
              type="number"
              min={1000}
              max={8000}
              step={50}
              value={customCalories}
              onChange={(e) => setCustomCalories(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm text-neutral-900 dark:text-neutral-100"
            />
          </label>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-2 text-xs">
          <div>
            <p className="text-neutral-500 dark:text-neutral-400">BMR</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
              {mifflin.bmr} kcal
            </p>
          </div>
          <div>
            <p className="text-neutral-500 dark:text-neutral-400">TDEE</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
              {mifflin.tdee} kcal
            </p>
          </div>
          <div>
            <p className="text-neutral-500 dark:text-neutral-400">Protein</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#2563EB] dark:text-blue-400">
              {macroSplit.proteinGoalG} g
            </p>
          </div>
          <div>
            <p className="text-neutral-500 dark:text-neutral-400">Carbs</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#D97706] dark:text-amber-400">
              {macroSplit.carbsGoalG} g
            </p>
          </div>
          <div>
            <p className="text-neutral-500 dark:text-neutral-400">Fat</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#BE123C] dark:text-rose-400">
              {macroSplit.fatGoalG} g
            </p>
          </div>
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          {saving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
