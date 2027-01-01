# StableLens

Plataforma para entender el ecosistema de stablecoins. Ver `CLAUDE.md` para el contexto y `docs/sprints.md` para el plan.

## Desarrollo
```bash
npm install
cp .env.example .env.local   # rellena las claves (ver docs/s2-setup.md)
npm run dev                  # http://localhost:3000
```

Scripts: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Estructura
- `src/app` — rutas (App Router): `/login`, `/dashboard`, `/monitor`, `/directory`, `/regulation`, `/research` y `/tools` (protegidas; en beta privada, además, con código de invitación, dentro del grupo `(app)` con sidebar), `/auth/*`, `/api/waitlist`, `/api/cron/sync-markets`.
- `src/lib/market` — datos de mercado: descarga de DefiLlama/CoinGecko, caché en Supabase, cálculos del dashboard.
- `src/lib/peg` — monitor de peg: detección de eventos, alertas por email (Resend), risk score (`docs/risk-score.md`).
- `src/lib/directory` — directorio de empresas: lectura, filtros, mapa y validación de altas.
- `src/lib/beta` — beta privada: códigos de invitación (`/invite`, `/admin`), feedback in-app (5 preguntas + NPS) y su panel. Se desactiva con `BETA_GATE=off`.
- `src/lib/yields`, `src/lib/flows` y `src/lib/tools` — herramientas de análisis: yields de DefiLlama, flujos por cadena, comparador, correlación, calculadora de colateral y exportación CSV/JSON (`/api/export/[dataset]`).
- `src/lib/regulation` y `src/lib/research` — tracker regulatorio (estados, cronología, mapa por países) y biblioteca (búsqueda y filtros).
- `src/lib/supabase` — clientes de Supabase (navegador, servidor, admin, proxy de sesión).
- `src/proxy.ts` — refresca la sesión y protege `/dashboard`, `/monitor`, `/directory`, `/regulation`, `/research`, `/tools`, `/admin`, `/welcome` y `/api/export`, y exige fila en `beta_members` mientras `BETA_GATE` no sea `off`.
- `supabase/migrations` — esquema SQL y RLS. `supabase/seed/directory.sql` — datos del directorio, generado desde `content/directory/companies.csv` con `scripts/build-directory-seed.mjs`. `supabase/seed/regulation.sql` y `research.sql` — generados desde `content/regulation/*.csv` y `content/research/library.csv` con `scripts/build-s6-seeds.mjs`.
- `public/index.html` — landing estática, servida en `/` mediante un rewrite en `next.config.ts`.
- `netlify.toml` — configuración de despliegue en Netlify.
- `netlify/functions/sync-markets.mts` — tarea programada (cada 5 min) que refresca la caché de mercado y ejecuta el monitor de peg.
