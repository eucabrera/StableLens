# S7 · Herramientas de análisis — pasos para Eu

El código está en la rama `claude/inspiring-mayer-dxvm1q`. La sección "Analysis tools" (`/tools`, con sesión
iniciada) tiene cinco herramientas:

| Herramienta | Ruta | De dónde salen los datos |
|---|---|---|
| Comparador (hasta 4 stablecoins) | `/tools/compare` | Caché del dashboard + precios de CoinGecko + yields + eventos del monitor |
| Yield tracker (Aave v3, Compound v3, Curve) | `/tools/yields` | DefiLlama Yields, guardado en Supabase cada hora |
| Correlación de precios | `/tools/correlation` | Precios horarios de CoinGecko (90 días) |
| Flujos entre cadenas | `/tools/flows` | Supply diario por cadena de DefiLlama, guardado en Supabase |
| Calculadora de colateral | `/tools/collateral` | Precio en vivo de CoinGecko; mínimos oficiales de Liquity |

Además, el dashboard, el yield tracker y el comparador tienen botones **Export CSV / JSON** (solo con sesión iniciada).

## 1. Supabase: ejecutar la migración (antes de fusionar el PR)
SQL Editor → + New query → pega `supabase/migrations/0008_analysis_tools.sql` → Run.
Crea las tablas `yield_pools`, `yield_history` y `stablecoin_chain_daily`. Se puede ejecutar más de una vez.

No hay que cargar datos a mano: la sincronización de cada 5 minutos los va rellenando sola.
- **Yields**: se actualizan una vez por hora. El primer histórico (1 año por pool) se completa en unas 2–3 horas.
- **Flujos**: el histórico de 120 días de las 10 stablecoins más grandes se carga en la primera hora.

No hacen falta claves nuevas. DefiLlama es gratuito y CoinGecko usa la clave `COINGECKO_API_KEY` que ya tienes en Netlify.

## 2. Qué comprobar después del deploy
1. Netlify → Functions → `sync-markets` → en el log deben aparecer `"yields":{"refreshed":106,...}` y
   `"chains":{...}` sin errores.
2. Abre `/tools/yields`: deberías ver unos 100 pools.
3. Abre `/tools/flows`: si dice "Not enough history yet", espera una hora y recarga.
4. Prueba un export: en el dashboard, pulsa "Export CSV" y abre el archivo.

## Notas
- **Calculadora**: solo incluye los mínimos que he podido verificar en la documentación oficial. Son Liquity V2:
  110% con ETH y 120% con wstETH o rETH. El ratio actual de Sky (antes MakerDAO) no aparecía con claridad en fuentes
  fiables, así que para Sky u otros protocolos hay que usar el modo "Custom".
- **Flujos**: miden el cambio neto de supply por cadena, no transferencias de bridges individuales. La página lo explica.
- **Correlación**: con stablecoins que mantienen muy bien el peg, el resultado refleja sobre todo ruido de precio.
  La página lo advierte.
