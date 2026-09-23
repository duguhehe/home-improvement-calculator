export function csrfToken(): string {
    const token = document.querySelector<HTMLInputElement>('input[name="_token"]')?.value;
    if (!token) throw new Error('The security token is unavailable. Reload this page.');
    return token;
}

export async function postJson<T>(url: string, body: unknown, method = 'POST'): Promise<T> {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
        body: JSON.stringify(body),
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
    });
    if (!response.ok)
        throw new Error(
            response.status === 404
                ? 'This private record is unavailable.'
                : 'The request could not be completed. Check your inputs and retry.',
        );
    return response.json() as Promise<T>;
}
