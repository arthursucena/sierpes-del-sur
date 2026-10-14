import { beforeEach, describe, expect, it, vi } from 'vitest';
const { verifyIdToken, getAdminAuth } = vi.hoisted(() => ({ verifyIdToken: vi.fn(), getAdminAuth: vi.fn() }));
vi.mock('../../server/firebase/admin', () => ({
  getAdminAuth,
  ServerConfigurationError: class ServerConfigurationError extends Error {},
}));
import { requireAuth } from '../../server/auth/requireAuth';
beforeEach(() => {
  vi.clearAllMocks();
  getAdminAuth.mockReturnValue({ verifyIdToken });
});
const request = (token?: string) => new Request('https://club.example', { headers: token ? { Authorization: token } : {} });
describe('verified authentication', () => {
  it('requires a bearer token before initializing Admin', async () => {
    await expect(requireAuth(request())).rejects.toMatchObject({ status: 401 });
    expect(getAdminAuth).not.toHaveBeenCalled();
  });
  it('checks token revocation and takes identity from verified claims', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'trusted', email: 'member@example.test', email_verified: true });
    await expect(requireAuth(request('Bearer token'))).resolves.toEqual({ uid: 'trusted', email: 'member@example.test', emailVerified: true });
    expect(verifyIdToken).toHaveBeenCalledWith('token', true);
  });
  it('requires verified email', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'trusted', email: 'member@example.test', email_verified: false });
    await expect(requireAuth(request('Bearer token'))).rejects.toMatchObject({ status: 403 });
  });
  it.each(['auth/id-token-expired', 'auth/id-token-revoked', 'auth/user-disabled'])('rejects invalid identity %s', async code => {
    verifyIdToken.mockRejectedValue({ code });
    await expect(requireAuth(request('Bearer token'))).rejects.toMatchObject({ status: 401 });
  });
  it('reports credential and infrastructure failures as unavailable', async () => {
    getAdminAuth.mockImplementation(() => { throw new Error('Missing credentials'); });
    await expect(requireAuth(request('Bearer token'))).rejects.toMatchObject({ status: 503 });
  });
});
