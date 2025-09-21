import { TURKISH_ALPHABET, CATEGORY_DEFINITIONS, GAME_PHASE, MODES } from './constants.js';
import { shuffle, randomItem, toTurkishUpper, matchesLetter, downloadJson, createId } from './utils.js';
import { initData, getAvailableCategories, isValidWord, getDisplayName } from './data.js';
import { loadSettings, saveSettings, loadPlayers, savePlayers, loadPendingWords, savePendingWords, clearAllPersistent } from './storage.js';
import {
    gameState,
    resetGameState,
    setMode,
    setSettings,
    setupPlayers,
    reviveAllPlayers,
    markPlayerEliminated,
    incrementScore,
    getAlivePlayers,
    getPlayerById,
    setCurrentTurn,
    setRoundContext,
    setPhase,
    addUsedWord,
    resetUsedWords,
    setCycleOrder,
    nextFromCycle,
    refillCycle,
    removeFromCycle,
    setTimerHandle,
    clearTimer,
    setTimerEndsAt,
    setRoundNumber,
    incrementRound,
    setSingleScore,
    incrementSingleScore,
    getPlayerSummaries,
    getSettingsSnapshot,
    isMatchPointReached
} from './state.js';
import {
    showScreen,
    updateRoundInfo,
    renderScoreboard,
    renderStatusList,
    renderUsedWords,
    updateTimerDisplay,
    showOverlay,
    hideOverlay,
    buildPendingWordsTable,
    flashInputError,
    triggerCelebration,
    setMuteIndicator
} from './ui.js';
import { createSoundManager } from './sound.js';

const DEFAULT_TIMER = 10;
const DEFAULT_POINTS = 5;

let setupPlayerNames = [];
let sound = createSoundManager();
let pausedRemainingSeconds = 0;
let availableCategoryKeys = [];

const startSingleBtn = document.getElementById('start-single');
const startMultiBtn = document.getElementById('start-multi');
const muteToggleBtn = document.getElementById('mute-toggle');
const singleSetupForm = document.getElementById('single-setup-form');
const playerSetupForm = document.getElementById('player-setup-form');
const addPlayerBtn = document.getElementById('add-player');
const newPlayerInput = document.getElementById('new-player-name');
const playerListContainer = document.getElementById('player-list');
const manageDatabaseBtn = document.getElementById('manage-database');
const clearPersistedBtn = document.getElementById('clear-persisted');

const answerForm = document.getElementById('answer-form');
const answerInput = document.getElementById('answer-input');
const rollRoundBtn = document.getElementById('roll-round');
const pauseRoundBtn = document.getElementById('pause-round');

async function boot() {
    try {
        await initData();
    } catch (error) {
        console.error('Veri başlangıç hatası:', error);
        alert('Veritabanı yüklenirken bir hata oluştu. Lütfen sayfayı yenileyin.');
        return;
    }

    availableCategoryKeys = getAvailableCategories();
    if (!availableCategoryKeys.length) {
        console.warn('Veritabanında kategori bulunamadı.');
    }

    renderCategoryOptionsForForms(availableCategoryKeys);
    init();
}

function init() {
    bindEvents();
    loadPersistedData();
    showScreen('landing-screen');
    updateRoundInfo({ letter: '-', category: '-', player: '-' });
    updateTimerDisplay(0);
    renderUsedWords([]);
    setMuteIndicator(false);
    updateHostControls();
}

function bindEvents() {
    startSingleBtn.addEventListener('click', function () {
        showScreen('single-setup-screen');
    });

    startMultiBtn.addEventListener('click', function () {
        showScreen('player-setup-screen');
        newPlayerInput.focus();
    });

    document.querySelectorAll('[data-action="back"]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            showScreen('landing-screen');
        });
    });

    muteToggleBtn.addEventListener('click', function () {
        const muted = sound.toggleMute();
        setMuteIndicator(muted);
    });

    singleSetupForm.addEventListener('submit', function (event) {
        event.preventDefault();
        const settings = extractSettings(singleSetupForm);
        const validCategories = ensureValidCategories(settings.categories);
        if (!validCategories.length) {
            alert('En az bir kategori seçmelisiniz.');
            return;
        }
        settings.categories = validCategories;
        beginSingleGame(settings);
    });

    addPlayerBtn.addEventListener('click', handleAddPlayer);
    newPlayerInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleAddPlayer();
        }
    });

    playerSetupForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (setupPlayerNames.length < 2) {
            alert('Çok oyunculu mod için en az iki oyuncu ekleyin.');
            return;
        }
        const settings = extractSettings(playerSetupForm);
        const validCategories = ensureValidCategories(settings.categories);
        if (!validCategories.length) {
            alert('En az bir kategori seçmelisiniz.');
            return;
        }
        settings.categories = validCategories;
        beginMultiplayerGame(settings, setupPlayerNames.slice());
    });

    manageDatabaseBtn.addEventListener('click', openPendingWordsOverlay);

    clearPersistedBtn.addEventListener('click', function () {
        const confirmed = window.confirm('Kayıtlı ayarlar ve oyuncu isimleri silinsin mi?');
        if (!confirmed) {
            return;
        }
        clearAllPersistent();
        gameState.pendingWords = [];
        setupPlayerNames = [];
        renderSetupPlayers();
        const defaults = buildDefaultSettings();
        renderCategoryOptionsForForms(defaults.categories);
        applySettingsToForms(defaults);
        alert('Tüm yerel veriler temizlendi.');
    });

    answerForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (gameState.phase !== GAME_PHASE.ROUND_ACTIVE) {
            return;
        }
        const value = answerInput.value.trim();
        if (!value) {
            flashInputError(answerInput);
            return;
        }
        processAnswer(value);
    });

    rollRoundBtn.addEventListener('click', function () {
        if (gameState.phase === GAME_PHASE.ROUND_ACTIVE) {
            return;
        }
        if (gameState.mode === MODES.MULTI) {
            startMultiplayerRound();
        } else if (gameState.mode === MODES.SINGLE) {
            startSingleTurn();
        }
    });

    pauseRoundBtn.addEventListener('click', function () {
        if (gameState.phase === GAME_PHASE.ROUND_ACTIVE) {
            pauseRound();
        }
    });
}

function loadPersistedData() {
    const storedPlayers = loadPlayers();
    if (storedPlayers && Array.isArray(storedPlayers)) {
        setupPlayerNames = storedPlayers.slice(0, 8);
        renderSetupPlayers();
    }

    const storedSettings = loadSettings();
    const effectiveSettings = sanitizeSettings(storedSettings);
    renderCategoryOptionsForForms(effectiveSettings.categories);
    applySettingsToForms(effectiveSettings);
    saveSettings(effectiveSettings);

    const pending = loadPendingWords();
    if (pending && Array.isArray(pending)) {
        gameState.pendingWords = pending.slice();
    } else {
        gameState.pendingWords = [];
    }
}

function applySettingsToForms(settings) {
    const singleTimer = document.getElementById('single-timer');
    const multiTimer = document.getElementById('multi-timer');
    const pointsSelect = document.getElementById('points-to-win');

    singleTimer.value = String(settings.timer || DEFAULT_TIMER);
    multiTimer.value = String(settings.timer || DEFAULT_TIMER);
    pointsSelect.value = String(settings.pointsToWin || DEFAULT_POINTS);

    const selectedSet = new Set(settings.categories || []);
    document.querySelectorAll('input[type="checkbox"][name="categories"]').forEach(function (box) {
        box.checked = selectedSet.has(box.value);
    });
}

function extractSettings(form) {
    const formData = new FormData(form);
    const timer = parseInt(formData.get('timer') || DEFAULT_TIMER, 10);
    const points = parseInt(formData.get('points') || DEFAULT_POINTS, 10);
    const categories = [];
    form.querySelectorAll('input[type="checkbox"][name="categories"]:checked').forEach(function (box) {
        categories.push(box.value);
    });
    return {
        timer: timer,
        pointsToWin: points,
        categories: categories
    };
}

function renderSetupPlayers() {
    playerListContainer.innerHTML = '';
    setupPlayerNames.forEach(function (name, index) {
        const template = document.getElementById('player-row-template');
        const clone = document.importNode(template.content, true);
        clone.querySelector('.player-name').textContent = name;
        clone.querySelector('[data-action="remove"]').addEventListener('click', function () {
            setupPlayerNames.splice(index, 1);
            renderSetupPlayers();
            savePlayers(setupPlayerNames);
        });
        playerListContainer.appendChild(clone);
    });
}

function handleAddPlayer() {
    const value = newPlayerInput.value.trim();
    if (!value) {
        flashInputError(newPlayerInput);
        return;
    }
    if (setupPlayerNames.length >= 8) {
        alert('Maksimum 8 oyuncu eklenebilir.');
        return;
    }
    const exists = setupPlayerNames.some(function (name) {
        return name.toLocaleUpperCase('tr-TR') === value.toLocaleUpperCase('tr-TR');
    });
    if (exists) {
        alert('Bu isim zaten listede.');
        return;
    }
    setupPlayerNames.push(value);
    newPlayerInput.value = '';
    renderSetupPlayers();
    savePlayers(setupPlayerNames);
}

function beginSingleGame(settings) {
    saveSettings(settings);
    resetGameState();
    setMode(MODES.SINGLE);
    setSettings(settings);
    setupPlayers(['Sen']);
    if (gameState.players[0]) {
        setCurrentTurn(gameState.players[0].id);
        gameState.players[0].score = 0;
    }
    setSingleScore(0);
    resetUsedWords();
    renderUsedWords([]);
    refreshScoreAndStatus();
    setPhase(GAME_PHASE.IDLE);
    setRoundNumber(0);
    showScreen('game-screen');
    answerInput.value = '';
    setAnswerInputEnabled(false);
    updateRoundInfo({ letter: '-', category: '-', player: 'Sen' });
    updateHostControls();
    showOverlay({
        title: 'Hazırsanız Başlayalım',
        body: 'Başlamak için "Başlat" düğmesine basın.',
        actions: [
            {
                label: 'Başlat',
                onClick: function () {
                    hideOverlay();
                    startSingleTurn();
                }
            },
            {
                label: 'Menüye Dön',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    showScreen('landing-screen');
                }
            }
        ]
    });
}

function startSingleTurn() {
    if (!gameState.settings.categories.length) {
        alert('Kategori bulunamadı. Ayarları kontrol edin.');
        return;
    }
    resetUsedWords();
    renderUsedWords([]);
    const letter = randomItem(TURKISH_ALPHABET);
    const category = randomItem(gameState.settings.categories);
    setRoundContext(letter, category);
    setPhase(GAME_PHASE.ROUND_ACTIVE);
    answerInput.value = '';
    setAnswerInputEnabled(true);
    answerInput.focus();
    updateRoundInfo({ letter: letter, category: getDisplayName(category), player: 'Sen' });
    startTurnTimer(gameState.settings.timer);
    updateHostControls();
    sound.play('roll');
}

function beginMultiplayerGame(settings, names) {
    saveSettings(settings);
    savePlayers(names);
    resetGameState();
    setMode(MODES.MULTI);
    setSettings(settings);
    setupPlayers(names);
    reviveAllPlayers();
    setRoundNumber(0);
    resetUsedWords();
    renderUsedWords([]);
    refreshScoreAndStatus();
    setPhase(GAME_PHASE.IDLE);
    showScreen('game-screen');
    answerInput.value = '';
    setAnswerInputEnabled(false);
    updateRoundInfo({ letter: '-', category: '-', player: '-' });
    updateHostControls();
    showOverlay({
        title: 'Yeni Maç Hazır',
        body: 'Raundu başlatmak için "Zarı At" düğmesine basın.',
        actions: [
            {
                label: 'Zarı At',
                onClick: function () {
                    hideOverlay();
                    startMultiplayerRound();
                }
            },
            {
                label: 'Menüye Dön',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    showScreen('landing-screen');
                }
            }
        ]
    });
}

function startMultiplayerRound() {
    if (!gameState.settings.categories.length) {
        alert('Etkin kategori yok.');
        return;
    }
    reviveAllPlayers();
    refreshScoreAndStatus();
    resetUsedWords();
    renderUsedWords([]);
    const letter = randomItem(TURKISH_ALPHABET);
    const categoryKey = randomItem(gameState.settings.categories);
    setRoundContext(letter, categoryKey);
    incrementRound();
    const alive = getAlivePlayers();
    if (!alive.length) {
        alert('Aktif oyuncu yok.');
        return;
    }
    const firstPlayer = randomItem(alive);
    setCurrentTurn(firstPlayer.id);
    refreshScoreAndStatus();
    const remainingIds = alive
        .filter(function (player) { return player.id !== firstPlayer.id; })
        .map(function (player) { return player.id; });
    setCycleOrder(shuffle(remainingIds));
    setPhase(GAME_PHASE.ROUND_ACTIVE);
    answerInput.value = '';
    setAnswerInputEnabled(true);
    answerInput.focus();
    updateRoundInfo({ letter: letter, category: getDisplayName(categoryKey), player: firstPlayer.name });
    startTurnTimer(gameState.settings.timer);
    updateHostControls();
    sound.play('roll');
}

function setAnswerInputEnabled(active) {
    answerInput.disabled = !active;
    document.getElementById('submit-answer').disabled = !active;
}

function startTurnTimer(duration) {
    clearTimer();
    const seconds = Math.max(1, duration);
    const endTime = Date.now() + seconds * 1000;
    setTimerEndsAt(endTime);
    updateTimerDisplay(seconds);
    let lastShown = seconds;
    const handle = setInterval(function () {
        const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
        if (remaining !== lastShown) {
            updateTimerDisplay(remaining);
            if (remaining <= 3 && remaining > 0) {
                sound.play('tick');
            }
            lastShown = remaining;
        }
        if (Date.now() >= endTime) {
            clearTimer();
            updateTimerDisplay(0);
            onTimerExpired();
        }
    }, 200);
    setTimerHandle(handle);
}

function onTimerExpired() {
    if (gameState.phase !== GAME_PHASE.ROUND_ACTIVE) {
        return;
    }
    sound.play('timeout');
    if (gameState.mode === MODES.SINGLE) {
        finishSingleRun('Süre doldu.');
    } else {
        handleElimination('Süre doldu.');
    }
}

function processAnswer(rawValue) {
    const normalized = toTurkishUpper(rawValue);
    const letter = gameState.currentLetter;
    const categoryKey = gameState.currentCategory;

    if (!matchesLetter(normalized, letter)) {
        flashInputError(answerInput);
        sound.play('incorrect');
        if (gameState.mode === MODES.SINGLE) {
            finishSingleRun('Kelime ' + letter + ' harfi ile başlamıyor.');
        } else {
            handleElimination('Kelime ' + letter + ' harfi ile başlamıyor.');
        }
        return;
    }

    if (!isValidWord(categoryKey, normalized)) {
        flashInputError(answerInput);
        sound.play('incorrect');
        if (gameState.mode === MODES.SINGLE) {
            finishSingleRun('Kelime veritabanında bulunamadı.');
        } else {
            handleElimination('Kelime veritabanında bulunamadı.');
        }
        recordPendingWord(normalized, categoryKey, 'Veritabanında yok');
        return;
    }

    const alreadyUsed = gameState.usedWords.some(function (entry) {
        return entry.word === normalized && entry.categoryKey === categoryKey;
    });
    if (alreadyUsed) {
        flashInputError(answerInput);
        sound.play('incorrect');
        if (gameState.mode === MODES.SINGLE) {
            finishSingleRun('Kelime bu turda kullanılmıştı.');
        } else {
            handleElimination('Kelime bu turda kullanılmıştı.');
        }
        return;
    }

    handleCorrectAnswer(normalized);
}

function handleCorrectAnswer(word) {
    const categoryKey = gameState.currentCategory;
    const displayCategory = getDisplayName(categoryKey);
    const player = getPlayerById(gameState.currentPlayerId);
    addUsedWord({
        id: createId('used'),
        word: word,
        player: player ? player.name : '-',
        category: displayCategory,
        categoryKey: categoryKey
    });
    renderUsedWords(gameState.usedWords);
    sound.play('correct');
    answerInput.value = '';

    if (gameState.mode === MODES.SINGLE) {
        incrementSingleScore();
        if (gameState.players[0]) {
            gameState.players[0].score = gameState.singleScore;
        }
        refreshScoreAndStatus();
        clearTimer();
        setAnswerInputEnabled(false);
        updateHostControls();
        setTimeout(function () {
            startSingleTurn();
        }, 600);
        return;
    }

    moveToNextPlayer();
}

function moveToNextPlayer() {
    const alive = getAlivePlayers();
    if (alive.length <= 1) {
        declareRoundWinner(alive[0], 'Diğer oyuncular elendi.');
        return;
    }

    let nextId = obtainNextPlayerId();
    if (!nextId) {
        const aliveIds = alive.map(function (player) { return player.id; });
        let filtered = aliveIds.filter(function (id) { return id !== gameState.currentPlayerId; });
        if (!filtered.length) {
            filtered = aliveIds;
        }
        setCycleOrder(shuffle(filtered));
        nextId = obtainNextPlayerId();
    }

    let nextPlayer = getPlayerById(nextId);
    if (!nextPlayer) {
        nextPlayer = alive[0];
    }
    setCurrentTurn(nextPlayer.id);
    refreshScoreAndStatus();
    updateRoundInfo({ player: nextPlayer.name });
    startTurnTimer(gameState.settings.timer);
    updateHostControls();
}

function obtainNextPlayerId() {
    let nextId = nextFromCycle();
    while (nextId && !isPlayerAlive(nextId)) {
        nextId = nextFromCycle();
    }
    if (!nextId) {
        refillCycle([]);
        return null;
    }
    return nextId;
}

function isPlayerAlive(playerId) {
    const player = getPlayerById(playerId);
    return player ? player.alive : false;
}

function handleElimination(reason) {
    const currentId = gameState.currentPlayerId;
    if (!currentId) {
        return;
    }
    markPlayerEliminated(currentId);
    sound.play('eliminated');
    removeFromCycle(currentId);
    setCurrentTurn(null);
    refreshScoreAndStatus();

    const alive = getAlivePlayers();
    if (!alive.length) {
        finishRoundWithoutWinner(reason);
        return;
    }
    if (alive.length === 1) {
        declareRoundWinner(alive[0], reason);
        return;
    }

    moveToNextPlayer();
    answerInput.value = '';
}

function declareRoundWinner(player, reason) {
    clearTimer();
    setPhase(GAME_PHASE.ROUND_END);
    setAnswerInputEnabled(false);
    if (player) {
        setCurrentTurn(player.id);
        incrementScore(player.id);
    } else {
        setCurrentTurn(null);
    }
    refreshScoreAndStatus();
    sound.play('roundWin');
    triggerCelebration('round');
    updateHostControls();

    let bodyText = player ? player.name + ' raundu kazandı.' : 'Raund sona erdi.';
    if (reason) {
        bodyText += ' (' + reason + ')';
    }

    if (isMatchPointReached()) {
        handleMatchVictory(player);
        return;
    }

    showOverlay({
        title: 'Raund Bitti',
        body: bodyText,
        actions: [
            {
                label: 'Sonraki Raund',
                onClick: function () {
                    hideOverlay();
                    prepareNextRound();
                }
            },
            {
                label: 'Ara Ver',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    setPhase(GAME_PHASE.IDLE);
                    updateHostControls();
                }
            }
        ]
    });
}

function prepareNextRound() {
    setPhase(GAME_PHASE.IDLE);
    setCurrentTurn(null);
    resetUsedWords();
    renderUsedWords([]);
    reviveAllPlayers();
    refreshScoreAndStatus();
    updateRoundInfo({ letter: '-', category: '-', player: '-' });
    updateHostControls();
    startMultiplayerRound();
}

function finishRoundWithoutWinner(reason) {
    clearTimer();
    setPhase(GAME_PHASE.ROUND_END);
    setAnswerInputEnabled(false);
    setCurrentTurn(null);
    refreshScoreAndStatus();
    updateHostControls();
    sound.play('incorrect');
    showOverlay({
        title: 'Raund İptal',
        body: 'Tüm oyuncular elendi. ' + reason,
        actions: [
            {
                label: 'Yeni Raund',
                onClick: function () {
                    hideOverlay();
                    prepareNextRound();
                }
            },
            {
                label: 'Menü',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    showScreen('landing-screen');
                }
            }
        ]
    });
}

function handleMatchVictory(player) {
    clearTimer();
    setPhase(GAME_PHASE.MATCH_END);
    setAnswerInputEnabled(false);
    setCurrentTurn(player ? player.id : null);
    updateHostControls();
    sound.play('matchWin');
    triggerCelebration('match');

    const body = document.createElement('div');
    const summaryText = document.createElement('p');
    summaryText.textContent = (player ? player.name : 'Bir oyuncu') + ' hedef puana ulaştı!';
    body.appendChild(summaryText);
    const list = document.createElement('ul');
    list.style.listStyle = 'none';
    list.style.padding = '0';
    getPlayerSummaries().forEach(function (summary) {
        const li = document.createElement('li');
        li.textContent = summary.name + ': ' + summary.score + ' puan';
        list.appendChild(li);
    });
    body.appendChild(list);

    showOverlay({
        title: 'Maç Bitti',
        body: body,
        actions: [
            {
                label: 'Aynı Oyuncularla Devam',
                onClick: function () {
                    hideOverlay();
                    reviveAllPlayers();
                    gameState.players.forEach(function (p) { p.score = 0; });
                    setCurrentTurn(null);
                    resetUsedWords();
                    renderUsedWords([]);
                    refreshScoreAndStatus();
                    setPhase(GAME_PHASE.IDLE);
                    updateHostControls();
                    startMultiplayerRound();
                }
            },
            {
                label: 'Yeni Ayarlar',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    showScreen('player-setup-screen');
                }
            }
        ]
    });
}

function pauseRound() {
    if (gameState.phase !== GAME_PHASE.ROUND_ACTIVE) {
        return;
    }
    pausedRemainingSeconds = Math.max(0, Math.ceil((gameState.timerEndsAt - Date.now()) / 1000));
    clearTimer();
    setPhase(GAME_PHASE.PAUSED);
    setAnswerInputEnabled(false);
    updateHostControls();
    showOverlay({
        title: 'Raund Durdu',
        body: 'Devam etmek için sürdürün veya raundu iptal edin.',
        actions: [
            {
                label: 'Devam',
                onClick: function () {
                    hideOverlay();
                    resumeRound();
                }
            },
            {
                label: 'Raundu İptal Et',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    finishRoundWithoutWinner('Raund iptal edildi.');
                }
            }
        ]
    });
}

function resumeRound() {
    if (gameState.phase !== GAME_PHASE.PAUSED) {
        return;
    }
    setPhase(GAME_PHASE.ROUND_ACTIVE);
    setAnswerInputEnabled(true);
    answerInput.focus();
    const duration = pausedRemainingSeconds || gameState.settings.timer;
    startTurnTimer(duration);
    updateHostControls();
}

function finishSingleRun(reason) {
    clearTimer();
    setPhase(GAME_PHASE.GAME_OVER);
    setAnswerInputEnabled(false);
    updateHostControls();

    const body = document.createElement('div');
    const reasonP = document.createElement('p');
    reasonP.textContent = reason;
    body.appendChild(reasonP);
    const scoreP = document.createElement('p');
    scoreP.textContent = 'Skorunuz: ' + gameState.singleScore;
    body.appendChild(scoreP);

    showOverlay({
        title: 'Oyun Bitti',
        body: body,
        actions: [
            {
                label: 'Tekrar Dene',
                onClick: function () {
                    hideOverlay();
                    beginSingleGame(getSettingsSnapshot());
                }
            },
            {
                label: 'Menü',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                    showScreen('landing-screen');
                }
            }
        ]
    });
}

function recordPendingWord(word, categoryKey, reason) {
    if (!word) {
        return;
    }
    const categoryName = getDisplayName(categoryKey);
    const exists = gameState.pendingWords.some(function (item) {
        return item.word === word && item.category === categoryName;
    });
    if (exists) {
        return;
    }
    const entry = {
        id: createId('pending'),
        word: word,
        category: categoryName,
        reason: reason || ''
    };
    gameState.pendingWords.push(entry);
    savePendingWords(gameState.pendingWords);
}

function openPendingWordsOverlay() {
    const table = buildPendingWordsTable(gameState.pendingWords, function (id) {
        gameState.pendingWords = gameState.pendingWords.filter(function (entry) {
            return entry.id !== id;
        });
        savePendingWords(gameState.pendingWords);
        hideOverlay();
        openPendingWordsOverlay();
    });
    showOverlay({
        title: 'Bekleyen Kelimeler',
        body: table,
        actions: [
            {
                label: 'JSON Olarak Dışa Aktar',
                onClick: function () {
                    downloadJson('kafes-pending-words.json', gameState.pendingWords);
                }
            },
            {
                label: 'Kapat',
                className: 'secondary',
                onClick: function () {
                    hideOverlay();
                }
            }
        ]
    });
}

function refreshScoreAndStatus() {
    renderScoreboard(getPlayerSummaries(), gameState.currentPlayerId);
    renderStatusList(getPlayerSummaries(), gameState.currentPlayerId);
}

function updateHostControls() {
    const isActive = gameState.phase === GAME_PHASE.ROUND_ACTIVE;
    rollRoundBtn.disabled = isActive;
    pauseRoundBtn.disabled = !isActive;
}

function renderCategoryOptionsForForms(selectedKeys) {
    renderCategoryOptions('single-category-options', selectedKeys);
    renderCategoryOptions('multi-category-options', selectedKeys);
}

function renderCategoryOptions(containerId, selectedKeys) {
    const container = document.getElementById(containerId);
    if (!container) {
        return;
    }
    container.innerHTML = '';
    if (!availableCategoryKeys.length) {
        const info = document.createElement('p');
        info.textContent = 'Kategori bulunamadı.';
        container.appendChild(info);
        return;
    }
    const selectedSet = new Set(selectedKeys || availableCategoryKeys);
    availableCategoryKeys.forEach(function (key) {
        const definition = CATEGORY_DEFINITIONS[key];
        const label = document.createElement('label');
        label.className = 'category-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'categories';
        checkbox.value = key;
        checkbox.checked = selectedSet.has(key);
        label.appendChild(checkbox);
        const text = document.createElement('span');
        text.textContent = definition ? definition.displayName : key;
        label.appendChild(text);
        container.appendChild(label);
    });
}

function ensureValidCategories(categories) {
    if (!Array.isArray(categories)) {
        return availableCategoryKeys.slice();
    }
    const filtered = categories.filter(function (key) {
        return availableCategoryKeys.indexOf(key) >= 0;
    });
    if (filtered.length) {
        return filtered;
    }
    return availableCategoryKeys.slice();
}

function sanitizeSettings(settings) {
    const sanitized = {
        timer: DEFAULT_TIMER,
        pointsToWin: DEFAULT_POINTS,
        categories: availableCategoryKeys.slice()
    };
    if (settings) {
        if (typeof settings.timer === 'number') {
            sanitized.timer = settings.timer;
        }
        if (typeof settings.pointsToWin === 'number') {
            sanitized.pointsToWin = settings.pointsToWin;
        }
        sanitized.categories = ensureValidCategories(settings.categories);
    }
    return sanitized;
}

function buildDefaultSettings() {
    return {
        timer: DEFAULT_TIMER,
        pointsToWin: DEFAULT_POINTS,
        categories: availableCategoryKeys.slice()
    };
}

boot();

