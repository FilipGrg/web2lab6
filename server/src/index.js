import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import webpush from 'web-push';
import { addSubscription, addItems, store } from './store.js';

const app = express();
app.use(express.json());

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
        'mailto:fridgescan@example.com',
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY
    );
}


app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/vapidPublicKey', (_req, res) => {
    res.json({ key: VAPID_PUBLIC_KEY });
});

app.post('/api/subscribe', (req, res) => {
    addSubscription(req.body);
    res.json({ ok: true, count: store.subscriptions.length });
});

app.post('/api/sync', async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    addItems(items);


    if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && store.subscriptions.length) {
        const payload = JSON.stringify({
            title: 'FridgeScan',
            body: ` Sinkronizirano: ${items.length} stavki`
        });

        await Promise.allSettled(
            store.subscriptions.map((s) => webpush.sendNotification(s, payload))
        );
    }

    res.json({ ok: true, synced: items.length, totalStored: store.items.length });
});


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const clientDist = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDist));

app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on :${PORT}`);
});
