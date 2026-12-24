import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // Discover the route's icons before the first browser request on a cold start.
  optimizeDeps: { include: ["lucide-react"] },
  plugins: [reactRouter()],
  // Match the exact development origin used by cookies and Google OAuth.
  server: { port: 5173, strictPort: true },
});
