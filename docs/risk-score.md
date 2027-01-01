# Risk score de StableLens

Puntuación de 0 a 100 (más alto = más riesgo) para cada stablecoin en USD con market cap > $10M.
Es una ayuda de cribado hecha con datos públicos de mercado, **no** una calificación crediticia ni
una recomendación de inversión. Código: `src/lib/peg/risk.ts` (mantener ambos sincronizados).
La página `/monitor` explica la fórmula al usuario ("How the risk score works").

| Componente | Puntos | Regla |
|---|---|---|
| Peg | 0–40 | Mayor desviación respecto a $1 en los últimos 7 días × 40, con tope en 40 (1% o más = 40). Sin historial, la desviación actual. |
| Respaldo | 0–30 | fiat-backed 0 · crypto-backed 10 · otro/no claro 15 · algorítmica 30 (clasificación de DefiLlama). |
| Tamaño | 0–20 | Market cap ≥ $1B 0 · $100M–$1B 8 · < $100M 20. |
| Shock de supply | 0–10 | Variación del supply en 24h: ≥ 3% 5 · ≥ 10% 10. |

Bandas: **bajo** < 20 · **medio** 20–45 · **alto** > 45.

## Por qué así
- El peg pesa más porque es lo que el usuario vigila y es la señal más directa de estrés.
- El tipo de respaldo recoge el riesgo estructural (las algorítmicas han sido las que más han colapsado).
- El tamaño aproxima liquidez: una moneda pequeña se desvía con menos volumen.
- Un salto brusco de supply (emisiones o redenciones masivas) suele anticipar o acompañar un depeg.

## Limitaciones conocidas
- No mira la calidad ni la transparencia de las reservas, auditorías, regulación ni concentración de
  holders. Se puede ampliar en S7 (herramientas de análisis) con datos del directorio (S5).
- El precio viene de CoinGecko (o DefiLlama si falta); en monedas con poca liquidez puede ser ruidoso.
