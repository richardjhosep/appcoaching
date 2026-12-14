
## 2026-11-26 — `docker compose down` cerró la sesión de todos
- Redis no tenía volumen: las sesiones (refresh tokens) vivían solo en memoria. Un `down` + `up` (mudanza de carpeta) las borró y Fernando no pudo subir un archivo (401).
- Arreglo: volumen `redis_data` + `--appendonly yes`.
- Regla: antes de recrear contenedores con estado (redis, postgres), comprobar dónde guardan sus datos. Para desplegar código basta `up -d --build backend frontend`.

## `vue-tsc --noEmit` sin `-p` no revisa nada (2026-12-13)
El `tsconfig.json` raíz solo tiene `references`, así que `npx vue-tsc --noEmit` sale limpio aunque haya errores; el build de Docker (`npm run build`) sí los encuentra. Usar siempre `npx vue-tsc --noEmit -p tsconfig.app.json` antes de declarar el frontend en verde.

## Archivos "* 2.ts" de Finder/iCloud rompen las migraciones (2026-12-13)
TypeORM carga `migrations/*.{js,ts}`: una copia "Nombre 2.ts" duplica la clase y `migration:run` falla con "Duplicate migrations". Antes de migrar, revisar `git status` por archivos "* 2.*" sin trackear.
