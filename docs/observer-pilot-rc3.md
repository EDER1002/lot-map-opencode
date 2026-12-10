# RC.3 — piloto local personal

## Qué cambia

El observador consulta la ubicación de la sesión visible mediante `context.ui.router.current()` y `context.data.session.get(sessionID)`. Se utiliza únicamente `session.location.directory`, no el directorio de arranque ni el nombre del proyecto. Se requiere coincidencia exacta con un proyecto autorizado y registrado en el workspace configurado. Si el SDK no ofrece la ubicación, el modo general conserva las animaciones y contadores de la conversación sin mostrar cifras SQLite. No se intenta adivinar. Directorios anidados, worktrees no autorizados y rutas desconocidas requieren autorización explícita y coincidencia real. No es un sistema de ACL: usar solo en instalaciones locales personales; no habilitar para servidores remotos ni multiusuario. Los indicadores de remoto conocidos se rechazan, pero el SDK disponible no garantiza detección de todas las conexiones remotas.

Una política externa privada `~/.config/opencode/lot-map-memory.json` (o `$XDG_CONFIG_HOME/opencode/lot-map-memory.json`) habilita el observador. No se modifica `cli.json`, `opencode.jsonc`, Fish, Kitty ni otros MCP. La RC.3 ya no utiliza las variables de activación de arranque RC.2 para el panel; el lector CLI conserva compatibilidad. `LOT_MAP_MEMORY_OBSERVER=0` desactiva el panel al arrancar. La política se carga al iniciar el plugin. Un cambio de política requiere recargar/reiniciar OpenCode cuando esté inactivo.

## Validación e instalación

```bash
npx --yes --package=typescript@5.9.3 tsc -p tsconfig.test.json
node scripts/test-marker.cjs
node --test tests/*.test.cjs
npm run test:observer
bash update-local.sh
```

El actualizador verifica los hashes de la RC.2, rechaza conflictos y enlaces simbólicos. Solo después de validar, cerrar instancias OpenCode inactivas y ejecutar `bash update-local.sh --apply`. Guardar la ruta de respaldo. No parar AI-Memory ni otros servicios. Para instalar desde cero, `bash install.sh`.

## Configuración persistente (una vez)

Desde el paquete extraído, sustituir las rutas de ejemplo por repositorios propios registrados en AI-Memory. Primero sin `--apply`:

```bash
/usr/bin/python3 -I -B scripts/configure-observer.py \
  --workspace default --project /ruta/absoluta/proyecto-a \
  --project /ruta/absoluta/proyecto-b
```

Si ambos proyectos devuelven estado `ok`, repetir con `--apply`. El script valida metadatos SQLite en modo solo lectura, crea únicamente la política privada (0600) y no sobrescribe una política preexistente. Para reemplazarla expresamente, indicar todos los proyectos deseados con `--replace --apply`. Para desactivar, usar `--disable --apply` y reiniciar OpenCode cuando esté inactivo. No se requiere exportar variables ni cambiar el comando normal `opencode`.

## Criterios de aceptación real

1. Abrir una conversación en el proyecto autorizado A, ejecutar `/lot-map`. Verificar métricas de A y animaciones existentes.
2. Cambiar dentro de la misma instancia a una conversación del proyecto autorizado B. Durante el cambio las métricas de A deben desaparecer y las de B aparecer tras la consulta. El primer snapshot no genera pulso ni delta. Si el SDK no expone una ruta válida, mostrar modo general.
3. Cambiar a una conversación general sin proyecto autorizado. El panel debe mostrar `LOT MAP · MODO GENERAL`, sin cifras de A ni B; las llamadas MCP y el mapa de actividad siguen funcionando.
4. Volver a A, realizar una lectura normal. Verificar un delta/pulso agregado tras el sondeo, sin aumentar artificialmente los contadores MCP. El pulso depende del motor Braille expandido y del movimiento configurado.
5. Cerrar el panel y abrirlo de nuevo; verificar que no hay datos de otra conversación. No forzar aprendizaje ni aprobar propuestas para la prueba.

Si el SDK no ofrece `session.location.directory`, el piloto no valida el modo proyecto dinámico. Obtener una inspección de tipos del SDK local; no sustituir la ubicación con `process.cwd()`.

## Rollback

Desactivar primero la política con el script (`--disable --apply`) si se desea. Cerrar instancias OpenCode sin tareas. Usar la ruta exacta que imprimió el actualizador. El respaldo no se modifica hasta que se restaura:

```bash
CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
DEST="$CONFIG/plugins/lot-map-opencode"
BACKUP='/ruta/impresa/lot-map-opencode'
test -d "$BACKUP" && test -d "$DEST" || exit 1
FAILED="$(mktemp -d "$CONFIG/.lot-map-candidate-disabled.XXXXXX")"
mv -T -- "$DEST" "$FAILED/lot-map-opencode"
if ! mv -T --no-clobber -- "$BACKUP" "$DEST" || [[ -d "$BACKUP" ]]; then
  [[ -e "$DEST" ]] || mv -T -- "$FAILED/lot-map-opencode" "$DEST"
  exit 1
fi
```

## Alcance de las pruebas

Las pruebas automatizadas utilizan datos sintéticos, cambios de alcance simulados, temporizadores controlados y el renderer Braille real. No prueban el SDK TUI instalado en Arch Linux, ni una nueva ejecución natural del scheduler. Los estados de inicialización y errores de RC.2 siguen siendo históricos, no diagnósticos de disponibilidad del LLM.
