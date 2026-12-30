import { defineConfig } from "vite";
import { resolve } from "node:path";
import { createApi } from "./server/api.mjs";
import { initial } from "./src/model.ts";
const privateDir = resolve(process.env.JMP_DATA_DIR || "data").replaceAll(
  "\\",
  "/",
);
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/data/**",
        "**/.jmp-local/**",
        "**/*.sqlite*",
        "**/initial-admin.txt",
        privateDir + "/**",
      ],
    },
  },
  plugins: [
    {
      name: "registry-api",
      configureServer(server) {
        server.middlewares.use(createApi(initial));
      },
      configurePreviewServer(server) {
        server.middlewares.use(createApi(initial));
      },
    },
  ],
});
