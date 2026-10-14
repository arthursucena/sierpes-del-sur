export function getDriveReaderError(error: unknown): { message: string; requiresSignIn: boolean } {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
  if (code === 'functions/unauthenticated' || code === 'functions/permission-denied') {
    return {
      message:
        'Ingresá con una cuenta verificada de socio activo. Si ya ingresaste, verificá tu vínculo con el club.',
      requiresSignIn: true,
    };
  }
  if (code === 'functions/not-found') {
    return {
      message: 'Este material ya no está disponible en el catálogo.',
      requiresSignIn: false,
    };
  }
  return {
    message:
      'No pudimos abrir el lector. Cerralo y volvé a intentarlo. Si el problema continúa, comprobá tu conexión.',
    requiresSignIn: false,
  };
}
