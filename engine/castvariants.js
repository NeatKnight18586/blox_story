// engine/castvariants.js — GREEK-5 cast variants (pure data transforms on cast entries; opt-in, nothing existing changes):
//   kidOf(entry, k = .7)      HERO-KID / MAE-KID: the SAME entry at a uniform 0.7 scale (preset.scale x k; M-A, M-B... keep their outfit, hair, face)
//   MEDUSA_FACES              calm -> moved: the entry's face key per state (setFace6(actor, face) swaps the decal)
//   petEyes(size)             PET (G292) eye decal specs: open = white disc + black pupil, closed = a thin dark line; a blink = swap (the fixture builds the two meshes from this spec)
//   crowdMix(folk)            the crowd's variant list: bushy-white-hair removed, young brown-updo + kid-size (0.7) variants added; {variants: [{entry, scale, young, kid, key}], youngShare}
export const KID_K = .7;
export const kidOf = (entry, k = KID_K) => ({...entry, preset: {...entry.preset, scale: +((entry.preset?.scale ?? 1) * k).toFixed(4)}, kidOf: k});
export const MEDUSA_FACES = {calm: 'neutral', moved: 'sad_soft'};
export const withFace = (entry, face) => ({...entry, preset: {...entry.preset, face}});
export function petEyes(size = [2.3, .8, .8], {r = .085} = {}) { return {r, open: {white: '#ffffff', pupil: '#101010', pupilR: r * .55}, closed: {line: '#1a1410', w: r * 1.9, h: r * .22}, spacing: Math.min(.28, size[1] * .3)}; }
export const BUSHY = 's2683482724_2';   // the white BushyLong wig (T1, T4, Mom-A, Zeus): the review's "bushy white heads"
export const YOUNG_HAIR = {id: 's1058144111_1', name: 'Americasweetheart'};   // the brown updo (Mae M-A's)
export function crowdMix(folk, {kidK = KID_K} = {}) {
  if (folk.length < 6) throw Error('crowdMix needs the 6 townsfolk T1-T6');
  const unbush = e => (e.hair?.id === BUSHY ? {...e, hair: YOUNG_HAIR} : e), adults = folk.map((e, i) => ({entry: unbush(e), scale: 1, kid: false, young: e.hair?.id === BUSHY, key: 'T' + (i + 1)}));
  const kids = [1, 2, 4, 5].map(i => ({entry: {...kidOf(unbush(folk[i]), kidK), hair: folk[i].hair ?? YOUNG_HAIR}, scale: kidK, kid: true, young: true, key: 'K' + (i + 1)}));   // kids keep a hairstyle (brown updo when the adult wears a wreath only)
  const variants = [...adults, ...kids], young = variants.filter(v => v.young || v.kid).length;
  return {variants, youngShare: +(young / variants.length).toFixed(3), bushy: variants.filter(v => v.entry.hair?.id === BUSHY).length};
}
// the share of crowd MEMBERS (not variants) that are young/kid: members = [{variant}]
export const youngShareOf = (members, variants) => +(members.filter(m => variants[m.variant]?.young || variants[m.variant]?.kid).length / Math.max(1, members.length)).toFixed(3);
