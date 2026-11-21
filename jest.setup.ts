// expo-crypto is native; Node's implementation stands in for it in tests.
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual<typeof import('crypto')>('crypto').randomUUID() }));

// expo-notifications is native; tests check what the app schedules and cancels through these mocks.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  scheduleNotificationAsync: jest.fn(async () => 'notification-id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
}));

// expo-file-system's File is a native class; this in-memory stand-in lets tests read what the app wrote.
jest.mock('expo-file-system', () => {
  const contents = new Map<string, string>();
  const uriOf = (parts: (string | { uri: string })[]) =>
    parts.map((part) => (typeof part === 'string' ? part : part.uri).replace(/\/+$/, '')).join('/');
  class File {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = uriOf(parts);
    }
    get exists() {
      return contents.has(this.uri);
    }
    create() {
      contents.set(this.uri, '');
    }
    async write(text: string) {
      contents.set(this.uri, text);
    }
    writeSync(text: string) {
      contents.set(this.uri, text);
    }
    async text() {
      return this.textSync();
    }
    textSync() {
      const text = contents.get(this.uri);
      if (text === undefined) throw new Error(`No such file: ${this.uri}`);
      return text;
    }
    delete() {
      contents.delete(this.uri);
    }
  }
  return {
    File,
    Paths: { cache: { uri: 'file:///cache/' }, document: { uri: 'file:///document/' } },
  };
});

// expo-document-picker opens the system file picker; tests choose what the lifter picks with mockResolvedValueOnce.
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

// expo-sharing opens the system share sheet; tests check what the app asked it to share.
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

// expo-constants reads the app config embedded in a native build; tests read it from app.json.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual<{ default: object }>('expo-constants');
  return { __esModule: true, ...actual, default: { ...actual.default, expoConfig: jest.requireActual('./app.json').expo } };
});
