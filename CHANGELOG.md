# Historial de cambios

Registro de cambios relevantes del proyecto Sierpes del Sur.

Las entradas de trabajo local no implican publicación en producción.

## [Sin publicar] — 2026-10-11

### Incorporado
- Editor de eventos desde el panel administrativo.
- Presentación del editor en un diálogo con desplazamiento interno.
- Navegación por teclado del diálogo: Tab, Shift+Tab, Escape y restauración del foco.
- Interfaz pública específica para Rosario Juega Rol.
- Herramientas locales de edición de productos de Tienda.

### Verificado
- Compilación TypeScript y build de Vite.
- ESLint.
- Navegación por teclado del editor, comprobada manualmente.
- Pruebas locales de reglas de Firestore para eventos y Tienda.

### Pendiente de validación
- Persistencia integral de la edición de eventos en el emulador.
- Compatibilidad de lectura con eventos antiguos sin `timeZone`.
- Bloqueo del cierre del diálogo durante el guardado.
- Revisión final de seguridad y despliegue.
- Validación funcional integral de Tienda.

### Observaciones
- Los archivos temporales de pruebas y diagnósticos no forman parte de una entrega aprobada.
- No se registra ningún despliegue de estos cambios.
