# Drop-in Showroom `.glb` Models

This folder accepts optional authored or CC0-licensed binary `.glb` v2 motorcycles to override the built-in procedural Three.js bikes rendered by `src/render/home-bike-3d.ts`.

## Registration (`manifest.json`)

```json
{
  "models": {
    "yellow": "./assets/models/bike-yellow.glb"
  }
}
```

Missing entries fall back cleanly to the procedural Three.js bike with zero 404 requests.

## Authoring & Export Requirements

- **Format:** Binary glTF 2.0 (`.glb`), `<= 4 MB` per bike.
- **Coordinate System:** Y-up (`+Y` up), tire contact bottoms aligned flat (the loader automatically normalizes height to `1.18` units and seats `min.y` on `baseY`).
- **Geometry Budget:** Target `<= 25,000` triangles (`validate-glb-models.mjs` warns above `35,000`).
- **Textures:** Embedded WebP or JPEG/PNG, max `1024×1024` sRGB color maps (ORM packed if PBR).
- **Compression:** Standard GLB or Meshopt recommended (note `GLTFLoader` currently has no external Draco WASM CDN so offline builds stay clean).

## Validation

```bash
npm run validate:glb
```
