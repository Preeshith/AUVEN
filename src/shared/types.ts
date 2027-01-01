export type Sex = 'male' | 'female' | 'other';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type MealSource = 'ai' | 'quick' | 'manual';

export type WorkoutCategory = 'strength' | 'cardio' | 'mobility' | 'sports';

export type WorkoutSource = 'ai' | 'quick' | 'manual';

export type Intensity = 'low' | 'moderate' | 'high';

export type FoodConfidence = 'verified' | 'estimated';

export interface UserProfile {
  userId: string;
  email: string;
  displayName: string;
  age: number;
  sex: Sex;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  dailyCalorieGoal: number;
  calorieGoalMode: 'auto' | 'custom';
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
  waterGoalMl: number;
  timezone: string;
  onboardingComplete: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExtractedFoodItem {
  name: string;
  quantity: number;
  unit: string;
  estimated_grams: number;
  oil_teaspoons: number;
  confidence: FoodConfidence;
}

export interface CalculatedMealItem {
  name: string;
  quantity: number;
  unit: string;
  estimatedGrams: number;
  oilTeaspoons: number;
  confidence: FoodConfidence;
  matchedId: string | null;
  matchedName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  oilCalories: number;
  oilFatG: number;
}

export interface MealLog {
  id: string;
  userId: string;
  dateKey: string;
  mealType: MealType;
  title: string;
  source: MealSource;
  rawInput: string;
  items: CalculatedMealItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExtractedExercise {
  name: string;
  category: WorkoutCategory;
  sets: number;
  reps: number;
  weight_kg: number;
  duration_minutes: number;
  distance_km: number;
  intensity: Intensity;
}

export interface CalculatedExercise {
  name: string;
  category: WorkoutCategory;
  sets: number;
  reps: number;
  weightKg: number;
  durationMin: number;
  distanceKm: number;
  intensity: Intensity;
  met: number;
  caloriesBurned: number;
  volumeKg: number;
}

export interface WorkoutLog {
  id: string;
  userId: string;
  dateKey: string;
  title: string;
  category: WorkoutCategory;
  source: WorkoutSource;
  rawInput: string;
  exercises: CalculatedExercise[];
  totalDurationMin: number;
  totalCaloriesBurned: number;
  totalVolumeKg: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WeightEntry {
  id: string;
  userId: string;
  dateKey: string;
  weightKg: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WaterLog {
  userId: string;
  dateKey: string;
  ml: number;
  updatedAt?: unknown;
}
