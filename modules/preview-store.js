import { T as __xT } from "./textTable.js?v=2.9.2";
import { sampleImage } from "./theme-palette.js?v=2.9.2";
const database = 'TM-Local-Theme-Cards';
const legacyDatabase = 'ThemeManagerPreviewImages';
const images = 'previewImages';
const meta = 'swatches';
const transferLimit = 48 * 1024 * 1024;
function connect(legacy = false) {
    return new Promise((resolve, reject) => {
        let blocked = false;
        const req = indexedDB.open(legacy ? legacyDatabase : database);
        req.onupgradeneeded = () => {
            if (legacy) {
                req.transaction.abort();
                return;
            }
            req.result.createObjectStore(images);
            req.result.createObjectStore(meta);
        };
        req.onblocked = () => {
            blocked = true;
            reject(new Error(__xT("bOKtt8gXfWuqLTEeo_zrSTlS1G8O5nOCU0q0RoTQlA8xmb")));
        };
        req.onsuccess = () => {
            const db = req.result;
            if (blocked)
                return db.close();
            db.onversionchange = () => db.close();
            resolve(db);
        };
        req.onerror = () => reject(new Error(legacy ? __xT("_IJzVM-ZI1ibVCmlI-D8p4Mhx4b") : __xT("pTJ-6bKB7GXKYqsjc9jmPXHvMvFI7b")));
    });
}
async function access(stores, mode, run, legacy = false) {
    const db = await connect(legacy);
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(stores, mode);
            let result;
            tx.oncomplete = () => resolve(result?.result);
            tx.onabort = () => reject(tx.error || new Error(__xT("WzJkBluL9jNZ78lEr9t")));
            try {
                result = run(name => tx.objectStore(name));
            }
            catch (e) {
                tx.abort();
                reject(e);
            }
        });
    }
    finally {
        db.close();
    }
}
export async function metadata() {
    const rows = await access(meta, 'readonly', store => store(meta).getAll());
    return new Map(rows.map(row => [row.name, row]));
}
export async function readImages(names, legacy = false) {
    const found = new Map();
    await access(images, 'readonly', store => {
        for (const name of names) {
            const req = store(images).get(name);
            req.onsuccess = () => {
                if (req.result instanceof Blob)
                    found.set(name, req.result);
            };
        }
    }, legacy);
    return found;
}
export function writeImages(entries) {
    return access([images, meta], 'readwrite', store => {
        for (const [name, entry] of entries) {
            if (!entry) {
                store(images).delete(name);
                store(meta).delete(name);
            }
            else {
                store(images).put(entry.blob, name);
                store(meta).put({ name, size: entry.blob.size, rgb: entry.rgb }, name);
            }
        }
    });
}
export function remapImages(changes) {
    return access([images, meta], 'readwrite', store => {
        for (const { from, to } of changes) {
            for (const key of [images, meta]) {
                const table = store(key);
                const read = table.get(from);
                read.onsuccess = () => {
                    if (read.result == null)
                        return;
                    if (to)
                        table.add(key === meta ? { ...read.result, name: to } : read.result, to);
                    table.delete(from);
                };
            }
        }
    });
}
export async function thumbnail(file) {
    if (!(file instanceof Blob) || !/^image\/(png|jpe?g|webp)$/i.test(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error(__xT("T2jeOjisOgE6LEtQ9qeOMbMrf48bQjlBmMAe2vANDHulOjPyfShE91wP-6YLV7Xl8moo47C_VaL28vDnVlm"));
    }
    const img = new Image();
    const url = URL.createObjectURL(file);
    try {
        img.src = url;
        await img.decode();
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h || w * h > 32000000)
            throw new Error(__xT("t1syUdFPjruqT1j7"));
        const scale = Math.min(1, 640 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
        if (!blob)
            throw new Error(__xT("twuAtfi9YCuDNi8XkTVIwbG7UTa"));
        return { blob, rgb: sampleImage(canvas) };
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
function dataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
    });
}
export async function exportPreviews(names, info) {
    if (!names.length)
        throw new Error(__xT("HiPihaXT-IF6SIOMqZhwB3aZ"));
    const bytes = names.reduce((sum, name) => sum + (info.get(name)?.size || 0), 0);
    if (bytes > transferLimit / 1.5)
        throw new Error(__xT("RvQRsOUP-Ch1htR3DmyawxTJvp1s4ij4"));
    const data = Object.create(null);
    for (let i = 0; i < names.length; i += 8) {
        const batch = await readImages(names.slice(i, i + 8));
        for (const [name, blob] of batch)
            data[name] = await dataURL(blob);
    }
    if (Object.keys(data).length !== names.length)
        throw new Error(__xT("pSluO49Epx-lWi5vfAPzQn625XpgSr4dOd7V8YTG"));
    const blob = new Blob([JSON.stringify({ __previewImagesBackupV1: data })], { type: 'application/json' });
    if (blob.size > transferLimit)
        throw new Error(__xT("CxxLAPaGEZ0r7YT-ar8"));
    const a = document.createElement('a');
    a.download = 'theme-previews.json';
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function fromDataURL(src) {
    if (typeof src !== 'string' || src.length > 12000000)
        throw new Error(__xT("t1syUdMCP4k-1b7m"));
    const head = /^data:(image\/(?:webp|png|jpe?g));base64,/i.exec(src);
    if (!head)
        throw new Error(__xT("KjPyn_mtijNuDQGDUqP"));
    const raw = atob(src.slice(head[0].length));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++)
        bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: head[1] });
}
export async function sourceImages(file) {
    if (!file) {
        const names = await access(images, 'readonly', store => store(images).getAllKeys(), true);
        return { names, read: async (name) => (await readImages([name], true)).get(name) };
    }
    if (file.size > transferLimit)
        throw new Error(__xT("PQWQdXQCdvlOHN2ZJqawarkGK_AEniMmVdoN_ujrt3b"));
    const backup = JSON.parse(await file.text());
    const data = backup?.__previewImagesBackupV1 ?? backup?.settings?.__previewImagesBackupV1 ?? backup?.images;
    if (!data || typeof data !== 'object' || Array.isArray(data))
        throw new Error(__xT("z42HyB-yJfgl-mMHoDUbKz0soYcBBb"));
    return { names: Object.keys(data), read: name => fromDataURL(data[name]) };
}
