import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // The all-in-one Vercel container serves the docs under /docs. The standalone
  // docs deployment leaves this unset and serves from the root.
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [react(), tailwindcss()],
  server: { port: 5174 },
});
