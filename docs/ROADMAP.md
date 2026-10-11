# Estado del proyecto

Actualizado: 2026-10-11

Este documento distingue implementación, verificación local y preparación para entrega.

## Base de la plataforma

- [x] Arquitectura React, TypeScript, Vite y Firebase.
- [x] Autenticación y estructura de permisos.
- [x] Dominio de socios y legajos.
- [x] Dominio de mesas semanales y reservas.
- [ ] Validación integral de los recorridos principales antes de la entrega.

## Eventos

- [x] Listado y presentación de eventos.
- [x] Editor administrativo implementado.
- [x] Diálogo y navegación por teclado verificados manualmente.
- [ ] Prueba de actualización y lectura posterior en el emulador.
- [ ] Verificar conservación del identificador público y las participaciones.
- [ ] Compatibilidad con documentos anteriores sin `timeZone`.
- [ ] Evitar el cierre accidental mientras se guardan cambios.

## Rosario Juega Rol

- [x] Página pública específica implementada.
- [x] Revisión visual inicial aprobada.
- [ ] Verificación integral con contenido real y en dispositivos móviles.

## Tienda

- [x] Interfaz y servicio local de edición de productos.
- [x] Pruebas locales de reglas de seguridad.
- [ ] Validación funcional integral.
- [ ] Resolver la estrategia definitiva para imágenes y almacenamiento.

## Calidad y entrega

- [x] ESLint y build aprobados en la última comprobación informada.
- [ ] Repetir pruebas automatizadas tras los cambios finales.
- [ ] Revisar accesibilidad y diseño responsive.
- [ ] Separar archivos de diagnóstico y respaldos de los cambios entregables.
- [ ] Preparar commits revisados y documentación sincronizada.
- [ ] Aprobar explícitamente cualquier despliegue a producción.

## Criterios de finalización

Una funcionalidad solo se considera lista para entrega cuando:
1. Su comportamiento fue comprobado.
2. Sus permisos y efectos sobre los datos fueron revisados.
3. Las pruebas pertinentes pasan.
4. La documentación refleja el resultado.
5. Los cambios destinados al repositorio fueron revisados.
