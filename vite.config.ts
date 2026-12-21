import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages는 저장소 이름 아래에서 열린다.
export default defineConfig(({ command, isPreview }) => ({ base: command === "build" || isPreview ? "/mention-exchange/" : "/", plugins: [react()], server: { port: 5210 } }));
