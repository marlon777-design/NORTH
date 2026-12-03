# NORTH — E-Commerce 3D & App Móvil

Repositorio organizado en dos proyectos independientes:

- **[`web_react/`](web_react/README.md)** — Aplicación web original en **React + TypeScript + Vite + Three.js (`@react-three/fiber`)**, con galería 3D inmersiva (`#inicio`), catálogo editorial con scroll animado (`#catalogo`) y minijuego de sigilo en primera persona (`#juego`).
- **[`app_flutter/`](app_flutter/)** — Aplicación nativa móvil en **Flutter + Kotlin (Android)** con navegación táctil, catálogo con scroll animado, visor 3D 360°, carrito persistente, vibración háptica vía `MethodChannel` y servidor HTTP local para el juego 3D.

## Comandos rápidos

### Web (`web_react/`)
```bash
cd web_react
npm install
npm run dev      # Desarrollo
npm run build    # Compilar en web_react/dist/
```

### Android / Flutter (`app_flutter/`)
```bash
cd app_flutter
flutter analyze
flutter test
flutter build apk --debug
```
