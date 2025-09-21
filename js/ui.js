import { formatTimer } from './utils.js';

var screens = document.querySelectorAll('.screen');
var overlay = document.getElementById('overlay');
var overlayTitle = document.getElementById('overlay-title');
var overlayBody = document.getElementById('overlay-body');
var overlayActions = document.getElementById('overlay-actions');

var scoreTemplate = document.getElementById('score-row-template');
var statusTemplate = document.getElementById('status-row-template');
var usedTemplate = document.getElementById('used-word-template');
var pendingTemplate = document.getElementById('pending-word-template');
var turnIndicatorEl = document.querySelector('.turn-indicator');
var currentLetterEl = document.getElementById('current-letter');
var currentCategoryEl = document.getElementById('current-category');
var currentPlayerEl = document.getElementById('current-player');
var celebrationLayer = document.getElementById('celebration-layer');
var celebrationTimer = null;

function applyPulse(element, className, duration) {
    if (!element) {
        return;
    }
    if (!element._pulseTimers) {
        element._pulseTimers = {};
    }
    var timers = element._pulseTimers;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    if (timers[className]) {
        clearTimeout(timers[className]);
    }
    timers[className] = setTimeout(function () {
        element.classList.remove(className);
        delete timers[className];
    }, duration || 600);
}

export function showScreen(targetId) {
    screens.forEach(function (section) {
        if (section.id === targetId) {
            section.classList.add('active');
        } else {
            section.classList.remove('active');
        }
    });
}

export function updateRoundInfo(info) {
    if (info.letter !== undefined) {
        currentLetterEl.textContent = info.letter || '-';
        applyPulse(currentLetterEl, 'flash-letter', 680);
    }
    if (info.category !== undefined) {
        currentCategoryEl.textContent = info.category || '-';
        applyPulse(currentCategoryEl, 'flash-letter', 740);
    }
    if (info.player !== undefined) {
        currentPlayerEl.textContent = info.player || '-';
        applyPulse(currentPlayerEl, 'flash-letter', 900);
        applyPulse(turnIndicatorEl, 'active-turn', 1100);
    }
}

export function updateTimerDisplay(value) {
    document.getElementById('timer-display').textContent = formatTimer(value);
}

export function renderScoreboard(players, activePlayerId) {
    var list = document.getElementById('score-list');
    list.innerHTML = '';
    players.forEach(function (player) {
        var clone = document.importNode(scoreTemplate.content, true);
        var li = clone.querySelector('li');
        clone.querySelector('.player').textContent = player.name;
        clone.querySelector('.points').textContent = String(player.score);
        if (activePlayerId && player.id === activePlayerId) {
            li.classList.add('active');
        }
        if (!player.alive) {
            li.classList.add('eliminated');
        }
        list.appendChild(clone);
    });
}

export function renderStatusList(players, activePlayerId) {
    var list = document.getElementById('status-list');
    list.innerHTML = '';
    players.forEach(function (player) {
        var clone = document.importNode(statusTemplate.content, true);
        clone.querySelector('.player').textContent = player.name;
        clone.querySelector('.state').textContent = player.alive ? 'Oyunda' : 'Elendi';
        var li = clone.querySelector('li');
        if (activePlayerId && player.id === activePlayerId) {
            li.classList.add('active');
        }
        if (!player.alive) {
            li.classList.add('eliminated');
        }
        list.appendChild(clone);
    });
}

export function renderUsedWords(entries) {
    var list = document.getElementById('used-words-list');
    list.innerHTML = '';
    entries.forEach(function (entry) {
        var clone = document.importNode(usedTemplate.content, true);
        clone.querySelector('.word').textContent = entry.word;
        clone.querySelector('.meta').textContent = entry.player + ' • ' + entry.category;
        list.appendChild(clone);
    });
}

export function showOverlay(options) {
    overlayTitle.textContent = options.title || '';
    overlayBody.innerHTML = '';
    if (typeof options.body === 'string') {
        var paragraph = document.createElement('p');
        paragraph.textContent = options.body;
        overlayBody.appendChild(paragraph);
    } else if (options.body instanceof Node) {
        overlayBody.appendChild(options.body);
    }

    overlayActions.innerHTML = '';
    if (options.actions && options.actions.length) {
        options.actions.forEach(function (action) {
            var button = document.createElement('button');
            button.textContent = action.label;
            button.className = action.className || 'primary';
            button.type = 'button';
            if (action.onClick) {
                button.addEventListener('click', action.onClick);
            }
            overlayActions.appendChild(button);
        });
    }

    overlay.setAttribute('aria-hidden', 'false');
    overlay.classList.add('active');
}

export function hideOverlay() {
    overlay.setAttribute('aria-hidden', 'true');
    overlay.classList.remove('active');
    overlayBody.innerHTML = '';
    overlayActions.innerHTML = '';
}

export function buildPendingWordsTable(entries, onRemove) {
    var container = document.createElement('div');
    var description = document.createElement('p');
    description.textContent = 'Listedeki kelimeler veritabanına eklenmek üzere kaydedildi. İsterseniz dışa aktarabilirsiniz.';
    container.appendChild(description);

    var table = document.createElement('table');
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    ['Kelime', 'Kategori', 'Not', ''].forEach(function (text) {
        var th = document.createElement('th');
        th.textContent = text;
        headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    entries.forEach(function (entry) {
        var clone = document.importNode(pendingTemplate.content, true);
        clone.querySelector('.word').textContent = entry.word;
        clone.querySelector('.category').textContent = entry.category;
        clone.querySelector('.reason').textContent = entry.reason || '-';
        var removeBtn = clone.querySelector('[data-action="remove"]');
        removeBtn.addEventListener('click', function () {
            onRemove(entry.id);
        });
        tbody.appendChild(clone);
    });

    if (!entries.length) {
        var emptyRow = document.createElement('tr');
        var td = document.createElement('td');
        td.colSpan = 4;
        td.textContent = 'Şimdilik bekleyen kelime yok.';
        emptyRow.appendChild(td);
        tbody.appendChild(emptyRow);
    }

    table.appendChild(tbody);
    container.appendChild(table);
    return container;
}

export function triggerCelebration(mode) {
    if (!celebrationLayer) {
        return;
    }
    var displayMode = mode || 'round';
    celebrationLayer.dataset.mode = displayMode;
    celebrationLayer.classList.remove('active');
    void celebrationLayer.offsetWidth;
    celebrationLayer.classList.add('active');
    if (celebrationTimer) {
        clearTimeout(celebrationTimer);
    }
    celebrationTimer = setTimeout(function () {
        celebrationLayer.classList.remove('active');
    }, displayMode === 'match' ? 2400 : 1600);
}
export function flashInputError(input) {
    input.classList.add('error');
    setTimeout(function () {
        input.classList.remove('error');
    }, 1600);
}

export function setMuteIndicator(muted) {
    var muteButton = document.getElementById('mute-toggle');
    muteButton.textContent = muted ? '🔇' : '🔊';
    muteButton.setAttribute('aria-pressed', muted ? 'true' : 'false');
}
