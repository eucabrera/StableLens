# S8 · Beta privada y QA — pasos para Eu

El código está en la rama `claude/inspiring-mayer-dxvm1q`. Novedades:

| Qué | Dónde |
|---|---|
| **Acceso solo con invitación**: quien inicia sesión sin código ve `/invite` y no entra en la app. Las cuentas que ya existían (la tuya) conservan el acceso. | `/invite`, `/invite/SL-XXXX-XXXX` |
| **Panel de admin**: enviar invitaciones a la waitlist, crear enlaces sueltos y leer el feedback | `/admin` (solo emails en `ADMIN_EMAILS`) |
| **Bienvenida en 3 pasos** tras aceptar la invitación | `/welcome` |
| **Feedback**: botón "Feedback" arriba en cada página (5 preguntas + NPS) y un aviso discreto tras unos 4 minutos de uso, como mucho cada 14 días | todas las páginas |
| **Ayuda y FAQ** (pública, sin sesión) | `/help`, enlace abajo del menú |
| Rendimiento: Chart.js se carga al final y los títulos salen antes | — |

## 1. Supabase: ejecutar la migración (antes de fusionar el PR)
SQL Editor → + New query → pega `supabase/migrations/0009_private_beta.sql` → Run.
Crea `beta_members`, amplía `invite_codes` y `feedback`, y da acceso a todas las cuentas que ya existen.
Se puede ejecutar más de una vez.

> Si se despliega sin la migración, la app no bloquea a nadie (deja pasar) hasta que la ejecutes.

## 2. Netlify: dos variables nuevas
Project configuration → Environment variables → Add a variable:
- `ADMIN_EMAILS` = tu email (el que usas para entrar en StableLens). Puedes poner varios separados por comas.
- `BETA_GATE` = `on` (cuando abras la app al público, cámbialo a `off`).

Después: Deploys → Trigger deploy → Deploy site.

## 3. Resend: dominio verificado (imprescindible para invitar)
Las invitaciones salen desde `RESEND_FROM_EMAIL`. Con la dirección de pruebas `onboarding@resend.dev`
Resend **solo entrega a tu propio email**, así que los invitados no las recibirían.
Resend → Domains → Add domain → añade los registros DNS que te indica → espera a "Verified".
Luego cambia `RESEND_FROM_EMAIL` en Netlify a algo como `StableLens <hola@tudominio.com>`.

## 4. Enviar las primeras invitaciones
1. Entra en `/admin`.
2. Haz una prueba: en "Create an invite link" pon tu otro email → Create link → abre el enlace en una
   ventana de incógnito → inicia sesión con ese email → debes acabar en `/welcome`.
3. "Invite from the waitlist" → How many: 50 → Send invites → confirma.
   Se invita primero a los más antiguos; cada persona recibe su enlace personal (de un solo uso).
4. En la tabla "Invites" verás quién lo ha usado ("Used 1/1").

Para un grupo (p. ej. un Telegram), crea un enlace con "Uses" = 20 y compártelo.

## 5. Probar en otros navegadores
Sigue `docs/qa-checklist.md` en Safari (Mac y iPhone) y Firefox. Cada fallo → GitHub → Issues → New issue → "Bug".

## 6. Sesiones de user testing
Guion en `docs/user-testing.md` (5 personas, 30 min, pensando en voz alta).

## Qué comprobé yo
- Tests automáticos (unitarios y de navegador con Chromium, escritorio y móvil):
  - bloqueo sin invitación, código inválido o ya usado, canje y bienvenida
  - envío por lotes a Resend (simulado)
  - enlace creado a mano, feedback guardado y visible en admin con NPS
  - aviso tras 4 minutos y "Not now"
  - `/help` sin sesión, `/admin` prohibido a quien no es admin
  - regresión de las herramientas del S7
- Lighthouse en móvil (simulación de móvil lento) sobre la build de producción, mediana de 3 pasadas:
  - dashboard 88 · regulación 89 · comparador 90 · correlación 88
  - monitor, directorio, biblioteca, ayuda, yields y flujos: 94–98
  - en escritorio, 100
  - accesibilidad 95–100 (corregidos contrastes y orden de títulos)
- No pude probar en Firefox ni Safari reales: este entorno solo tiene Chromium.
