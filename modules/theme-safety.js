import { T as __xT, R as __xR } from "./textTable.js?v=2.8.16";
const invalid = /[\\/:*?"<>|\x00-\x1f\x80-\x9f]/g;
const encoder = new TextEncoder();
export function fileKey(name) {
    const filename = (name + '.json').replace(invalid, '');
    if (encoder.encode(filename).length <= 255)
        return filename.normalize('NFC').toUpperCase();
    let key = '', bytes = 0;
    for (const char of filename) {
        bytes += encoder.encode(char).length;
        if (bytes > 255)
            break;
        key += char;
    }
    return key.normalize('NFC').toUpperCase();
}
export function checkName(name) {
    if (typeof name !== 'string' || !name || name !== name.trim() || name.replace(invalid, '') !== name
        || /[. ]$/.test(name) || __xR("FRuDJMchM1Vy7NhGi09zhmDxx5wdy-YiZMWGci9vLtfBfJ2HPZxtq5FQmeCCuvU4_SzeeEQgh1qEYsp-fAvpnk7ybW3tKdMst4wckps27-aCVQzgZMjdQzr3rzcEJwV2dGjkF3UWyBN", "i").test(name)
        || encoder.encode(name + '.json').length > 255 || name in Object.prototype
        || (name.isWellFormed && !name.isWellFormed())) {
        throw new Error(__xT("jHQjCipROTKQjGv7-kO6QjSZ5bM1Dasscz1-PKW5pgrAz0oGGPATDSlj4TCMqa"));
    }
    return fileKey(name);
}
export function indexCatalog(themes) {
    if (!Array.isArray(themes))
        throw new Error(__xT("ePk5oPMPgy5Bi4caVvNCSaenZUnaAHJgnZa"));
    const index = new Map();
    for (const t of themes) {
        const name = t?.name;
        if (typeof name !== 'string' || !name.trim())
            throw new Error(__xT("ePk5oPMPgyWbz3GYI4UHk0K_8cGXZ22PAQu"));
        const key = fileKey(name);
        index.set(key, index.has(key) ? null : t);
    }
    return index;
}
export function checkTarget(index, name, existing) {
    const item = index.get(checkName(name));
    if (existing ? item?.name !== name : item !== undefined) {
        throw new Error(existing ? __xT("YIQpgRBnVPAZFRznLhXIwsAJbGWMnqJeYwP") : __xT("FQdU0DHhcuD2EdJ6zja1iTuMIvxTmnkJzKUsJx_YpL9"));
    }
    return item;
}
export function planImport(themes, catalog) {
    const disk = indexCatalog(catalog);
    const incoming = indexCatalog(themes);
    const accepted = [], skipped = [], overwrites = [];
    for (const t of themes) {
        try {
            checkTarget(incoming, t.name, true);
            const existing = disk.has(fileKey(t.name));
            checkTarget(disk, t.name, existing);
            if (existing)
                overwrites.push(t.name);
            accepted.push(t);
        }
        catch {
            skipped.push(t.name);
        }
    }
    return { accepted, skipped, overwrites };
}
function sameContent(a, b) {
    if (a === b)
        return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
        return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameContent(a[k], b[k]));
}
function withoutTime(theme) {
    const { mtime, ...content } = theme;
    return content;
}
export async function mutateThemes(changes, { read, save, remove, pool }) {
    let catalog = await read();
    let disk = indexCatalog(catalog);
    const initialSize = catalog.length;
    const targets = new Set(), sources = new Set();
    const work = changes.map(({ from, to }) => {
        const source = checkTarget(disk, from, true);
        if (sources.has(from))
            throw new Error(__xT("WW20wmnft4Rwhe4V"));
        sources.add(from);
        if (to === null)
            return { from, source, to };
        checkTarget(disk, to, false);
        const key = fileKey(to);
        if (targets.has(key))
            throw new Error(__xT("J-rYb3bFa8SX5hjXMM5NNl68u5grSbCKClU7Yy32"));
        targets.add(key);
        const payload = { ...withoutTime(source), name: to };
        if (Object.hasOwn(payload, 'value'))
            payload.value = to;
        return { from, to, source, payload };
    });
    let ready = work;
    if (targets.size) {
        const writes = await pool(3, work, t => t.payload ? save(t.payload) : true);
        catalog = await read();
        disk = indexCatalog(catalog);
        ready = work.filter(({ from, to, payload, source }, i) => {
            const result = writes[i];
            const current = disk.get(fileKey(from));
            const saved = to && disk.get(fileKey(to));
            return result.status === 'fulfilled' && result.value === true
                && current && sameContent(withoutTime(source), withoutTime(current))
                && (!payload || (saved && sameContent(payload, withoutTime(saved))));
        });
    }
    const deletes = await pool(3, ready, t => remove(t.from));
    if (ready.length) {
        catalog = await read();
        disk = indexCatalog(catalog);
    }
    if (!catalog.length && (ready.length < initialSize || targets.size)) {
        throw new Error(__xT("ir624hfO3tpivSe4c_699ZWMIvxbjZUGjyeGXduAQFb"));
    }
    const done = ready.filter(({ from, to }, i) => deletes[i].status === 'fulfilled' && deletes[i].value === true
        && !disk.has(fileKey(from)) && (!to || disk.get(fileKey(to))?.name === to));
    return { catalog, done, failed: work.length - done.length };
}
