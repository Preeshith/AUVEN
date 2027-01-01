import type {
  ActivityLevel,
  CalculatedExercise,
  ExtractedExercise,
  Intensity,
  Sex,
  WorkoutCategory,
} from './types.ts';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary (desk job, little exercise)',
  light: 'Lightly active (1–3 workouts/week)',
  moderate: 'Moderately active (3–5 workouts/week)',
  active: 'Active (6–7 workouts/week)',
  very_active: 'Very active (physical job or twice daily)',
};

export interface MifflinResult {
  bmr: number;
  tdee: number;
  recommendedCalories: number;
  goalType: 'cut' | 'maintain' | 'gain';
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
  waterGoalMl: number;
}

export function calculateMifflinTargets(input: {
  age: number;
  sex: Sex;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
}): MifflinResult {
  const age = Math.max(13, Math.min(120, input.age || 25));
  const height = Math.max(100, Math.min(250, input.heightCm || 170));
  const weight = Math.max(25, Math.min(350, input.currentWeightKg || 70));
  const targetWeight = Math.max(25, Math.min(350, input.targetWeightKg || weight));

  const sexOffset = input.sex === 'male' ? 5 : input.sex === 'female' ? -161 : -78;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset);
  const tdee = Math.round(bmr * (ACTIVITY_MULTIPLIERS[input.activityLevel] || 1.55));

  const deltaKg = targetWeight - weight;
  let goalType: 'cut' | 'maintain' | 'gain' = 'maintain';
  let recommendedCalories = tdee;

  if (deltaKg < -0.5) {
    goalType = 'cut';
    const minFloor = input.sex === 'male' ? 1450 : 1200;
    recommendedCalories = Math.max(minFloor, tdee - 450);
  } else if (deltaKg > 0.5) {
    goalType = 'gain';
    recommendedCalories = tdee + 300;
  }

  // Deterministic macro distribution
  const maxProteinCalories = recommendedCalories * 0.35;
  const rawProteinG = Math.round(weight * (goalType === 'cut' ? 2.0 : 1.7));
  const proteinGoalG = Math.min(Math.round(maxProteinCalories / 4), Math.max(60, rawProteinG));
  const fatGoalG = Math.max(35, Math.round((recommendedCalories * 0.25) / 9));
  const carbsCalories = Math.max(0, recommendedCalories - proteinGoalG * 4 - fatGoalG * 9);
  const carbsGoalG = Math.round(carbsCalories / 4);
  const waterGoalMl = Math.round((weight * 35) / 100) * 100;

  return {
    bmr,
    tdee,
    recommendedCalories,
    goalType,
    proteinGoalG,
    carbsGoalG,
    fatGoalG,
    waterGoalMl: Math.max(2000, Math.min(4500, waterGoalMl)),
  };
}

// Deterministic MET table inspired by Compendium of Physical Activities
function getExerciseMet(name: string, category: WorkoutCategory, intensity: Intensity): number {
  const n = name.toLowerCase();
  const mult = intensity === 'low' ? 0.85 : intensity === 'high' ? 1.2 : 1.0;

  if (n.includes('run') || n.includes('jog') || n.includes('sprint')) {
    return Math.round((intensity === 'high' ? 11.0 : intensity === 'low' ? 7.0 : 9.0) * 10) / 10;
  }
  if (n.includes('walk') || n.includes('steps')) {
    return Math.round((intensity === 'high' ? 4.8 : intensity === 'low' ? 2.8 : 3.8) * 10) / 10;
  }
  if (n.includes('cycl') || n.includes('bike') || n.includes('spin')) {
    return Math.round((intensity === 'high' ? 10.0 : intensity === 'low' ? 5.0 : 7.5) * 10) / 10;
  }
  if (n.includes('swim')) {
    return Math.round((intensity === 'high' ? 9.8 : intensity === 'low' ? 5.8 : 7.8) * 10) / 10;
  }
  if (n.includes('burpee') || n.includes('jumping jack') || n.includes('hiit') || n.includes('crossfit') || n.includes('jump rope')) {
    return Math.round(9.5 * mult * 10) / 10;
  }
  if (n.includes('pushup') || n.includes('push-up') || n.includes('push up') || n.includes('pullup') || n.includes('pull-up') || n.includes('pull up') || n.includes('dip') || n.includes('calisthenic')) {
    return Math.round(6.5 * mult * 10) / 10;
  }
  if (n.includes('squat') || n.includes('deadlift') || n.includes('lunge') || n.includes('kettlebell')) {
    return Math.round(6.0 * mult * 10) / 10;
  }
  if (n.includes('situp') || n.includes('sit-up') || n.includes('crunch') || n.includes('plank') || n.includes('ab ')) {
    return Math.round(4.0 * mult * 10) / 10;
  }
  if (n.includes('yoga') || n.includes('stretch') || n.includes('mobility') || n.includes('pilates')) {
    return Math.round((intensity === 'high' ? 4.2 : 2.8) * 10) / 10;
  }
  if (n.includes('badminton') || n.includes('tennis') || n.includes('football') || n.includes('basketball') || n.includes('cricket')) {
    return Math.round(6.8 * mult * 10) / 10;
  }

  const base =
    category === 'cardio' ? 7.5 : category === 'sports' ? 6.5 : category === 'mobility' ? 3.0 : 5.0;
  return Math.round(base * mult * 10) / 10;
}

export function calculateExercise(exercise: ExtractedExercise, userWeightKg: number): CalculatedExercise {
  const safeWeight = Math.max(30, Math.min(300, userWeightKg || 70));
  const sets = Math.max(0, Math.min(50, Math.round(exercise.sets || 0)));
  const reps = Math.max(0, Math.min(500, Math.round(exercise.reps || 0)));
  const loadKg = Math.max(0, Math.min(1000, Number(exercise.weight_kg) || 0));
  const distanceKm = Math.max(0, Math.min(300, Number(exercise.distance_km) || 0));

  let durationMin = Number(exercise.duration_minutes) || 0;
  if (durationMin <= 0 && (sets > 0 || reps > 0)) {
    const effectiveSets = Math.max(1, sets);
    const totalReps = effectiveSets * Math.max(0, reps);
    const isWeighted = loadKg > 0;
    const secPerRep = isWeighted ? 4 : 3;
    const restMinPerGap = isWeighted ? 1.75 : 1.0;
    const activeMin = (totalReps * secPerRep) / 60;
    const restMin = Math.max(0, effectiveSets - 1) * restMinPerGap;
    durationMin = Math.max(2, Math.round(activeMin + restMin));
  }
  if (durationMin <= 0) durationMin = 15;
  durationMin = Math.min(360, durationMin);

  const met = getExerciseMet(exercise.name, exercise.category, exercise.intensity);
  const caloriesBurned = Math.round(((met * 3.5 * safeWeight) / 200) * durationMin);
  const volumeKg = Math.round(Math.max(1, sets) * reps * loadKg);

  return {
    name: exercise.name.trim().slice(0, 80),
    category: exercise.category,
    sets,
    reps,
    weightKg: loadKg,
    durationMin: Math.round(durationMin),
    distanceKm: Math.round(distanceKm * 10) / 10,
    intensity: exercise.intensity,
    met,
    caloriesBurned,
    volumeKg,
  };
}

export function sumWorkoutTotals(exercises: CalculatedExercise[]) {
  return {
    totalDurationMin: Math.round(exercises.reduce((acc, e) => acc + e.durationMin, 0)),
    totalCaloriesBurned: Math.round(exercises.reduce((acc, e) => acc + e.caloriesBurned, 0)),
    totalVolumeKg: Math.round(exercises.reduce((acc, e) => acc + e.volumeKg, 0)),
  };
}

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

export function getDateKeyInTimezone(date: Date, timeZone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function formatDateLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === shiftDateKey(todayKey, -1)) return 'Yesterday';
  if (dateKey === shiftDateKey(todayKey, 1)) return 'Tomorrow';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function makeDocumentId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}
