import { postJson } from './http.ts';

export function mountShareBootstrap(): void {
    const root = document.querySelector<HTMLElement>('[data-share-bootstrap]');
    if (!root) return;
    const secret = window.location.hash.slice(1);
    window.history.replaceState(null, '', window.location.pathname);
    const status = root.querySelector<HTMLElement>('[data-share-status]');
    if (!/^[a-f0-9]{64}$/.test(secret)) {
        if (status) status.textContent = 'The share link is incomplete or unavailable.';
        return;
    }
    void postJson<{ url: string }>(root.dataset.exchangeUrl ?? '', { secret })
        .then(({ url }) => {
            window.location.replace(url);
        })
        .catch(() => {
            if (status) status.textContent = 'The share link is unavailable or has been revoked.';
        });
}
