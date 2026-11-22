import { PermissionStatus, type PermissionResponse } from 'expo';

/** What an expo-notifications permission check or request resolves to once the lifter has allowed it. */
export const GRANTED: PermissionResponse = {
  granted: true,
  status: PermissionStatus.GRANTED,
  canAskAgain: true,
  expires: 'never',
};

/** What it resolves to once the lifter has refused it. */
export const DENIED: PermissionResponse = {
  granted: false,
  status: PermissionStatus.DENIED,
  canAskAgain: true,
  expires: 'never',
};

/** What it resolves to before the lifter has been asked. */
export const UNDETERMINED: PermissionResponse = {
  granted: false,
  status: PermissionStatus.UNDETERMINED,
  canAskAgain: true,
  expires: 'never',
};
