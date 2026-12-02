# NORTH — Estudio 3D, Catálogo Editorial y Minijuego de Sigilo

Experiencia web interactiva en **React + TypeScript + Three.js (`@react-three/fiber`)** para la marca de indumentaria **NORTH**.

## Vistas principales

1. **Inicio (`#inicio`) — Galería 3D en Eje Z**:
   - Arranque inmersivo con el logotipo tridimensional `NORTH` girando frente a niebla volumétrica oscura.
   - Recorrido continuo controlado por scroll (hacia arriba avanza hacia el fondo, hacia abajo retrocede hacia la entrada) cruzando puertas dobles animadas.
   - Exhibición lateral de prendas iluminadas con barras LED y trío final interactivo, culminando en dos portales: **JUGAR** y **CATÁLOGO**.
2. **Catálogo (`#catalogo`) — Catálogo Editorial 2D Animado**:
   - Archivo de **30 prendas** con precios en pesos colombianos (`COP`), gramaje (`GSM`), detalles de confección, filtros por categoría y paginación numerada persistente en sesión.
   - Visor 3D **360°** por prenda con selector de tallas y adición directa al carrito.
3. **Juego (`#juego`) — Atraco Nocturno en NORTH (Primera Persona)**:
   - Comienzo en la **calle exterior** frente a la fachada iluminada y puertas automáticas deslizantes.
   - **Manos articuladas de 5 dedos** en primera persona con puño de camisa y reloj inteligente sincronizado.
   - **IA policial reactiva de 4 estados** (`patrulla`, `alerta`, `persecucion`, `noqueado`) que investiga ruidos (correr sin agacharse) y últimas posiciones vistas, con detección bloqueada por columnas, mostradores bajos y monolitos de mármol.
   - **Ataque sigiloso por la espalda (`[F]`)**: acércate sin hacer ruido detrás de un oficial para noquearlo durante 18 segundos.

## Controles del Modo Juego

| Acción | Teclado / Ratón | Táctil / HUD |
|---|---|---|
| Desplazamiento | `W A S D`, Flechas `↑ ↓`, Rueda del ratón | Joystick izquierdo |
| Rotar vista 360° | Arrastrar ratón o Pointer Lock / `Q`, `←`, `→` | Arrastrar pantalla |
| Mirar hacia atrás (180°) | `V` o `B` | Botón `↶ 180°` |
| Agacharse / Sigilo | `C` o `Ctrl` | Botón `Agacharse [C]` |
| Correr rápido | Mantener `Shift` | Botón `Correr` |
| Golpear policía por la espalda | `F` | Botón `Golpear [F]` |
| Robar prenda / Sabotear terminal | Mantener `E` | Botón `Robar [E]` |

## Comandos principales

```bash
npm install      # Instalar dependencias
npm run dev      # Servidor de desarrollo Vite
npm run build    # Validación TypeScript (tsc -b) + compilación de producción (dist/)
npm run preview  # Vista previa local sobre el paquete compilado
```

Consulta la arquitectura detallada en [docs/ARQUITECTURA.md](./docs/ARQUITECTURA.md).
