// 8 distinguishable chart colors based on the new Budgetly palette:
// maroon, charcoal, warm gray, sand, dusty rose, plum, muted teal, muted gold
export const CHART_PALETTE = [
  '#830000', // Maroon
  '#2e2c2c', // Charcoal
  '#8c8580', // Warm gray
  '#c9b497', // Sand
  '#b97375', // Dusty rose
  '#6d4c6b', // Plum
  '#4d7c7c', // Muted teal
  '#b89342', // Muted gold
];

export const BUILTIN_EXPENSE_CATEGORIES = [
  { id: 'Food', label: 'Food', icon: 'food', colorHex: '#830000' },
  { id: 'Transport', label: 'Transport', icon: 'transport', colorHex: '#2e2c2c' },
  { id: 'Bills', label: 'Bills', icon: 'bills', colorHex: '#8c8580' },
  { id: 'Shopping', label: 'Shopping', icon: 'shopping', colorHex: '#c9b497' },
  { id: 'Health', label: 'Health', icon: 'health', colorHex: '#b97375' },
  { id: 'Fun', label: 'Fun', icon: 'fun', colorHex: '#6d4c6b' },
  { id: 'Other', label: 'Other', icon: 'other', colorHex: '#4d7c7c' },
];

export const BUILTIN_INCOME_CATEGORIES = [
  { id: 'Salary', label: 'Salary', icon: 'salary', colorHex: '#830000' },
  { id: 'Freelance', label: 'Freelance', icon: 'freelance', colorHex: '#2e2c2c' },
  { id: 'Gift', label: 'Gift', icon: 'gift', colorHex: '#b89342' },
  { id: 'Other', label: 'Other', icon: 'other', colorHex: '#8c8580' },
];

// 6 color swatches for custom categories (matching the new palette)
export const CUSTOM_COLOR_SWATCHES = [
  { id: 'maroon', label: 'Dark Maroon', hex: '#830000' },
  { id: 'charcoal', label: 'Charcoal', hex: '#2e2c2c' },
  { id: 'rose', label: 'Dusty Rose', hex: '#b97375' },
  { id: 'plum', label: 'Plum', hex: '#6d4c6b' },
  { id: 'mutedTeal', label: 'Muted Teal', hex: '#4d7c7c' },
  { id: 'gold', label: 'Muted Gold', hex: '#b89342' },
];

// 24 curated icon choices for custom categories
export const CUSTOM_ICON_OPTIONS = [
  { id: 'pet', label: 'Pet' },
  { id: 'school', label: 'School' },
  { id: 'gift', label: 'Gift' },
  { id: 'car', label: 'Car' },
  { id: 'home', label: 'Home' },
  { id: 'baby', label: 'Baby' },
  { id: 'plane', label: 'Travel' },
  { id: 'church', label: 'Community' },
  { id: 'gym', label: 'Gym' },
  { id: 'phone', label: 'Phone' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'music', label: 'Music' },
  { id: 'book', label: 'Book' },
  { id: 'tools', label: 'Tools' },
  { id: 'medical', label: 'Medical' },
  { id: 'savings', label: 'Savings' },
  { id: 'camera', label: 'Camera' },
  { id: 'laundry', label: 'Laundry' },
  { id: 'internet', label: 'Internet' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'plant', label: 'Plant' },
  { id: 'game', label: 'Game' },
  { id: 'shirt', label: 'Clothes' },
  { id: 'heart', label: 'Heart' },
];

export const MAX_CUSTOM_CATEGORIES_PER_TAB = 10;

/**
 * Returns built-in categories with custom categories inserted right before "Other".
 */
export function getCategoriesForType(type, customCategories) {
  const builtins =
    type === 'income' ? BUILTIN_INCOME_CATEGORIES : BUILTIN_EXPENSE_CATEGORIES;
  const customs = customCategories?.[type] ?? [];
  const other = builtins.find((c) => c.id === 'Other');
  const withoutOther = builtins.filter((c) => c.id !== 'Other');
  return [...withoutOther, ...customs, ...(other ? [other] : [])];
}

/**
 * Resolves metadata (label, icon, colorHex) for any built-in or custom category name.
 */
export function resolveCategoryMeta(categoryName, type, customCategories) {
  const all = [
    ...BUILTIN_EXPENSE_CATEGORIES,
    ...BUILTIN_INCOME_CATEGORIES,
    ...(customCategories?.expense ?? []),
    ...(customCategories?.income ?? []),
  ];

  const typedList = getCategoriesForType(type || 'expense', customCategories);
  const exactInType = typedList.find((c) => c.id === categoryName);
  if (exactInType) return exactInType;

  const fallback = all.find((c) => c.id === categoryName);
  if (fallback) return fallback;

  return { id: categoryName, label: categoryName, icon: 'other', colorHex: '#8c8580' };
}
