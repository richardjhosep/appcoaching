# Propuesta de Entrenamiento: Emociones y Estilos (2026-12-17)

Mismo estilo que la **Rueda de la vida**: una pestaña en Entrenamiento, privada del coachee
(`coacheeId` siempre desde el JWT), sin IA, con historial y comparación contra la medición
anterior. El contenido lo valida el coach (Fernando) antes de publicarlo.

## 1. Mapa de emociones (pestaña "Mis emociones")
**Para qué:** ponerle nombre a lo que siente, que es el primer paso de la autorregulación.

- **Registro en 3 pasos (≈30 s):** (1) cuadrante de energía y agrado (alta/baja energía ×
  agradable/desagradable), (2) elegir 1–3 emociones concretas del cuadrante (p. ej. frustración,
  entusiasmo, cansancio, calma), (3) una línea opcional: "¿qué lo disparó?".
- **Vista:** los últimos 30 días como puntos sobre el cuadrante (ECharts, dispersión) y una
  frase de lectura: "Esta semana predominó la frustración, casi siempre en reuniones de
  seguimiento".
- **Conexión con el proceso:** botón "Llevar a mi próxima sesión" que agrega el patrón a los temas
  de la próxima sesión (el coachee decide; nada se comparte solo).
- **Privacidad:** privado por defecto. Compartir con el coach, solo con un interruptor propio,
  como el de check-ins. Es dato de salud emocional: entra en el flujo de consentimiento de datos
  sensibles (Ley 21.719, hoy en pausa).
- **Contenido del coach:** el catálogo de emociones por cuadrante vive en Configuración (grupo
  `EMOCIONES_CUADRANTES`), editable sin desplegar.
- **Esfuerzo:** medio (1 tabla `registros_emocion`, 1 pestaña, 1 gráfico).

## 2. Estilos: más allá del test (pestaña "Mis estilos")
Hoy existe el **Test de Estilo** (preguntas A/B, resultado por categoría). La propuesta no lo
reemplaza: lo hace útil después de responderlo.

- **Tarjeta de mi estilo:** el resultado se guarda como "mi perfil" con 3 secciones fijas:
  *Mis fortalezas*, *Cuando estoy bajo presión* y *Cómo trabajar conmigo*.
- **"Cómo tratar a otros estilos":** por cada estilo, 3 consejos prácticos para el trabajo diario
  (p. ej. cómo presentar un cambio a alguien analítico vs. orientado a relaciones).
- **Aplicado al cargo:** si el coachee tiene descriptor de cargo, sugerir qué responsabilidades
  encajan con su estilo y cuáles piden esforzarse más (como orientación, nunca como veredicto).
- **Reevaluación:** repetir el test a los 3–6 meses y comparar, igual que la rueda de la vida.
- **Contenido del coach:** los textos por estilo en Configuración (grupo `ESTILOS_CONSEJOS`).
- **Esfuerzo:** bajo-medio (reutiliza intentos de `test-estilo`; solo agrega la vista y el contenido).

## Orden sugerido
1. Estilos (reutiliza lo existente, riesgo bajo).
2. Emociones (requiere decidir la política de datos sensibles primero).

## Decisiones que necesito de Fernando
- Lista final de emociones por cuadrante y su redacción.
- Textos de fortalezas, presión y "cómo trabajar conmigo" por estilo.
- Si las emociones pueden compartirse con el coach o quedan 100 % privadas.
