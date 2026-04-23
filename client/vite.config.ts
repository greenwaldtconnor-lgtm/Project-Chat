import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publicHost = env.VITE_PUBLIC_HOST?.trim();
  const basePath = env.VITE_BASE_PATH?.trim() || "/";

  return {
    base: basePath,
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      allowedHosts: publicHost ? [publicHost] : true,
      hmr: publicHost
        ? {
            host: publicHost,
            protocol: "wss",
            clientPort: 443
          }
        : undefined,
      proxy: {
        "/api": {
          target: "http://localhost:4000",
          changeOrigin: true
        },
        "/socket.io": {
          target: "http://localhost:4000",
          changeOrigin: true,
          ws: true
        }
      }
    }
  };
});
