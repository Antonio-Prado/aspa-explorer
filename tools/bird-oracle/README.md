# BIRD as a second opinion on the ASPA verdicts

The path check of the site (`site/verify.js`), the API that reads a path as text (`GET /api/v1/verify`, `notifier/verify.mjs`)
and the classifier of the places of valley, of the invalid announcements and of the incidents (`classify` in
`scripts/build-leaks.mjs`) are compared with another implementation of the verification procedure of draft-ietf-sidrops-aspa-verification: the one in
[BIRD](https://bird.network.cz/) 3. The verdicts BIRD gives are kept in `scripts/fixtures/bird-aspa-verdicts.json`, and
`scripts/test-bird-verdicts.mjs`, one of the unit tests, checks that the site gives the same ones. The test needs only Node:
BIRD is needed only to make the fixture again.

## What is in the fixture

Two groups of paths, each with its own ASPAs (the ASPAs of one group cannot change a verdict of the other):

- `ris`: paths of a table dump of RIPE RIS (`rrc00`, 00:00 UTC), plain AS_SEQUENCE as received, prepending kept, with at least
  one AS that has an ASPA. They are picked without chance: in each pair of verdicts that the site gives (downstream and upstream)
  the 300 paths with the lowest SHA-256, and 150 in each of a few shapes (prepending; one or two ASes; eight or more; an AS whose
  ASPA names no provider). Only the ASPAs of the ASes in those paths are kept, as the site published them that day.
- `exhaustive`: every path of one to five ASes, with no AS repeated next to itself, over five documentation AS numbers
  (RFC 5398): 64496 lists 64497, 64497 lists 64498, 64498 has no provider (AS0), 64499 lists 64498, 64500 has no ASPA.

Paths with an AS_SET are left out: the site does not check them (the procedure makes them Invalid).

A case is `[path as received (neighbour first, origin last), downstream, upstream]`, with `v` valid, `u` unknown, `i` invalid.

## How BIRD judges them

`make-cases.mjs` writes a configuration with one ASPA table and one route table for each group: the ASPAs are static `route aspa`
records (`transit` for an ASPA that names AS0 only), and each path is the AS_PATH of a static route on a /24 of its own
(`bgp_path.prepend` of every AS). `run-bird.sh` starts BIRD as an ordinary user, with its own control socket and pid file and no
kernel protocol, and lists the routes under each verdict: `aspa_check_downstream(table)` downstream and
`aspa_check(table, bgp_path, true)` upstream. `collect.mjs` stops if BIRD did not load every path and every ASPA, or if a path is
under no verdict or under two, and writes the fixture with one ASPA and one path per line.

## Making it again

```sh
curl -O https://data.ris.ripe.net/rrc00/2026.12/bview.20261208.0000.gz       # or any later dump
curl -o aspas.json https://aspa.ping6.it/api/v1/aspas.json
RIB_LABEL=rrc00 node --max-old-space-size=16000 tools/bird-oracle/make-cases.mjs bview.20261208.0000.gz aspas.json work
BIRD=/usr/sbin/bird BIRDC=/usr/sbin/birdc sh tools/bird-oracle/run-bird.sh work
node tools/bird-oracle/collect.mjs work scripts/fixtures/bird-aspa-verdicts.json
node scripts/test-bird-verdicts.mjs
```

Reading the dump of 8 December 2026 (58 million routes, 4 million distinct paths with an ASPA) took about a minute and 2.5 GB of
memory, and picks the same paths every time it is run on the same files. BIRD
need not be installed: on Debian the package of CZ.NIC Labs (`pkg.labs.nic.cz/bird3`) can be unpacked with `dpkg-deb -x` and
run from there, with `LD_LIBRARY_PATH` pointing at an unpacked `libssh-4` if the system lacks it. The fixture of 8 December 2026
was made with BIRD 3.4.1: no path of either group was judged differently by the site.

If a path is judged differently, keep it in the fixture: either the site or BIRD is wrong, and the path is the way to find out.
