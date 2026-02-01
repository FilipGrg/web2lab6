import './styles.css';
import { registerSW } from './sw-register.js';
import { layout, nav } from './ui.js';
import { startScanner } from './scanner.js';
import { putItem, getAllItems, getOutboxCount } from './db.js';
import { enablePush } from './push.js';

const app = document.querySelector('#app');

let scannerCtl = null;

function uuid() {
    return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
}

async function requestSync() {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    if ('sync' in reg) {
        await reg.sync.register('sync-outbox');
    } else {
        await tryImmediateSync();
    }
}

async function tryImmediateSync() {

    try { await fetch('/api/health'); } catch { /* ignore */ }
}

function route() {
    const hash = location.hash.replace('#', '') || 'home';
    if (scannerCtl) { scannerCtl.stop(); scannerCtl = null; }

    if (hash === 'scan') renderScan();
    else if (hash === 'settings') renderSettings();
    else renderHome();
}

async function renderHome() {
    const items = await getAllItems();
    const pending = await getOutboxCount();

    const list = items
        .slice()
        .reverse()
        .map(i => `<div class="card">
      <div class="row">
        <b>${i.name || 'Namirnica'}</b>
        <span class="badge">Barkod: ${i.barcode || '—'}</span>
        <span class="badge">Količina: ${i.qty}</span>
        <span class="badge">Rok: ${i.exp || '—'}</span>
      </div>
      <small>ID: ${i.id}</small>
    </div>`)
        .join('');

    app.innerHTML = layout({
        title: 'FridgeScan',
        content: `
      ${nav('home')}
      <div class="card">
        <div class="row">
          <span class="badge">Pending sync: ${pending}</span>
          <span class="badge">Online: ${navigator.onLine ? 'da' : 'ne'}</span>
        </div>
        <p>Dodaj namirnice (offline OK). Kad se mreža vrati, background sync šalje outbox na server i stiže push.</p>
      </div>
      ${list || `<div class="card"><small>Nema stavki još. Idi na Scan.</small></div>`}
    `
    });
}

async function renderScan() {
    app.innerHTML = layout({
        title: 'Scan',
        content: `
      ${nav('scan')}
      <div class="card">
        <div class="row">
          <label>Barkod:</label>
          <input id="barcode" placeholder="npr. 3850123456789" />
          <button id="start">Start camera</button>
          <button id="stop" disabled>Stop</button>
        </div>
        <div style="margin-top:12px">
          <video id="video" playsinline></video>
        </div>
        <div class="row" style="margin-top:12px">
          <input id="name" placeholder="Naziv (npr. mlijeko)" />
          <input id="qty" type="number" min="1" value="1" />
          <input id="exp" type="date" />
          <button id="save">Spremi (offline OK)</button>
        </div>
        <small id="hint"></small>
      </div>
    `
    });

    const video = document.querySelector('#video');
    const barcodeEl = document.querySelector('#barcode');
    const hint = document.querySelector('#hint');

    const startBtn = document.querySelector('#start');
    const stopBtn = document.querySelector('#stop');
    const saveBtn = document.querySelector('#save');

    startBtn.onclick = async () => {
        startBtn.disabled = true;
        try {
            scannerCtl = await startScanner(video, (code) => {
                barcodeEl.value = code;
                hint.textContent = ' Barkod očitan (BarcodeDetector).';
            });

            stopBtn.disabled = false;

            if (scannerCtl.mode === 'manual') {
                hint.textContent = 'ℹ BarcodeDetector nije podržan — koristi ručni unos (graceful degradation).';
            }
        } catch {
            startBtn.disabled = false;
            hint.textContent = ' Kamera nije dostupna. Možeš ručno unijeti barkod.';
        }
    };

    stopBtn.onclick = () => {
        if (scannerCtl) { scannerCtl.stop(); scannerCtl = null; }
        stopBtn.disabled = true;
        startBtn.disabled = false;
        hint.textContent = '';
    };

    saveBtn.onclick = async () => {
        const item = {
            id: uuid(),
            barcode: barcodeEl.value.trim(),
            name: document.querySelector('#name').value.trim(),
            qty: Number(document.querySelector('#qty').value || 1),
            exp: document.querySelector('#exp').value || ''
        };

        await putItem(item);
        await requestSync();

        location.hash = '#home';
    };
}

async function renderSettings() {
    app.innerHTML = layout({
        title: 'Settings',
        content: `
      ${nav('settings')}
      <div class="card">
        <p>Push notifikacije (nakon sync-a).</p>
        <button id="push">Enable push</button>
        <div id="pushStatus" style="margin-top:10px"></div>
      </div>
    `
    });

    document.querySelector('#push').onclick = async () => {
        const el = document.querySelector('#pushStatus');
        try {
            const res = await enablePush();
            el.textContent = res.ok ? ' Push omogućen.' : ` Push nije dostupan: ${res.reason}`;
        } catch {
            document.querySelector('#pushStatus').textContent = ' Ne mogu uključiti push (provjeri dozvole i VAPID keys).';
        }
    };
}

(async function init() {
    await registerSW();

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', (e) => {
            if (e.data?.type === 'SYNC_DONE') route();
        });
    }

    window.addEventListener('hashchange', route);
    route();
})();
