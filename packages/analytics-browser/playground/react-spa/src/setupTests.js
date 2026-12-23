import '@testing-library/jest-dom';
import { TextEncoder } from 'util';

// React Router 7 needs TextEncoder when it loads in jsdom.
Object.assign(globalThis, { TextEncoder });
