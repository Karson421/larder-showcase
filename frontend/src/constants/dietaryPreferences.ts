export type PreferenceOption = {
  label: string;
  value: string | null;
};

export const DIET_OPTIONS: PreferenceOption[] = [
  { label: 'Balanced', value: 'balanced' },
  { label: 'Vegetarian', value: 'vegetarian' },
  { label: 'Vegan', value: 'vegan' },
  { label: 'Keto', value: 'keto' },
  { label: 'Pescatarian', value: 'pescatarian' },
];

export const ALLERGY_NONE_LABEL = 'None';

export const ALLERGY_OPTIONS: PreferenceOption[] = [
  // Persistable sentinel value; backend stores/accepts this as an Allergy name.
  { label: ALLERGY_NONE_LABEL, value: 'none' },
  { label: 'Gluten', value: 'gluten' },
  { label: 'Shellfish', value: 'shellfish' },
  { label: 'Peanut', value: 'peanut' },
  { label: 'Tree Nuts', value: 'tree nuts' },
  { label: 'Soy', value: 'soy' },
  { label: 'Dairy', value: 'dairy' },
  { label: 'Eggs', value: 'eggs' },
];

export const DIET_VALUES = DIET_OPTIONS
  .map((option) => option.value)
  .filter((value): value is string => Boolean(value));

export const ALLERGY_VALUES = ALLERGY_OPTIONS
  .map((option) => option.value)
  .filter((value): value is string => Boolean(value));

const dietLabelToValue = new Map(DIET_OPTIONS.map((option) => [option.label, option.value]));
const dietValueToLabel = new Map(
  DIET_OPTIONS.filter((option) => option.value).map((option) => [option.value as string, option.label])
);
const allergyLabelToValue = new Map(ALLERGY_OPTIONS.map((option) => [option.label, option.value]));
const allergyValueToLabel = new Map(ALLERGY_OPTIONS.map((option) => [option.value ?? option.label, option.label]));

export function mapDietLabelToValue(label?: string | null): string | null {
  if (!label) return null;
  return dietLabelToValue.get(label) ?? null;
}

export function normalizeDietValue(input?: string | null): string | null {
  if (!input) return null;
  const fromLabel = mapDietLabelToValue(input);
  if (fromLabel) return fromLabel;
  return DIET_VALUES.includes(input) ? input : null;
}

export function mapDietValueToLabel(value?: string | null): string {
  if (!value) return DIET_OPTIONS[0]?.label ?? '';
  return dietValueToLabel.get(value) ?? value;
}

export function mapAllergyLabelsToValues(labels: string[]): string[] {
  return labels
    .map((label) => {
      const mapped = allergyLabelToValue.get(label);
      return mapped ?? label;
    })
    .filter((value): value is string => Boolean(value));
}

export function mapAllergyValuesToLabels(values: string[]): string[] {
  return values.map((value) => allergyValueToLabel.get(value) ?? value);
}
