// ORCHESTRATOR - The actual logic lives HERE
// This is the only file worth stealing, and it's useless without the modules
export async function initTeleprompter() {
  // Lazy-load modules only when really needed
  const { parseFileContent, validateTextFile } = await import('./modules/parser.js');
  const { TextAnimator } = await import('./modules/animator.js');
  const { UIEventManager, bpmToMs } = await import('./modules/ui-events.js');

  // STATE MACHINE
  const state = {
    bpm: 40,
    bpmCount: 0,
    currentLine: 0,
    isPlaying: false,
    fileOpened: false,
    textCentered: false,
    awaitTempoOnTopTap: false,
    lines: [],
    interval: null,
    wakeLock: null,
    inTapperMode: false
  };

  const WELCOME_TEXT = `Teleprompt TT - This is a universal tool for teleprompt lyrics. / HOW TO USE:\n1. Prepare a lyrics-style text and save it as: your-filename.txt (no empty rows)\n2. Tap the top zone at least two times to set up the tempo\n3. Tap the middle zone to Open your-filename.txt\n4. Tap the bottom zone to start the teleprompter / fullscreen\n6. Tap the top zone to justify the text\n7. Tap the bottom zone again to rewind the teleprompter\nATTN: when the window gets resized the tap zones get resized too.\nATTN: If your screen autodarks, go to Manage Apps in Background - Always allow - alt. browser\nFor best experience, I run this webapp on a high speed VM 8 core 128 GB RAM on my cloud provider.\n\nFeedback appreciated, have fun!`;

  // DOM CACHE (better than querying repeatedly)
  const dom = {
    textDiv: document.getElementById('teleprompter-text'),
    container: document.getElementById('teleprompter-container'),
    bpmTapper: document.getElementById('bpm-tapper'),
    bpmValue: document.getElementById('bpm-value'),
    doneBtn: document.getElementById('done-btn'),
    bpmCounterDiv: document.getElementById('bpm-counter'),
    fileInput: document.getElementById('file-input'),
    leftZone: document.getElementById('left-zone'),
    centerZone: document.getElementById('center-zone'),
    rightZone: document.getElementById('right-zone'),
    counter: document.getElementById('counter'),
    teleprompterArea: document.getElementById('teleprompter-area'),
  };

  // Create animator & event manager
  const animator = new TextAnimator(dom.textDiv, dom.container);
  const eventMgr = new UIEventManager();

  // LOGIC COMPOSITION AT RUNTIME
  const PlaybackEngine = {
    start() {
      if (state.interval || state.currentLine >= state.lines.length - 1) return;
      state.isPlaying = true;
      state.bpmCount = 0;
      animator.scrollToLine(0);
      updateUIState();

      state.interval = setInterval(() => {
        this.step();
      }, bpmToMs(state.bpm));

      requestWakeLock();
      enterFullscreen();
    },

    step() {
      let posInBar = state.bpmCount % 4;
      if (posInBar === 1 || posInBar === 3) {
        animator.incrementLine();
        state.currentLine = animator.currentLine;
      }
      state.bpmCount++;
      updateBpmCounter();

      if (state.currentLine >= state.lines.length - 1 && (state.bpmCount % 4) === 3) {
        this.stop();
      }
    },

    stop() {
      state.isPlaying = false;
      clearInterval(state.interval);
      state.interval = null;
      state.currentLine = 0;
      state.bpmCount = 0;
      animator.reset();
      updateUIState();
      updateBpmCounter();
      exitFullscreen();
      releaseWakeLock();
    },

    togglePause() {
      if (state.isPlaying) {
        this.stop();
      } else if (state.currentLine < state.lines.length - 1) {
        this.start();
      }
    }
  };

  const UIController = {
    showTapper() {
      state.inTapperMode = true;
      if (dom.bpmTapper) dom.bpmTapper.style.display = '';
      if (dom.textDiv) dom.textDiv.style.display = 'none';
      if (dom.bpmCounterDiv) dom.bpmCounterDiv.style.display = 'none';
    },

    showTeleprompter() {
      state.inTapperMode = false;
      if (dom.bpmTapper) dom.bpmTapper.style.display = 'none';
      if (dom.textDiv) dom.textDiv.style.display = '';
      if (dom.bpmCounterDiv) dom.bpmCounterDiv.style.display = '';
    },

    toggleTextAlignment() {
      state.textCentered = !state.textCentered;
      if (dom.textDiv) {
        dom.textDiv.style.textAlign = state.textCentered ? 'center' : 'left';
      }
      animator.renderLines(state.currentLine, state.textCentered);
      animator.updateTransform();
    }
  };

  // FILE HANDLING
  function handleFileLoad(content) {
    state.lines = parseFileContent(content);
    state.fileOpened = true;
    state.textCentered = false;
    state.currentLine = 0;
    state.bpmCount = 0;

    animator.setLines(state.lines);
    animator.fitFontSizeToContainer();
    animator.reset();
    updateBpmCounter();

    PlaybackEngine.stop();
    UIController.showTeleprompter();
  }

  // AUTO-LOAD WELCOME TEXT
  async function autoloadWelcome() {
    try {
      const resp = await fetch('Welcome.txt');
      if (resp.ok) {
        const text = await resp.text();
        if (text?.trim()) {
          handleFileLoad(text);
          return;
        }
      }
    } catch (e) {
      // Silent fail — use embedded
    }
    handleFileLoad(WELCOME_TEXT);
  }

  // BPM LOGIC COMPOSITION
  const BpmController = {
    handleTap() {
      const newBpm = eventMgr.handleBpmTap();
      if (newBpm) {
        state.bpm = newBpm;
        if (dom.bpmValue) dom.bpmValue.textContent = state.bpm;
      } else if (eventMgr.bpmTapTimes.length === 1) {
        if (dom.bpmValue) dom.bpmValue.textContent = '0';
      }
    },

    finishTapping() {
      if (state.bpm < 30 || isNaN(state.bpm)) state.bpm = 70;
      eventMgr.resetBpmTaps();
      UIController.showTeleprompter();
    }
  };

  // UI STATE UPDATES
  function updateUIState() {
    const buttons = document.querySelectorAll('.icon-button, .bpm-controls button');
    buttons.forEach(btn => {
      if (state.isPlaying) {
        btn.classList.add('transparent');
      } else {
        btn.classList.remove('transparent');
      }
    });
  }

  function updateBpmCounter() {
    if (dom.bpmCounterDiv) dom.bpmCounterDiv.textContent = state.bpmCount;
  }

  // TOUCH ZONE HANDLERS
  function setupTouchZones() {
    eventMgr.setupTouchZones(
      {
        left: dom.leftZone,
        center: dom.centerZone,
        right: dom.rightZone
      },
      {
        left() {
          if (state.awaitTempoOnTopTap) {
            state.awaitTempoOnTopTap = false;
            UIController.showTapper();
            return;
          }
          if (state.inTapperMode) {
            BpmController.handleTap();
            return;
          }
          if (state.fileOpened) {
            UIController.toggleTextAlignment();
            return;
          }
          if (state.isPlaying) {
            PlaybackEngine.stop();
          }
        },
        center() {
          if (state.inTapperMode) {
            BpmController.finishTapping();
            return;
          }
          eventMgr.openFilePicker(dom.fileInput);
        },
        right() {
          if (state.inTapperMode) {
            BpmController.handleTap();
            return;
          }
          PlaybackEngine.togglePause();
        },
        swipeDown() {
          location.reload();
        }
      }
    );
  }

  // KEYBOARD HANDLERS
  function setupKeyboard() {
    eventMgr.setupKeyboardHandlers(
      () => state.inTapperMode,
      {
        space() {
          if (state.inTapperMode) {
            BpmController.handleTap();
          } else {
            PlaybackEngine.togglePause();
          }
        },
        ctrl() {
          if (state.inTapperMode) UIController.showTeleprompter();
        },
        ctrlSpace() {
          eventMgr.openFilePicker(dom.fileInput);
        }
      }
    );
  }

  // FILE INPUT HANDLER
  if (dom.fileInput) {
    dom.fileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!validateTextFile(file.name)) {
        alert('Please select a .txt file.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        handleFileLoad(evt.target.result);
      };
      reader.readAsText(file);
      e.target.value = '';
    };
  }

  // DONE BUTTON
  if (dom.doneBtn) {
    dom.doneBtn.onclick = () => BpmController.finishTapping();
  }

  // FULLSCREEN & WAKE LOCK
  function enterFullscreen() {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(() => {});
    }
  }

  function exitFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        state.wakeLock = await navigator.wakeLock.request('screen');
        state.wakeLock.addEventListener('release', () => {
          state.wakeLock = null;
        });
      }
    } catch (e) {
      console.error('Wake Lock failed:', e);
    }
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      state.wakeLock.release();
      state.wakeLock = null;
    }
  }

  // VIEWPORT RESIZE HANDLER
  function recalcAndResnap() {
    try {
      animator.fitFontSizeToContainer();
    } catch (e) {}
    animator.updateTransform();
  }

  window.addEventListener('resize', recalcAndResnap);
  window.addEventListener('orientationchange', () => setTimeout(recalcAndResnap, 60));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', recalcAndResnap);
  }

  // CONTEXT MENU PROTECTION
  function disableContextMenu(e) {
    e.preventDefault();
  }
  if (dom.teleprompterArea) {
    dom.teleprompterArea.addEventListener('contextmenu', disableContextMenu);
  }
  if (dom.container) {
    dom.container.addEventListener('contextmenu', disableContextMenu);
  }
  if (dom.textDiv) {
    dom.textDiv.addEventListener('contextmenu', disableContextMenu);
  }

  document.addEventListener('selectstart', (e) => {
    if (e.target.closest('#teleprompter-area')) {
      e.preventDefault();
    }
  });

  // INIT SEQUENCE
  await autoloadWelcome();
  setupTouchZones();
  setupKeyboard();
  updateBpmCounter();
  UIController.showTapper();
  state.awaitTempoOnTopTap = true;
}
