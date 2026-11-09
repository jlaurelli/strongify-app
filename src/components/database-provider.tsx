import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Database } from '@/db/database';

type DatabaseContextValue = { db: Database; version: number; changed: () => void };

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

/**
 * Supplies the Database to screens: expo-sqlite in the app, in-memory better-sqlite3 in tests.
 * A single version counter, bumped after every write made through `useWrite`, tells every
 * reader to read again. That is enough for one lifter's local data.
 */
export function DatabaseProvider({ db, children }: { db: Database; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const value = { db, version, changed: () => setVersion((v) => v + 1) };
  return <DatabaseContext value={value}>{children}</DatabaseContext>;
}

function useDatabaseContext(): DatabaseContextValue {
  const context = useContext(DatabaseContext);
  if (!context) throw new Error('useRead and useWrite need a DatabaseProvider');
  return context;
}

/** Reads through a data-access function; re-reads after any write made through `useWrite`. */
export function useRead<T>(read: (db: Database) => T): T {
  // The database changes outside React's view, so the compiler must not cache the read on `db`.
  // useContext subscribes to the provider, whose value changes on every write, so the read re-runs.
  'use no memo';
  return read(useDatabaseContext().db);
}

/** Returns a function that reads at the moment it is called, for reads a tap needs (such as an export). */
export function useReadOnTap(): <T>(read: (db: Database) => T) => T {
  const { db } = useDatabaseContext();
  return (read) => read(db);
}

/** Returns a function that runs a write and then refreshes every reader. RuleViolations propagate. */
export function useWrite(): <T>(write: (db: Database) => T) => T {
  const { db, changed } = useDatabaseContext();
  return (write) => {
    const result = write(db);
    changed();
    return result;
  };
}
