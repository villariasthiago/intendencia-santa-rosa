import { defineConfig } from "vitest/config";

export default defineConfig({
  // GitHub Pages publica el sitio bajo el nombre del repositorio.
  base: "/intendencia-santa-rosa/",
  // La simulación de muchas partidas tarda más en la máquina que publica.
  test: { testTimeout: 60_000 },
});
