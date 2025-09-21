import { CATEGORY_DEFINITIONS } from './constants.js';
import { toTurkishUpper } from './utils.js';

const DATABASE_URL = 'data/database.json';

const dataStore = {};
const lookupStore = {};
let availableCategories = [];
let initialised = false;

function normaliseEntry(value) {
    if (value === null || value === undefined) {
        return '';
    }
    return toTurkishUpper(String(value));
}

export async function initData() {
    if (initialised) {
        return;
    }

    const response = await fetch(DATABASE_URL);
    if (!response.ok) {
        throw new Error('Veri dosyası yüklenemedi: ' + response.status);
    }

    const database = await response.json();

    Object.entries(CATEGORY_DEFINITIONS).forEach(function ([categoryKey, meta]) {
        const segment = database[meta.source] || {};
        const words = [];
        Object.values(segment).forEach(function (group) {
            if (Array.isArray(group)) {
                group.forEach(function (entry) {
                    const normalised = normaliseEntry(entry);
                    if (normalised) {
                        words.push(normalised);
                    }
                });
            }
        });
        const unique = Array.from(new Set(words));
        dataStore[categoryKey] = unique;
        lookupStore[categoryKey] = new Set(unique);
    });

    availableCategories = Object.keys(CATEGORY_DEFINITIONS).filter(function (key) {
        return dataStore[key] && dataStore[key].length;
    });

    initialised = true;
}

export function getAvailableCategories() {
    return availableCategories.slice();
}

export function isValidWord(category, value) {
    if (!category || !value) {
        return false;
    }
    const lookup = lookupStore[category];
    if (!lookup) {
        return false;
    }
    const normalised = normaliseEntry(value);
    return lookup.has(normalised);
}

export function getRandomEntry(category) {
    const list = dataStore[category];
    if (!list || !list.length) {
        return null;
    }
    return list[Math.floor(Math.random() * list.length)];
}

export function getAllWords(category) {
    return dataStore[category] ? dataStore[category].slice() : [];
}

export function getDisplayName(category) {
    return CATEGORY_DEFINITIONS[category] ? CATEGORY_DEFINITIONS[category].displayName : category;
}
