# Arquitectura del Proyecto NORTH

Toda la base de código está organizada modularmente en español bajo `src/` y separa la interfaz React del ciclo de animación 3D de Three.js (`useFrame`) para evitar re-renders innecesarios y mantener 60 FPS estables.

## Estructura de carpetas

```text
├── public/
│   ├── models/                # 30 modelos .glb de prendas + north-logo.glb optimizados con Meshopt
│   └── thumbs/                # 30 miniaturas .jpg para tarjetas del catálogo y carrito
├── src/
│   ├── App.tsx                # Orquestador de vistas (#inicio, #catalogo, #juego), carrito y modales
│   ├── main.tsx               # Punto de entrada React
│   ├── index.css              # Tema Tailwind v4, estilos glass y animaciones editoriales
│   ├── datos/
│   │   └── catalogoNorth.ts   # Catálogo de 30 prendas, tallas, categorías y formateador COP
│   └── componentes/
│       ├── interfaz/          # BarraNavegacion, PanelCarrito y TransicionNubeCatalogo
│       ├── catalogo/          # VistaCatalogoEditorial y ModalVisorPrenda (360°)
│       ├── mundo/             # EscenaGaleriaPrincipal (#inicio en eje Z)
│       └── juego/             # VistaJuego (HUD/radar), EscenaAtraco (3D FPS) y audioAtraco
└── docs/
    └── ARQUITECTURA.md        # Documentación técnica del proyecto
```

## Decisiones técnicas clave

### 1. Rendimiento 3D sin re-renders por cuadro
- Tanto `EscenaGaleriaPrincipal.tsx` como `EscenaAtraco.tsx` leen entradas y progreso desde objetos `useRef` mutables dentro de `useFrame`.
- En `VistaJuego.tsx`, el **mini-radar SVG** y la barra circular de progreso actualizan sus atributos DOM (`setAttribute` / `strokeDashoffset`) mediante `requestAnimationFrame` leyendo `radarRef.current`, dejando intacto el estado de React salvo cuando cambian eventos discretos (segundos, porcentaje de sospecha, prenda sustraída o estado de sabotaje).

### 2. Inteligencia Artificial Policial (`EscenaAtraco.tsx`)
Cada uno de los 3 oficiales mantiene una máquina de estados independiente:
1. **`patrulla`**: Sigue su circuito de puntos realizando breves pausas en esquinas para barrer con la linterna.
2. **`alerta`**: Si capta un destello del jugador, escucha pasos rápidos (`correr` a menos de `5.8m` sin agacharse) o detecta un compañero noqueado cercano (`< 7.5m`), abandona la ruta y camina a investigar el punto de origen.
3. **`persecucion`**: Al superar el umbral de sospecha visual (`40%`), avanza a mayor velocidad siguiendo la última posición visible mientras parpadea su baliza roja/azul. Si el jugador rompe la línea visual tras una columna o agachándose (`[C]`) tras un mostrador, el policía pasa a `alerta` en la última posición conocida sin hacer trampa atravesando obstáculos.
4. **`noqueado`**: Si el jugador se acerca por la espalda (arco trasero de `~155°` a `< 2.4m`) y ejecuta **`[F]`** (`Golpear`), el oficial cae incapacitado durante `18s` con la linterna apagada antes de reincorporarse alerta.

### 3. Coberturas reales, patrones asimétricos y cierre de salida
- El cálculo `hayCoberturaEntre(...)` evalúa intersecciones de segmento contra pilares cilíndricos, fachada exterior, vitrinas cilíndricas y mostradores/monolitos de mármol (`CUBIERTAS_SIGILO`).
- Los mostradores bajos (`alto: 1.28m`) únicamente cubren si `agachado === true`; los monolitos (`alto: 1.95m`) y pilares cubren incluso de pie.
- **Patrones asimétricos y dificultad creciente**: Las 4 barreras láser emplean ondas multiarmónicas, las 3 cámaras trazan curvas Lissajous desfasadas por ronda y los 3 policías patrullan rutas irregulares con pausas variables, acelerando progresivamente al robar más prendas o adentrarse en la bóveda VIP (`z < -12`).
- **Cierre de Emergencia**: Al robar la primera prenda, las puertas frontales se sellan en rojo bloqueando el escape inmediato hacia la calle; el jugador debe cruzar las barreras finales hasta **`SALIDA`** o usar el terminal de sabotaje (`7s`) para desbloquear temporalmente el frente.
