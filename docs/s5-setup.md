# S5 · Directorio — pasos para Eu

El código está en la rama `claude/inspiring-mayer-dxvm1q`. El directorio vive en `/directory`
(con sesión iniciada, como el dashboard y el monitor).

## 1. Supabase: ejecutar la migración
SQL Editor → ejecuta `supabase/migrations/0006_directory.sql` **antes** de fusionar el PR.
Adapta la tabla `directory_entries` que creamos en S2 (columnas en inglés, slug, logo, estado de
revisión…) y añade los permisos para que cualquier usuario con sesión pueda proponer empresas.

## 2. Revisar los datos antes de publicarlos
`content/directory/companies.csv` tiene 104 empresas. La columna `verification` dice de dónde viene
cada dato:
- **57 emisoras**: web, X, descripción, cadenas y logo salen de la API de DefiLlama/CoinGecko
  (enlace en `sources`). Revisa solo `country` (sede) y `founded_year` (año de fundación).
- **47 empresas del resto del ecosistema** (infraestructura, custodia, pagos, exchanges, DeFi,
  seguridad, analítica): escritas por Claude a partir de conocimiento general. Revisa todo.
  Cuando no estaba seguro de la sede o el año, lo dejé vacío.

Cómo revisarlo:
1. Google Sheets → Archivo → Importar → sube el CSV.
2. Corrige lo que haga falta (o borra filas). No cambies los nombres de las columnas.
   `chains`, `stablecoin_ids` y `sources` van separados por `;`. `country` es el código ISO de 2 letras (US, ES…).
3. Archivo → Descargar → CSV, y pásamelo: regenero el SQL (`node scripts/build-directory-seed.mjs`).

## 3. Cargar el directorio
SQL Editor → ejecuta `supabase/seed/directory.sql`. Se puede volver a ejecutar tras cada cambio
del CSV: actualiza las empresas existentes por `slug` y no duplica nada.

## 4. Opcional: avisos de nuevas altas
Netlify → Environment variables → `DIRECTORY_REVIEW_EMAIL` = el email donde quieres recibir un aviso
con cada empresa propuesta o sugerencia de edición (usa Resend, como las alertas).

## Cómo funciona la moderación
- **Altas** ("Add your company"): se guardan en `directory_entries` con `status = pending` y no se ven
  en el directorio. Para publicarlas: Supabase → Table editor → `directory_entries` → filtra
  `status = pending` → cambia a `published` (o `rejected`). Revisa los datos antes.
- **Sugerencias de edición** ("Suggest an edit" en cada ficha): llegan a la tabla `feedback` con el
  texto `[directory edit: slug]`. Si procede, corrige la fila en el CSV (o directamente en la tabla).
- **Featured**: pon `featured = true` en la fila (o `yes` en el CSV). La tarjeta sale primero, con
  borde y etiqueta "Featured". Es para listados de pago más adelante (S11), así que ahora no hay ninguna.

## Notas de producto
- Filtros: tipo, cadena, región, país, año de fundación y búsqueda de texto (nombre, descripción,
  stablecoins, cadenas; sin distinguir acentos ni mayúsculas). Se guardan en la URL.
- Mapa: burbujas por país de la sede; clic para filtrar. Las empresas sin país no salen en el mapa.
- Ficha: descripción, sede, año, enlaces y, para emisoras, sus stablecoins con precio, peg y market
  cap en directo (los mismos datos del dashboard).
- No incluimos "equipo" en las fichas: son datos personales difíciles de verificar y cambian a menudo.
  Se puede añadir más adelante con fuente.
