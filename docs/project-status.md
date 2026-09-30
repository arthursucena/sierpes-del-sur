# Estado del proyecto

> Informe técnico del estado actual de **Sierpes del Sur**.
>
> Este documento refleja funcionalidades y decisiones implementadas en el repositorio. No representa una especificación definitiva del producto.

## Resumen

Sierpes del Sur se encuentra actualmente en una etapa de construcción de sus fundamentos funcionales y técnicos.

La arquitectura base, autenticación, identidad de socios, permisos, eventos, mesas semanales y los flujos seguros iniciales de reservas ya cuentan con implementación concreta.

La prioridad actual es consolidar los flujos críticos, la seguridad y la consistencia del dominio antes de avanzar sobre el diseño visual definitivo.

## Estado por área

| Área | Estado | Observaciones |
| --- | --- | --- |
| Arquitectura base | Implementado | Organización por dominio funcional y servicios separados de la UI |
| Firebase | Implementado | Authentication, Firestore y Functions integrados |
| Autenticación | Implementado | Acceso y verificación de correo |
| Socios / legajos | Base implementada | Identidad institucional separada de la cuenta |
| Roles y permisos | Implementado | Acceso administrativo protegido |
| Vinculación Account → Member | Implementado | Operación confiable del lado servidor |
| Eventos | Base implementada | Persistencia, publicación y acceso público |
| Rosario Juega Rol | Base de dominio | Utiliza el dominio de eventos mediante `isFlagship` |
| Mesas semanales | Base implementada | Persistencia y modelo de capacidad |
| Solicitud de reservas | Implementado | Flujo autenticado mediante Cloud Function |
| Confirmación de reservas | Implementado | Operación administrativa transaccional |
| Lista de espera | Dominio definido | Flujo completo pendiente |
| Disponibilidad pública | En desarrollo | Debe derivarse de capacidad y reservas confirmadas |
| Merchandising | Estructura inicial | Desarrollo funcional pendiente |
| Diseño visual definitivo | Pendiente | La UI actual es deliberadamente provisoria |

## Arquitectura

La aplicación está organizada por dominio funcional. Como principio general, la lógica de negocio y las operaciones privilegiadas permanecen fuera de los componentes visuales.

```text
UI → acción / hook → service → dominio / validación → Firebase
```

Cuando existe una frontera de confianza, la operación se ejecuta del lado servidor mediante Firebase Functions.

## Identidad y acceso

El sistema distingue deliberadamente dos conceptos:

- **Member:** identidad institucional de una persona dentro de Sierpes del Sur.
- **Account:** identidad autenticada y permisos dentro de la aplicación.

Un Member puede existir sin disponer todavía de una cuenta. La vinculación entre ambos ocurre mediante código servidor, evitando que el navegador pueda elegir arbitrariamente un `memberId` o apropiarse de la identidad de otro socio.

## Eventos

El dominio contempla los estados `draft`, `published`, `cancelled` y `completed`.

Los visitantes sólo pueden consultar eventos publicados. Rosario Juega Rol utiliza el mismo dominio mediante `isFlagship`, evitando mantener un modelo paralelo.

Las fechas conservan explícitamente su zona horaria. Actualmente se utiliza `America/Argentina/Cordoba`.

## Mesas y reservas

Las mesas semanales representan actividades recurrentes del club y contemplan sistema de juego, director/a, día, horario, zona horaria, capacidad, disponibilidad para principiantes y estado operativo.

Las reservas utilizan los estados:

```text
pending
confirmed
waitlisted
cancelled
```

Para una solicitud autenticada, el navegador envía la mesa solicitada y el servidor deriva la identidad del socio desde Firebase Authentication y la cuenta vinculada.

La confirmación administrativa también ocurre del lado servidor. La operación valida permisos, reserva y capacidad dentro de una transacción.

Esto protege especialmente el caso de concurrencia sobre la última vacante disponible y evita que dos confirmaciones consuman simultáneamente el mismo lugar.

## Seguridad

- denegación por defecto en Firestore;
- reglas de seguridad versionadas y testeadas;
- verificación de correo para flujos privados relevantes;
- roles obtenidos desde fuentes confiables;
- identidad del socio derivada en servidor;
- Firebase Admin SDK limitado al servidor;
- operaciones privilegiadas mediante Functions;
- transacciones para operaciones sensibles a concurrencia.

## Calidad y pruebas

El proyecto utiliza TypeScript, ESLint, Vitest, Firebase Emulator Suite y pruebas de Firestore Security Rules.

Los flujos sensibles incorporan pruebas de dominio, integración, fronteras de confianza y comportamiento transaccional.

Antes de integrar cambios relevantes se verifican, según corresponda:

```text
lint
build
typecheck
unit tests
integration tests
Firestore Rules tests
```

## Documentación técnica

```text
docs/
├── architecture.md
├── data-model.md
├── project-status.md
└── decisions/
    ├── 001-project-structure.md
    └── 002-member-account-linking.md
```

Los documentos de `docs/decisions/` registran decisiones arquitectónicas que deben conservarse aunque la implementación evolucione.

## Próximos bloques técnicos

1. formalizar `confirmedCount` como estado controlado por servidor en el dominio de mesas;
2. derivar la disponibilidad desde `capacity - confirmedCount`;
3. completar el comportamiento de lista de espera;
4. continuar el flujo administrativo de reservas;
5. avanzar sobre los módulos restantes del alcance inicial;
6. desarrollar progresivamente la identidad visual definitiva.

## Deuda técnica conocida

- optimización del tamaño del bundle del frontend;
- ampliación progresiva de pruebas de interfaz;
- estrategia de integración continua;
- ampliación de administración de eventos;
- consolidación de scripts de pruebas de integración;
- flujo completo de cancelación de reservas;
- diseño visual y responsive definitivo.

## Criterio de desarrollo

El proyecto prioriza entender el caso de uso, modelar correctamente el dominio, establecer las fronteras de confianza, implementar, verificar y documentar antes de agregar complejidad innecesaria.

El objetivo es mantener una base segura, comprensible y extensible a medida que Sierpes del Sur evoluciona.
