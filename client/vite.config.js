import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks to Vite (port 5173). Vite forwards every /api request to
// the Express server. Because the browser only sees one origin, the session
// cookie works without any CORS setup.
// Change the port below if your server does not run on 5000.
const API_TARGET = "http://localhost:3000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: API_TARGET },
    },
  },
});
