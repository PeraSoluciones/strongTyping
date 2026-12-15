# Lista de verificación manual (QA) — strongTyping v1

Marca cada casilla a mano después de comprobarla. Linux queda como best-effort, fuera de la matriz obligatoria.

## 1. Captura de teclado por navegador y distribución

Levanta la app con `npm run dev` (o `npm run build && npm run preview`). En **Ajustes → Teclado** elige la distribución indicada y abre un ejercicio (Práctica libre o una sesión guiada). Comprueba en cada combinación:

- **Tecla muerta (tilde):** pulsa la tecla de tilde aguda y luego una vocal (`´` + `a` → `á`). La pulsación intermedia (`key === "Dead"`) no debe marcar error ni sumar fallo, y el cursor avanza al completar la vocal. En Latinoamérica la tecla muerta está a la derecha de la P; en España, a la derecha de la ñ. Prueba también la diéresis (`¨` + `u` → `ü`) con Shift.
- **Shift:** las mayúsculas (`A`, `Ñ`) y los símbolos con Shift (`!`, `¿`, `:`) se aceptan. Pulsar Shift solo nunca cuenta como error. Con el teclado en pantalla visible se resalta el Shift de la mano contraria a la tecla que toca.
- **Ñ:** en ambas distribuciones la ñ (a la derecha de la L) escribe ñ; en España la tilde queda a la derecha de la ñ y en Latinoamérica a la derecha de la P. Si el sistema está en otra distribución, la app muestra el aviso amable para revisarla y no bloquea el avance.

| Navegador / SO | Distribución | Tecla muerta (tilde) | Shift | Ñ | Notas |
| --- | --- | --- | --- | --- | --- |
| Chrome — Windows | Latinoamérica | [ ] | [ ] | [ ] | |
| Chrome — Windows | España | [ ] | [ ] | [ ] | |
| Edge — Windows | Latinoamérica | [ ] | [ ] | [ ] | |
| Edge — Windows | España | [ ] | [ ] | [ ] | |
| Chrome — macOS | Latinoamérica | [ ] | [ ] | [ ] | |
| Chrome — macOS | España | [ ] | [ ] | [ ] | |
| Safari — macOS | Latinoamérica | [ ] | [ ] | [ ] | |
| Safari — macOS | España | [ ] | [ ] | [ ] | |
| Firefox — Windows | Latinoamérica | [ ] | [ ] | [ ] | |
| Firefox — Windows | España | [ ] | [ ] | [ ] | |

## 2. PWA y funcionamiento sin conexión

- [ ] `npm run build` genera `dist/sw.js`, `dist/manifest.webmanifest` y los íconos en `dist/icons/`.
- [ ] `npx vite preview` sirve la app; en DevTools → Application → Manifest aparecen `name: strongTyping`, `lang: es`, `display: standalone` y los tres íconos (192, 512 y maskable).
- [ ] Application → Service Workers muestra el service worker activo y en Cache Storage están precacheados JS, CSS, HTML, fuentes e íconos.
- [ ] Tras la primera carga, pon DevTools en modo Offline y recarga: la app abre y permite navegar y practicar sin red.
- [ ] Al cambiar de tema a Oscuro y recargar, la página no destella en claro antes de pintar (script previo de `index.html`).

## 3. Inicio, sesión y accesibilidad

- [ ] Inicio muestra saludo según la hora, botón grande «Empezar sesión de hoy» (o «Practicar otra vez» con sesión completada hoy), racha, etapa actual con sus teclas como keycaps, sparkline de referencias y el aviso «Toca tu prueba semanal» cuando corresponde.
- [ ] «Salir de la sesión» está arriba a la derecha en cada bloque; pide confirmación («¿Salir? Lo que ya terminaste queda guardado.») y vuelve a Inicio sin registrar una sesión completada, incluso si no se escribió nada.
- [ ] Aviso de dispositivo: con la ventana por debajo de 900 px o puntero táctil sin ratón aparece el aviso calmado «strongTyping está pensado para computador con teclado físico», se puede cerrar y no bloquea la interfaz.
- [ ] Todo el recorrido se puede hacer solo con teclado, el foco es visible y `prefers-reduced-motion` desactiva animaciones.
- [x] **Lighthouse:** `npm run build && npx vite preview`, Lighthouse 12 headless sobre `/` (pantalla de bienvenida, perfil nuevo). Accesibilidad: **100** · Buenas prácticas: **100** · Fecha: 2026-12-14. Aviso informativo: `label-content-name-mismatch` (peso 0). Pendiente repetir en Inicio/Sesión/Progreso con un perfil creado, en Chrome real.
