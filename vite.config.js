// eslint-disable-next-line import/no-extraneous-dependencies
import { defineConfig } from 'vite';

export default defineConfig({
  test: {
    passWithNoTests: true,
    globals: true, // Use globals like describe, it, expect
    environment: 'jsdom', // Provides DOM APIs; you can also use 'jsdom'
    setupFiles: ['./jest/setup.js'],
    // Vendored agent skills ship their own tests (some run git), not part of this project.
    // .claude/ holds other Claude Code sessions' worktrees; root-anchored so a run
    // from inside a worktree still collects that worktree's own specs.
    exclude: ['**/node_modules/**', '**/dist/**', '.agents/**', '.claude/**'],
  },
});
