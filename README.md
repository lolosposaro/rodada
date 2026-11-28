# rodada

Qué me pongo para andar en moto: poné tu ciudad y a qué velocidad vas, y te dice qué ponerte según la sensación térmica en la moto. Lo ves en 3D low poly (el piloto, 5 motos, la ruta, la lluvia).

**Live:** https://lolosposaro.github.io/rodada/

- Clima: [Open-Meteo](https://open-meteo.com/) (gratis, sin API key).
- Teclas: `h/l` velocidad · `m` moto · `w`/`espacio` wheelie · `r` centrar · click y arrastrá para girar.

```bash
npm ci
npm run dev      # http://localhost:5173/rodada/
npm test
npm run build
```

Vite + TypeScript + Three.js. Valores orientativos: usá siempre casco y guantes.
