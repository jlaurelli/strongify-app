jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual<typeof import('crypto')>('crypto').randomUUID() }));

jest.mock('expo-notifications', () => {
  const { GRANTED } = jest.requireActual<typeof import('./src/testing/permission-responses')>('./src/testing/permission-responses');
  return {
    AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => GRANTED),
    requestPermissionsAsync: jest.fn(async () => GRANTED),
    getExactAlarmPermissionsAsync: jest.fn(async () => GRANTED),
    requestExactAlarmPermissionsAsync: jest.fn(async () => GRANTED),
    scheduleNotificationAsync: jest.fn(async () => 'notification-id'),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    getAllScheduledNotificationsAsync: jest.fn(async () => []),
  };
});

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

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-constants', () => {
  const actual = jest.requireActual<{ default: object }>('expo-constants');
  return { __esModule: true, ...actual, default: { ...actual.default, expoConfig: jest.requireActual('./app.json').expo } };
});
