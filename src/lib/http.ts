export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
export async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  const timeout = AbortSignal.timeout(25000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  try {
    response = await fetch(url, { cache: "no-store", ...options, signal });
  } catch (e) {
    if (options.signal?.aborted) throw e;
    throw new RequestError("Нет связи с сервисом. Проверьте подключение и повторите попытку.", 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body)
    throw new RequestError(
      body?.error ?? "Сервис временно недоступен. Попробуйте ещё раз.",
      response.status,
      body?.fields,
    );
  return body as T;
}
export function postJson<T>(url: string, body: unknown, headers: Record<string, string> = {}) {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
export async function signOut(userId: string) {
  const { location } = await postJson<{ location: string }>(
    "/api/auth",
    { mode: "logout" },
    { "X-Listok-Account": userId },
  );
  window.location.replace(location);
}
export function errorText(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Не удалось выполнить действие. Попробуйте ещё раз.";
}
