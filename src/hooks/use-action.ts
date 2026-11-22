import { Alert } from 'react-native';

import { useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import type { Database } from '@/db/database';
import { RuleViolation, type RuleViolationCode } from '@/db/errors';

export type RefusalHandlers = Partial<Record<RuleViolationCode, () => void>>;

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
