/** Per-app identity. Every storage key and the database name derive from this. */
export const APP_CONFIG = {
  name: 'Budgetly',
  storagePrefix: 'budget-planner',
  databaseName: 'budget-planner.db',
  accent: {
    light: '#6D28D9',
    lightSoft: '#EDE9FE',
    dark: '#C4B5FD',
    darkSoft: '#2A1E47',
  },
} as const;
