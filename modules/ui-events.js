// UI Event Handlers - fragments with NO standalone logic
// By itself doesn't know state management, just passes callbacks around
export class UIEventManager {
  constructor() {
    this.touchStartY = 0;
    this.touchStartX = 0;
    this.bpmTapTimes = [];
    this.maxTaps = 8;
    this.lastTap = 0;
  }

  setupTouchZones(zones, callbacks) {
    // zones = { left: elem, center: elem, right: elem }
    // callbacks = { left: fn, center: fn, right: fn, swipeDown: fn }
    if (!zones) return;

    ['left', 'center', 'right'].forEach(position => {
      const zone = zones[position];
      if (!zone) return;

      zone.addEventListener('touchstart', (e) => {
        this.touchStartY = e.touches[0].clientY;
        this.touchStartX = e.touches[0].clientX;
      });

      zone.addEventListener('touchend', (e) => {
        const touchEndY = e.changedTouches[0].clientY;
        const touchEndX = e.changedTouches[0].clientX;
        const swipeDistance = touchEndY - this.touchStartY;
        const horizontalDistance = Math.abs(touchEndX - this.touchStartX);

        if (swipeDistance > 50 && horizontalDistance < 50) {
          callbacks.swipeDown?.();
        } else {
          e.preventDefault();
          callbacks[position]?.();
        }
      });
    });
  }

  setupKeyboardHandlers(inTapperMode, callbacks) {
    // callbacks = { space: fn, ctrlSpace: fn, ctrl: fn }
    document.addEventListener('keydown', (e) => {
      if (inTapperMode?.()) {
        if (e.code === 'Space') {
          e.preventDefault();
          callbacks.space?.();
        }
        if (e.ctrlKey) {
          callbacks.ctrl?.();
        }
        return;
      }

      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        callbacks.ctrlSpace?.();
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        callbacks.space?.();
      }
    });
  }

  handleBpmTap() {
    const now = performance.now();
    if (now - this.lastTap < 100) return null;
    
    this.lastTap = now;
    this.bpmTapTimes.push(now);
    if (this.bpmTapTimes.length > this.maxTaps) this.bpmTapTimes.shift();

    if (this.bpmTapTimes.length <= 1) return null;

    let intervals = [];
    for (let i = 1; i < this.bpmTapTimes.length; i++) {
      intervals.push(this.bpmTapTimes[i] - this.bpmTapTimes[i-1]);
    }
    const avg = intervals.reduce((a,b)=>a+b)/intervals.length;
    return Math.round(60000 / avg);
  }

  resetBpmTaps() {
    this.bpmTapTimes = [];
    this.lastTap = 0;
  }

  openFilePicker(inputElement) {
    inputElement?.click();
  }
}

export function bpmToMs(bpm) {
  return 60000 / bpm;
}
