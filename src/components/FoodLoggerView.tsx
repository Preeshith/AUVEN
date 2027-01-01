import { useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Plus, Search, Trash2, Utensils } from 'lucide-react';
import {
  NUTRITION_CATALOG,
  QUICK_ADD_CARDS,
  calculateMealItem,
  sumMealTotals,
  type QuickAddCard,
} from '../shared/nutritionCatalog.ts';
import type { CalculatedMealItem, MealLog, MealSource, MealType } from '../shared/types.ts';

interface FoodLoggerViewProps {
  selectedDate: string;
  meals: MealLog[];
  onSaveMeal: (meal: Omit<MealLog, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
}

const MEAL_SLOTS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
];

const EXAMPLE_PROMPTS = [
  'Two steamed idlis, one katori sambar, and filter coffee for breakfast',
  '1 masala dosa with coconut chutney and 2 boiled eggs',
  '2 rotis, 1 katori dal tadka, paneer bhurji, and 1 katori curd',
  '180g grilled chicken breast, 1 katori basmati rice, and broccoli',
];

function QuickPhotoCard({
  card,
  onSelect,
  disabled,
}: {
  card: QuickAddCard;
  onSelect: (card: QuickAddCard) => void;
  disabled: boolean;
}) {
  const [imgErr, setImgErr] = useState(false);
  const preview = useMemo(() => {
    const calc = card.items.map(calculateMealItem);
    return sumMealTotals(calc);
  }, [card.items]);

  return (
    <div className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden flex flex-col">
      {card.imageUrl && !imgErr ? (
        <div className="aspect-[4/3] w-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
          <img
            src={card.imageUrl}
            alt={card.title}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div className="aspect-[4/3] w-full bg-neutral-100 dark:bg-neutral-800/70 flex flex-col items-center justify-center p-4 text-center">
          <Utensils className="w-6 h-6 text-neutral-400 mb-2" />
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium capitalize">
            {card.mealType} preset
          </p>
        </div>
      )}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {card.title}
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{card.subtitle}</p>
          <p className="mt-2 font-mono text-xs tabular-nums text-neutral-700 dark:text-neutral-300">
            {preview.totalCalories} kcal · {preview.totalProteinG}g P · {preview.totalCarbsG}g C · {preview.totalFatG}g F
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(card)}
          disabled={disabled}
          className="w-full py-2 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          Quick log meal
        </button>
      </div>
    </div>
  );
}

export function FoodLoggerView({
  selectedDate,
  meals,
  onSaveMeal,
  onDeleteMeal,
}: FoodLoggerViewProps) {
  const [mode, setMode] = useState<'ai' | 'quick' | 'manual'>('ai');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [aiText, setAiText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Draft meal awaiting user confirmation (populated by AI or manual builder)
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSource, setDraftSource] = useState<MealSource>('ai');
  const [draftRawInput, setDraftRawInput] = useState('');
  const [draftItems, setDraftItems] = useState<CalculatedMealItem[]>([]);

  // Manual catalog search
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'indian' | 'global'>('all');
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);

  const dayMeals = useMemo(
    () => meals.filter((m) => m.dateKey === selectedDate),
    [meals, selectedDate]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NUTRITION_CATALOG.filter((f) => {
      if (regionFilter !== 'all' && f.region !== regionFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.aliases.some((a) => a.toLowerCase().includes(q))
      );
    }).slice(0, 30);
  }, [searchQuery, regionFilter]);

  const draftTotals = useMemo(() => sumMealTotals(draftItems), [draftItems]);

  const handleExtractMeal = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = aiText.trim();
    if (trimmed.length < 3) {
      setError('Describe what you ate first (e.g., "Two idlis and sambar").');
      return;
    }

    setParsing(true);
    try {
      const resp = await fetch('/api/extract/meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, defaultMealType: mealType }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not parse meal description.');
      }
      setDraftTitle(data.title);
      setMealType(data.mealType);
      setDraftSource('ai');
      setDraftRawInput(trimmed);
      setDraftItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse meal.');
    } finally {
      setParsing(false);
    }
  };

  const recalcDraftItem = (index: number, patch: { grams?: number; oilTsp?: number }) => {
    setDraftItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const grams = patch.grams !== undefined ? patch.grams : item.estimatedGrams;
        const oil = patch.oilTsp !== undefined ? patch.oilTsp : item.oilTeaspoons;
        return calculateMealItem({
          name: item.matchedId ? item.matchedName : item.name,
          quantity: item.quantity,
          unit: item.unit,
          estimated_grams: grams,
          oil_teaspoons: oil,
          confidence: item.confidence,
        });
      })
    );
  };

  const handleRemoveDraftItem = (index: number) => {
    setDraftItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddCatalogFood = (foodId: string) => {
    const food = NUTRITION_CATALOG.find((f) => f.id === foodId);
    if (!food) return;
    const item = calculateMealItem({
      name: food.name,
      quantity: 1,
      unit: food.unit,
      estimated_grams: food.gramsPerUnit,
      oil_teaspoons: 0,
      confidence: 'verified',
    });
    setDraftItems((prev) => [...prev, item].slice(0, 25));
    setDraftSource('manual');
    if (!draftTitle) setDraftTitle(food.name);
    setNotice(null);
  };

  const handleSaveDraft = async () => {
    if (draftItems.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveMeal({
        dateKey: selectedDate,
        mealType,
        title: draftTitle.trim() || draftItems[0].matchedName,
        source: draftSource,
        rawInput: draftRawInput,
        items: draftItems,
        ...draftTotals,
      });
      setDraftItems([]);
      setDraftTitle('');
      setDraftRawInput('');
      setAiText('');
      setNotice('Meal saved to your daily log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save meal.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCard = async (card: QuickAddCard) => {
    setSaving(true);
    setError(null);
    try {
      const items = card.items.map(calculateMealItem);
      const totals = sumMealTotals(items);
      await onSaveMeal({
        dateKey: selectedDate,
        mealType: card.mealType,
        title: card.title,
        source: 'quick',
        rawInput: card.subtitle,
        items,
        ...totals,
      });
      setNotice(`Logged ${card.title} (${totals.totalCalories} kcal).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to quick-log meal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Surface */}
      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Log a meal
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Structured extraction with deterministic nutrition math against verified foods
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
            {[
              { id: 'ai' as const, label: 'AI natural log' },
              { id: 'quick' as const, label: 'Quick cards' },
              { id: 'manual' as const, label: 'Search catalog' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Meal slot selector */}
        <div className="flex flex-wrap items-center gap-2">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot.key}
              type="button"
              onClick={() => setMealType(slot.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mealType === slot.key
                  ? 'border-[#0F766E] dark:border-[#2DD4BF] text-[#0F766E] dark:text-[#2DD4BF] bg-[#0F766E]/5 dark:bg-[#2DD4BF]/10'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {slot.label}
            </button>
          ))}
        </div>

        {mode === 'ai' && (
          <form onSubmit={handleExtractMeal} className="space-y-3">
            <textarea
              rows={3}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              maxLength={600}
              placeholder='Example: "I had two steamed idlis, one katori of sambar, and filter coffee for breakfast"'
              className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] p-3.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span>Try:</span>
                {EXAMPLE_PROMPTS.slice(0, 2).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setAiText(ex)}
                    className="underline decoration-neutral-300 dark:decoration-neutral-700 hover:text-neutral-900 dark:hover:text-neutral-100 text-left cursor-pointer"
                  >
                    {ex.slice(0, 42)}…
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={parsing}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                {parsing ? 'Extracting items…' : 'Calculate nutrition'}
              </button>
            </div>
          </form>
        )}

        {mode === 'quick' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QUICK_ADD_CARDS.map((card) => (
              <QuickPhotoCard
                key={card.id}
                card={card}
                disabled={saving}
                onSelect={(c) => void handleQuickCard(c)}
              />
            ))}
          </div>
        )}

        {mode === 'manual' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search idli, dosa, dal tadka, paneer, oats, chicken..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
                />
              </div>
              <div className="inline-flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 shrink-0">
                {(['all', 'indian', 'global'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegionFilter(r)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      regionFilter === r
                        ? 'bg-white dark:bg-[#13171D] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {filteredCatalog.map((food) => {
                const perServing = Math.round((food.caloriesPer100g * food.gramsPerUnit) / 100);
                const prot = Math.round((food.proteinPer100g * food.gramsPerUnit) / 10) / 10;
                return (
                  <div
                    key={food.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {food.name}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                        1 {food.unit} ({food.gramsPerUnit}g) · {perServing} kcal · {prot}g P
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddCatalogFood(food.id)}
                      className="h-8 px-3 inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                );
              })}
              {filteredCatalog.length === 0 && (
                <p className="p-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  No matching foods found in the reference dataset.
                </p>
              )}
            </div>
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

        {/* Deterministic review table before saving */}
        {draftItems.length > 0 && (
          <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-neutral-500 dark:text-neutral-400">Meal title</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  maxLength={140}
                  className="mt-1 w-full max-w-sm h-9 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10] text-sm text-neutral-900 dark:text-neutral-100"
                />
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  {draftTotals.totalCalories} kcal
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {draftTotals.totalProteinG}g P · {draftTotals.totalCarbsG}g C · {draftTotals.totalFatG}g F
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900/60 text-neutral-500 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Item</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Grams</th>
                    <th className="py-2.5 px-3 font-medium text-right">Oil (tsp)</th>
                    <th className="py-2.5 px-3 font-medium text-right">kcal</th>
                    <th className="py-2.5 px-3 font-medium text-right">P / C / F</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {draftItems.map((item, idx) => (
                    <tr key={`${item.name}_${idx}`}>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-neutral-900 dark:text-neutral-100">
                          {item.matchedName}
                        </p>
                        <p className="text-neutral-500 dark:text-neutral-400">
                          {item.quantity} {item.unit}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={
                            item.confidence === 'verified'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-amber-700 dark:text-amber-400 font-medium'
                          }
                        >
                          {item.confidence === 'verified' ? 'Verified' : 'Estimated'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={5}
                          max={2000}
                          value={item.estimatedGrams}
                          onChange={(e) =>
                            recalcDraftItem(idx, { grams: Math.max(5, Number(e.target.value) || 5) })
                          }
                          className="w-16 h-8 px-2 text-right font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={15}
                          step={0.5}
                          value={item.oilTeaspoons}
                          onChange={(e) =>
                            recalcDraftItem(idx, { oilTsp: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-16 h-8 px-2 text-right font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D10]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                        {item.calories}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                        {item.proteinG} / {item.carbsG} / {item.fatG}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftItem(idx)}
                          aria-label={`Remove ${item.name}`}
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
                onClick={() => setDraftItems([])}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] dark:bg-[#2DD4BF] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save meal to log'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daily Logged Meals grouped by slot */}
      <section className="bg-white dark:bg-[#13171D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 space-y-6">
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          Daily meal log
        </h2>
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {MEAL_SLOTS.map((slot) => {
            const slotMeals = dayMeals.filter((m) => m.mealType === slot.key);
            const slotKcal = Math.round(slotMeals.reduce((s, m) => s + m.totalCalories, 0));
            return (
              <div key={slot.key} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between text-xs mb-2">
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm">
                    {slot.label}
                  </h3>
                  <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    {slotKcal} kcal
                  </span>
                </div>
                {slotMeals.length === 0 ? (
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">Nothing logged</p>
                ) : (
                  <div className="space-y-2">
                    {slotMeals.map((meal) => {
                      const open = expandedMealId === meal.id;
                      return (
                        <div
                          key={meal.id}
                          className="border border-neutral-100 dark:border-neutral-800 rounded-lg px-3.5 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setExpandedMealId(open ? null : meal.id)}
                              className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                            >
                              {open ? (
                                <ChevronUp className="w-4 h-4 text-neutral-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                                  {meal.title}
                                </p>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                                  {meal.totalProteinG}g P · {meal.totalCarbsG}g C · {meal.totalFatG}g F · {meal.totalFiberG}g fiber
                                </p>
                              </div>
                            </button>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                                {meal.totalCalories} kcal
                              </span>
                              <button
                                type="button"
                                onClick={() => void onDeleteMeal(meal.id)}
                                aria-label={`Delete ${meal.title}`}
                                className="p-1 text-neutral-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          {open && (
                            <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5 text-xs">
                              {meal.items.map((it, i) => (
                                <div
                                  key={`${meal.id}_it_${i}`}
                                  className="flex items-center justify-between gap-4 text-neutral-600 dark:text-neutral-400"
                                >
                                  <span>
                                    {it.matchedName} · {it.estimatedGrams}g
                                    {it.oilTeaspoons > 0 ? ` · ${it.oilTeaspoons} tsp oil` : ''} ·{' '}
                                    {it.confidence === 'verified' ? 'Verified' : 'Estimated'}
                                  </span>
                                  <span className="font-mono tabular-nums whitespace-nowrap">
                                    {it.calories} kcal ({it.proteinG}/{it.carbsG}/{it.fatG})
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
