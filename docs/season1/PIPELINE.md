# Season 1 pipeline — build habits

## Build habits
- STEAL FIRST: before building any new kit, list 2–3 proven open implementations (permissive licence), pick one, adapt; build from scratch only if none fits. (Owner, SEA-1d: the ocean detail layer = Tessendorf 2001 FFT ocean, after github.com/jbouny/fft-ocean, MIT; see docs/LIBRARY.md.)
- Exact layout geometry in the prompt; deck/ground by raycast; authored cameras only from rendered candidates with a clearance gate; models needed for rendering must be available locally (artifact) before a kit session. (Owner, SHIP-1c, after two blind fleet rounds.)

**Assets (owner rule, D21):** Assets: pick the best existing assets per episode (Creator Store via the farm fetcher, CC0), shapes untouched; they get the rbxlook lighting preset. Effort goes to story, camera and acting, not remodelling. Previs/animatic before any polish.

**Farm sharding (owner rule, permanent, KRAKEN-1a):** Every farm render job is sharded up to 20 parallel jobs; never one long serial job. (20 = the Free-plan concurrency cap; more just queues.) Pattern: a matrix of shards (frames or stills) → artifacts → a collect job stitches them (flight = 4 shards, fleet = 20: 5 AFTER stills, 5 BEFORE stills, 10 life slices of 24 frames, merged by `scripts/v2/fleet-merge.js`; kraken = 1 shard per candidate). Fleet checks: luma within ±10 % on every shot, F3 night included (the old "not darker than BEFORE" is gone).
