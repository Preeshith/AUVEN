import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { calculateExercise, sumWorkoutTotals } from '../shared/calculations.ts';
import type {
  CalculatedExercise,
  Intensity,
  UserProfile,
  WorkoutCategory,
  WorkoutLog,
} from '../shared/types.ts';

interface WorkoutLoggerViewProps {
  profile: UserProfile;
  selectedDate: string;
  workouts: WorkoutLog[];
  onSaveWorkout: (
    wk: Omit<WorkoutLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
}

const CATEGORIES: WorkoutCategory[] = ['strength', 'cardio', 'mobility', 'sports'];
const INTENSITIES: Intensity[] = ['low', 'moderate', 'high'];

export function WorkoutLoggerView({
  profile,
  selectedDate,
  workouts,
  onSaveWorkout,
  onDeleteWorkout,
}: WorkoutLoggerViewProps) {
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');
  const [aiText, setAiText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<WorkoutCategory>('strength');
  const [draftRaw, setDraftRaw] = useState('');
  const [draftExercises, setDraftExercises] = useState<CalculatedExercise[]>([]);

  // Manual form
  const [exName, setExName] = useState('');
  const [exCategory, setExCategory] = useState<WorkoutCategory>('strength');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('10');
  const [exWeight, setExWeight] = useState('40');
  const [exDuration, setExDuration] = useState('25');
  const [exIntensity, setExIntensity] = useState<Intensity>('moderate');

  const draftTotals = useMemo(() => sumWorkoutTotals(draftExercises), [draftExercises]);
  const dayWorkouts = useMemo(
    () => workouts.filter((w) => w.dateKey === selectedDate),
    [workouts, selectedDate]
  );

  const handleExtractWorkout = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (aiText.trim().length < 3) {
      setError('Describe your workout first.');
      return;
    }

    setParsing(true);
    try {
      const resp = await fetch('/api/extract/workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiText.trim(),
          userWeightKg: profile.currentWeightKg,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not parse workout.');
      setDraftTitle(data.title);
      setDraftCategory(data.category);
      setDraftRaw(aiText.trim());
      setDraftExercises(data.exercises);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse workout.');
    } finally {
      setParsing(false);
    }
  };

  const handleAddManualExercise = () => {
    setError(null);
    if (!exName.trim()) {
      setError('Enter an exercise name.');
      return;
    }
    const calc = calculateExercise(
      {
        name: exName.trim(),
        category: exCategory,
        sets: exCategory === 'strength' ? Number(exSets) || 0 : 0,
        reps: exCategory === 'strength' ? Number(exReps) || 0 : 0,
        weight_kg: exCategory === 'strength' ? Number(exWeight) || 0 : 0,
        duration_minutes: Number(exDuration) || 20,
        distance_km: 0,
        intensity: exIntensity,
      },
      profile.currentWeightKg
    );
    setDraftExercises((prev) => [...prev, calc].slice(0, 25));
    if (!draftTitle) setDraftTitle(exName.trim());
    setDraftCategory(exCategory);
    setExName('');
  };

  const handleSaveDraft = async () => {
    if (draftExercises.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveWorkout({
        dateKey: selectedDate,
        title: draftTitle.trim() || draftExercises[0].name,
        category: draftCategory,
        source: mode === 'ai' && draftRaw ? 'ai' : 'manual',
        rawInput: draftRaw,
        exercises: draftExercises,
        ...draftTotals,
      });
      setDraftExercises([]);
      setDraftTitle('');
      setDraftRaw('');
      setAiText('');
      setNotice('Workout saved to your log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 min-h-[148px] flex items-end">
        <img
          src="/src/assets/images/workout_hero_minimal_1798822918737.jpg"
          alt="Minimalist sunlit training studio with dumbbells, kettlebell, and sage-teal exercise mat"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/75 via-neutral-950/45 to-transparent" />
        <div className="relative z-10 p-6 text-white">
          <p className="text-xs font-medium text-emerald-300">Training log · MET engine</p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight">
            Record strength, cardio & mobility
          </h2>
          <p className="mt-0.5 text-xs text-white/80 font-mono tabular-nums">
            Calibrated to your weight ({profile.currentWeightKg} kg)
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Log training session
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              MET calorie burn calculated using your current weight ({profile.currentWeightKg} kg)
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'ai'
                  ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              AI natural log
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'manual'
                  ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Manual builder
            </button>
          </div>
        </div>

        {mode === 'ai' ? (
          <form onSubmit={handleExtractWorkout} className="space-y-3">
            <textarea
              rows={3}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              maxLength={600}
              placeholder='Example: "4 sets of 8 bench press at 60kg, 3 sets of 10 rows at 50kg, and a 20 minute moderate run"'
              className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] p-3.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  setAiText('4 sets of 8 squats at 70kg, 3 sets of 10 overhead press at 30kg, and 15 min incline walk')
                }
                className="text-xs text-neutral-500 dark:text-neutral-400 underline decoration-neutral-300 dark:decoration-neutral-700 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                Use sample strength + cardio log
              </button>
              <button
                type="submit"
                disabled={parsing}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {parsing ? 'Extracting exercises…' : 'Calculate burn'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <label className="col-span-2 block">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Exercise</span>
              <input
                type="text"
                value={exName}
                onChange={(e) => setExName(e.target.value)}
                placeholder="e.g. Bench Press or Running"
                className="mt-1 w-full h-9 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Category</span>
              <select
                value={exCategory}
                onChange={(e) => setExCategory(e.target.value as WorkoutCategory)}
                className="mt-1 w-full h-9 px-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Minutes</span>
              <input
                type="number"
                min={1}
                max={360}
                value={exDuration}
                onChange={(e) => setExDuration(e.target.value)}
                className="mt-1 w-full h-9 px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Intensity</span>
              <select
                value={exIntensity}
                onChange={(e) => setExIntensity(e.target.value as Intensity)}
                className="mt-1 w-full h-9 px-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm capitalize"
              >
                {INTENSITIES.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleAddManualExercise}
              className="h-9 px-3 inline-flex items-center justify-center gap-1 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
            {exCategory === 'strength' && (
              <>
                <label className="block">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Sets</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={exSets}
                    onChange={(e) => setExSets(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Reps</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={exReps}
                    onChange={(e) => setExReps(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Weight (kg)</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={exWeight}
                    onChange={(e) => setExWeight(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] font-mono tabular-nums text-sm"
                  />
                </label>
              </>
            )}
          </div>
        )}

        {error && (
          <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
            {notice}
          </p>
        )}

        {draftExercises.length > 0 && (
          <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-neutral-500 dark:text-neutral-400">Session title</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  maxLength={140}
                  className="mt-1 w-full max-w-sm h-9 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm"
                />
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                  -{draftTotals.totalCaloriesBurned} kcal
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {draftTotals.totalDurationMin} min
                  {draftTotals.totalVolumeKg > 0 ? ` · ${draftTotals.totalVolumeKg.toLocaleString()} kg volume` : ''}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900/60 text-neutral-500 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Exercise</th>
                    <th className="py-2.5 px-3 font-medium">Detail</th>
                    <th className="py-2.5 px-3 font-medium text-right">Duration</th>
                    <th className="py-2.5 px-3 font-medium text-right">MET</th>
                    <th className="py-2.5 px-3 font-medium text-right">Burned</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {draftExercises.map((ex, i) => (
                    <tr key={`${ex.name}_${i}`}>
                      <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                        {ex.name}
                      </td>
                      <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
                        {ex.sets > 0
                          ? `${ex.sets}×${ex.reps}${ex.weightKg > 0 ? ` @ ${ex.weightKg}kg` : ''}`
                          : ex.distanceKm > 0
                            ? `${ex.distanceKm} km`
                            : ex.intensity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {ex.durationMin} min
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{ex.met}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {ex.caloriesBurned} kcal
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => setDraftExercises((p) => p.filter((_, idx) => idx !== i))}
                          className="p-1 text-neutral-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDraftExercises([])}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save workout'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Session history */}
      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6">
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 pb-4 border-b border-neutral-100 dark:border-neutral-800/80">
          Sessions on {selectedDate}
        </h2>
        {dayWorkouts.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            No workouts recorded for this day.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-neutral-800/80">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Session</th>
                  <th className="py-2.5 px-4 font-medium">Category</th>
                  <th className="py-2.5 px-4 font-medium text-right">Duration</th>
                  <th className="py-2.5 px-4 font-medium text-right">Volume</th>
                  <th className="py-2.5 px-4 font-medium text-right">Burned</th>
                  <th className="py-2.5 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {dayWorkouts.map((wk) => (
                  <tr key={wk.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-neutral-900 dark:text-neutral-100">{wk.title}</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {wk.exercises.map((e) => e.name).join(', ')}
                      </p>
                    </td>
                    <td className="py-3 px-4 capitalize text-xs text-neutral-600 dark:text-neutral-400">
                      {wk.category}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                      {wk.totalDurationMin} min
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                      {wk.totalVolumeKg > 0 ? `${wk.totalVolumeKg.toLocaleString()} kg` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 text-xs">
                      -{wk.totalCaloriesBurned} kcal
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteWorkout(wk.id)}
                        aria-label={`Delete ${wk.title}`}
                        className="p-1 text-neutral-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
