# S6 · Regulación y biblioteca — pasos para Eu

El código está en la rama `claude/inspiring-mayer-dxvm1q`. Hay tres páginas nuevas, todas con sesión iniciada:
- `/regulation`: mapa por estado, tabla de 30 jurisdicciones y cronología horizontal.
- `/regulation/US` (y el resto de códigos): ficha de cada país con sus eventos y fuentes.
- `/research`: biblioteca de 52 recursos con buscador, categorías, temas y año.

## 1. Supabase: ejecutar la migración (antes de fusionar el PR)
SQL Editor → + New query → pega `supabase/migrations/0007_regulation_research.sql` → Run.
Adapta las tablas `regulations` y `research_items` que creamos en S2 y crea `regulatory_events`.
Se puede ejecutar más de una vez sin problema.

## 2. Cargar los datos
Haz lo mismo con estos dos archivos, en este orden:
1. `supabase/seed/regulation.sql` (30 jurisdicciones y 36 eventos)
2. `supabase/seed/research.sql` (52 recursos)

Los dos se pueden volver a ejecutar después de cada cambio: actualizan las filas, no duplican nada.

## 3. Revisar los datos
Los datos salen de tres CSV que puedes abrir en Google Sheets:
- `content/regulation/jurisdictions.csv`: la columna `verification` indica el origen de cada fila.
  22 están verificadas con búsquedas web a fecha 1 de enero de 2027, con las fuentes en `sources`.
  8 están marcadas como `review`: Bahamas, Bermudas, Indonesia, Arabia Saudí y Turquía, además de
  Nigeria, México y Kazajistán (en estas tres hay algún dato sin confirmar). Revísalas primero.
- `content/regulation/events.csv`: 31 de los 36 eventos están verificados. Los 5 marcados como
  `review` tienen la fecha sacada de conocimiento general.
- `content/research/library.csv`: todos los enlaces aparecen en resultados de búsqueda, pero no los
  he podido abrir uno a uno porque el entorno bloquea casi todas las webs. Conviene que hagas clic
  en unos cuantos.

Para corregir algo: edita el CSV sin cambiar los nombres de las columnas (las listas van separadas
por `;`) y pásamelo. Yo regenero el SQL con `node scripts/build-s6-seeds.mjs`.

## 4. Mantenimiento: fechas que cambian pronto
- **EE. UU.**: la GENIUS Act entra en vigor el **18 de enero de 2027**. Ese día hay que cambiar el
  estado de `enacted` a `in_force`.
- **Corea del Sur**: está previsto que la Digital Asset Basic Act se apruebe hacia el **9 de enero de 2027**.
- **Reino Unido** (25 de octubre de 2027), **Canadá** (otoño de 2027) y **Australia** (9 de abril de 2027):
  cambiarán de estado cuando entren en vigor.
- El informe de la Comisión Europea sobre la revisión de MiCA se espera para el **30 de junio de 2027**.

Los estados posibles son `in_force` (en vigor), `enacted` (aprobada, aún no en vigor),
`in_progress` (en tramitación o consulta), `none` (sin marco) y `restricted` (prohibida o muy restringida).
La UE aparece en el mapa con todos sus estados miembros coloreados según MiCA. Hong Kong, Singapur,
Bermudas y Baréin se dibujan como puntos porque son demasiado pequeños para el mapa.
