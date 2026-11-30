
## 2026-11-26 — `docker compose down` cerró la sesión de todos
- Redis no tenía volumen: las sesiones (refresh tokens) vivían solo en memoria. Un `down` + `up` (mudanza de carpeta) las borró y Fernando no pudo subir un archivo (401).
- Arreglo: volumen `redis_data` + `--appendonly yes`.
- Regla: antes de recrear contenedores con estado (redis, postgres), comprobar dónde guardan sus datos. Para desplegar código basta `up -d --build backend frontend`.
