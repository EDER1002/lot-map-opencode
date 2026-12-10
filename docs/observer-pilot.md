# Piloto local — v0.1.4-rc.1

El observador está desactivado por defecto. Solo habilitar con una base **local de uso personal**, cuyo acceso ya esté autorizado. Leer SQLite directamente no aplica los permisos del servidor multiusuario; no usar con bases compartidas, remotas ni proyectos ajenos. No se modifica ningún servicio. El código no busca archivos automáticamente.

## 1. Prueba del paquete (sin instalación)

```bash
npm test
npm run test:observer
```

Requisitos: Node 22+, TypeScript `tsc`, Python 3 con sqlite3. Las pruebas Python crean una base ficticia temporal, nunca abren una base personal. La muestra del esquema de desarrollo solo contiene nombres de tablas y columnas.

## 2. Identificar el archivo y el proyecto autorizado

```bash
find "$HOME/.local/share/ai-memory" -maxdepth 3 -type f \( -name '*.db' -o -name '*.sqlite' -o -name '*.sqlite3' \) -printf '%p\n'
```

Si se usa otro data-dir, inspeccionar ese directorio en su lugar. No copiar la base al chat. Confirmar la ruta exacta y el workspace/proyecto que quieras observar. El repositorio debe coincidir exactamente con `projects.repo_path` (ruta absoluta resuelta). Si no hay una coincidencia única, el observador no muestra cifras. No confundir el directorio del proyecto con el directorio del plugin.

En Bash, sustituye los valores de ejemplo por las rutas autorizadas. Estas variables se limitan a la terminal y sus hijos; no añadir a configuración global.

```bash
export LOT_MAP_MEMORY_DB='/ruta/absoluta/base.sqlite'
export LOT_MAP_MEMORY_WORKSPACE='default'
export LOT_MAP_MEMORY_PROJECT='/ruta/absoluta/repositorio'
/usr/bin/python3 -I -B src/observer/ai_memory_snapshot.py
```

Salida: JSON con estado y, si `ok`, exclusivamente números agregados. Una lectura correcta no demuestra todavía actividad en tiempo real. Repetir tras una sesión ordinaria del proyecto, sin forzar aprendizaje ni cambiar el scheduler. Si existe un proceso activo de OpenCode, no cerrarlo para esta prueba.

## 3. TUI (solo después de validar el lector)

`bash update-local.sh` verifica en seco la base exacta v0.1.3. Si falla, no usar `--apply`. Para activar, cerrar OpenCode cuando no tenga trabajos activos. `bash update-local.sh --apply` guarda la versión previa fuera del descubrimiento de plugins. Desde la misma terminal con las variables del paso 2:

```bash
export LOT_MAP_MEMORY_OBSERVER=1
cd "$LOT_MAP_MEMORY_PROJECT"
opencode
```

Abrir `/lot-map` y comprobar la sección `AI-MEMORY · PROYECTO AUTORIZADO`. Es un bloque de métricas del proyecto explícitamente seleccionado, no de la sesión visible; puede aparecer en diferentes vistas expandidas de ese proceso. Sidebar y contador original no cambian. La primera lectura no genera deltas; cada lectura posterior muestra diferencias, sin sumarlas a contadores MCP. Deshabilitar cerrando esa instancia cuando sea seguro y abrir OpenCode sin la variable `LOT_MAP_MEMORY_OBSERVER=1`.

## 4. Validaciones de aceptación local pendientes

- Comparar dos lecturas antes/después de una sesión normal y comprobar nuevos registros en el proyecto seleccionado.
- Comprobar que Graphify y Obsidian conservan sus contadores por sesión, sin añadir las cifras SQLite.
- Comprobar el refresco en TUI, el límite de ancho, la ausencia de errores de carga del SDK y el cierre limpio.
- Verificar eventos reales del scheduler y decisiones cuando ocurran naturalmente. No ejecutar `auto-improve`, no aprobar propuestas, no modificar configuración para fabricar actividad.
- Confirmar la correspondencia OpenCode ↔ AI-Memory si se desea atribución por sesión. No inferirla desde una ruta o los timestamps.

## 5. Rollback

Cerrar OpenCode cuando no tenga tareas activas. Copiar la ruta de respaldo exacta que imprimió el actualizador. Desde Bash:

```bash
CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
BACKUP='/ruta/impresa/lot-map-opencode'
DEST="$CONFIG/plugins/lot-map-opencode"
test -d "$BACKUP" && test -d "$DEST" || exit 1
FAILED="$(mktemp -d "$CONFIG/.lot-map-candidate-disabled.XXXXXX")"
mv -T -- "$DEST" "$FAILED/lot-map-opencode"
if ! mv -T --no-clobber -- "$BACKUP" "$DEST" || [[ -d "$BACKUP" ]]; then
  [[ -e "$DEST" ]] || mv -T -- "$FAILED/lot-map-opencode" "$DEST"
  exit 1
fi
```

El candidato queda conservado fuera del directorio de plugins. No se modifica OpenCode, AI-Memory ni MCP.

## Límites

El esquema prueba columnas, no significados ni unidades de timestamps. `querySignals` suma `signal_count`, no cuenta consultas reales. `decided_at` significa que existe una marca de decisión, no necesariamente aprobación. `applied_page_id` indica enlace registrado a una página aplicada. `last_experience_run_at` solo indica marca de ejecución registrada. El número de sesiones sin cierre no demuestra que sigan activas. El polling no captura eventos intermedios entre lecturas; una disminución puede deberse a depuración. No se leen errores detallados, títulos, cuerpos, credenciales ni contenido del vault. SQLite en modo lectura puede usar mecanismos de coordinación WAL/SHM del motor; no se ejecuta ninguna escritura SQL.
