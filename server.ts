import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  NUTRITION_CATALOG,
  calculateMealItem,
  sumMealTotals,
} from './src/shared/nutritionCatalog.ts';
import {
  calculateExercise,
  sumWorkoutTotals,
} from './src/shared/calculations.ts';
import type { ExtractedExercise, ExtractedFoodItem, MealType, WorkoutCategory } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const extractMealBodySchema = z.object({
  text: z.string().trim().min(2).max(600),
  defaultMealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
});

const extractWorkoutBodySchema = z.object({
  text: z.string().trim().min(2).max(600),
  userWeightKg: z.number().min(25).max(350).optional(),
});

const manualMealCalcSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        quantity: z.number().positive().max(100),
        unit: z.string().trim().min(1).max(24),
        estimated_grams: z.number().positive().max(3000),
        oil_teaspoons: z.number().min(0).max(20).default(0),
        confidence: z.enum(['verified', 'estimated']).default('verified'),
      })
    )
    .min(1)
    .max(25),
});

const mealExtractionJsonSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short natural title summarizing the meal (2-5 words), e.g., "Idli & Sambar".',
    },
    meal_type: {
      type: 'string',
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      description: 'Inferred meal slot.',
    },
    items: {
      type: 'array',
      description:
        'Structured list of foods consumed. Extract ONLY quantities, grams, and oil teaspoons. NEVER calculate calories or macros.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Common canonical food name (e.g., "Steamed Idli", "Vegetable Sambar", "Dal Tadka").',
          },
          quantity: { type: 'number', description: 'Number of units eaten.' },
          unit: { type: 'string', description: 'Unit label (e.g., "piece", "katori", "bowl", "roti", "tbsp", "g").' },
          estimated_grams: { type: 'number', description: 'Total estimated edible weight in grams for the entire quantity.' },
          oil_teaspoons: {
            type: 'number',
            description: 'Extra cooking oil, ghee, or butter added in teaspoons (0 if steamed/dry).',
          },
          confidence: {
            type: 'string',
            enum: ['verified', 'estimated'],
            description: 'Use "verified" for clear standard portions, "estimated" when approximate.',
          },
        },
        required: ['name', 'quantity', 'unit', 'estimated_grams', 'oil_teaspoons', 'confidence'],
      },
    },
  },
  required: ['title', 'meal_type', 'items'],
};

const workoutExtractionJsonSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Concise workout title (2-5 words), e.g., "Morning Run" or "Upper Body Strength".',
    },
    category: {
      type: 'string',
      enum: ['strength', 'cardio', 'mobility', 'sports'],
    },
    exercises: {
      type: 'array',
      description: 'Structured exercises extracted from the text. NEVER calculate calories burned.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Exercise name (e.g., "Barbell Bench Press", "Running").' },
          category: { type: 'string', enum: ['strength', 'cardio', 'mobility', 'sports'] },
          sets: { type: 'number', description: 'Number of sets (0 for pure cardio).' },
          reps: { type: 'number', description: 'Reps per set (0 for pure cardio).' },
          weight_kg: { type: 'number', description: 'External load in kg (0 for bodyweight/cardio).' },
          duration_minutes: { type: 'number', description: 'Duration in minutes (0 if unspecified for strength).' },
          distance_km: { type: 'number', description: 'Distance in km (0 if not applicable).' },
          intensity: { type: 'string', enum: ['low', 'moderate', 'high'] },
        },
        required: [
          'name',
          'category',
          'sets',
          'reps',
          'weight_kg',
          'duration_minutes',
          'distance_km',
          'intensity',
        ],
      },
    },
  },
  required: ['title', 'category', 'exercises'],
};

function handleAiError(res: Response, error: unknown, context: string) {
  console.error(`[AUVEN AI ${context}]`, error);
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || !process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Gemini API key is unavailable or invalid. Please check Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'AI extraction quota temporarily reached. Please try again shortly or use manual/quick logging.',
    });
  }
  return res.status(502).json({
    error: `Failed to parse ${context} input. Please refine your description or log manually.`,
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, catalogSize: NUTRITION_CATALOG.length });
  });

  app.get('/api/nutrition/catalog', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const region = typeof req.query.region === 'string' ? req.query.region : 'all';

    let results = NUTRITION_CATALOG;
    if (region === 'indian' || region === 'global') {
      results = results.filter((f) => f.region === region);
    }
    if (q) {
      results = results.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.aliases.some((a) => a.toLowerCase().includes(q))
      );
    }
    res.json({ items: results.slice(0, 80) });
  });

  app.post('/api/nutrition/calculate', (req: Request, res: Response) => {
    const parsed = manualMealCalcSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid food items payload.' });
    }
    const items = parsed.data.items.map((item) => calculateMealItem(item));
    return res.json({ items, totals: sumMealTotals(items) });
  });

  app.post('/api/extract/meal', async (req: Request, res: Response) => {
    const parsed = extractMealBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a meal description between 2 and 600 characters.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return handleAiError(res, new Error('Missing GEMINI_API_KEY'), 'meal');
    }

    try {
      const { text, defaultMealType } = parsed.data;
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: [
          'You are a structured food extraction parser for a deterministic nutrition engine.',
          'Extract every distinct food item, beverage, or side dish mentioned by the user (including Indian dishes such as idli, dosa, sambar, coconut chutney, roti, paratha, dal tadka, paneer, poha, upma, biryani, curd, filter coffee, masala chai).',
          'STRICT RULE: NEVER calculate or guess calories, protein, carbs, or fat. Return ONLY structured names, quantities, units, estimated total grams for the consumed quantity, added oil/ghee teaspoons, and confidence ("verified" or "estimated").',
          'Standard Indian portion guides: 1 idli = 45g, 1 katori sambar/dal/curry = 150-160g, 1 roti/chapati = 35g, 1 plain dosa = 90g, 1 masala dosa = 180g, 1 katori cooked rice = 150g, 1 boiled egg = 50g.',
        ].join(' '),
        input: `Meal description: "${text}". Default meal slot if unspecified: ${defaultMealType ?? 'lunch'}.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: mealExtractionJsonSchema,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Could not extract structured meal items. Please try again.' });
      }

      const extracted = JSON.parse(rawJson) as {
        title?: string;
        meal_type?: MealType;
        items?: ExtractedFoodItem[];
      };

      const rawItems = Array.isArray(extracted.items) ? extracted.items.slice(0, 25) : [];
      if (rawItems.length === 0) {
        return res.status(422).json({ error: 'No recognizable food items were found in your description.' });
      }

      // Deterministic nutrition computation in TypeScript — ZERO LLM math
      const calculatedItems = rawItems.map((item) =>
        calculateMealItem({
          name: String(item.name || 'Food item').slice(0, 80),
          quantity: Number(item.quantity) || 1,
          unit: String(item.unit || 'serving').slice(0, 24),
          estimated_grams: Number(item.estimated_grams) || 100,
          oil_teaspoons: Number(item.oil_teaspoons) || 0,
          confidence: item.confidence === 'verified' ? 'verified' : 'estimated',
        })
      );

      const totals = sumMealTotals(calculatedItems);
      const validMealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
      const mealType: MealType =
        extracted.meal_type && validMealTypes.includes(extracted.meal_type)
          ? extracted.meal_type
          : defaultMealType ?? 'lunch';

      return res.json({
        title: String(extracted.title || calculatedItems[0].matchedName).slice(0, 140),
        mealType,
        items: calculatedItems,
        totals,
      });
    } catch (error) {
      return handleAiError(res, error, 'meal');
    }
  });

  app.post('/api/extract/workout', async (req: Request, res: Response) => {
    const parsed = extractWorkoutBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a workout description between 2 and 600 characters.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return handleAiError(res, new Error('Missing GEMINI_API_KEY'), 'workout');
    }

    try {
      const { text, userWeightKg } = parsed.data;
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: [
          'You are a structured workout parser for a deterministic exercise engine.',
          'Extract every exercise or activity mentioned with sets, reps, weight in kg, duration in minutes, distance in km, category, and intensity.',
          'STRICT RULE: NEVER calculate calories burned or total volume. Use 0 for inapplicable numeric fields.',
        ].join(' '),
        input: `Workout log: "${text}".`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: workoutExtractionJsonSchema,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Could not extract structured workout details. Please try again.' });
      }

      const extracted = JSON.parse(rawJson) as {
        title?: string;
        category?: WorkoutCategory;
        exercises?: ExtractedExercise[];
      };

      const rawExercises = Array.isArray(extracted.exercises) ? extracted.exercises.slice(0, 25) : [];
      if (rawExercises.length === 0) {
        return res.status(422).json({ error: 'No recognizable exercises were found in your description.' });
      }

      const weight = userWeightKg ?? 70;
      const calculatedExercises = rawExercises.map((ex) =>
        calculateExercise(
          {
            name: String(ex.name || 'Exercise').slice(0, 80),
            category:
              ex.category === 'cardio' || ex.category === 'mobility' || ex.category === 'sports'
                ? ex.category
                : 'strength',
            sets: Number(ex.sets) || 0,
            reps: Number(ex.reps) || 0,
            weight_kg: Number(ex.weight_kg) || 0,
            duration_minutes: Number(ex.duration_minutes) || 0,
            distance_km: Number(ex.distance_km) || 0,
            intensity:
              ex.intensity === 'low' || ex.intensity === 'high' ? ex.intensity : 'moderate',
          },
          weight
        )
      );

      const totals = sumWorkoutTotals(calculatedExercises);
      const validCategories: WorkoutCategory[] = ['strength', 'cardio', 'mobility', 'sports'];
      const category: WorkoutCategory =
        extracted.category && validCategories.includes(extracted.category)
          ? extracted.category
          : calculatedExercises[0].category;

      return res.json({
        title: String(extracted.title || calculatedExercises[0].name).slice(0, 140),
        category,
        exercises: calculatedExercises,
        totals,
      });
    } catch (error) {
      return handleAiError(res, error, 'workout');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AUVEN server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start AUVEN server:', err);
  process.exit(1);
});
