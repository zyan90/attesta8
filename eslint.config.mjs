// ESLint flat config: Next.js core web vitals + TypeScript rules (Next 16 has no `next lint`; this is its replacement).
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: ['.next/**', 'node_modules/**', 'design/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts'] },
];

export default config;
