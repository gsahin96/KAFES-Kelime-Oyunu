import { GAME_PHASE, MODES } from './constants.js';
import { createId } from './utils.js';

function buildPlayer(name) {
    return {
        id: createId('player'),
        name: name,
        alive: true,
        score: 0
    };
}

export const gameState = {
    mode: null,
    settings: {
        timer: 10,
        pointsToWin: 5,
        categories: []
    },
    players: [],
    usedWords: [],
    pendingWords: [],
    currentLetter: null,
    currentCategory: null,
    currentPlayerId: null,
    phase: GAME_PHASE.IDLE,
    roundNumber: 0,
    cycleOrder: [],
    pausedRemaining: null,
    timerHandle: null,
    timerEndsAt: 0,
    singleScore: 0
};

export function resetGameState() {
    gameState.mode = null;
    gameState.players = [];
    gameState.usedWords = [];
    gameState.currentLetter = null;
    gameState.currentCategory = null;
    gameState.currentPlayerId = null;
    gameState.phase = GAME_PHASE.IDLE;
    gameState.roundNumber = 0;
    gameState.cycleOrder = [];
    gameState.pausedRemaining = null;
    if (gameState.timerHandle) {
        clearInterval(gameState.timerHandle);
    }
    gameState.timerHandle = null;
    gameState.timerEndsAt = 0;
    gameState.singleScore = 0;
}

export function setMode(mode) {
    gameState.mode = mode;
}

export function setSettings(newSettings) {
    gameState.settings = {
        timer: newSettings.timer,
        pointsToWin: newSettings.pointsToWin,
        categories: newSettings.categories.slice()
    };
}

export function seedPendingWords(words) {
    gameState.pendingWords = words.slice();
}

export function updatePendingWords(words) {
    gameState.pendingWords = words.slice();
}

export function addPendingWord(entry) {
    gameState.pendingWords.push(entry);
}

export function setupPlayers(names) {
    gameState.players = names.map(function mapName(name) {
        return buildPlayer(name);
    });
}

export function reviveAllPlayers() {
    gameState.players.forEach(function reset(player) {
        player.alive = true;
    });
}

export function markPlayerEliminated(playerId) {
    var player = gameState.players.find(function find(p) { return p.id === playerId; });
    if (player) {
        player.alive = false;
    }
}

export function incrementScore(playerId) {
    var player = gameState.players.find(function find(p) { return p.id === playerId; });
    if (player) {
        player.score += 1;
    }
}

export function getAlivePlayers() {
    return gameState.players.filter(function alive(player) { return player.alive; });
}

export function getPlayerById(playerId) {
    return gameState.players.find(function find(p) { return p.id === playerId; }) || null;
}

export function setCurrentTurn(playerId) {
    gameState.currentPlayerId = playerId;
}

export function setRoundContext(letter, category) {
    gameState.currentLetter = letter;
    gameState.currentCategory = category;
}

export function setPhase(phase) {
    gameState.phase = phase;
}

export function addUsedWord(entry) {
    gameState.usedWords.push(entry);
}

export function resetUsedWords() {
    gameState.usedWords = [];
}

export function setCycleOrder(order) {
    gameState.cycleOrder = order.slice();
}

export function nextFromCycle() {
    return gameState.cycleOrder.shift() || null;
}

export function refillCycle(aliveIds) {
    gameState.cycleOrder = aliveIds.slice();
}

export function setTimerHandle(handle) {
    if (gameState.timerHandle) {
        clearInterval(gameState.timerHandle);
    }
    gameState.timerHandle = handle;
}

export function clearTimer() {
    if (gameState.timerHandle) {
        clearInterval(gameState.timerHandle);
    }
    gameState.timerHandle = null;
    gameState.timerEndsAt = 0;
}

export function setTimerEndsAt(timestamp) {
    gameState.timerEndsAt = timestamp;
}

export function setRoundNumber(value) {
    gameState.roundNumber = value;
}

export function incrementRound() {
    gameState.roundNumber += 1;
}

export function setSingleScore(value) {
    gameState.singleScore = value;
}

export function incrementSingleScore() {
    gameState.singleScore += 1;
}

export function getPlayerSummaries() {
    return gameState.players.map(function summary(player) {
        return {
            id: player.id,
            name: player.name,
            score: player.score,
            alive: player.alive
        };
    });
}

export function getSettingsSnapshot() {
    return {
        timer: gameState.settings.timer,
        pointsToWin: gameState.settings.pointsToWin,
        categories: gameState.settings.categories.slice()
    };
}

export function isMatchPointReached() {
    if (gameState.mode !== MODES.MULTI) {
        return false;
    }
    return gameState.players.some(function check(player) {
        return player.score >= gameState.settings.pointsToWin;
    });
}

export function removeFromCycle(playerId) {
    gameState.cycleOrder = gameState.cycleOrder.filter(function keep(id) { return id !== playerId; });
}
