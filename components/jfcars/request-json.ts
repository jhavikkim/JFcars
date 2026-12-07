export async function requestJson<T>(
  url: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        }
      : { cache: 'no-store', signal },
  );
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(data?.error || 'Request failed');
  }
  return response.json() as Promise<T>;
}
