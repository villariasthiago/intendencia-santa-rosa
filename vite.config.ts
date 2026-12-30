import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Pages publica el sitio bajo el nombre del repositorio.
  base: "/intendencia-santa-rosa/",
  build: {
    rolldownOptions: {
      // La maqueta 3D es una página de prueba, separada del juego.
      input: { juego: "index.html", maqueta: "maqueta.html" },
    },
  },
});
