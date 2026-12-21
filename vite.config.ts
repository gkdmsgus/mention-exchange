import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages 하위 주소에서도 열리게 상대 경로로 묶는다.
export default defineConfig({ base: "./", plugins: [react()], server: { port: 5210 } });
