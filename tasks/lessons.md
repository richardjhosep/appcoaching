
## 2026-11-26 — `docker compose down` cerró la sesión de todos
- Redis no tenía volumen: las sesiones (refresh tokens) vivían solo en memoria. Un `down` + `up` (mudanza de carpeta) las borró y Fernando no pudo subir un archivo (401).
- Arreglo: volumen `redis_data` + `--appendonly yes`.
- Regla: antes de recrear contenedores con estado (redis, postgres), comprobar dónde guardan sus datos. Para desplegar código basta `up -d --build backend frontend`.

## `vue-tsc --noEmit` sin `-p` no revisa nada (2026-12-13)
El `tsconfig.json` raíz solo tiene `references`, así que `npx vue-tsc --noEmit` sale limpio aunque haya errores; el build de Docker (`npm run build`) sí los encuentra. Usar siempre `npx vue-tsc --noEmit -p tsconfig.app.json` antes de declarar el frontend en verde.

## Archivos "* 2.ts" de Finder/iCloud rompen las migraciones (2026-12-13)
TypeORM carga `migrations/*.{js,ts}`: una copia "Nombre 2.ts" duplica la clase y `migration:run` falla con "Duplicate migrations". Antes de migrar, revisar `git status` por archivos "* 2.*" sin trackear.

## Migración registrada en la BD pero sin código fuente (2026-12-16)
"Mis sesiones" daba 500: `column post_sesiones.compromisos does not exist`. La tabla `migrations` tenía `CompromisosCoachee1788970000000` aplicada, pero esa clase ya no existía en el repo (ni en el historial) y había eliminado la columna. Arreglo: migración idempotente `ADD COLUMN IF NOT EXISTS` (1789000000000). Regla: ante un "column does not exist", comparar `select name from migrations` contra `src/database/migrations`; al descartar una migración ya aplicada, revertirla en la BD antes de borrarla.

## No afirmar una brecha sin comprobarla (2026-12-16)
En el análisis de "app atractiva" dije que faltaba feedback al guardar y que los textos eran neutros; al revisar, ya existían avisos (`notifySuccess`) y estados vacíos cálidos. Regla: antes de listar una carencia en un análisis, grep del código; si no se verificó, decirlo como hipótesis.

## Jobs en el proceso, sin dependencia nueva (2026-12-17)
Para recordatorios no hizo falta `@nestjs/schedule`: un `setInterval` (con `unref`) en un servicio + una columna "enviado_en" para idempotencia. Se desactiva con `NODE_ENV=test`. Marcar la fila ANTES de enviar el correo evita reenvíos cada hora si el SMTP falla.

- **Un correo = un rol.** Antes de crear un usuario "como coachee" con el correo del propio coach, comprobar `users` por email: ya existía como coach. Usar alias `+coachee` (llega al mismo buzón) y decirlo.
- **Todo aviso automático nuevo nace apagado y detrás de un interruptor en Configuración**; desplegar un job que escribe a usuarios reales sin interruptor ya notificó a dos coachees.
- **Finder "* 2"**: antes de borrar, mirar si están vacíos (`find -empty`); los directorios duplicados eran vacíos, no copias.

## 2026-12-18 — `git add -A <carpeta>` arrastró copias "archivo 2.ext"
- Error: en el commit del coach usé `git add -A frontend tasks` y entraron 34 duplicados de Finder/iCloud ("PortadaHero 2.vue", etc.). Se detectó antes del push y se enmendó el commit.
- Regla: commitear con `git add -u` (solo archivos ya versionados) + rutas explícitas para archivos nuevos; antes de cada commit revisar `git status --short | grep " 2\."`. `.gitignore` ahora ignora `* 2.*`.
