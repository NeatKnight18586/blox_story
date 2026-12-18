# THE LAST FLOOR — board v3 SHOT INTENT (chat, 2026-12-19)
The chat gives the INTENT; the Claude Code session that can see real engine frames sets the exact camera numbers in-engine (start from layout2.json's camera for the same setup), adds the `act` steps, and clay-checks first/middle/last frames until every setup reads. Script, voice, cast, sets, look: locked. Movement = the locked R2c stack (docs/MOTION.md). Captions = pop-shorts-v7 (locked; not the white captions from the motion test).
Rules: docs/CAMERA.md (Gneef lens, scale ladder), docs/STORYBOARD.md, docs/MOTION.md (every cut moves, eyelines, no stiff poses), DIRECTING.md (angles carry rank). Shonen staging (LESSONS 23): rival power shots, public humiliation, the climb = the trial, the yell = the turn, the crowd rally, the rival takes the hand. Hero screen-left in confrontations. Keep each setup's beats (punches / face changes) from layout2.json unless a line below changes them.

| # | line (start) | ACTION (who does what, on which word) | camera intent | must read |
|---|---|---|---|---|
| 1 | In this town… | none (world) | HOOK: the whole beanstalk from far + low, the five cloud islands stacked up it, top lost in cloud; slow tilt up; cut on CLIMB to a faster rise along the bark | the tower of towns, in the first frame |
| 2 | I've never made it… | hero clings on the first leaf, looks down, gulps (face scared) | MWS 3/4 above-side (as shot 10 base, which passed): him + the drop to the square | his face + the drop |
| 3 | Our beanstalk… | none | rise up the stalk past each deck (Mist → Gold), decks' edges and houses passing | 5 clouds / decks |
| 4 | On your thirteenth… | birthday kid steps up to the bark (walk 2 studs) on BIRTHDAY, looks up on CLIMB; crowd cheers on EVERYONE (crowd idles + 2 cheering) | as layout2 4 + its punches | kid + balloons + crowd |
| 5 | Mist kids… | a mist kid hangs laundry / leans on a rail, sighs (sad) | as v2d 5 | kid + shack |
| 6 | Rain kids… | a rain kid steps out of a puddle, shakes a foot on SOCKS | as v2d 6 | kid + house + rain |
| 7 | White cloud… | white kid walks past the houses toward camera, smiles | as v2d 7 | kid + houses |
| 8 | Gold cloud… | gold kid turns to the sun, arms out (cheer clip) | as clay 8 (OK) | castle + kid + sun |
| 9 | Root kids get the mud… | hero pulls a boot out of the mud on MUD; on ME looks up and grins (wave small) | as clay 9 (OK) high angle → CU | hero in mud; grin on ME |
| 10 | On my birthday… | hero steps onto the leaf proudly (jump clip small) on LEAF; on DOWN looks down, freezes, face scared | WIDER than v2c (the leaf lifts him: frame him MWS, head in the upper third) | leaf + him + drop |
| 11 | My mom… | mom climbs the ladder (rbx_climb on the ladder) to the leaf; kids point + laugh (humiliation) | low from the square (as clay 11 OK) + `light.fill` 0.5 | ladder + mom + hero + laughing kids |
| 12 | But down here… | hero crouches, presses an ear toward the ground / bark | as clay 12 (OK) | hero + kids passing |
| 13 | The stalk hums… | hand flat on bark, eyes close on HUMS | as clay 13 (OK) | hand + closed eyes |
| 14 | The puddles shake… | climbers move up the bark (rbx_climb, 2-3 studs); the hero watches a puddle ripple | as clay 14 (OK) | climbers + hero |
| 15 | And in every birthday photo… | hero walks up to the photo wall (2 studs), points at the leaning stalk on LEANS | OTS as v2 15 (photo frame must not cover him: hide-near) | photos + his point |
| 16 | Nobody climbs past Gold. | gold kids at the rope line turn and look up | as clay 16 (OK) | rim + drop + cloud above |
| 17 | Above Gold… | gold kid looks up, steps back on GIANT (fear) | as clay 17 | her face; the cloud |
| 18 | Climb too high… | the giant's hand slides round the stalk out of the cloud (giant hug → reach) | as clay 18 (OK) | the barn-sized hand |
| 19 | It plucks you off… | thrown kid falls into the hay (fall-in-hay) on HAY; hero waves sheepishly on ME; kids point + laugh on DOWN; hero's face drops on WORSE | as clay 19 (OK) | hay + both root kids + laughing kids |
| 20 | Then there's Crest. | Crest turns to camera, adjusts his hat, smug (power) | LOW 3/4 (as clay 20 OK) | Crest + castle |
| 21 | Crest reached Gold… | Crest climbs over the rim and throws his arms up (cheer) on HUNDRED; crowd cheers | as clay 21 | Crest + cheering crowd |
| 22 | He built a palace… | none (world) / a kid floats in the pool on POOL | as clay 22 (OK) | castle; pool |
| 23 | Next, he says… | Crest points up on SKY, chin up | as clay 23 | Crest + point |
| 24 | Kids say the giant… | two kids tease (point, laugh), hero shrinks, then shrugs on SON | as clay 24 | hero + teasing kids |
| 25 | I'm not. My dad… | dad holds up a turnip (openHand) on TURNIPS, hero grins | as clay 25 | dad + turnips |
| 26 | On Crest's big day… | the whole town climbing up (rbx_climb, staggered) | as clay 26 (OK) | many climbers |
| 27 | I stayed at the roots… | hero alone, hand on the bark; on GROANING he startles, steps back | as clay 27 | empty square + hero |
| 28 | The stalk bent… | castle tilts, tub slides (tubSlide); Crest grabs a banner, wide eyes on OFF | as clay 28c (OK) for OFF; base wider on the castle + Crest small | tub sliding |
| 29 | Everybody panicked… | Gold kids run to the bark and climb (run → climb) | as clay v2c 29 (OK) | panic + climbers |
| 30 | So for the first time… | hero takes a breath, sets his beanie, grabs the bark on CLIMBED and starts up (rbx_climb) | CU 3/4 → on CLIMBED the low angle up (as clay 30/30b) | determination; the start of the climb |
| 31 | Past Mist. Past Rain. | hero climbing past the Mist rim (rbx_climb, visible rise) | 3/4 SIDE so the rise + contact read (the motion test B failure) | the climb |
| 32 | Okay, twice. | hero glances down, freezes, then keeps climbing | as v2c 32 (OK) | the drop |
| 33 | At the Last Floor… | hero pulls himself over onto the cloud top (climb → stand), looks up | as clay 33 (OK) | the giant looming |
| 34 | An old giant… | giant hugs the stalk, SHAKES (tremble) on SHAKING | as clay 34 (OK) | scale |
| 35 | He wasn't throwing… | giant's face, tired eyes blink | as clay 35 (OK) | face |
| 36 | He was holding… | giant's hands tighten on HEAVIER | as clay 36 (OK) | hands |
| 37 | So I did what… | hero puts his ear + hand to the bark on LISTENED (eyes closed), spins round and yells (cheer arms) on YELLED | as clay 37 / 37b (OK) — the TURN: low heroic angle | ear on bark → the yell |
| 38 | Everybody, down!… | gold crowd looks up, the gold kid smiles + nods on BELIEVED, kids start toward the bark | as clay 38 (OK) + hide-near | her smile; the rally |
| 39 | The whole town climbed down. | everyone climbing DOWN (rbx_climb reversed), staggered | as v2c 39 (OK) | many climbers going down |
| 40 | Everyone but Crest. | Crest alone, arms crossed → drops his arms, looks down | as clay 40 (OK) | Crest small and alone |
| 41 | I held out my hand… | hero walks to Crest (2 studs) and holds out his hand on HAND; Crest looks at it on FIRST; Crest takes it (handshake) on TOOK | 3/4 front two-shot (the motion test C framing that PASSED), hero screen-left | the handshake |
| 42 | The stalk straightened. | none (world) | as clay 42 (OK) | straight stalk |
| 43 | The giant let go… | giant lets go with one hand and waves (subtle smile); hero waves back | as clay 43 / 43b (OK) | the wave |
| 44 | Now every kid… | kids walk up to the bark round the hero, put their hands on it (the hero shows them) | as clay 44 (OK) | kids + hero at the roots |
| 45 | Someone has to listen… | hero turns to camera, small smile, then looks up | rise up the straight stalk into the clouds (bookend of 1) | the final image |
