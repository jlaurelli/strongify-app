import { Alert } from 'react-native';

import { useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import type { Database } from '@/db/database';
import { RuleViolation, type RuleViolationCode } from '@/db/errors';

/** What to do instead of the usual message when a write is refused for a particular reason. */
export type RefusalHandlers = Partial<Record<RuleViolationCode, () => void>>;

/**
 * Runs a write for a tap. A refused write (a RuleViolation) runs the handler given for its
 * code, or else shows its plain-language message, and returns undefined; any other error is
 * a bug and is rethrown.
 */
export function useAction(): <T>(write: (db: Database) => T, onRefused?: RefusalHandlers) => T | undefined {
  const write = useWrite();
  return (action, onRefused) => {
    try {
      return write(action);
    } catch (error) {
      if (!(error instanceof RuleViolation)) throw error;
      const handle = onRefused?.[error.code];
      if (handle) handle();
      else Alert.alert("Can't do that", RULE_VIOLATION_MESSAGES[error.code]);
      return undefined;
    }
  };
}
