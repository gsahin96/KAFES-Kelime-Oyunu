import { STORAGE_KEYS } from './constants.js';

function safeParse(raw, fallback) {
    if (!raw) {
        return fallback;
    }
    try {
        return JSON.parse(raw);
    } catch (err) {
        console.warn('JSON parse hatası', err);
        return fallback;
    }
}

export function loadSettings() {
    return safeParse(localStorage.getItem(STORAGE_KEYS.SETTINGS), null);
}

export function saveSettings(settings) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadPlayers() {
    return safeParse(localStorage.getItem(STORAGE_KEYS.PLAYERS), []);
}

export function savePlayers(players) {
    localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(players));
}

export function loadPendingWords() {
    return safeParse(localStorage.getItem(STORAGE_KEYS.PENDING), []);
}

export function savePendingWords(words) {
    localStorage.setItem(STORAGE_KEYS.PENDING, JSON.stringify(words));
}

export function clearAllPersistent() {
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
    localStorage.removeItem(STORAGE_KEYS.PLAYERS);
    localStorage.removeItem(STORAGE_KEYS.PENDING);
}
