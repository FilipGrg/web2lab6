function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
}

export async function enablePush() {
    if (!('serviceWorker' in navigator)) return { ok: false, reason: 'no-sw' };
    if (!('PushManager' in window)) return { ok: false, reason: 'no-push' };

    const reg = await navigator.serviceWorker.ready;

    const r = await fetch('/api/vapidPublicKey');
    const { key } = await r.json();
    if (!key) return { ok: false, reason: 'no-vapid' };

    const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key)
    });

    await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub)
    });

    return { ok: true };
}
