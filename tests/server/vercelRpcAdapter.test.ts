import { describe, expect, it, vi } from 'vitest';

const { handleApiRequest } = vi.hoisted(() => ({
  handleApiRequest: vi.fn(),
}));

vi.mock('../../server/api/index.js', () => ({
  handleApiRequest,
}));

import adapter from '../../api/rpc/[operation]';

describe('Vercel RPC adapter', () => {
  it('forwards only the request, never the execution context', async () => {
    const request = new Request(
      'https://club.example/api/rpc/getMyTableReservations',
      { method: 'POST' },
    );

    const response = Response.json({ data: [] });
    handleApiRequest.mockResolvedValue(response);

    const executionContext = {
      waitUntil: vi.fn(),
    };

    const result = await (
      adapter.fetch as (...args: unknown[]) => Promise<Response>
    )(request, executionContext);

    expect(handleApiRequest).toHaveBeenCalledExactlyOnceWith(request);
    expect(result).toBe(response);
  });
});
