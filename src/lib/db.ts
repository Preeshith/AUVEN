import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import type {
  MealLog,
  UserProfile,
  WaterLog,
  WeightEntry,
  WorkoutLog,
} from '../shared/types.ts';
import { makeDocumentId } from '../shared/calculations.ts';

function sanitizeString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveNewUserProfile(
  profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${profile.userId}`;
  try {
    await setDoc(doc(db, 'users', profile.userId), {
      userId: profile.userId,
      email: sanitizeString(profile.email, 200),
      displayName: sanitizeString(profile.displayName || 'Athlete', 100),
      age: Math.max(13, Math.min(120, Math.round(profile.age))),
      sex: profile.sex,
      heightCm: Math.max(100, Math.min(250, Number(profile.heightCm))),
      currentWeightKg: Math.max(25, Math.min(350, Number(profile.currentWeightKg))),
      targetWeightKg: Math.max(25, Math.min(350, Number(profile.targetWeightKg))),
      activityLevel: profile.activityLevel,
      dailyCalorieGoal: Math.max(1000, Math.min(8000, Math.round(profile.dailyCalorieGoal))),
      calorieGoalMode: profile.calorieGoalMode,
      proteinGoalG: Math.max(20, Math.min(600, Math.round(profile.proteinGoalG))),
      carbsGoalG: Math.max(0, Math.min(1200, Math.round(profile.carbsGoalG))),
      fatGoalG: Math.max(15, Math.min(400, Math.round(profile.fatGoalG))),
      waterGoalMl: Math.max(500, Math.min(10000, Math.round(profile.waterGoalMl))),
      timezone: sanitizeString(profile.timezone || 'Asia/Kolkata', 64),
      onboardingComplete: Boolean(profile.onboardingComplete),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  userId: string,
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
      | 'onboardingComplete'
    >
  >
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) clean.displayName = sanitizeString(updates.displayName, 100);
    if (updates.age !== undefined) clean.age = Math.max(13, Math.min(120, Math.round(updates.age)));
    if (updates.sex !== undefined) clean.sex = updates.sex;
    if (updates.heightCm !== undefined) clean.heightCm = Math.max(100, Math.min(250, Number(updates.heightCm)));
    if (updates.currentWeightKg !== undefined) {
      clean.currentWeightKg = Math.max(25, Math.min(350, Number(updates.currentWeightKg)));
    }
    if (updates.targetWeightKg !== undefined) {
      clean.targetWeightKg = Math.max(25, Math.min(350, Number(updates.targetWeightKg)));
    }
    if (updates.activityLevel !== undefined) clean.activityLevel = updates.activityLevel;
    if (updates.dailyCalorieGoal !== undefined) {
      clean.dailyCalorieGoal = Math.max(1000, Math.min(8000, Math.round(updates.dailyCalorieGoal)));
    }
    if (updates.calorieGoalMode !== undefined) clean.calorieGoalMode = updates.calorieGoalMode;
    if (updates.proteinGoalG !== undefined) {
      clean.proteinGoalG = Math.max(20, Math.min(600, Math.round(updates.proteinGoalG)));
    }
    if (updates.carbsGoalG !== undefined) {
      clean.carbsGoalG = Math.max(0, Math.min(1200, Math.round(updates.carbsGoalG)));
    }
    if (updates.fatGoalG !== undefined) {
      clean.fatGoalG = Math.max(15, Math.min(400, Math.round(updates.fatGoalG)));
    }
    if (updates.waterGoalMl !== undefined) {
      clean.waterGoalMl = Math.max(500, Math.min(10000, Math.round(updates.waterGoalMl)));
    }
    if (updates.timezone !== undefined) clean.timezone = sanitizeString(updates.timezone, 64);
    if (updates.onboardingComplete !== undefined) clean.onboardingComplete = Boolean(updates.onboardingComplete);

    await updateDoc(doc(db, 'users', userId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listRecentMeals(userId: string, maxItems = 120): Promise<MealLog[]> {
  const path = `users/${userId}/meals`;
  try {
    const q = query(
      collection(db, 'users', userId, 'meals'),
      where('userId', '==', userId),
      orderBy('dateKey', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMealLog(
  userId: string,
  meal: Omit<MealLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<MealLog> {
  const id = makeDocumentId('meal');
  const path = `users/${userId}/meals/${id}`;
  try {
    const payload = {
      userId,
      dateKey: meal.dateKey,
      mealType: meal.mealType,
      title: sanitizeString(meal.title || 'Meal', 140),
      source: meal.source,
      rawInput: sanitizeString(meal.rawInput || '', 600),
      items: meal.items.slice(0, 25),
      totalCalories: Math.max(0, Math.min(15000, Math.round(meal.totalCalories))),
      totalProteinG: Math.max(0, Math.min(1000, Number(meal.totalProteinG))),
      totalCarbsG: Math.max(0, Math.min(2000, Number(meal.totalCarbsG))),
      totalFatG: Math.max(0, Math.min(1000, Number(meal.totalFatG))),
      totalFiberG: Math.max(0, Math.min(400, Number(meal.totalFiberG))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', userId, 'meals', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeMealLog(userId: string, mealId: string): Promise<void> {
  const path = `users/${userId}/meals/${mealId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'meals', mealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listRecentWorkouts(userId: string, maxItems = 100): Promise<WorkoutLog[]> {
  const path = `users/${userId}/workouts`;
  try {
    const q = query(
      collection(db, 'users', userId, 'workouts'),
      where('userId', '==', userId),
      orderBy('dateKey', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWorkoutLog(
  userId: string,
  workout: Omit<WorkoutLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<WorkoutLog> {
  const id = makeDocumentId('wk');
  const path = `users/${userId}/workouts/${id}`;
  try {
    const payload = {
      userId,
      dateKey: workout.dateKey,
      title: sanitizeString(workout.title || 'Workout', 140),
      category: workout.category,
      source: workout.source,
      rawInput: sanitizeString(workout.rawInput || '', 600),
      exercises: workout.exercises.slice(0, 25),
      totalDurationMin: Math.max(1, Math.min(720, Math.round(workout.totalDurationMin))),
      totalCaloriesBurned: Math.max(0, Math.min(10000, Math.round(workout.totalCaloriesBurned))),
      totalVolumeKg: Math.max(0, Math.min(250000, Math.round(workout.totalVolumeKg))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', userId, 'workouts', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeWorkoutLog(userId: string, workoutId: string): Promise<void> {
  const path = `users/${userId}/workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listWeightEntries(userId: string, maxItems = 60): Promise<WeightEntry[]> {
  const path = `users/${userId}/weights`;
  try {
    const q = query(
      collection(db, 'users', userId, 'weights'),
      where('userId', '==', userId),
      orderBy('dateKey', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WeightEntry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertWeightEntry(
  userId: string,
  dateKey: string,
  weightKg: number,
  note = ''
): Promise<WeightEntry> {
  const id = `wt_${dateKey.replace(/-/g, '')}`;
  const path = `users/${userId}/weights/${id}`;
  const safeWeight = Math.max(25, Math.min(350, Math.round(weightKg * 10) / 10));
  const safeNote = sanitizeString(note, 200);
  try {
    const ref = doc(db, 'users', userId, 'weights', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        dateKey,
        weightKg: safeWeight,
        note: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        dateKey,
        weightKg: safeWeight,
        note: safeNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, userId, dateKey, weightKg: safeWeight, note: safeNote };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchWaterLog(userId: string, dateKey: string): Promise<WaterLog | null> {
  const path = `users/${userId}/water/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'water', dateKey));
    if (!snap.exists()) return null;
    return snap.data() as WaterLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertWaterLog(userId: string, dateKey: string, ml: number): Promise<WaterLog> {
  const path = `users/${userId}/water/${dateKey}`;
  const safeMl = Math.max(0, Math.min(15000, Math.round(ml)));
  try {
    const ref = doc(db, 'users', userId, 'water', dateKey);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, { ml: safeMl, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        userId,
        dateKey,
        ml: safeMl,
        updatedAt: serverTimestamp(),
      });
    }
    return { userId, dateKey, ml: safeMl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
