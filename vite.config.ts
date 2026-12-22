import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// During `npm run dev`, /llm goes to `python -m family.app --serve --port 8765`.
// The packaged window serves page and /llm from one origin, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/llm": "http://127.0.0.1:8765" } },
  // Helpers work in git worktrees under .claude/; the copies of the tests there are not this checkout's tests.
  test: { exclude: [...configDefaults.exclude, ".claude/**"] },
});
