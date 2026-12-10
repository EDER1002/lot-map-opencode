# Piloto RC.2 — Arch Linux / OpenCode V2

## Alcance y seguridad
Solo para una base SQLite local personal autorizada. No usar en un servidor multiusuario: la lectura directa no aplica sus ACL. El observador sigue desactivado por defecto. No crea servicios, no ejecuta modelos, no consulta notas ni modifica el scheduler. La coordinación WAL/SHM del motor SQLite puede utilizar archivos auxiliares; no se ejecutan escrituras SQL.

## Pruebas e instalación
Desde el paquete extraído:

```bash
npx --yes --package=typescript@5.9.3 tsc -p tsconfig.test.json
node scripts/test-marker.cjs
node --test tests/*.test.cjs
npm run test:observer
bash update-local.sh
```

El actualizador exige hashes exactos de RC.1 (package.json, tui.tsx y todos los archivos fuente conocidos), rechaza enlaces simbólicos y conflictos de archivos nuevos. Si la simulación falla, no forzar. Cerrar las instancias OpenCode cuando no tengan tareas activas; no detener AI-Memory ni otros MCP. Ejecutar `bash update-local.sh --apply` y guardar la ruta del respaldo. Instalación nueva: `bash install.sh`, que rechaza una instalación existente.

## Lanzamiento automático autorizado
En Bash, desde el directorio de un repositorio propio registrado en AI-Memory:

```bash
export LOT_MAP_MEMORY_OBSERVER=1
export LOT_MAP_MEMORY_DB="$HOME/.local/share/ai-memory/db/memory.sqlite"
export LOT_MAP_MEMORY_WORKSPACE=default
unset LOT_MAP_MEMORY_PROJECT
export LOT_MAP_MEMORY_AUTO=1
export LOT_MAP_MEMORY_AUTO_ROOT="$(pwd -P)"
opencode
```

La detección busca el límite Git más próximo al directorio de arranque (o el propio directorio si no tiene Git) y exige coincidencia única con `projects.repo_path`. No enumera bases o proyectos; no usa Git remoto, ni nombres de proyecto, ni configuración de otros agentes. Una ruta explícita `LOT_MAP_MEMORY_PROJECT` tiene prioridad. Si el proyecto no está registrado por ruta exacta, no se muestran cifras. El alcance de arranque no sigue cambios de sesión en la interfaz. Reiniciar la instancia desde el nuevo proyecto si se desea cambiar de alcance. Para impedir sorpresas si se altera la estructura Git durante la ejecución, usar el modo explícito. No exportar variables globalmente.

## Validación local
1. Ejecutar el lector Python con las variables anteriores antes de abrir OpenCode. Esperar `state: ok`; si se mantienen los registros anteriores, `parkedClaims:13`, `failedClaims:13`, `schedulerInitialized:1`, `experienceRecorded:0`. `failedClaims` incluye apartadas; la UI resta `parkedClaims`.
2. Abrir `/lot-map`. Comprobar las tres secciones. No interpretar estado inicializado como scheduler activo ni ausencia de revisión transversal como fallo.
3. Realizar una lectura ordinaria de archivos en el proyecto. Observar `Δ Observaciones` y un pulso breve hacia Memoria al siguiente sondeo (15 s después de completar la lectura anterior). No se reconstruyen eventos individuales. Movimiento reducido: iluminado sin vuelo. La animación puede no verse si el panel está cerrado, si es estrecho o si no se observó el cambio.
4. Ejecutar individualmente consultas autorizadas de AI-Memory, Graphify y Obsidian. Comprobar contadores de sesión independientes; el pulso no suma eventos MCP.
5. Repetir con un proyecto autorizado diferente y luego con uno no registrado: no debe haber fallback a otro proyecto. Cerrar el candidato y comprobar que otros servicios permanecen operativos.
6. Comparar `learningRuns` antes/después de un ciclo natural del scheduler; el informe global no demuestra el origen de una revisión. No ejecutar auto-improve manual ni aprobar propuestas para fabricar resultados.

## Rollback
Cerrar las instancias de OpenCode sin tareas activas. Usar la ruta exacta que imprime el actualizador (directorio `lot-map-opencode` dentro del respaldo). Los pasos siguientes conservan el candidato fuera del descubrimiento de plugins.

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

## Límites
Los claims apartados se identifican por el mensaje exacto observado en AI-Memory 3.4.5. Otros mensajes se cuentan conservadoramente como otros fallos registrados, no como fallos activos. No se verifica el horario efectivo del scheduler, no se detecta automáticamente la salud de Graphify/Obsidian, no se atribuyen métricas a sesiones individuales, no se calcula una tasa de aprobación. El código TUI requiere validación en el SDK real.
