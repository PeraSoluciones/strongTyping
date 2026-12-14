# strongTyping — Diseño

## Intención

Web app para **aprender mecanografía al tacto o mejorarla**, dirigida a personas **mayores de 40 años**, en **teclado físico** (laptop o PC de escritorio). Debe ser dinámica y pedagógica, pero sobre todo debe **garantizar una mejora palpable y visible**: el usuario tiene que poder ver con números que escribe mejor que hace X semanas.

## Fundamento (investigación)

- **Práctica deliberada** (Keith & Ericsson 2007): mejora quien practica con objetivo, feedback inmediato y dificultad justo sobre su nivel; las horas tecleando sin foco no predicen mejora.
- **Adultos mayores aprenden tacto igual de bien, pero se fatigan antes**; las pausas cortas dentro de la sesión mejoran el aprendizaje (Yamaguchi 2016). Práctica distribuida en días + sueño consolida la memoria motora (Gal et al. 2019).
- **Enfoque adaptativo** (modelo Keybr): generar ejercicios con las teclas/bigramas más lentos o con más errores es lo más eficaz para mejorar; el currículo fijo (Typing.com) es mejor para enseñar la técnica inicial. Usamos ambos.
- **Los expertos procesan palabras, no letras** (Logan & Crump; Yamaguchi & Logan 2014): pasar pronto de repeticiones de letras a sílabas y palabras reales del español.
- **UX para 40+** (NN/g, W3C WAI): texto grande y ajustable, alto contraste, objetivos grandes, sin dropdowns/sliders finos, lenguaje claro, sin presión de tiempo innecesaria.

## Objetivos

1. Prueba de nivel inicial (1 min): PPM, precisión, teclas débiles → asigna ruta (ver Rutas). Es también la primera prueba de referencia.
2. **Sesión diaria guiada de ~12 min** con estructura fija:
   1. Calentamiento (1 min, texto fácil)
   2. Lección del currículo (rutas Aprender y Acelerada; en ruta Tacto se reemplaza por más práctica adaptativa)
   3. Práctica adaptativa (teclas/bigramas débiles, en palabras reales)
   4. **Pausa guiada** (30–45 s, estiramiento de manos/muñecas con ilustración)
   5. Práctica de texto real (frases/párrafos)
   6. Mini-prueba de 1 min → registra el punto del día en el gráfico
3. **Currículo de tacto**: fila central completa primero, en pares: f j → d k → s l → a ñ → g h (la ñ es tecla de fila central, meñique derecho, en ambas distribuciones). Luego fila superior, fila inferior, mayúsculas (Shift con mano opuesta), tildes (tecla muerta), puntuación, números. Una lección se desbloquea al lograr ≥ 92 % precisión a una velocidad mínima de la etapa.
4. **Motor adaptativo**: por cada tecla y bigrama guarda latencia media y tasa de error (media móvil). Genera texto con palabras reales del diccionario español que contengan las teclas débiles, ponderadas por su debilidad, restringido a teclas ya desbloqueadas. Ajusta dificultad para mantener precisión ≈ 90–95 %.
5. **Progreso visible**: gráfico de PPM y precisión por día/semana, mapa de calor del teclado (verde→ámbar por tecla), comparación explícita "Hace 3 semanas: 18 PPM · Hoy: 27 PPM (+50 %)", racha de días.
6. **Dinamismo**: retos cortos opcionales (ej. "Escribe este refrán sin errores"), logros por hitos reales (primera vez 20/30/40 PPM, 7 días seguidos, dominar una fila), textos con temas adultos (recetas, refranes, noticias, viajes, consejos de salud). Feedback inmediato y suave.
7. Ajustes: tamaño de letra (20–32 px en el texto de práctica, toda la UI escala), tema claro/oscuro, mostrar/ocultar teclado y manos en pantalla, sonido de tecla on/off, distribución de teclado (Latinoamérica / España).

## Rutas (decisión del usuario)

- Tras la prueba de nivel, la app pregunta en una pantalla simple: "¿Escribes con todos los dedos sin mirar el teclado?" (Sí / A veces / No, miro el teclado).
- **Aprender desde cero**: quien responde "No" o tiene PPM bajo. Curso completo, etapa por etapa.
- **Ruta acelerada**: quien escribe "con dos dedos" pero ya tiene velocidad (ej. 35 PPM). Se le **recomienda el curso al tacto** explicando con honestidad que al principio irá más lento y por qué vale la pena (el techo de dos dedos). Hace el mismo curso, pero cada etapa empieza con una **prueba de salto** de 30 s: si logra ≥ 92 % de precisión y la velocidad de la etapa, la etapa queda superada y pasa a la siguiente. La app no puede verificar los dedos; se apoya en recordatorios del teclado en pantalla y la mano guía.
- **Ya escribe al tacto** ("Sí" y buena velocidad): salta el curso; la sesión reemplaza la lección por práctica adaptativa + texto real.
- El usuario puede cambiar de ruta en Ajustes; la prueba de referencia semanal no cambia, así la curva de largo plazo sigue comparable.

## No-objetivos (v1)

- Cuentas, login, servidor, sincronización entre dispositivos.
- Móviles/tablets y teclados táctiles (se muestra aviso si no se detecta teclado físico / pantalla pequeña).
- Otros idiomas o distribuciones (inglés, Dvorak, etc.).
- Ranking/competencia con otros usuarios.
- Modo profesor/aula.

## Anti-objetivos (sería un fracaso aunque funcione)

- Estética infantil (dibujos animados, "¡Súper!", mascotas saltando).
- Presión: cronómetros agresivos, rojo intenso al fallar, sonidos de error estridentes.
- Gamificación vacía: puntos que no reflejan habilidad real.
- Sesiones largas que cansen; la app debe sugerir parar.
- Que el usuario no pueda ver claramente si está mejorando.

## Restricciones

- **Solo teclado físico.** La captura usa `KeyboardEvent.key` (independiente de la distribución) para validar el carácter; `KeyboardEvent.code` solo para resaltar la tecla física en el teclado en pantalla.
- **Tildes con tecla muerta**: en distribución española "á" se escribe con dos pulsaciones (´ luego a). El evento intermedio llega como `key === "Dead"`; el motor debe tratarlo como pulsación válida en curso, no como error, y la latencia del carácter cuenta desde la primera pulsación. Mayúsculas: Shift no cuenta como error.
- Teclado en pantalla con dos distribuciones: **Latinoamérica** y **España** (difieren en tecla de tilde, símbolos y fila de números). Se elige en el onboarding con imagen de ambas, y se puede cambiar en ajustes.
- Sin bloque numérico (las laptops no lo tienen); números se enseñan en la fila superior.
- Accesibilidad: WCAG 2.2 AA mínimo, contraste AAA en el texto de práctica, objetivos clicables ≥ 44 px, todo operable con teclado, `prefers-reduced-motion` respetado, sin información solo por color (el mapa de calor también muestra número/icono).
- Idioma de la UI: español neutro, tuteo, frases cortas.
- Todo el progreso local (IndexedDB). Debe existir **exportar/importar progreso** (archivo JSON) para no perder datos al cambiar de navegador.

## Enfoques considerados

| Enfoque | Pros | Contras |
|---|---|---|
| **A. SPA local-first (React+Vite+TS, IndexedDB, PWA)** — elegido | Sin servidor ni costos, privacidad total, rápido, instalable | Progreso atado al navegador (mitigado con exportar/importar) |
| B. SPA + backend con cuentas (Supabase) | Sincroniza dispositivos, posibilita producto multiusuario | Login es fricción para 40+, más superficie, más costo; no pedido |
| C. HTML/JS vanilla sin framework | Mínimo peso | El volumen de pantallas/estado (currículo, gráficos, ajustes) lo hace más costoso de mantener |

Elegido A por el usuario.

## Decisiones tomadas (por el usuario)

- Stack: React + Vite + TypeScript, persistencia IndexedDB, PWA, sin servidor.
- Plataforma: laptops y PC de escritorio con teclado físico.
- Estructura de sesión, prueba de nivel, curriculum + adaptativo, progreso visible (diseño aprobado).

## Dirección visual (UI/UX)

- **Tono**: "cuaderno editorial cálido" — sereno, adulto, refinado. Fondo papel cálido (#FAF7F0) con texto casi negro (#1C1B19); acento único verde-azulado profundo para progreso; ámbar suave (no rojo) para el error. Tema oscuro equivalente.
- **Tipografía**: *Atkinson Hyperlegible* (diseñada para máxima legibilidad, distingue bien I/l/1, O/0) para el texto de práctica y la UI; *Fraunces* para títulos y números grandes del progreso.
- **Pantalla de práctica**: una línea de texto grande centrada; carácter actual subrayado y resaltado; escritos correctos se atenúan; error → la letra se marca en ámbar y **el cursor no avanza hasta la tecla correcta**. Debajo, teclado en pantalla con colores por dedo y manos guía que indican qué dedo usar (se puede ocultar a medida que mejora: la app sugiere ocultarlo al alcanzar cierta precisión, para no depender de mirar).
- Sin métricas en vivo distractoras durante el ejercicio (solo una barra de avance); los números aparecen al terminar cada bloque.
- Navegación mínima: Inicio (botón grande "Empezar sesión de hoy"), Progreso, Práctica libre, Ajustes.
- Animación: sutil, entradas escalonadas en resultados; un momento de celebración sobrio al lograr un hito.

## Reglas de registro (decisión del orquestador)

- **Práctica libre**: el usuario elige tema y duración (1/3/5 min) de textos del corpus, limitado a teclas desbloqueadas. Sus pulsaciones **sí alimentan** las estadísticas del adaptativo; **no** generan punto del día ni cuentan para la racha.
- **Racha**: un día cuenta si se completa la sesión guiada.
- **Punto del día**: la **primera** mini-prueba del día (repetirla no infla la curva; las repeticiones se guardan pero no se grafican como punto del día).

## Teclados y navegadores (decisión del orquestador)

- v1: distribuciones lógicas Latinoamérica y España. La validación usa `key`, así que funciona con cualquier hardware; solo el teclado en pantalla puede no coincidir. Si el carácter recibido indica otra distribución (p. ej. `;` donde se esperaba `ñ`), mostrar aviso amable para revisar la distribución del sistema.
- Matriz de verificación de captura: Chrome y Edge en Windows, Chrome y Safari en macOS, Firefox en Windows. Linux best-effort.

## Métricas

- PPM = (caracteres correctos / 5) / minutos.
- Precisión = pulsaciones correctas / pulsaciones totales (los errores corregidos cuentan como error).
- **Dos medidas de progreso (decisión del usuario):**
  - **Mini-prueba diaria** (1 min, al final de la sesión): texto con las teclas de la etapa actual. Muestra el progreso dentro de la etapa; cada punto guarda la etapa y el gráfico marca los cambios de etapa.
  - **Prueba de referencia semanal** (1 min, texto normal en español con dificultad fija, mismo conjunto de textos siempre, rotando entre equivalentes): es la que sostiene la comparación de largo plazo ("hace 3 semanas X PPM, hoy Y PPM"). La primera se hace en el onboarding (es la prueba de nivel). Se ofrece al iniciar la primera sesión de cada semana; para quien aún no aprendió todas las teclas se presenta como "foto de dónde estás", sin juicio.

## Contenido

- Diccionario de palabras españolas frecuentes (~5–10 mil, fuente de licencia libre), con frecuencia, para el motor adaptativo.
- Corpus de frases/textos cortos temáticos escritos o curados para el proyecto (sin copyright de terceros).
- Ejercicios de estiramiento (4–6) con ilustraciones simples.

## Proceso de construcción

- Orquestador: Opus 5.5 (medium). Builder: DeepSeek v4.1 flash max (opencode go). Reviewer: GLM 5.3 (opencode go).
- Tests unitarios obligatorios para: motor de captura (incluye tecla muerta y Shift), cálculo de métricas, motor adaptativo y reglas de desbloqueo.

## Queda a criterio del builder

- Librería de gráficos, gestor de estado, enrutado, wrapper de IndexedDB.
- Estructura de carpetas y componentes.
- Fórmulas exactas de ponderación del adaptativo y umbrales de velocidad por etapa (con los objetivos de precisión ya fijados arriba).
- Ilustraciones de manos/estiramientos (SVG simple).
