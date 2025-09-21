export function createSoundManager() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var context = null;
    var muted = false;

    function ensureContext() {
        if (!context && AudioCtx) {
            context = new AudioCtx();
        }
        return context;
    }

    function playOscillator(options) {
        if (muted) {
            return;
        }
        var ctx = ensureContext();
        if (!ctx) {
            return;
        }
        var duration = options.duration || 0.15;
        var oscillator = ctx.createOscillator();
        var gain = ctx.createGain();
        oscillator.type = options.type || 'sine';
        oscillator.frequency.value = options.frequency || 440;
        gain.gain.value = options.volume || 0.15;
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start();
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        oscillator.stop(ctx.currentTime + duration);
    }

    function play(type) {
        switch (type) {
            case 'roll':
                playOscillator({ frequency: 420, duration: 0.18, type: 'triangle', volume: 0.12 });
                break;
            case 'correct':
                playOscillator({ frequency: 620, duration: 0.2, type: 'sine', volume: 0.18 });
                break;
            case 'incorrect':
                playOscillator({ frequency: 220, duration: 0.25, type: 'sawtooth', volume: 0.16 });
                break;
            case 'eliminated':
                playOscillator({ frequency: 180, duration: 0.35, type: 'square', volume: 0.2 });
                break;
            case 'roundWin':
                playOscillator({ frequency: 720, duration: 0.35, type: 'sine', volume: 0.18 });
                break;
            case 'matchWin':
                playOscillator({ frequency: 780, duration: 0.45, type: 'triangle', volume: 0.2 });
                break;
            case 'tick':
                playOscillator({ frequency: 900, duration: 0.08, type: 'square', volume: 0.1 });
                break;
            case 'timeout':
                playOscillator({ frequency: 160, duration: 0.5, type: 'sawtooth', volume: 0.22 });
                break;
            default:
                break;
        }
    }

    return {
        play: play,
        isMuted: function () {
            return muted;
        },
        toggleMute: function () {
            muted = !muted;
            if (!muted) {
                ensureContext();
            }
            return muted;
        },
        forceMute: function (value) {
            muted = value;
            return muted;
        }
    };
}