// Akai Professional AMX mapping for Mixxx
//
// Every control does what is printed on the controller ("Serato mode"):
// the red labels are the SHIFT functions.
//
// Contains work from the earlier AMX mappings of the Mixxx forum
// (https://mixxx.discourse.group/t/akai-amx-mapping-thread/15378) by Prism,
// deresh, msweeney, rootzoll, lucky0, ufocia and nPrevail, and hardware facts
// from the mapping by Floris Vedder. The hardware facts used here are listed
// in HARDWARE-TEST.md.
//
// Hardware notes:
// - all controls use MIDI channel 1; buttons send note on 7F when pressed and
//   note off 00 when released
// - PFL 1/2 and TOUCH are latches kept by the controller: note on / note off
//   give their state. Their LEDs are driven by the controller: sending them a
//   message would only change the LED, not the state, so the mapping never
//   does it. Their state is not known before they are pressed.
// - the other LEDs (PANEL, LOAD, SYNC, CUE, PLAY) are only lit by the mapping
// - EQ, FILTER, line faders and crossfader are 14-bit (MSB, then LSB 0x20
//   higher); MASTER, CUE GAIN, CUE MIX and XFADE CURVE are 7-bit
// - GAIN and BROWSE are endless encoders: 01-03 right, 7F-7D left
// - the Serato state request makes the controller send the position of
//   every fader and knob, and of the XFADE REV switch

// eslint-disable-next-line no-var
var AkaiAMX = {};

// ---------------------------------------------------------------- hardware

AkaiAMX.NOTE_ON = 0x90;

// LED notes, per deck
AkaiAMX.LED = {
    panel: 0x01,
    load: [0x04, 0x05],
    sync: [0x06, 0x07],
    cue: [0x08, 0x09],
    play: [0x0A, 0x0B],
};

// VU meters (control change 0xB0)
AkaiAMX.VU_CHANNEL = [0x40, 0x41];
AkaiAMX.VU_MAIN_LEFT = 0x3E;
AkaiAMX.VU_MAIN_RIGHT = 0x3F;

// A VU meter has 5 LEDs (green 1-3, orange, red), each with 5 brightness
// levels. The level uses the first 4 LEDs: 21 steps, from off to orange at
// full brightness. The red LED is only lit (with the whole meter) when the
// signal clips.
AkaiAMX.VU_STEPS = [0x00,
    0x01, 0x05, 0x0A, 0x0F, 0x14,   // green 1
    0x15, 0x19, 0x1E, 0x23, 0x28,   // green 2
    0x29, 0x2D, 0x32, 0x37, 0x3C,   // green 3
    0x3D, 0x41, 0x46, 0x4B, 0x50];  // orange
AkaiAMX.VU_CLIP = 0x64;             // all LEDs at full brightness

// Asks the controller for the position of its faders and knobs. It answers
// with ordinary control changes, not with a SysEx.
AkaiAMX.STATE_REQUEST = [0xF0, 0x47, 0x7F, 0x2C, 0x60, 0x00, 0x04, 0x04, 0x01, 0x00, 0x00, 0xF7];

// Touch surfaces (notes, only sent when TOUCH is on): EQ parameter of each note
// (1 = bass, 2 = mid, 3 = treble), the deck is given by the XML group
AkaiAMX.EQ_TOUCH = {0x11: 3, 0x12: 3, 0x13: 2, 0x14: 2, 0x15: 1, 0x16: 1};

// ---------------------------------------------------------------- settings

AkaiAMX.GAIN_STEP = 1 / 100;        // pregain parameter per encoder step
AkaiAMX.PITCH_STEP = 0.001;         // tempo change for a slow encoder step (0.1 %)
AkaiAMX.SEARCH_SECONDS = 0.05;      // seek per BROWSE step with SEARCH held (paused)
AkaiAMX.SEARCH_SECONDS_SHIFT = 1;   // same with SHIFT held
AkaiAMX.BEND_STEP = 10;             // jog value per BROWSE step (playing)
AkaiAMX.STATE_DELAY = 500;          // ms to receive the controller state

// ------------------------------------------------------------------- state

AkaiAMX.shifted = false;
AkaiAMX.searchHeld = [false, false];
AkaiAMX.searchShift = [false, false];   // SHIFT used while SEARCH was held
AkaiAMX.searchTurned = [false, false];  // BROWSE turned while SEARCH was held
AkaiAMX.vuSent = {};                // last value sent to each VU meter
AkaiAMX.connections = [];
AkaiAMX.panelState = 0;             // index in PANELS
// panels shown in turn by PANEL ([Skin] controls; "" = none)
AkaiAMX.PANELS = ["", "show_effectrack", "show_samplers", "show_microphones"];

// ------------------------------------------------------------------ helpers

// signed step of an encoder message: 01-3F right, 7F-41 left
AkaiAMX.encoderStep = function(value) {
    if (value >= 0x40) {
        return value - 0x80;
    }
    return value;
};

AkaiAMX.deckIndex = function(group) {
    return script.deckFromGroup(group) - 1;
};

// ------------------------------------------------------------------- decks

AkaiAMX.Deck = function(number) {
    const group = `[Channel${number}]`;
    const index = number - 1;
    const deck = this;
    this.group = group;
    this.endOfTrack = false;

    this.play = new components.PlayButton({
        midi: [AkaiAMX.NOTE_ON, AkaiAMX.LED.play[index]],
        group: group,
        unshift: function() {
            this.inKey = "play";
            this.type = components.Button.prototype.types.toggle;
        },
        // STTR: stutter play, from the cue point
        shift: function() {
            this.inKey = "play_stutter";
            this.type = components.Button.prototype.types.push;
        },
    });

    this.cue = new components.CueButton({
        midi: [AkaiAMX.NOTE_ON, AkaiAMX.LED.cue[index]],
        group: group,
        // |<<: back to the start of the track
        shift: function() {
            this.inKey = "start";
        },
    });

    this.sync = new components.SyncButton({
        midi: [AkaiAMX.NOTE_ON, AkaiAMX.LED.sync[index]],
        group: group,
        // SYNC OFF: disables sync, as in Serato
        shift: function() {
            this.input = function(channel, control, value, status) {
                if (this.isPress(channel, control, value, status)) {
                    engine.setValue(this.group, "sync_enabled", 0);
                }
            };
        },
    });

    this.load = new components.Button({
        midi: [AkaiAMX.NOTE_ON, AkaiAMX.LED.load[index]],
        group: group,
        outKey: "track_loaded",
        unshift: function() {
            this.inKey = "LoadSelectedTrack";
            this.input = components.Button.prototype.input;
        },
        // instant doubles: the track of the other deck, at the same position
        shift: function() {
            this.input = function(channel, control, value, status) {
                if (this.isPress(channel, control, value, status)) {
                    engine.setValue(this.group, "CloneFromDeck", 3 - number);
                }
            };
        },
    });

    // faders and knobs: soft takeover is enabled once Mixxx has their position
    // (see AkaiAMX.enableSoftTakeover)
    this.volume = new components.Pot({group: group, inKey: "volume", softTakeover: false});
    this.eq = [1, 2, 3].map(parameter => new components.Pot({
        group: `[EqualizerRack1_${group}_Effect1]`,
        inKey: `parameter${parameter}`,
        softTakeover: false,
    }));
    this.filter = new components.Pot({
        group: `[QuickEffectRack1_${group}]`,
        inKey: "super1",
        softTakeover: false,
    });

    // end of track alert: the 4 LEDs of the deck blink together; while they
    // blink, the normal LED outputs are held back
    this.alertButtons = [this.load, this.sync, this.cue, this.play];
    this.alertButtons.forEach(function(button) {
        const output = button.output;
        button.output = function(value, group, control) {
            if (deck.isAlerting()) {
                return;
            }
            output.call(this, value, group, control);
        };
        // the LED connection was made with the first output function
        button.disconnect();
        button.connect();
    });
    this.connections = [
        engine.makeConnection(group, "end_of_track", function(value) {
            deck.endOfTrack = value > 0;
            deck.updateAlert();
        }),
        engine.makeConnection(group, "play", function() {
            deck.updateAlert();
        }),
    ];
};

AkaiAMX.Deck.prototype = new components.ComponentContainer();

AkaiAMX.Deck.prototype.pots = function() {
    return [this.volume, this.filter].concat(this.eq);
};

// the track is playing and about to end, and the alert is enabled
AkaiAMX.Deck.prototype.isAlerting = function() {
    return this.endOfTrack && engine.getSetting("endOfTrackAlert") &&
        engine.getValue(this.group, "play") > 0;
};

// LOAD, SYNC, CUE and PLAY blink together during the alert, and show their
// normal state again when it ends
AkaiAMX.Deck.prototype.updateAlert = function() {
    if (this.isAlerting()) {
        this.wasAlerting = true;
        const value = AkaiAMX.blinkOn ? 0x7F : 0x00;
        this.alertButtons.forEach(function(button) {
            button.send(value);
        });
        return;
    }
    if (this.wasAlerting) {
        this.wasAlerting = false;
        this.alertButtons.forEach(function(button) {
            button.trigger();
        });
    }
};

// ------------------------------------------------------------ life cycle

AkaiAMX.init = function() {
    AkaiAMX.decks = [new AkaiAMX.Deck(1), new AkaiAMX.Deck(2)];

    AkaiAMX.main = {
        crossfader: new components.Pot({group: "[Master]", inKey: "crossfader", softTakeover: false}),
        gain: new components.Pot({group: "[Master]", inKey: "gain", softTakeover: false}),
        headGain: new components.Pot({group: "[Master]", inKey: "headGain", softTakeover: false}),
        headMix: new components.Pot({group: "[Master]", inKey: "headMix", softTakeover: false}),
    };

    // end of track alert: blink timing
    AkaiAMX.blinkOn = false;
    AkaiAMX.connections.push(engine.makeConnection("[App]", "indicator_250ms", function(value) {
        AkaiAMX.blinkOn = value > 0;
        AkaiAMX.decks.forEach(function(deck) {
            deck.updateAlert();
        });
    }));

    // VU meters
    AkaiAMX.decks.forEach(function(deck, index) {
        const cc = AkaiAMX.VU_CHANNEL[index];
        AkaiAMX.connectVuMeter(deck.group, "vu_meter", "peak_indicator", cc);
    });
    AkaiAMX.connectVuMeter("[Main]", "vu_meter_left", "peak_indicator_left", AkaiAMX.VU_MAIN_LEFT);
    AkaiAMX.connectVuMeter("[Main]", "vu_meter_right", "peak_indicator_right", AkaiAMX.VU_MAIN_RIGHT);

    // PANEL LED
    AkaiAMX.PANELS.forEach(function(key) {
        if (key !== "") {
            AkaiAMX.connections.push(engine.makeConnection("[Skin]", key, AkaiAMX.updatePanelLed));
        }
    });

    // BROWSE touch preview: seek once the track is loaded
    AkaiAMX.connections.push(engine.makeConnection("[PreviewDeck1]", "duration", AkaiAMX.previewSeek));
    AkaiAMX.updatePanelLed();

    AkaiAMX.decks.forEach(function(deck) {
        deck.forEachComponent(function(component) {
            component.trigger();
        });
    });

    // ask the controller for the position of its faders and knobs: Mixxx
    // takes them directly, then soft takeover protects the values changed
    // with the mouse
    midi.sendSysexMsg(AkaiAMX.STATE_REQUEST, AkaiAMX.STATE_REQUEST.length);
    engine.beginTimer(AkaiAMX.STATE_DELAY, AkaiAMX.enableSoftTakeover, true);
};

AkaiAMX.enableSoftTakeover = function() {
    const pots = [AkaiAMX.main.crossfader, AkaiAMX.main.gain, AkaiAMX.main.headGain, AkaiAMX.main.headMix];
    AkaiAMX.decks.forEach(function(deck) {
        deck.pots().forEach(function(pot) {
            pots.push(pot);
        });
    });
    pots.forEach(function(pot) {
        pot.softTakeover = true;
        pot.firstValueReceived = true;
        pot.connect();
    });
};

AkaiAMX.shutdown = function() {
    AkaiAMX.connections.forEach(function(connection) {
        connection.disconnect();
    });
    AkaiAMX.decks.forEach(function(deck) {
        deck.connections.forEach(function(connection) {
            connection.disconnect();
        });
        deck.forEachComponent(function(component) {
            component.disconnect();
            component.send(0x00);
        });
    });
    midi.sendShortMsg(AkaiAMX.NOTE_ON, AkaiAMX.LED.panel, 0x00);
    AkaiAMX.VU_CHANNEL.concat([AkaiAMX.VU_MAIN_LEFT, AkaiAMX.VU_MAIN_RIGHT]).forEach(function(cc) {
        midi.sendShortMsg(0xB0, cc, 0x00);
    });
};

// -------------------------------------------------------------- VU meters

AkaiAMX.connectVuMeter = function(group, levelKey, clipKey, cc) {
    const update = function() {
        AkaiAMX.sendVuMeter(cc, engine.getValue(group, levelKey), engine.getValue(group, clipKey));
    };
    AkaiAMX.connections.push(engine.makeConnection(group, levelKey, update));
    AkaiAMX.connections.push(engine.makeConnection(group, clipKey, update));
};

// sends the meter value only when the display changes
AkaiAMX.sendVuMeter = function(cc, level, clip) {
    let value = AkaiAMX.VU_CLIP;
    if (!clip) {
        const steps = AkaiAMX.VU_STEPS.length - 1;
        const step = Math.max(0, Math.min(steps, Math.round(level * steps)));
        value = AkaiAMX.VU_STEPS[step];
    }
    if (AkaiAMX.vuSent[cc] === value) {
        return;
    }
    AkaiAMX.vuSent[cc] = value;
    midi.sendShortMsg(0xB0, cc, value);
};

// ----------------------------------------------------------------- buttons

AkaiAMX.onShift = function(channel, control, value, status) {
    AkaiAMX.shifted = status === AkaiAMX.NOTE_ON && value > 0;
    AkaiAMX.searchHeld.forEach(function(held, index) {
        if (held && AkaiAMX.shifted) {
            AkaiAMX.searchShift[index] = true;
        }
    });
    AkaiAMX.decks.forEach(function(deck) {
        if (AkaiAMX.shifted) {
            deck.shift();
        } else {
            deck.unshift();
        }
    });
};

AkaiAMX.onPlay = function(channel, control, value, status, group) {
    AkaiAMX.decks[AkaiAMX.deckIndex(group)].play.input(channel, control, value, status, group);
};

AkaiAMX.onCue = function(channel, control, value, status, group) {
    AkaiAMX.decks[AkaiAMX.deckIndex(group)].cue.input(channel, control, value, status, group);
};

AkaiAMX.onSync = function(channel, control, value, status, group) {
    AkaiAMX.decks[AkaiAMX.deckIndex(group)].sync.input(channel, control, value, status, group);
};

AkaiAMX.onLoad = function(channel, control, value, status, group) {
    AkaiAMX.decks[AkaiAMX.deckIndex(group)].load.input(channel, control, value, status, group);
};

// PFL: the controller keeps the state, note on = on, note off = off. Pressing
// PFL 2 while PFL 1 is on makes the controller switch PFL 1 off (both can be
// on when pressed together).
AkaiAMX.onPfl = function(channel, control, value, status, group) {
    engine.setValue(group, "pfl", status === AkaiAMX.NOTE_ON && value > 0 ? 1 : 0);
};

// SEARCH: held with BROWSE, moves through the track (see AkaiAMX.search).
// SHIFT + SEARCH (DVS): vinyl control on / off, when SEARCH is released
// without BROWSE having been turned, so that SEARCH + SHIFT + BROWSE never
// switches vinyl control, whatever the order of the presses.
AkaiAMX.onSearch = function(channel, control, value, status, group) {
    const index = AkaiAMX.deckIndex(group);
    const pressed = status === AkaiAMX.NOTE_ON && value > 0;
    if (pressed) {
        AkaiAMX.searchHeld[index] = true;
        AkaiAMX.searchShift[index] = AkaiAMX.shifted;
        AkaiAMX.searchTurned[index] = false;
        return;
    }
    if (AkaiAMX.searchHeld[index] && AkaiAMX.searchShift[index] && !AkaiAMX.searchTurned[index]) {
        script.toggleControl(group, "vinylcontrol_enabled");
    }
    AkaiAMX.searchHeld[index] = false;
};

// PANEL: shows the effects, then the samplers, then the microphones and
// auxiliary inputs, then none (Serato: FX, SP-6, Rec).
// SHIFT + PANEL: maximizes the library.
AkaiAMX.onPanel = function(channel, control, value, status) {
    if (status !== AkaiAMX.NOTE_ON || value === 0) {
        return;
    }
    if (AkaiAMX.shifted) {
        script.toggleControl("[Skin]", "show_maximized_library");
        return;
    }
    AkaiAMX.panelState = (AkaiAMX.panelState + 1) % AkaiAMX.PANELS.length;
    AkaiAMX.PANELS.forEach(function(key, index) {
        if (key !== "") {
            engine.setValue("[Skin]", key, index === AkaiAMX.panelState ? 1 : 0);
        }
    });
};

// PANEL LED: lit when one of the panels is shown
AkaiAMX.updatePanelLed = function() {
    const shown = AkaiAMX.PANELS.some(function(key) {
        return key !== "" && engine.getValue("[Skin]", key) > 0;
    });
    midi.sendShortMsg(AkaiAMX.NOTE_ON, AkaiAMX.LED.panel, shown ? 0x7F : 0x00);
};

// BROWSE push: moves the focus between the library panes.
// SHIFT: opens the selected item (expands a sidebar item).
AkaiAMX.onBrowsePress = function(channel, control, value, status) {
    if (status !== AkaiAMX.NOTE_ON || value === 0) {
        return;
    }
    if (AkaiAMX.shifted) {
        engine.setValue("[Library]", "GoToItem", 1);
    } else {
        engine.setValue("[Library]", "MoveFocusForward", 1);
    }
};

// BROWSE touched (TOUCH on), preview of the selected track in the preview
// deck (heard in the headphones only):
// - a short touch starts or stops the preview
// - while the preview plays, touching and turning BROWSE moves through the
//   previewed track (SHIFT: faster); when it is stopped, BROWSE moves in the
//   library as usual
// The preview starts or stops when the knob is released without having been
// turned, so that touching it to turn it doesn't stop the preview.
AkaiAMX.PREVIEW_SECONDS = 2;        // seek in the preview per BROWSE step
AkaiAMX.PREVIEW_SECONDS_SHIFT = 10; // same with SHIFT held
AkaiAMX.previewSeekPending = false;
AkaiAMX.browseTouched = false;
AkaiAMX.browseTurned = false;       // BROWSE turned while touched

AkaiAMX.isPreviewing = function() {
    return engine.getValue("[PreviewDeck1]", "play") > 0;
};

AkaiAMX.onBrowseTouch = function(channel, control, value, status) {
    if (status === AkaiAMX.NOTE_ON && value > 0) {
        AkaiAMX.browseTouched = true;
        AkaiAMX.browseTurned = false;
        return;
    }
    const tapped = AkaiAMX.browseTouched && !AkaiAMX.browseTurned;
    AkaiAMX.browseTouched = false;
    if (!tapped) {
        return;
    }
    if (AkaiAMX.isPreviewing()) {
        AkaiAMX.previewSeekPending = false;
        engine.setValue("[PreviewDeck1]", "play", 0);
        return;
    }
    AkaiAMX.previewLoad();
};

// moves through the previewed track
AkaiAMX.previewMove = function(step) {
    const duration = engine.getValue("[PreviewDeck1]", "duration");
    if (duration <= 0) {
        return;
    }
    const seconds = step * (AkaiAMX.shifted ? AkaiAMX.PREVIEW_SECONDS_SHIFT : AkaiAMX.PREVIEW_SECONDS);
    const position = engine.getValue("[PreviewDeck1]", "playposition") + seconds / duration;
    engine.setValue("[PreviewDeck1]", "playposition", Math.max(0, Math.min(1, position)));
};

AkaiAMX.previewLoad = function() {
    AkaiAMX.previewSeekPending = true;
    engine.setValue("[PreviewDeck1]", "LoadSelectedTrackAndPlay", 1);
    // if the same track is loaded again, its duration doesn't change
    engine.beginTimer(300, AkaiAMX.previewSeek, true);
};

// start the preview at the position chosen in the options
AkaiAMX.previewSeek = function() {
    if (!AkaiAMX.previewSeekPending || engine.getValue("[PreviewDeck1]", "duration") <= 0) {
        return;
    }
    AkaiAMX.previewSeekPending = false;
    const start = parseFloat(engine.getSetting("previewStart") || "0.33");
    engine.setValue("[PreviewDeck1]", "playposition", start);
};

// ---------------------------------------------------------------- encoders

// BROWSE: moves the selection in the library (SHIFT: by pages).
// With SEARCH held: moves through the track of that deck.
// Touched while the preview plays: moves through the previewed track.
AkaiAMX.onBrowseTurn = function(channel, control, value) {
    const step = AkaiAMX.encoderStep(value);
    if (step === 0) {
        return;
    }
    let searching = false;
    AkaiAMX.searchHeld.forEach(function(held, index) {
        if (held) {
            searching = true;
            AkaiAMX.searchTurned[index] = true;
            AkaiAMX.search(`[Channel${index + 1}]`, step);
        }
    });
    if (searching) {
        return;
    }
    if (AkaiAMX.browseTouched) {
        AkaiAMX.browseTurned = true;
        if (AkaiAMX.isPreviewing()) {
            AkaiAMX.previewMove(step);
            return;
        }
    }
    engine.setValue("[Library]", AkaiAMX.shifted ? "ScrollVertical" : "MoveVertical", step);
};

// SEARCH + BROWSE:
// - paused: moves the play position (SHIFT: faster)
// - playing: bends the tempo for a moment (jog), to adjust the phase by ear;
//   with SHIFT: jumps by beats (one beat per step)
AkaiAMX.search = function(group, step) {
    if (engine.getValue(group, "play") > 0) {
        if (AkaiAMX.shifted) {
            engine.setValue(group, "beatjump", step);
            return;
        }
        engine.setValue(group, "jog", step * AkaiAMX.BEND_STEP);
        return;
    }
    const duration = engine.getValue(group, "duration");
    if (duration <= 0) {
        return; // no track loaded
    }
    const seconds = step * (AkaiAMX.shifted ? AkaiAMX.SEARCH_SECONDS_SHIFT : AkaiAMX.SEARCH_SECONDS);
    const position = engine.getValue(group, "playposition") + seconds / duration;
    engine.setValue(group, "playposition", Math.max(0, Math.min(1, position)));
};

// GAIN: channel gain. SHIFT (PITCH): tempo.
// The state dump sends 00 for the encoders, which is ignored.
AkaiAMX.onGain = function(channel, control, value, status, group) {
    const step = AkaiAMX.encoderStep(value);
    if (step === 0) {
        return;
    }
    if (AkaiAMX.shifted) {
        // fast turns go further: steps of 1, 2, 3 give 1, 4, 9 times PITCH_STEP
        const accelerated = step * Math.abs(step);
        const range = engine.getValue(group, "rateRange");
        const rate = engine.getValue(group, "rate") + accelerated * AkaiAMX.PITCH_STEP / range;
        engine.setValue(group, "rate", Math.max(-1, Math.min(1, rate)));
        return;
    }
    const gain = engine.getParameter(group, "pregain") + step * AkaiAMX.GAIN_STEP;
    engine.setParameter(group, "pregain", Math.max(0, Math.min(1, gain)));
};

// ------------------------------------------------------- faders and knobs

AkaiAMX.deckPot = function(group, name) {
    const deck = AkaiAMX.decks[AkaiAMX.deckIndex(group)];
    if (name === "volume" || name === "filter") {
        return deck[name];
    }
    return deck.eq[{bass: 0, mid: 1, treble: 2}[name]];
};

// one MSB and one LSB handler per 14-bit control, named after the control
["volume", "bass", "mid", "treble", "filter"].forEach(function(name) {
    const title = name.charAt(0).toUpperCase() + name.slice(1);
    AkaiAMX[`on${title}MSB`] = function(channel, control, value, status, group) {
        AkaiAMX.deckPot(group, name).inputMSB(channel, control, value, status, group);
        if (name === "filter") {
            AkaiAMX.updateRoll(group);
        }
    };
    AkaiAMX[`on${title}LSB`] = function(channel, control, value, status, group) {
        AkaiAMX.deckPot(group, name).inputLSB(channel, control, value, status, group);
        if (name === "filter") {
            AkaiAMX.updateRoll(group);
        }
    };
});

AkaiAMX.onCrossfaderMSB = function(channel, control, value, status, group) {
    AkaiAMX.main.crossfader.inputMSB(channel, control, value, status, group);
};

AkaiAMX.onCrossfaderLSB = function(channel, control, value, status, group) {
    AkaiAMX.main.crossfader.inputLSB(channel, control, value, status, group);
};

AkaiAMX.onMaster = function(channel, control, value, status, group) {
    AkaiAMX.main.gain.input(channel, control, value, status, group);
};

AkaiAMX.onCueGain = function(channel, control, value, status, group) {
    AkaiAMX.main.headGain.input(channel, control, value, status, group);
};

AkaiAMX.onCueMix = function(channel, control, value, status, group) {
    AkaiAMX.main.headMix.input(channel, control, value, status, group);
};

// XFADE CURVE: crossfader curve of Mixxx, from smooth (left) to sharp cut
// (right). Same formula as the slider of Preferences > Mixer.
AkaiAMX.onCrossfaderCurve = function(channel, control, value) {
    if (!engine.getSetting("crossfaderCurveKnob")) {
        return;
    }
    const curve = 1000 / ((127 - value) / 127 * 999 + 1) - 0.4;
    engine.setValue("[Mixer Profile]", "xFaderCurve", curve);
    engine.setValue("[Mixer Profile]", "xFaderCalibration", Math.pow(0.5, 1 / curve));
};

// XFADE REV switch: 01 = ON (right), 00 = OFF (left)
AkaiAMX.onCrossfaderReverse = function(channel, control, value) {
    engine.setValue("[Mixer Profile]", "xFaderReverse", value > 0 ? 1 : 0);
};

// --------------------------------------------------------- touch surfaces

// EQ touched (TOUCH on): kills the band while touched
AkaiAMX.onEqTouch = function(channel, control, value, status, group) {
    const parameter = AkaiAMX.EQ_TOUCH[control];
    const touched = status === AkaiAMX.NOTE_ON && value > 0;
    engine.setValue(`[EqualizerRack1_${group}_Effect1]`, `button_parameter${parameter}`, touched ? 1 : 0);
};

// FILTER touched (TOUCH on): loop roll while touched, as in Serato. The roll
// gets shorter as the knob moves away from the centre: 1 beat at the centre,
// then 1/2, 1/4, 1/8 and 1/16 on either side. Turning while touching changes
// the size without stopping the roll.
AkaiAMX.ROLL_SIZES = ["1", "0.5", "0.25", "0.125", "0.0625"];
AkaiAMX.rollSize = [null, null];    // active roll size per deck, null if none

AkaiAMX.rollSizeForFilter = function(group) {
    const position = engine.getParameter(`[QuickEffectRack1_${group}]`, "super1");
    const distance = Math.abs(position - 0.5) * 2; // 0 centre, 1 end
    const count = AkaiAMX.ROLL_SIZES.length;
    return AkaiAMX.ROLL_SIZES[Math.min(count - 1, Math.floor(distance * count))];
};

AkaiAMX.onFilterTouch = function(channel, control, value, status, group) {
    const index = AkaiAMX.deckIndex(group);
    const touched = status === AkaiAMX.NOTE_ON && value > 0;
    const active = AkaiAMX.rollSize[index];
    if (!touched) {
        if (active !== null) {
            engine.setValue(group, `beatlooproll_${active}_activate`, 0);
            AkaiAMX.rollSize[index] = null;
        }
        return;
    }
    if (active !== null) {
        return;
    }
    const size = AkaiAMX.rollSizeForFilter(group);
    AkaiAMX.rollSize[index] = size;
    engine.setValue(group, `beatlooproll_${size}_activate`, 1);
};

// FILTER moved while touched: switch to the roll size of the new position.
// The new size is activated before the old one is released, so the roll
// goes on (Mixxx keeps the active roll sizes in a stack).
AkaiAMX.updateRoll = function(group) {
    const index = AkaiAMX.deckIndex(group);
    const active = AkaiAMX.rollSize[index];
    if (active === null) {
        return;
    }
    const size = AkaiAMX.rollSizeForFilter(group);
    if (size === active) {
        return;
    }
    engine.setValue(group, `beatlooproll_${size}_activate`, 1);
    engine.setValue(group, `beatlooproll_${active}_activate`, 0);
    AkaiAMX.rollSize[index] = size;
};
