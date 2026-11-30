# NORTE — detalles de prendas (etapa Blender)

Marca provisional **NORTE**. Todos los detalles se añadieron sobre copias derivadas;
los FBX/GLB originales no se modificaron.

## Pipeline

1. `models-detalle/*.glb` — maestros con detalles (geometría completa, texturas originales).
2. `../public/models/*.glb` — copias web: cuantización + texturas 1024 WebP + Meshopt.
3. `previews/` — renders de control (frente, 3/4, espalda, acercamiento y botones).
4. `tools/detail_garments.py` — script de Blender que genera los detalles.
5. `tools/render_detail.py` — script de renders.

Los GLB web requieren `MeshoptDecoder` y soporte WebP en el visor.

## Variantes

| Prenda | Color base | Cuello / rib | Marca en pecho | Marca en espalda | Botones |
|---|---|---|---|---|---|
| camisa-01 | cruda | cinta interior verde botella | NORTE verde botella, 5,8 cm | — | — |
| camisa-02 | verde botella | cinta interior tiza | NORTE tiza, 5,2 cm | NORTE tiza, 18,5 cm | — |
| polo-01 | grafito | rib tiza | NORTE latón, 5,6 cm | — | 4, latón, chevron verde embutido |
| polo-02 | arcilla | rib sombra | NORTE tiza, 5,0 cm | NORTE tiza, 17,0 cm | 4, cuerno oscuro, chevron tiza |

Paleta: tinta `#121517`, lienzo `#EDE7DA`, verde botella `#35584F`,
latón `#C2A36B`, tiza `#F7F5EF`, sombra `#2B3433`.

## Notas

- La camiseta no tiene pieza de rib independiente: el contraste se aplica a la
  cinta interior del cuello (visible desde arriba y por dentro). El polo sí tiene
  un rib propio, por eso el contraste de cuello es visible de frente.
- Los botones son mallas 3D reales (cuerpo, borde y chevron de la marca embutido),
  no texturas. El chevron del botón repite el símbolo del wordmark.
- El wordmark se conformó a la curvatura real de la prenda con raycast y una
  separación de 1,6 mm para evitar z-fighting.
- Pendiente: 2 archivos de buzos y confirmación del nombre de marca definitivo.
