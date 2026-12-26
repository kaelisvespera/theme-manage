import { T as __xT } from "./textTable.js?v=2.9.3";
export const families = [
    [__xT("qzuDip7B"), __xT("QCJU7b"), __xT("5uRU7b")], [__xT("7EX6H8EZF0x"), __xT("GNDUAPG5"), __xT("V1JU7b"), __xT("glSU7b")],
    [__xT("a7XPip7B"), __xT("_1RU7b"), __xT("CUeU7b")], [__xT("Xwoqtp7B"), __xT("O15U7b")],
    [__xT("DXeAmQOYUiN"), __xT("9C2U7b"), __xT("3NoeaxG5")], [__xT("g5JAm8IZUiN"), __xT("VtVU7b"), __xT("d0RU7b")]
];
const filterNames = new Set(['', __xT("XxcGYB7U"), ...families.flat()]);
export const isColorFilter = name => filterNames.has(name);
export function classify(rgb) {
    if (!rgb)
        return __xT("XxcGYB7U");
    const [r, g, b] = rgb;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), delta = hi - lo;
    const light = (hi + lo) / 2;
    if (delta < 14 || hi < 32) {
        return light >= 232 ? __xT("9C2U7b") : light >= 157 ? __xT("3NoeaxG5") : light >= 62 ? __xT("VtVU7b") : __xT("d0RU7b");
    }
    const hue = ((hi === r ? (g - b) / delta : hi === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60 + 360) % 360;
    if (hue < 16 || hue >= 345)
        return light >= 163 ? __xT("QCJU7b") : __xT("5uRU7b");
    if (hue < 68)
        return light < 106 ? __xT("glSU7b") : light >= 186 && delta < 120 ? __xT("V1JU7b") : __xT("GNDUAPG5");
    if (hue < 178)
        return __xT("_1RU7b");
    if (hue < 254)
        return __xT("CUeU7b");
    return hue < 310 ? __xT("O15U7b") : __xT("QCJU7b");
}
function dominant(samples) {
    const groups = new Map();
    for (const [rgb, weight] of samples) {
        if (!rgb || rgb[3] < 16)
            continue;
        const key = classify(rgb);
        const delta = Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]);
        const group = groups.get(key) || { rgb, score: 0 };
        group.score += weight * (0.35 + rgb[3] / 255) * (1 + delta / 70);
        groups.set(key, group);
    }
    let best;
    for (const group of groups.values())
        if (!best || best.score < group.score)
            best = group;
    return best?.rgb || null;
}
const colors = new Map();
let pen;
function parse(value) {
    if (typeof value !== 'string' || value.length > 96 || !/^(?:#[a-f\d]{3,8}|(?:rgba?|hsla?)\([\d.,%+\s/\-]+\))$/i.test(value.trim()))
        return null;
    if (colors.has(value))
        return colors.get(value);
    const hex = value.trim().match(/^#([a-f\d]{6})([a-f\d]{2})?$/i);
    const rgba = value.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([.\d]+)\s*)?\)$/i);
    let rgb;
    if (hex)
        rgb = (hex[1] + (hex[2] || 'ff')).match(/../g).map(s => parseInt(s, 16));
    else if (rgba)
        rgb = [...rgba.slice(1, 4).map(Number), Math.round(255 * Number(rgba[4] ?? 1))];
    else if (CSS.supports('color', value)) {
        if (!pen) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            pen = canvas.getContext('2d', { willReadFrequently: true });
        }
        if (pen) {
            pen.clearRect(0, 0, 1, 1);
            pen.fillStyle = value;
            pen.fillRect(0, 0, 1, 1);
            rgb = Array.from(pen.getImageData(0, 0, 1, 1).data);
        }
    }
    if (!rgb?.every(v => v >= 0 && v <= 255))
        return null;
    if (colors.size >= 1024)
        colors.clear();
    colors.set(value, rgb);
    return rgb;
}
export function palette(theme = {}) {
    const background = parse(theme.chat_tint_color) || parse(theme.blur_tint_color);
    const user = parse(theme.user_mes_blur_tint_color);
    const bot = parse(theme.bot_mes_blur_tint_color);
    const quote = parse(theme.quote_text_color) || parse(theme.em_text_color);
    const main = parse(theme.main_text_color);
    const rgb = dominant([[background, 3], [user, 2], [bot, 2], [quote, 1.5], [main, 1]]);
    return { rgb, background, user, bot, quote, main };
}
export function sampleImage(image) {
    const sample = document.createElement('canvas');
    sample.width = sample.height = 24;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    if (!ctx)
        return null;
    ctx.drawImage(image, 0, 0, 24, 24);
    const pixels = ctx.getImageData(0, 0, 24, 24).data;
    const samples = [];
    for (let i = 0; i < pixels.length; i += 4)
        samples.push([Array.from(pixels.subarray(i, i + 4)), 1]);
    return dominant(samples);
}
