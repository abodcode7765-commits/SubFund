import { vi, beforeAll, afterAll } from 'vitest';

// Mock Firebase
vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(),
  getApps: vi.fn(() => []),
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({
    currentUser: null,
    onAuthStateChanged: vi.fn((cb) => cb(null)),
    signInWithEmailAndPassword: vi.fn(),
    createUserWithEmailAndPassword: vi.fn(),
    signOut: vi.fn(),
    setPersistence: vi.fn(),
  })),
  connectAuthEmulator: vi.fn(),
  setPersistence: vi.fn(),
  browserLocalPersistence: 'local',
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  connectFirestoreEmulator: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  startAfter: vi.fn(),
  writeBatch: vi.fn(() => ({
    set: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    commit: vi.fn(),
  })),
  runTransaction: vi.fn(),
  Timestamp: {
    now: () => ({ toDate: () => new Date() }),
    fromDate: (d: Date) => ({ toDate: () => d }),
  },
  FieldValue: {
    serverTimestamp: () => new Date(),
    increment: (n: number) => n,
    arrayUnion: (...args: any[]) => args,
    arrayRemove: (...args: any[]) => args,
  },
}));

vi.mock('firebase/storage', () => ({
  getStorage: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
}));

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(),
  connectFunctionsEmulator: vi.fn(),
  httpsCallable: vi.fn(),
}));

// Mock Chart.js
vi.mock('chart.js', () => ({
  Chart: vi.fn(),
  registerables: [],
  CategoryScale: {},
  LinearScale: {},
  BarElement: {},
  ArcElement: {},
  PointElement: {},
  LineElement: {},
  Title: {},
  Tooltip: {},
  Legend: {},
  Filler: {},
  Chart: class MockChart {
    constructor() {}
    update() {}
    destroy() {}
    data = { datasets: [], labels: [] };
    options = {};
  },
}));

// Mock crypto for password hashing
vi.mock('crypto', () => ({
  createHash: () => ({
    update: () => ({ digest: () => 'mocked-hash' }),
  }),
  randomBytes: () => Buffer.from('mock-random'),
  pbkdf2Sync: () => Buffer.from('mock-derived-key'),
  createCipheriv: () => ({
    update: () => Buffer.from('encrypted'),
    final: () => Buffer.from('final'),
  }),
  createDecipheriv: () => ({
    update: () => Buffer.from('decrypted'),
    final: () => Buffer.from('final'),
  }),
}));

// Mock FileReader
global.FileReader = class FileReader {
  readAsText() { setTimeout(() => this.onload?.({ target: { result: 'mock-csv-content' } }), 0); }
  readAsArrayBuffer() { setTimeout(() => this.onload?.({ target: { result: new ArrayBuffer(8) } }), 0); }
  onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onerror: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  result: string | ArrayBuffer | null = null;
} as any;

// Mock URL.createObjectURL
global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
global.URL.revokeObjectURL = vi.fn();

// Mock crypto.subtle for encryption
Object.defineProperty(global, 'crypto', {
  value: {
    subtle: {
      importKey: vi.fn().mockResolvedValue({}),
      deriveKey: vi.fn().mockResolvedValue({}),
      encrypt: vi.fn().mockResolvedValue(new ArrayBuffer(32)),
      decrypt: vi.fn().mockResolvedValue(new ArrayBuffer(32)),
      digest: vi.fn().mockResolvedValue(new ArrayBuffer(32)),
    },
    getRandomValues: (arr: Uint8Array) => arr.fill(1),
  },
  writable: true,
});

// Mock TextEncoder/TextDecoder
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Console spy
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (args[0]?.includes?.('Future Flag')) return;
    if (args[0]?.includes?.('generate_204')) return;
    originalError.apply(console, args);
  };
});

afterAll(() => {
  console.error = originalError;
});