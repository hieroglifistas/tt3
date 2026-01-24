// Parser module - independent chunk, useless without orchestrator
// This file processes raw text into split rows with line numbers
// It EXPORTS a function but contains NO logic on what to do with results
export function parseFileContent(content, lineIdxOffset = 0) {
  let fileRows = String(content).split(/\r?\n/);
  while (fileRows.length && fileRows[fileRows.length - 1].trim() === "") fileRows.pop();
  
  let splitRows = [];
  fileRows.forEach((line, idx) => {
    line = String(line).replace(/^\s*\d+[\.\)\-]?\s*/, '').trim();
    const mid = Math.floor(line.length / 2);
    let splitIdx = mid;
    if (line.length > 10) {
      let left = line.lastIndexOf(' ', mid);
      let right = line.indexOf(' ', mid + 1);
      if (left !== -1 && (mid - left < 15)) splitIdx = left;
      else if (right !== -1 && (right - mid < 15)) splitIdx = right;
    }
    let first = line.slice(0, splitIdx).trim();
    let second = line.slice(splitIdx).trim();

    if (first.length === 0 && second.length === 0) {
      splitRows.push(`${idx + 1 + lineIdxOffset}&nbsp;&nbsp;`);
      splitRows.push(`<span class="ghost-number">${idx + 1 + lineIdxOffset}&nbsp;&nbsp;</span>`);
    } else if (first.length > 0) {
      splitRows.push(`${idx + 1 + lineIdxOffset}&nbsp;&nbsp;${first}`);
      splitRows.push(`<span class="ghost-number">${idx + 1 + lineIdxOffset}&nbsp;&nbsp;</span>${second}`);
    } else {
      splitRows.push(`${idx + 1 + lineIdxOffset}&nbsp;&nbsp;${second}`);
    }
  });

  return splitRows;
}

export function validateTextFile(fileName) {
  return fileName.endsWith('.txt');
}
