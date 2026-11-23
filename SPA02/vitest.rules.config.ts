import { defineConfig } from 'vitest/config';

// 規則測試在 Node 執行；把 firebase 全部內聯，避免 ESM/CJS 各載入一份 @firebase/app。
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    server: { deps: { inline: [/firebase/] } },
  },
});
