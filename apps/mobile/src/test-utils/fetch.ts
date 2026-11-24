/** Test-only helpers to stand in for `fetch` without touching the network. */

type FakeResponse = { ok: boolean; status: number; json: () => Promise<unknown> };

export function jsonResponse(status: number, body: unknown): FakeResponse {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/** A response whose body isn't JSON (e.g. an HTML error page from a proxy). */
export function nonJsonResponse(status: number): FakeResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new SyntaxError('Unexpected token <');
    },
  };
}

export function mockFetch(): jest.Mock {
  const fn = jest.fn();
  globalThis.fetch = fn as unknown as typeof fetch;
  return fn;
}

/** The parsed JSON body of the n-th fetch call. */
export function sentBody(fetchMock: jest.Mock, call = 0): unknown {
  const init = fetchMock.mock.calls[call][1] as RequestInit;
  return init.body ? JSON.parse(init.body as string) : undefined;
}
