// node stories/last-floor/make_cues.js: SYNTHETIC cues.json for REEL 1 (no voice yet; the proof6 make_cues.js method). One cue line per script.txt line
// (the text unchanged); a natural 3.3 words/s OVERALL (pauses included: 397 words ≈ 2:00, PREFLIGHT "VOICE"): pauses after commas / sentence ends /
// paragraphs, the word step = what is left. Pure in the script: re-run = same file.
// The real voice replaces this with `npm run v2:align` (scripts/v2/align.py) and nothing else changes (brief2spec snaps the BRIEF rows to the new cues).
import {readFileSync, writeFileSync} from 'node:fs';
export const PACE = {wps: 3.3, word: .22, comma: .1, stop: .25, line: .1, para: .45};
export function synthCues(script, P = PACE) {
  const toks = script.split(/\s+/).filter(x => /[A-Za-z0-9]/.test(x)), paras = script.trim().split(/\n\s*\n/).length, nl = script.trim().split(/\n/).filter(l => l.trim()).length;
  const pauses = toks.filter(x => /[.?!]["”]?$/.test(x)).length * P.stop + toks.filter(x => /[,;:]$/.test(x)).length * P.comma + (nl - paras) * P.line + (paras - 1) * P.para;
  const step = (toks.length / P.wps - pauses) / toks.length; if (!(step > P.word)) throw Error('pauses leave no time for the words');
  const lines = []; let t = 0, n = 0, prevBlank = false;
  for (const raw of script.split(/\r?\n/)) {
    const text = raw.trim(); if (!text) { prevBlank = true; continue; }
    if (n) t += prevBlank ? P.para : P.line; prevBlank = false;
    const words = [];
    for (const tok of text.split(/\s+/)) { const w = tok.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, ''); if (!w) continue;
      words.push({w, start: +t.toFixed(3), end: +(t + P.word).toFixed(3)}); t += step;
      if (/[.?!]["”]?$/.test(tok)) t += P.stop; else if (/[,;:]$/.test(tok)) t += P.comma; }
    lines.push({line: ++n, text, start: words[0].start, end: words.at(-1).end, words});
  }
  return {story: 'last-floor', audio: null, synthetic: true, duration: +(lines.at(-1).end + .4).toFixed(3),
    method: `SYNTHETIC placeholder (no voice): ${P.wps} words/s overall (word step ${step.toFixed(3)} s), pauses comma ${P.comma} s, sentence ${P.stop} s, line ${P.line} s, paragraph ${P.para} s (stories/last-floor/make_cues.js); replaced by align.py when Mark records`, lines};
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const c = synthCues(readFileSync('stories/last-floor/script.txt', 'utf8'));
  writeFileSync('stories/last-floor/cues.json', JSON.stringify(c, null, 1) + '\n');
  console.log(`cues.json SYNTHETIC: ${c.lines.length} lines, ${c.lines.reduce((a, l) => a + l.words.length, 0)} words, ${c.duration} s`);
}
