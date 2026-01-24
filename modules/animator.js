// Animator module - handles text rendering and line-by-line scrolling
// Standalone it doesn't know WHAT to animate or WHY
export class TextAnimator {
  constructor(textDiv, container) {
    this.textDiv = textDiv;
    this.container = container;
    this.lines = [];
    this.currentLine = 0;
    this.stripRegex = /^\s*(?:<span\b[^>]*class=["']?ghost-number["']?[^>]*>.*?<\/span>|\d+(?:&nbsp;|\s)+)/i;
  }

  setLines(lines) {
    this.lines = lines;
  }

  renderLines(currentLineIdx = this.currentLine, textCentered = false) {
    if (!this.textDiv) return;
    this.textDiv.innerHTML = this.lines.map((line, idx) => {
      let rowClass = '';
      if (idx === currentLineIdx - 1) rowClass = 'zero-row';
      else if (idx === currentLineIdx) rowClass = 'first-row';
      else if (idx === currentLineIdx + 1) rowClass = 'second-row';
      else if (idx === currentLineIdx + 2) rowClass = 'third-row';

      let content = line;
      if (textCentered) {
        content = String(line).replace(this.stripRegex, '').trim();
      }
      return `<div class="${rowClass}">${content}</div>`;
    }).join('');
  }

  fitFontSizeToContainer() {
    const container = this.container;
    if (!container || !this.textDiv) return;
    
    let maxLine = '';
    this.lines.forEach(line => {
      if (line.length > maxLine.length) maxLine = line;
    });
    if (!maxLine) maxLine = ' ';

    this.textDiv.innerHTML = `<div>${maxLine}</div>`;
    let fontSize = 80;
    this.textDiv.style.fontSize = fontSize + 'px';
    
    const containerWidth = container.clientWidth;
    let textWidth = this.textDiv.scrollWidth;
    
    while (textWidth > containerWidth && fontSize > 10) {
      fontSize--;
      this.textDiv.style.fontSize = fontSize + 'px';
      textWidth = this.textDiv.scrollWidth;
    }

    this.renderLines();
    this.textDiv.style.fontSize = fontSize + 'px';
    this.updateTransform();
  }

  getLineHeight() {
    const firstLine = this.textDiv?.querySelector('div');
    return firstLine ? firstLine.getBoundingClientRect().height : 70;
  }

  updateTransform() {
    if (!this.textDiv) return;
    const lineHeight = this.getLineHeight();
    const totalLines = this.lines.length;
    const visibleLines = Math.max(1, Math.floor(this.container?.clientHeight / lineHeight || 1));
    let maxCurrentLine = Math.max(0, totalLines - visibleLines);
    let safeCurrentLine = Math.max(0, Math.min(this.currentLine, maxCurrentLine));
    this.textDiv.style.transform = `translateY(-${lineHeight * safeCurrentLine}px)`;
  }

  scrollToLine(lineNum) {
    this.currentLine = Math.max(0, Math.min(lineNum, this.lines.length - 1));
    this.renderLines(this.currentLine);
    // Force reflow before transform for smooth animation
    if (this.textDiv) this.textDiv.offsetHeight;
    this.updateTransform();
  }

  incrementLine() {
    if (this.currentLine < this.lines.length - 1) {
      this.currentLine++;
      this.renderLines(this.currentLine);
      if (this.textDiv) this.textDiv.offsetHeight;
      this.updateTransform();
    }
  }

  reset() {
    this.currentLine = 0;
    this.renderLines(0);
    if (this.textDiv) this.textDiv.style.transform = 'translateY(0)';
  }

  toggleAlignment(enabled = null) {
    // Toggle or set centered state and return new value
    if (typeof this._centered === 'undefined') this._centered = false;
    this._centered = (enabled !== null) ? Boolean(enabled) : !this._centered;
    return this._centered;
  }
}
