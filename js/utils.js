export function shuffle(array) {
    const clone = array.slice();
    for (let i = clone.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = clone[i];
        clone[i] = clone[j];
        clone[j] = temp;
    }
    return clone;
}

export function randomItem(array) {
    return array[Math.floor(Math.random() * array.length)];
}

export function toTurkishUpper(value) {
    return value.trim().toLocaleUpperCase('tr-TR');
}

export function matchesLetter(word, letter) {
    if (!word) {
        return false;
    }
    const normalized = toTurkishUpper(word);
    return normalized.indexOf(letter) === 0;
}

export function formatTimer(value) {
    return value < 10 ? '0' + value : String(value);
}

export function nowSeconds() {
    return Math.floor(Date.now() / 1000);
}

export function createId(prefix) {
    const base = prefix || 'id';
    return base + '-' + Math.random().toString(36).slice(2, 10);
}

export function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function debounce(fn, delay) {
    var wait = typeof delay === 'number' ? delay : 200;
    var timer = null;
    return function debounced() {
        var args = Array.prototype.slice.call(arguments);
        if (timer) {
            clearTimeout(timer);
        }
        timer = setTimeout(function callFn() {
            fn.apply(null, args);
        }, wait);
    };
}
