const statusCodes = {
  400: 'invalid-argument',
  401: 'unauthenticated',
  403: 'permission-denied',
  404: 'not-found',
  409: 'already-exists',
  429: 'resource-exhausted',
};

export async function callVercelApi(endpoint, payload, token, fetchImpl = fetch) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['X-Firebase-AppCheck'] = token;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data: payload }),
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json();
  if (!response.ok) {
    const code = statusCodes[response.status] || 'internal';
    throw Object.assign(new Error(result.error?.message || 'The request could not be completed.'), { code: `functions/${code}` });
  }
  return result.result;
}
