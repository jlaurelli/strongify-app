import { PermissionStatus, type PermissionResponse } from 'expo';

export const GRANTED: PermissionResponse = {
  granted: true,
  status: PermissionStatus.GRANTED,
  canAskAgain: true,
  expires: 'never',
};

export const DENIED: PermissionResponse = {
  granted: false,
  status: PermissionStatus.DENIED,
  canAskAgain: true,
  expires: 'never',
};

export const UNDETERMINED: PermissionResponse = {
  granted: false,
  status: PermissionStatus.UNDETERMINED,
  canAskAgain: true,
  expires: 'never',
};
