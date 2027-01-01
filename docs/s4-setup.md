# S4 · Monitor de peg y alertas — pasos para Eu

Todo el código está en la rama `claude/inspiring-mayer-dxvm1q`. El monitor se apoya en el cron de
S3: cada 5 minutos, después de refrescar los datos de mercado, guarda el precio de cada stablecoin
en USD con market cap > $10M, abre y cierra eventos de peg y envía los emails de alerta.

## 1. Supabase: ejecutar la migración
SQL Editor → ejecuta `supabase/migrations/0005_peg_monitor.sql` **antes** de fusionar el PR
(si el código llega a producción sin la migración, el cron devolverá 500 hasta que la ejecutes).
Crea la tabla `peg_events`, añade `email` y `last_notified_at` a `alerts` y dos funciones SQL
(`peg_stats`, `peg_series`) para las gráficas.

## 2. Resend: remitente para las alertas
Las alertas usan las mismas variables que la waitlist (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`).
- Si `RESEND_FROM_EMAIL` usa `onboarding@resend.dev`, Resend **solo entrega a tu propio email**.
  Sirve para probar, pero no para otros usuarios.
- Para enviar a cualquiera: Resend → Domains → añade y verifica un dominio propio, y cambia
  `RESEND_FROM_EMAIL` en Netlify a algo como `StableLens <alerts@tudominio.com>`.

## 3. Desplegar
Fusiona el PR a `main`. No hay funciones nuevas: el cron `sync-markets` de S3 hace todo.

## Cómo comprobar que funciona
1. Netlify → Logs → Functions → `sync-markets`: la respuesta incluye ahora
   `"peg":{"monitored":…,"eventsOpened":…,"emailed":…}`.
2. https://stablelens.netlify.app/monitor (con sesión): tabla con semáforo. Las mini-gráficas de 24h
   se van llenando a medida que pasan las horas (al principio dicen "No history yet").
3. Crea una alerta en "Your alerts" (por ejemplo, ±0.1% en una moneda que esté en "Watch").
   El email llega cuando la moneda **cruza** el umbral en un evento nuevo: no se envía por una
   desviación que ya estaba en curso cuando creaste la alerta.
4. Supabase → `peg_events` tiene filas; `peg_snapshots` crece ~85 filas cada 5 minutos
   (se borran las de más de 7 días).

## Notas de producto
- Evento de peg: empieza cuando una moneda pasa **dos comprobaciones seguidas** (~10 min) fuera de
  ±0.1%, y se cierra cuando lleva **30 minutos** de vuelta dentro de ±0.05%. Así un precio puntual
  erróneo no abre eventos, y el ruido alrededor de 0.1% no abre y cierra eventos sin parar.
- La misma alerta no se reenvía antes de **6 horas**, aunque empiece un evento nuevo.
- Cada umbral (±0.1/0.5/1%) avisa como mucho una vez por evento. Si alguien tiene varios umbrales en
  la misma moneda y se cruzan a la vez, recibe un solo email con el más alto.
- El historial de eventos empieza el día del despliegue: no hay datos anteriores.
- Risk score: fórmula en `docs/risk-score.md`.
