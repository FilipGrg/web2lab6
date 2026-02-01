export const store = {
    subscriptions: [],
    items: []
};

export function addSubscription(sub) {
    if (!sub?.endpoint) return;
    if (!store.subscriptions.some(s => s.endpoint === sub.endpoint)) {
        store.subscriptions.push(sub);
    }
}

export function addItems(items = []) {
    for (const it of items) store.items.push(it);
}
