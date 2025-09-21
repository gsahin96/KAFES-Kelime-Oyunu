export const TURKISH_ALPHABET = [
    'A','B','C','Ç','D','E','F','G','H','I','İ','J','K','L','M','N','O','Ö','P','R','S','Ş','T','U','Ü','V','Y','Z'
];

export const CATEGORY_DEFINITIONS = {
    names: { displayName: 'İsimler', source: 'İsim' },
    animals: { displayName: 'Hayvanlar', source: 'Hayvan' },
    plants: { displayName: 'Bitkiler', source: 'Bitki' },
    objects: { displayName: 'Eşyalar', source: 'Eşya' },
    professions: { displayName: 'Meslekler', source: 'Meslek' },
    locations: { displayName: 'Ülke/Şehir/İlçe', source: 'Ülke/Şehir/İlçe' }
};

export const STORAGE_KEYS = {
    SETTINGS: 'kafes_settings',
    PLAYERS: 'kafes_players',
    PENDING: 'kafes_pending_words'
};

export const GAME_PHASE = {
    IDLE: 'idle',
    ROUND_PREP: 'round_prep',
    ROUND_ACTIVE: 'round_active',
    PAUSED: 'paused',
    ROUND_END: 'round_end',
    MATCH_END: 'match_end',
    GAME_OVER: 'game_over'
};

export const MODES = {
    SINGLE: 'single',
    MULTI: 'multi'
};

export const TIMER_OPTIONS = [5, 10, 15];
export const POINT_OPTIONS = [5, 7, 10];
