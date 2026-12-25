# Paquetes de repertorio

Un paquete es un ZIP con la extensión `.harmonia-pack`. Contiene `pack.json` y las partituras en MusicXML, MXL o MIDI.

```json
{
  "format": "nodus-harmonia-pack",
  "version": 1,
  "name": "Danzas del Renacimiento",
  "author": "Quien prepara el paquete",
  "scores": [
    {
      "file": "pavana.mxl",
      "title": "Belle qui tiens ma vie",
      "composer": "Thoinot Arbeau",
      "license": "CC0-1.0",
      "source": "https://…"
    }
  ]
}
```

- Son obligatorios `file`, `title`, `license` y `source` en cada partitura. Si falta uno, no se importa nada.
- Máximo: 1.000 partituras por paquete y 25 MB por archivo.
- Se comprueba cada archivo. El nivel y las técnicas los calcula la app.
- Las partituras que ya tienes se avisan y no se repiten.

Se importan con el «+» de Colecciones, en **Paquete de repertorio**, y quedan en **Mis partituras**.
