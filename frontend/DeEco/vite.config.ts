import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0", // Дозволити зовнішні підключення
    allowedHosts: [
      ".ngrok-free.app", // Всі ngrok піддомени
      ".ngrok.io", // Старий формат ngrok
      "roometric.tail95bc88.ts.net",
    ],
  },
});
