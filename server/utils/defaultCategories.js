export const DEFAULT_CATEGORIES = [
  // Expense defaults
  { name: 'Food', type: 'expense', icon: 'food', color: '#167a7a', isDefault: true },
  { name: 'Transport', type: 'expense', icon: 'transport', color: '#3b89a8', isDefault: true },
  { name: 'Bills', type: 'expense', icon: 'bills', color: '#5a727c', isDefault: true },
  { name: 'Shopping', type: 'expense', icon: 'shopping', color: '#7c6b92', isDefault: true },
  { name: 'Health', type: 'expense', icon: 'health', color: '#4d9a7a', isDefault: true },
  { name: 'Fun', type: 'expense', icon: 'fun', color: '#c88959', isDefault: true },
  { name: 'Other', type: 'expense', icon: 'other', color: '#8ea09e', isDefault: true },

  // Income defaults
  { name: 'Salary', type: 'income', icon: 'salary', color: '#0f5c5c', isDefault: true },
  { name: 'Freelance', type: 'income', icon: 'freelance', color: '#3b89a8', isDefault: true },
  { name: 'Gift', type: 'income', icon: 'gift', color: '#c88959', isDefault: true },
  { name: 'Other', type: 'income', icon: 'other', color: '#8ea09e', isDefault: true },
];

export function buildDefaultCategoriesForUser(userId) {
  return DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    userId,
  }));
}
