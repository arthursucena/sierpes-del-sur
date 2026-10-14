import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemberIdentityGate } from '../../src/features/members/components/MemberIdentityGate';
const state = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('../../src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: state.value.user, loading: false }),
}));
vi.mock('../../src/features/auth/hooks/useAccount', () => ({ useAccount: () => state.value }));
function render() {
  const child = vi.fn(() => 'member-data-loader');
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(MemberIdentityGate, { children: child })),
  );
  return { child, html };
}
describe('member identity gate', () => {
  beforeEach(() => {
    state.value = {
      user: { uid: 'user-1' },
      loading: false,
      error: null,
      linkStatus: 'linked',
      account: { uid: 'user-1', role: 'member', memberId: 'member-1' },
    };
  });
  it('mounts personal data only with a usable member identity', () => {
    const result = render();
    expect(result.child).toHaveBeenCalledWith('member-1');
    state.value.account = { uid: 'user-1', role: 'visitor', memberId: 'member-1' };
    expect(render().child).not.toHaveBeenCalled();
  });
  it('does not mount personal loaders while account verification is pending', () => {
    state.value.loading = true;
    expect(render().child).not.toHaveBeenCalled();
    state.value.loading = false;
    state.value.user = { uid: 'user-2' };
    expect(render().child).not.toHaveBeenCalled();
  });
  it('blocks an ambiguous identity even when an account still has a member id', () => {
    state.value.linkStatus = 'duplicate-member';
    const result = render();
    expect(result.child).not.toHaveBeenCalled();
    expect(result.html).toContain('revisar tu identidad');
  });
  it('gives an unlinked administrator access to administration without personal loaders', () => {
    state.value.account = { uid: 'user-1', role: 'admin' };
    const result = render();
    expect(result.child).not.toHaveBeenCalled();
    expect(result.html).toContain('href="/admin"');
  });
  it('does not expose personal data when account verification fails', () => {
    state.value.error = 'No pudimos verificar';
    expect(render().child).not.toHaveBeenCalled();
  });
});
