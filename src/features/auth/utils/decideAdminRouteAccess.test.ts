import { describe, expect, it } from 'vitest';

import { decideAdminRouteAccess } from './decideAdminRouteAccess';

describe('decideAdminRouteAccess', () => {
  it('permite acceso cuando usuario y cuenta admin corresponden al mismo uid', () => {
    expect(
      decideAdminRouteAccess({
        userUid: 'admin-1',
        authLoading: false,
        account: { uid: 'admin-1', role: 'admin' },
        accountLoading: false,
        error: null,
      }),
    ).toBe('allow');
  });

  it('nunca permite acceso con una cuenta admin obsoleta de otro uid', () => {
    expect(
      decideAdminRouteAccess({
        userUid: 'user-2',
        authLoading: false,
        account: { uid: 'admin-1', role: 'admin' },
        accountLoading: false,
        error: null,
      }),
    ).not.toBe('allow');
  });

  it('espera mientras Firebase todavía está resolviendo la sesión', () => {
    expect(
      decideAdminRouteAccess({
        userUid: null,
        authLoading: true,
        account: null,
        accountLoading: false,
        error: null,
      }),
    ).toBe('loading');
  });

  it('espera mientras la cuenta de aplicación está cargando', () => {
    expect(
      decideAdminRouteAccess({
        userUid: 'admin-1',
        authLoading: false,
        account: null,
        accountLoading: true,
        error: null,
      }),
    ).toBe('loading');
  });

  it('redirige cuando no existe sesión autenticada', () => {
    expect(
      decideAdminRouteAccess({
        userUid: null,
        authLoading: false,
        account: null,
        accountLoading: false,
        error: null,
      }),
    ).toBe('redirect');
  });

  it('redirige una cuenta que no es admin', () => {
    expect(
      decideAdminRouteAccess({
        userUid: 'member-1',
        authLoading: false,
        account: { uid: 'member-1', role: 'member' },
        accountLoading: false,
        error: null,
      }),
    ).toBe('redirect');
  });

  it('redirige cuando la carga de cuenta termina con error', () => {
    expect(
      decideAdminRouteAccess({
        userUid: 'admin-1',
        authLoading: false,
        account: null,
        accountLoading: false,
        error: 'No pudimos cargar tu cuenta.',
      }),
    ).toBe('redirect');
  });
});
