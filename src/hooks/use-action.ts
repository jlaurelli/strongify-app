import { Alert } from 'react-native';

import { useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import type { Database } from '@/db/database';
import { RuleViolation } from '@/db/errors';

/**
 * Runs a write for a tap. A refused write (a RuleViolation) shows its plain-language message
 * and returns undefined; any other error is a bug and is rethrown.
 */
export function useAction(): <T>(write: (db: Database) => T) => T | undefined {
  const write = useWrite();
  return (action) => {
    try {
      return write(action);
    } catch (error) {
      if (!(error instanceof RuleViolation)) throw error;
      Alert.alert("Can't do that", RULE_VIOLATION_MESSAGES[error.code]);
      return undefined;
    }
  };
}
