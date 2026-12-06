import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  abortPendingRequests,
  api,
  clearToken,
  getToken,
  setToken,
  setUnauthorizedHandler,
} from './api/client';
import { convertAmount, setLiveEurRates } from './data/currencies';
import Navigation from './components/Navigation';
import Toast from './components/Toast';
import LoginScreen from './screens/LoginScreen';
import HomeScreen from './screens/HomeScreen';
import BudgetScreen from './screens/BudgetScreen';
import IncomeScreen from './screens/IncomeScreen';
import AddExpenseScreen from './screens/AddExpenseScreen';
import ReportsScreen from './screens/ReportsScreen';
import GoalsScreen from './screens/GoalsScreen';
import RemindersScreen from './screens/RemindersScreen';
import TransactionsScreen from './screens/TransactionsScreen';
import SettingsScreen from './screens/SettingsScreen';

const PATH_TO_SCREEN = {
  '/': 'home',
  '/budget': 'budget',
  '/income': 'income',
  '/goals': 'goals',
  '/reports': 'reports',
  '/add': 'add',
  '/settings': 'settings',
  '/reminders': 'reminders',
  '/transactions': 'transactions',
};

const SCREEN_TO_PATH = {
  home: '/',
  budget: '/budget',
  income: '/income',
  goals: '/goals',
  reports: '/reports',
  add: '/add',
  settings: '/settings',
  reminders: '/reminders',
  transactions: '/transactions',
};

function getScreenFromPathname() {
  return PATH_TO_SCREEN[window.location.pathname] || 'home';
}

function getCurrentMonthKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function toISODateString(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function normalizeTransaction(tx) {
  return {
    id: tx.id,
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    categoryId: tx.categoryId,
    category: tx.category?.name || 'Other',
    date: toISODateString(tx.date),
    note: tx.note || '',
    createdAt: tx.createdAt ? new Date(tx.createdAt).getTime() : Date.now(),
  };
}

function normalizeReminder(rem) {
  return {
    id: rem.id,
    name: rem.name,
    amount: rem.amount,
    currency: rem.currency,
    dueDate: toISODateString(rem.dueDate),
    repeat: rem.repeat || 'monthly',
    icon: rem.icon || 'bills',
    paid: Boolean(rem.paid),
    paidDate: rem.paidAt ? toISODateString(rem.paidAt) : null,
  };
}

function normalizeGoal(goal) {
  return {
    id: goal.id,
    name: goal.name,
    type: goal.type,
    icon: goal.icon || (goal.type === 'payoff' ? 'home' : 'savings'),
    targetAmount: goal.targetAmount,
    currentAmount: goal.currentAmount,
    monthlyAmount: goal.monthlyAmount || 0,
    currency: goal.currency || 'PHP',
    targetDate: goal.targetDate ? toISODateString(goal.targetDate) : '',
    interestRate: goal.interestRate ?? '',
    loanTermYears: goal.termYears ?? '',
    countTowardBudget: Boolean(goal.countTowardBudget),
    pinned: Boolean(goal.pinned),
    contributions: goal.contributions || [],
  };
}

function readStorageFlag(key) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeStorageFlag(key) {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function clearUserWarningFlags(userId) {
  if (!userId) return;
  try {
    const prefix = `budgetly_warn_${userId}_`;
    const toRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getToken()));
  const [activeScreen, setActiveScreen] = useState(getScreenFromPathname);
  const [transactionsReturnTo, setTransactionsReturnTo] = useState('home');

  const [serverCategories, setServerCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [goals, setGoals] = useState([]);
  const [lastUsedCategories, setLastUsedCategories] = useState({
    expense: '',
    income: '',
  });

  const [homeCurrency, setHomeCurrency] = useState('PHP');
  const [displayCurrency, setDisplayCurrency] = useState('PHP');
  const [monthlyBudget, setMonthlyBudget] = useState({
    amount: 0,
    currency: 'PHP',
  });
  const [thisMonthBudget, setThisMonthBudget] = useState(null);
  const [notifications, setNotifications] = useState({
    weeklyDigest: true,
    billReminders: true,
    budgetAlerts: true,
  });

  const [eurRates, setEurRates] = useState(null);
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState(null);
  const [ratesStale, setRatesStale] = useState(false);

  const [toast, setToast] = useState({ message: '', tone: 'default' });
  const [loginNotice, setLoginNotice] = useState('');
  const toastTimerRef = useRef(null);
  const activeScreenRef = useRef(activeScreen);
  const returnScreenRef = useRef(null);

  useEffect(() => {
    activeScreenRef.current = activeScreen;
  }, [activeScreen]);

  const showToast = useCallback((message, tone = 'default') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    const duration = tone === 'default' ? 2800 : 4200;
    toastTimerRef.current = setTimeout(() => {
      setToast({ message: '', tone: 'default' });
    }, duration);
  }, []);

  const handleApiError = useCallback(
    (err, fallbackMessage) => {
      if (err?.isAuthExpired || err?.isAborted) return;
      showToast(err?.message || fallbackMessage, 'error');
    },
    [showToast]
  );

  const clearUserState = useCallback(() => {
    setUser(null);
    setServerCategories([]);
    setTransactions([]);
    setReminders([]);
    setGoals([]);
    setLastUsedCategories({ expense: '', income: '' });
    setMonthlyBudget({ amount: 0, currency: 'PHP' });
    setThisMonthBudget(null);
    setNotifications({
      weeklyDigest: true,
      billReminders: true,
      budgetAlerts: true,
    });
  }, []);

  const navigateTo = useCallback((screenId) => {
    setActiveScreen(screenId);
    const nextPath = SCREEN_TO_PATH[screenId] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  const openTransactionsFrom = useCallback(
    (sourceScreen) => {
      setTransactionsReturnTo(sourceScreen);
      navigateTo('transactions');
    },
    [navigateTo]
  );

  // Build customCategories shape expected by existing screens
  const customCategories = useMemo(() => {
    const expense = [];
    const income = [];
    for (const cat of serverCategories) {
      if (cat.isDefault) continue;
      const shaped = {
        id: cat.name,
        dbId: cat.id,
        label: cat.name,
        icon: cat.icon || 'other',
        colorHex: cat.color || '#830000',
        isCustom: true,
      };
      if (cat.type === 'income') income.push(shaped);
      else expense.push(shaped);
    }
    return { expense, income };
  }, [serverCategories]);

  // Helper to resolve a category name + type to its MongoDB Category _id
  const findCategoryDbId = useCallback(
    (type, name) => {
      const exact = serverCategories.find(
        (c) => c.type === type && c.name.toLowerCase() === String(name).toLowerCase()
      );
      if (exact) return exact.id;
      const other = serverCategories.find(
        (c) => c.type === type && c.name === 'Other'
      );
      return other?.id || serverCategories[0]?.id || null;
    },
    [serverCategories]
  );

  // Load live EUR exchange rates from GET /api/rates/latest
  useEffect(() => {
    let cancelled = false;

    async function loadRates() {
      try {
        const data = await api.rates.getLatest();
        if (!cancelled && data && data.rates) {
          setLiveEurRates(data.rates);
          setEurRates({ EUR: 1, ...data.rates });
          setRatesUpdatedAt(data.fetchedAt || null);
          setRatesStale(Boolean(data.stale));
        }
      } catch {
        if (!cancelled) setRatesStale(true);
      }
    }

    loadRates();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load all authenticated user data from the backend
  const loadUserWorkspace = useCallback(async (userObj) => {
    const monthKey = getCurrentMonthKey();
    const [catsRes, txRes, budgetRes, remRes, goalsRes] = await Promise.all([
      api.categories.list(),
      api.transactions.list(),
      api.budget.get(monthKey),
      api.reminders.list(),
      api.goals.list(),
    ]);

    setServerCategories(catsRes.categories || []);
    setTransactions((txRes.transactions || []).map(normalizeTransaction));
    setReminders((remRes.reminders || []).map(normalizeReminder));
    setGoals((goalsRes.goals || []).map(normalizeGoal));

    const preferred =
      budgetRes.defaultBudget?.currency || userObj?.preferredCurrency || 'PHP';
    setHomeCurrency(preferred);
    setDisplayCurrency(preferred);

    setMonthlyBudget(
      budgetRes.defaultBudget
        ? {
            amount: budgetRes.defaultBudget.amount,
            currency: budgetRes.defaultBudget.currency,
          }
        : { amount: 0, currency: preferred }
    );

    setThisMonthBudget(
      budgetRes.monthOverride
        ? {
            amount: budgetRes.monthOverride.amount,
            currency: budgetRes.monthOverride.currency,
          }
        : null
    );

    setNotifications({
      weeklyDigest: userObj?.notifications?.weeklyDigest ?? true,
      billReminders: userObj?.notifications?.billReminders ?? true,
      budgetAlerts: userObj?.notifications?.budgetAlerts ?? true,
    });
  }, []);

  // Register global 401 session-expired handler (runs once per expiration)
  useEffect(() => {
    setUnauthorizedHandler(() => {
      returnScreenRef.current = activeScreenRef.current || 'home';
      clearUserState();
      setLoginNotice('Please log in again.');
      showToast('Please log in again.', 'warn');
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearUserState, showToast]);

  // Restore session if token exists in localStorage
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!getToken()) {
        setAuthChecking(false);
        return;
      }

      try {
        const meRes = await api.auth.me();
        if (!cancelled && meRes.user) {
          setUser(meRes.user);
          await loadUserWorkspace(meRes.user);
        }
      } catch (err) {
        if (!err?.isAuthExpired) {
          clearToken();
          if (!cancelled) clearUserState();
        }
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [loadUserWorkspace, clearUserState]);

  useEffect(() => {
    const onPopState = () => {
      setActiveScreen(getScreenFromPathname());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeScreen, user]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const pinnedGoal = useMemo(
    () => goals.find((g) => g.pinned) ?? null,
    [goals]
  );

  const effectiveMonthlyBudget =
    thisMonthBudget && thisMonthBudget.amount > 0 ? thisMonthBudget : monthlyBudget;

  // Check if a newly added/updated expense crosses 80% or 100% for the first time this month
  const maybeShowBudgetCrossingToast = useCallback(
    (nextTransactions) => {
      if (!user?.id) return false;
      const budgetAmount = Number(effectiveMonthlyBudget?.amount) || 0;
      if (budgetAmount <= 0) return false;

      const budgetCurrency = effectiveMonthlyBudget.currency || 'PHP';
      const monthKey = getCurrentMonthKey();
      const [yNow, mNow] = monthKey.split('-').map(Number);

      const spentInBudgetCurrency = nextTransactions.reduce((sum, tx) => {
        if (tx.type !== 'expense' || !tx.date) return sum;
        const [y, m] = tx.date.split('-').map(Number);
        if (y === yNow && m === mNow) {
          return sum + convertAmount(tx.amount, tx.currency, budgetCurrency, eurRates);
        }
        return sum;
      }, 0);

      const pct = (spentInBudgetCurrency / budgetAmount) * 100;
      const key100 = `budgetly_warn_${user.id}_${monthKey}_100`;
      const key80 = `budgetly_warn_${user.id}_${monthKey}_80`;

      if (pct >= 100 && !readStorageFlag(key100)) {
        writeStorageFlag(key100);
        showToast("You're now over budget this month.", 'over');
        return true;
      }

      if (pct >= 80 && pct < 100 && !readStorageFlag(key80)) {
        writeStorageFlag(key80);
        showToast("Heads up: you've used 80% of your budget", 'warn');
        return true;
      }

      return false;
    },
    [user, effectiveMonthlyBudget, eurRates, showToast]
  );

  // Auth handlers
  const handleLogin = async ({ email, password }) => {
    const res = await api.auth.login({ email, password });
    setToken(res.token);
    setLoginNotice('');
    setUser(res.user);
    await loadUserWorkspace(res.user);
    const targetScreen = returnScreenRef.current || 'home';
    returnScreenRef.current = null;
    navigateTo(targetScreen);
  };

  const handleRegister = async ({ name, email, password }) => {
    const res = await api.auth.register({ name, email, password });
    setToken(res.token);
    setLoginNotice('');
    returnScreenRef.current = null;
    setUser(res.user);
    await loadUserWorkspace(res.user);
    navigateTo('home');
    showToast('Welcome to Budgetly!');
  };

  const handleLogout = useCallback(() => {
    abortPendingRequests();
    clearToken();
    returnScreenRef.current = null;
    setLoginNotice('');
    clearUserState();
    navigateTo('home');
  }, [clearUserState, navigateTo]);

  const handleDeleteAccount = async (password) => {
    await api.me.deleteAccount(password);
    clearUserWarningFlags(user?.id);
    handleLogout();
    showToast('Account deleted');
  };

  const handleUpdateName = async (nextName) => {
    try {
      const res = await api.me.updateProfile({ name: nextName });
      setUser((prev) => (prev ? { ...prev, name: res.user.name } : prev));
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update your name. Please try again.');
      return false;
    }
  };

  // Transactions
  const handleSaveEntry = async (entry) => {
    try {
      const categoryId = findCategoryDbId(entry.type, entry.category);
      if (!categoryId) {
        showToast('Please pick a valid category.', 'error');
        return false;
      }
      const res = await api.transactions.create({
        type: entry.type,
        amount: entry.amount,
        currency: entry.currency,
        categoryId,
        date: entry.date,
        note: entry.note || '',
      });
      const created = normalizeTransaction(res.transaction);
      const nextTransactions = [created, ...transactions];
      setTransactions(nextTransactions);

      if (entry.category && entry.category !== 'Other') {
        setLastUsedCategories((prev) => ({
          ...prev,
          [entry.type]: entry.category,
        }));
      }
      navigateTo('home');

      const showedWarning =
        created.type === 'expense' &&
        created.date.startsWith(getCurrentMonthKey()) &&
        maybeShowBudgetCrossingToast(nextTransactions);

      if (!showedWarning) {
        showToast('Saved');
      }
      return true;
    } catch (err) {
      handleApiError(err, 'Could not save entry. Please try again.');
      return false;
    }
  };

  const handleUpdateTransaction = async (txId, updates) => {
    try {
      const existing = transactions.find((t) => t.id === txId);
      if (!existing) return false;

      const payload = {
        amount: updates.amount,
        currency: updates.currency || existing.currency,
        date: updates.date,
        note: updates.note,
      };
      if (updates.category) {
        const catId = findCategoryDbId(existing.type, updates.category);
        if (catId) payload.categoryId = catId;
      }

      const res = await api.transactions.update(txId, payload);
      const updated = normalizeTransaction(res.transaction);
      const nextTransactions = transactions.map((tx) =>
        tx.id === txId ? updated : tx
      );
      setTransactions(nextTransactions);

      const showedWarning =
        updated.type === 'expense' &&
        updated.date.startsWith(getCurrentMonthKey()) &&
        maybeShowBudgetCrossingToast(nextTransactions);

      if (!showedWarning) {
        showToast('Saved');
      }
      return true;
    } catch (err) {
      handleApiError(err, 'Could not save changes. Please try again.');
      return false;
    }
  };

  const handleDeleteTransaction = async (txId) => {
    try {
      await api.transactions.remove(txId);
      setTransactions((prev) => prev.filter((tx) => tx.id !== txId));
      showToast('Deleted');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not delete entry. Please try again.');
      return false;
    }
  };

  // Custom Categories
  const handleAddCustomCategory = async (type, newCategory) => {
    try {
      const res = await api.categories.create({
        name: newCategory.label,
        type,
        icon: newCategory.icon,
        color: newCategory.colorHex,
      });
      setServerCategories((prev) => [...prev, res.category]);
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not add category. Please try again.');
      return false;
    }
  };

  const handleUpdateCustomCategory = async (type, oldName, updates) => {
    const target = serverCategories.find(
      (c) => c.type === type && c.name === oldName && !c.isDefault
    );
    if (!target) return false;

    try {
      const payload = {};
      if (updates.label) payload.name = updates.label;
      if (updates.icon) payload.icon = updates.icon;

      const res = await api.categories.update(target.id, payload);
      setServerCategories((prev) =>
        prev.map((cat) => (cat.id === target.id ? res.category : cat))
      );

      if (updates.label && updates.label !== oldName) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.type === type && tx.category === oldName
              ? { ...tx, category: res.category.name }
              : tx
          )
        );
        setLastUsedCategories((prev) =>
          prev[type] === oldName ? { ...prev, [type]: res.category.name } : prev
        );
      }
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update category. Please try again.');
      return false;
    }
  };

  const handleDeleteCustomCategory = async (type, catName) => {
    const target = serverCategories.find(
      (c) => c.type === type && c.name === catName && !c.isDefault
    );
    if (!target) return false;

    try {
      const res = await api.categories.remove(target.id);
      setServerCategories((prev) => prev.filter((cat) => cat.id !== target.id));
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.type === type && tx.category === catName
            ? { ...tx, category: 'Other', categoryId: res.fallbackCategoryId }
            : tx
        )
      );
      setLastUsedCategories((prev) =>
        prev[type] === catName ? { ...prev, [type]: '' } : prev
      );
      showToast('Deleted');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not delete category. Please try again.');
      return false;
    }
  };

  // Reminders
  const handleAddReminder = async (reminder) => {
    try {
      const res = await api.reminders.create({
        name: reminder.name,
        amount: reminder.amount,
        currency: reminder.currency,
        dueDate: reminder.dueDate,
        repeat: reminder.repeat,
        icon: reminder.icon || 'bills',
      });
      setReminders((prev) => [...prev, normalizeReminder(res.reminder)]);
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not add reminder. Please try again.');
      return false;
    }
  };

  const handleUpdateReminder = async (reminderId, updates) => {
    try {
      const res = await api.reminders.update(reminderId, {
        name: updates.name,
        amount: updates.amount,
        dueDate: updates.dueDate,
        repeat: updates.repeat,
      });
      const updated = normalizeReminder(res.reminder);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? updated : r))
      );
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update reminder. Please try again.');
      return false;
    }
  };

  const handleDeleteReminder = async (reminderId) => {
    try {
      await api.reminders.remove(reminderId);
      setReminders((prev) => prev.filter((r) => r.id !== reminderId));
      showToast('Deleted');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not delete reminder. Please try again.');
      return false;
    }
  };

  const handleMarkReminderPaid = async (reminderId) => {
    try {
      const res = await api.reminders.pay(reminderId);
      const paidRem = normalizeReminder(res.reminder);
      const nextRem = res.nextReminder ? normalizeReminder(res.nextReminder) : null;

      setReminders((prev) => {
        const updated = prev.map((r) => (r.id === reminderId ? paidRem : r));
        return nextRem ? [...updated, nextRem] : updated;
      });

      let showedWarning = false;
      if (res.transaction) {
        const createdTx = normalizeTransaction(res.transaction);
        const nextTransactions = [createdTx, ...transactions];
        setTransactions(nextTransactions);
        showedWarning =
          createdTx.type === 'expense' &&
          createdTx.date.startsWith(getCurrentMonthKey()) &&
          maybeShowBudgetCrossingToast(nextTransactions);
      }

      if (!showedWarning) {
        showToast(
          nextRem
            ? `${paidRem.name} marked paid · Next reminder scheduled`
            : `${paidRem.name} marked as paid`
        );
      }
      return true;
    } catch (err) {
      handleApiError(err, 'Could not mark reminder paid. Please try again.');
      return false;
    }
  };

  // Goals
  const handleAddGoal = async (newGoal) => {
    try {
      const res = await api.goals.create({
        name: newGoal.name,
        type: newGoal.type,
        icon: newGoal.icon,
        targetAmount: newGoal.targetAmount,
        currentAmount: newGoal.currentAmount,
        currency: newGoal.currency,
        monthlyAmount: newGoal.monthlyAmount,
        targetDate: newGoal.targetDate || null,
        pinned: Boolean(newGoal.pinned),
        interestRate: newGoal.interestRate !== '' ? Number(newGoal.interestRate) : null,
        termYears: newGoal.loanTermYears !== '' ? Number(newGoal.loanTermYears) : null,
        countTowardBudget: Boolean(newGoal.countTowardBudget),
      });

      const created = normalizeGoal(res.goal);
      setGoals((prev) => {
        const cleared = created.pinned
          ? prev.map((g) => ({ ...g, pinned: false }))
          : prev;
        return [created, ...cleared];
      });
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not create goal. Please try again.');
      return false;
    }
  };

  const handleUpdateGoal = async (goalId, updates) => {
    try {
      const res = await api.goals.update(goalId, {
        name: updates.name,
        type: updates.type,
        icon: updates.icon,
        targetAmount: updates.targetAmount,
        currentAmount: updates.currentAmount,
        currency: updates.currency,
        monthlyAmount: updates.monthlyAmount,
        targetDate: updates.targetDate || null,
        interestRate: updates.interestRate !== '' ? Number(updates.interestRate) : null,
        termYears: updates.loanTermYears !== '' ? Number(updates.loanTermYears) : null,
        countTowardBudget: Boolean(updates.countTowardBudget),
      });
      const updated = normalizeGoal(res.goal);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update goal. Please try again.');
      return false;
    }
  };

  const handleDeleteGoal = async (goalId) => {
    try {
      await api.goals.remove(goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      showToast('Deleted');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not delete goal. Please try again.');
      return false;
    }
  };

  const handleLogGoalContribution = async (goalId, amount, date) => {
    try {
      const res = await api.goals.addContribution(goalId, { amount, date });
      const updatedGoal = normalizeGoal(res.goal);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updatedGoal : g)));

      let showedWarning = false;
      if (res.transaction) {
        const createdTx = normalizeTransaction(res.transaction);
        const nextTransactions = [createdTx, ...transactions];
        setTransactions(nextTransactions);
        showedWarning =
          createdTx.type === 'expense' &&
          createdTx.date.startsWith(getCurrentMonthKey()) &&
          maybeShowBudgetCrossingToast(nextTransactions);
      }

      if (!showedWarning) {
        showToast('Saved');
      }
      return true;
    } catch (err) {
      handleApiError(err, 'Could not save contribution. Please try again.');
      return false;
    }
  };

  const handleUpdateGoalContribution = async (goalId, index, updates) => {
    try {
      const res = await api.goals.updateContribution(goalId, index, updates);
      const updatedGoal = normalizeGoal(res.goal);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updatedGoal : g)));
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update contribution. Please try again.');
      return false;
    }
  };

  const handleDeleteGoalContribution = async (goalId, index) => {
    try {
      const res = await api.goals.deleteContribution(goalId, index);
      const updatedGoal = normalizeGoal(res.goal);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updatedGoal : g)));
      showToast('Deleted');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not remove contribution. Please try again.');
      return false;
    }
  };

  const handleUpdateGoalBalance = async (goalId, remainingBalance) => {
    const existing = goals.find((g) => g.id === goalId);
    if (!existing) return false;

    const nextTarget = Math.max(existing.targetAmount, remainingBalance);
    const nextPaid = Math.max(0, nextTarget - remainingBalance);

    try {
      const res = await api.goals.update(goalId, {
        targetAmount: nextTarget,
        currentAmount: nextPaid,
      });
      const updated = normalizeGoal(res.goal);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      showToast('Saved');
      return true;
    } catch (err) {
      handleApiError(err, 'Could not update balance. Please try again.');
      return false;
    }
  };

  const handleTogglePinGoal = async (goalId) => {
    const existing = goals.find((g) => g.id === goalId);
    if (!existing) return;
    const nextPinned = !existing.pinned;

    try {
      const res = await api.goals.update(goalId, { pinned: nextPinned });
      const updated = normalizeGoal(res.goal);
      setGoals((prev) =>
        prev.map((g) => {
          if (g.id === goalId) return updated;
          return nextPinned ? { ...g, pinned: false } : g;
        })
      );
      showToast('Saved');
    } catch (err) {
      handleApiError(err, 'Could not update pinned goal. Please try again.');
    }
  };

  // Budget & Currency
  const handleSaveBudget = async ({ amount, currency, thisMonthOverrideAmount }) => {
    const monthKey = getCurrentMonthKey();
    const currencyChanged = currency !== monthlyBudget.currency;

    try {
      const defaultRes = await api.budget.save({
        month: null,
        amount,
        currency,
      });

      setMonthlyBudget({
        amount: defaultRes.budget.amount,
        currency: defaultRes.budget.currency,
      });
      setHomeCurrency(currency);
      if (currencyChanged) {
        setDisplayCurrency(currency);
      }

      if (thisMonthOverrideAmount && thisMonthOverrideAmount > 0) {
        const overrideRes = await api.budget.save({
          month: monthKey,
          amount: thisMonthOverrideAmount,
          currency,
        });
        setThisMonthBudget({
          amount: overrideRes.budget.amount,
          currency: overrideRes.budget.currency,
        });
      } else if (thisMonthBudget) {
        await api.budget.deleteOverride(monthKey).catch(() => {});
        setThisMonthBudget(null);
      }

      showToast('Saved');
    } catch (err) {
      handleApiError(err, 'Could not save budget. Please try again.');
    }
  };

  // Notifications (PATCH /api/me/notifications)
  const handleToggleNotification = async (key) => {
    const nextValue = !notifications[key];
    setNotifications((prev) => ({ ...prev, [key]: nextValue }));

    try {
      const res = await api.me.updateNotifications({ [key]: nextValue });
      setNotifications(res.notifications);
      showToast('Saved');
    } catch (err) {
      setNotifications((prev) => ({ ...prev, [key]: !nextValue }));
      handleApiError(err, 'Could not update notifications. Please try again.');
    }
  };

  // Real Excel export (GET /api/export)
  const handleDownloadExcel = async () => {
    try {
      await api.downloadExcelExport();
      showToast('Download started');
    } catch (err) {
      handleApiError(err, 'Could not export Excel file. Please try again.');
    }
  };

  if (authChecking) {
    return (
      <div className="login-page">
        <div className="card" style={{ padding: '28px 36px', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontWeight: 600 }}>
            Loading Budgetly...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          onRegister={handleRegister}
          notice={loginNotice}
        />
        <Toast message={toast.message} tone={toast.tone} />
      </>
    );
  }

  return (
    <div className="app-shell">
      <Navigation activeScreen={activeScreen} onNavigate={navigateTo} />

      <main className="app-main">
        {activeScreen === 'home' && (
          <HomeScreen
            transactions={transactions}
            customCategories={customCategories}
            monthlyBudget={effectiveMonthlyBudget}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
            reminders={reminders}
            pinnedGoal={pinnedGoal}
            onChangeDisplayCurrency={setDisplayCurrency}
            onAddExpense={() => navigateTo('add')}
            onUpdateTransaction={handleUpdateTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onMarkReminderPaid={handleMarkReminderPaid}
            onAddReminder={handleAddReminder}
            onUpdateReminder={handleUpdateReminder}
            onDeleteReminder={handleDeleteReminder}
            onOpenReminders={() => navigateTo('reminders')}
            onOpenGoals={() => navigateTo('goals')}
            onOpenBudget={() => navigateTo('budget')}
            onOpenTransactions={() => openTransactionsFrom('home')}
          />
        )}

        {activeScreen === 'budget' && (
          <BudgetScreen
            monthlyBudget={monthlyBudget}
            thisMonthBudget={thisMonthBudget}
            transactions={transactions}
            eurRates={eurRates}
            ratesUpdatedAt={ratesUpdatedAt}
            ratesStale={ratesStale}
            onSaveBudget={handleSaveBudget}
            onOpenHome={() => navigateTo('home')}
          />
        )}

        {activeScreen === 'income' && (
          <IncomeScreen
            transactions={transactions}
            customCategories={customCategories}
            homeCurrency={homeCurrency}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
          />
        )}

        {activeScreen === 'goals' && (
          <GoalsScreen
            goals={goals}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
            onAddGoal={handleAddGoal}
            onUpdateGoal={handleUpdateGoal}
            onDeleteGoal={handleDeleteGoal}
            onLogGoalContribution={handleLogGoalContribution}
            onUpdateGoalContribution={handleUpdateGoalContribution}
            onDeleteGoalContribution={handleDeleteGoalContribution}
            onUpdateGoalBalance={handleUpdateGoalBalance}
            onTogglePinGoal={handleTogglePinGoal}
          />
        )}

        {activeScreen === 'add' && (
          <AddExpenseScreen
            defaultCurrency={displayCurrency}
            customCategories={customCategories}
            lastUsedCategories={lastUsedCategories}
            onAddCustomCategory={handleAddCustomCategory}
            onSave={handleSaveEntry}
          />
        )}

        {activeScreen === 'reports' && (
          <ReportsScreen
            transactions={transactions}
            customCategories={customCategories}
            monthlyBudget={monthlyBudget}
            thisMonthBudget={thisMonthBudget}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
            onOpenTransactions={() => openTransactionsFrom('reports')}
          />
        )}

        {activeScreen === 'reminders' && (
          <RemindersScreen
            reminders={reminders}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
            onMarkReminderPaid={handleMarkReminderPaid}
            onAddReminder={handleAddReminder}
            onUpdateReminder={handleUpdateReminder}
            onDeleteReminder={handleDeleteReminder}
            onBackHome={() => navigateTo('home')}
          />
        )}

        {activeScreen === 'transactions' && (
          <TransactionsScreen
            transactions={transactions}
            customCategories={customCategories}
            displayCurrency={displayCurrency}
            eurRates={eurRates}
            onUpdateTransaction={handleUpdateTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onBack={() => navigateTo(transactionsReturnTo)}
          />
        )}

        {activeScreen === 'settings' && (
          <SettingsScreen
            userName={user.name}
            onUpdateName={handleUpdateName}
            customCategories={customCategories}
            notifications={notifications}
            onToggleNotification={handleToggleNotification}
            onUpdateCustomCategory={handleUpdateCustomCategory}
            onDeleteCustomCategory={handleDeleteCustomCategory}
            onDownloadExcel={handleDownloadExcel}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
          />
        )}
      </main>

      <Toast message={toast.message} tone={toast.tone} />
    </div>
  );
}
