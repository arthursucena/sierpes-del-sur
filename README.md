# Sierpes del Sur

Plataforma web para **Sierpes del Sur**, comunidad de juegos de rol de Rosario, Argentina.

El proyecto reúne la presencia pública del club y sus herramientas de gestión: identidad e historia, eventos, mesas semanales, socios y sus legajos, reservas y otras necesidades de la comunidad.

> Proyecto en desarrollo. La plataforma cuenta con módulos funcionales e interfaces en evolución. Continúan pendientes ajustes visuales, integraciones y validaciones antes de considerar el producto terminado.

## Estado actual

Actualmente están implementadas las bases de:

- sitio público y navegación principal;
- autenticación con Firebase Authentication;
- verificación de correo electrónico;
- cuentas de acceso y legajos de socios;
- roles de aplicación y acceso administrativo;
- vinculación segura entre una cuenta autenticada y un socio;
- persistencia y publicación de eventos;
- tratamiento explícito de fecha, hora y zona horaria;
- persistencia de mesas semanales;
- dominio de reservas de mesas;
- solicitud autenticada de reservas mediante una Cloud Function;
- reglas de seguridad de Firestore y pruebas automatizadas.

El diseño visual definitivo, el contenido editorial y varios módulos del alcance inicial todavía están en construcción.

## Stack

**Aplicación:** React, TypeScript, Vite, React Router, Firebase Authentication, Cloud Firestore y Firebase Functions.

**Calidad y desarrollo:** ESLint, Prettier, Vitest, Firebase Emulator Suite, Firestore Rules tests y Git.

## Arquitectura

La aplicación está organizada principalmente por dominio funcional:

```text
src/
├── app/
├── components/
├── features/
│   ├── auth/
│   ├── events/
│   ├── members/
│   ├── merchandise/
│   └── weekly-tables/
├── pages/
├── services/
│   └── firebase/
├── styles/
├── types/
└── utils/
```

Cada feature puede contener sus propios componentes, hooks, servicios, tipos y utilidades.

Como principio general, la UI no accede directamente a Firestore cuando existe lógica de dominio asociada:

```text
UI → Hook / acción → Service → validación / dominio → Firebase
```

Las operaciones que requieren una frontera de confianza se ejecutan del lado servidor mediante Firebase Functions.

## Identidad: Member y Account

El sistema distingue deliberadamente la identidad institucional de las credenciales de acceso.

**Member** representa a la persona dentro de Sierpes del Sur. Su legajo puede existir aunque todavía no tenga una cuenta para ingresar al sistema.

**Account** representa la identidad autenticada y sus permisos dentro de la aplicación.

Esta separación permite conservar el historial institucional de un socio independientemente de sus credenciales y prepara el modelo para futuras formas de identificación.

La vinculación `Account → Member` ocurre mediante una operación confiable del servidor. El navegador no puede elegir arbitrariamente qué socio representa ni asignarse un rol.

La decisión está documentada en `docs/decisions/002-member-account-linking.md`.

## Mesas y reservas

Una mesa semanal modela una actividad recurrente del club: sistema de juego, director/a, día y horario, zona horaria, capacidad, disponibilidad para principiantes y estado operativo.

Las reservas son entidades independientes de las mesas y contemplan los estados:

```text
pending
confirmed
waitlisted
cancelled
```

Para una solicitud realizada por un socio autenticado:

1. el cliente envía únicamente la mesa solicitada;
2. la Function obtiene la identidad desde Firebase Authentication;
3. `accounts/{uid}` determina el `memberId` confiable;
4. se verifica que la mesa exista y esté abierta;
5. la reserva se escribe mediante una transacción;
6. solicitudes repetidas del mismo socio para la misma mesa son idempotentes.

El estado `confirmed` será el que consuma capacidad. La disponibilidad no se modela como un número editable manualmente.

## Eventos

Los eventos contemplan los estados `draft`, `published`, `cancelled` y `completed`.

Los visitantes sólo pueden consultar eventos publicados. Los administradores pueden trabajar también con contenido todavía no publicado.

Rosario Juega Rol utiliza el mismo dominio de eventos y puede recibir tratamiento destacado mediante `isFlagship`, evitando mantener un modelo paralelo innecesario.

Las fechas conservan explícitamente su zona horaria. Actualmente se utiliza `America/Argentina/Cordoba`.

## Seguridad

- las cuentas no pueden autoasignarse permisos;
- el correo debe estar verificado para los flujos privados relevantes;
- las operaciones administrativas requieren rol `admin`;
- la vinculación entre cuenta y socio ocurre en servidor;
- las reservas autenticadas derivan la identidad desde un contexto confiable;
- Firestore mantiene una política de denegación por defecto;
- las reglas de seguridad están versionadas y testeadas;
- Firebase Admin SDK se utiliza únicamente en código servidor.

## Documentación

La documentación técnica vive en `docs/`:

```text
docs/
├── architecture.md
├── data-model.md
└── decisions/
    ├── 001-project-structure.md
    └── 002-member-account-linking.md
```

Los ADR dentro de `docs/decisions` registran decisiones arquitectónicas que conviene preservar aunque la implementación evolucione.

## Desarrollo local

Requisitos: Node.js, npm y Firebase CLI.

```bash
npm install
npm --prefix functions install
```

Crear `.env.local` a partir de `.env.example` y completar la configuración local de Firebase.

Aplicación web:

```bash
npm run dev
```

Verificación del frontend:

```bash
npm run lint
npm run build
```

Functions:

```bash
cd functions
npm run lint
npm run build
npm test
```

Algunas pruebas de integración requieren Firestore Emulator.

Desde la raíz se pueden ejecutar las pruebas de integración de Functions con:

```bash
npm run test:functions:integration
```

Y las reglas de Firestore con:

```bash
npm run test:rules
```

## Variables de entorno

La configuración local no se versiona. `.env.example` documenta las variables necesarias y `.env.local` permanece fuera de Git.

## Principios de diseño

- separar identidad institucional de credenciales;
- no confiar en IDs o roles enviados por el navegador;
- evitar duplicar conceptos de dominio sin necesidad;
- mantener lógica de negocio fuera de componentes visuales cuando corresponde;
- utilizar transacciones cuando la consistencia importa;
- versionar reglas y decisiones arquitectónicas junto al código;
- priorizar una base entendible y extensible antes que abstracciones prematuras.

## Alcance

Sierpes del Sur se desarrolla de forma incremental. El repositorio representa el estado real del producto en construcción: las funcionalidades se incorporan cuando existe un caso de uso definido y una decisión de dominio suficientemente clara.

## Seguimiento del desarrollo

- [Historial de cambios](CHANGELOG.md)
- [Estado y próximos pasos](docs/ROADMAP.md)
- [Arquitectura técnica](docs/ARCHITECTURE.md)

Las funcionalidades se distinguen entre implementadas, verificadas localmente y pendientes de validación. Un build exitoso no equivale a una prueba funcional ni a un despliegue.
