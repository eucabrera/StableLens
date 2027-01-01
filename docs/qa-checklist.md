# Checklist de QA entre navegadores

Probar en: **Safari (Mac)**, **Safari (iPhone)**, **Firefox (Mac o Windows)**. Chrome y Android ya están cubiertos
por tests automáticos con Chromium. Marca cada punto; si algo falla, abre un issue (ver abajo).

## Acceso
- [ ] `/login`: llega el email con el enlace y al abrirlo entras.
- [ ] Enlace de invitación en incógnito: formulario "You're invited" → email → enlace → acabas en `/welcome`.
- [ ] Un código inventado en `/invite` muestra el error en rojo.
- [ ] "Sign out" cierra la sesión.

## Navegación y diseño
- [ ] Menú lateral (en móvil, el botón ☰ abre y cierra el menú).
- [ ] Modo oscuro (icono de luna) se mantiene al recargar.
- [ ] En móvil no hay scroll horizontal en: dashboard, monitor, comparador, regulación.

## Datos y gráficos
- [ ] Dashboard: se ve la gráfica de market cap y la tabla; filtros y orden funcionan.
- [ ] Monitor → abre una moneda: gráfica de precio, y crear/borrar una alerta.
- [ ] Regulación: el mapa se ve y al pulsar un país se abre su ficha.
- [ ] Herramientas: comparador (gráfica), correlación (matriz + puntos), flujos (barras), calculadora.
- [ ] "Export CSV" descarga un archivo que se abre en Excel/Numbers.

## Feedback
- [ ] Botón "Feedback": el formulario se abre centrado, se puede hacer scroll y enviar.
- [ ] Tras enviar aparece "Thank you!" y la respuesta se ve en `/admin`.

## Cómo reportar un fallo
GitHub → repositorio StableLens → **Issues** → **New issue** → plantilla **Bug**.
Incluye navegador y dispositivo, la página, qué hiciste, qué esperabas y una captura.
