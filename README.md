<p align="center">
  <img src="assets/logo.svg" alt="ASPA Explorer" height="96">
</p>

<p align="center">
  <strong>Explore, check and follow the ASPA objects of the RPKI.</strong><br>
  A web page, a small API and a notification service on top of two RPKI validators, <a href="https://github.com/NLnetLabs/routinator" target="_blank" rel="noopener">Routinator</a> and <a href="https://github.com/NICMx/FORT-validator" target="_blank" rel="noopener">Fort</a>, watched over RTR as routers see them: lookups, AS path and route checks, routing incidents, statistics, feeds, badges and notifications.
</p>

<p align="center">
  <a href="https://github.com/Antonio-Prado/aspa-explorer/releases" target="_blank" rel="noopener"><img alt="latest release" src="https://img.shields.io/github/v/release/Antonio-Prado/aspa-explorer"></a>
  <a href="https://doi.org/10.5281/zenodo.23450622" target="_blank" rel="noopener"><img alt="DOI" src="https://zenodo.org/badge/DOI/10.5281/zenodo.23450622.svg"></a>
  <a href="https://aspa.ping6.it/as/AS137" target="_blank" rel="noopener"><img alt="ASPA of AS137, from ASPA Explorer" src="https://aspa.ping6.it/badge/AS137.svg?v=2"></a>
</p>

<p align="center">
  <a href="https://aspa.ping6.it/" target="_blank" rel="noopener">Live site</a> ·
  <a href="https://rpki.ping6.it/" target="_blank" rel="noopener">Validator</a> ·
  <a href="https://aspa.ping6.it/guide.html" target="_blank" rel="noopener">Guide</a> ·
  <a href="https://aspa.ping6.it/api.html" target="_blank" rel="noopener">API</a> ·
  <a href="https://aspa.ping6.it/statistics.html" target="_blank" rel="noopener">Statistics</a> ·
  <a href="https://aspa.ping6.it/status.html" target="_blank" rel="noopener">Status</a> ·
  <a href="https://github.com/Antonio-Prado/aspa-explorer/wiki/Home#" target="_blank" rel="noopener">Wiki</a> ·
  <a href="CHANGELOG.md" target="_blank" rel="noopener">Changelog</a> ·
  <a href="CONTRIBUTING.md" target="_blank" rel="noopener">Contributing</a> ·
  <a href="https://www.unipd.it/en/privacy" target="_blank" rel="noopener">Privacy</a>
</p>

<p align="center"><sub>This is the public copy of the project's development repository, kept in step with it. <strong>To contribute, use <a href="https://github.com/Antonio-Prado/aspa-explorer" target="_blank" rel="noopener">GitHub</a>: open an issue, or fork and send a pull request</strong> (how it works: <a href="CONTRIBUTING.md" target="_blank" rel="noopener">CONTRIBUTING.md</a>). You can also write to <a href="mailto:antonio.prado@dei.unipd.it">antonio.prado@dei.unipd.it</a>.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="assets/screenshots/home-light.jpg" alt="The home page: the network of the visitor first (here AS3333, no ASPA yet), the search with the other tools next to it, the ASPAs validated today and the four areas of the site"></td>
    <td width="50%"><img src="assets/screenshots/now-dark.jpg" alt="The Right now page in the dark theme: one number for each of its five parts above the tabs, and the share of invalid announcements by hour with the value of the hour under the pointer"></td>
  </tr>
  <tr>
    <td align="center"><sub>Home: the network you are on, then the search and the four areas</sub></td>
    <td align="center"><sub>Right now, in the dark theme</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/lookup-light.jpg" alt="Looking up AS680: the answer first (it has an ASPA with 6 providers, and no issue, registered in Germany), then the tabs, its own ASPA and the ASPAs that name it, each with a line that says how many the other side does not confirm"></td>
    <td width="50%"><img src="assets/screenshots/statistics-dark.jpg" alt="The Adoption page in the dark theme: the links to its parts under the title, the tiles and the ASPAs over time, stacked by RIR"></td>
  </tr>
  <tr>
    <td align="center"><sub>Look up an AS: the answer first</sub></td>
    <td align="center"><sub>Adoption, in the dark theme</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/pathcheck-dark.jpg" alt="Checking the AS path 3356 1299 680: the verdict and the hop-by-hop table"></td>
    <td width="50%"><img src="assets/screenshots/routes-dark.jpg" alt="The routes seen in BGP for AS3333: its eight prefixes checked against the ROAs (all valid), then the distinct AS paths checked against the ASPAs"></td>
  </tr>
  <tr>
    <td align="center"><sub>AS path check: verdict and hop-by-hop reasons</sub></td>
    <td align="center"><sub>Routes seen in BGP: ROAs for the prefixes, ASPAs for the paths</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/quality-dark.jpg" alt="The ASPA quality section: errors, warnings and notes, with the ASPAs of each check"></td>
    <td width="50%"><img src="assets/screenshots/share-light.jpg" alt="Share and follow: links to the page, feed and JSON of an AS, and the form to be notified by e-mail or webhook"></td>
  </tr>
  <tr>
    <td align="center"><sub>ASPA quality: what looks wrong in the ASPAs</sub></td>
    <td align="center"><sub>Share and follow: feed, notifications, badge, API</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/adoption-dark.jpg" alt="The Adoption page: the largest transit networks without an ASPA, with their customer cone and country"></td>
    <td width="50%"><img src="assets/screenshots/examples-light.jpg" alt="The examples page: a checker that reviews a list of providers and compares it with the published ASPA"><br><img src="assets/screenshots/status-light.jpg" alt="The status page: each part of the service with its state and the time of its last update"></td>
  </tr>
  <tr>
    <td align="center"><sub>Adoption: by size, RIR and country, and the largest transit networks</sub></td>
    <td align="center"><sub>Examples with a checker, and the status page</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/neighbours-dark.jpg" width="60%" alt="The neighbours of AS41327 in the routes seen in BGP, after the button that reads the registry: which are confirmed as providers by its IRR object and CAIDA, and which are not listed in its ASPA and are declared as peers"><br><sub>Neighbours of an origin, read against its IRR object and CAIDA: confirmed, probably missing, or declared as something else</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/valley-why-dark.jpg" width="60%" alt="The table of valleys seen now for AS41327, with the why? button opened on one place: the reading says that an exchange-point AS is in the valley, and the hops with what the ASPAs, the IRR objects and CAIDA say"><br><sub>Valleys seen now: <i>why?</i> reads the registry, CAIDA and RIPEstat for the hops the ASPAs refuse</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/graph-dark.jpg" alt="The neighbourhood graph of AS12779: the providers of its ASPA above, the ASes that name it below, and on the right the neighbours that the routes show, with AS60798 marked as a likely provider"></td>
    <td width="50%"><img src="assets/screenshots/live-dark.jpg" alt="The live updates of RIPE RIS Live going through AS9002, each announcement with its ASPA verdict"></td>
  </tr>
  <tr>
    <td align="center"><sub>Neighbourhood graph, with the neighbours that the routes show</sub></td>
    <td align="center"><sub>Live updates from RIS Live, checked as they arrive</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/leaks-dark.jpg" alt="Valleys today: the invalid routes of the collectors, grouped by the place of the valley, with the ASes inside it"></td>
    <td width="50%"><img src="assets/screenshots/validators-dark.jpg" alt="Validators compared: the customers whose providers differ between the Routinator and the Fort of this site, the Routinator of AS59715, rpki-client and the rpki-client of Cloudflare"></td>
  </tr>
  <tr>
    <td align="center"><sub>Valleys seen today in the table dumps</sub></td>
    <td align="center"><sub>Validators compared</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/suggest-dark.jpg" alt="A starting point for the ASPA of AS12779: the providers already listed and seen, AS60798 seen but not listed, the ones not seen, and a list to copy"></td>
    <td width="50%"><img src="assets/screenshots/compare-dark.jpg" alt="Compare two dates for AS12779: the providers its ASPA added and the ASPAs that began to name it"></td>
  </tr>
  <tr>
    <td align="center"><sub>A starting point for an ASPA, from the evidence of the routes</sub></td>
    <td align="center"><sub>Compare two dates for an AS</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/rtr-dark.jpg" width="70%" alt="The validator as a router sees it: the session, the last sync, the VRPs and ASPAs over RTR, the syncs and the anomalies, and the table of the fourteen caches side by side, each with who runs it, the flag and the number of its AS, the software and the version of RTR: Routinator and Fort of the site, the caches of SBTAP, Connesi, Karsolink, Roberto Santo and HyperBit, and the public servers of level66.network, DaKnObNET in Zurich and in Amsterdam, and Cloudflare"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>The validator as a router sees it, with the caches side by side</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/collectors-dark.jpg" width="70%" alt="Collectors compared: a bar for each collector of RIPE RIS and RouteViews (50 when the picture was taken, 21 and 29) with the places of valley it sees"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>The collectors compared, and RIPE RIS against RouteViews on the same places</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/whatif-dark.jpg" alt="What if the ASPA of AS12779 listed the proposed providers: the routes valid, unknown and invalid before and after, and the paths whose verdict changes"></td>
    <td width="50%"><img src="assets/screenshots/trends-dark.jpg" alt="Networks with an ASPA over time for Italy, with the HTML to embed the chart in another page"></td>
  </tr>
  <tr>
    <td align="center"><sub>What if the ASPA listed other providers</sub></td>
    <td align="center"><sub>Networks with an ASPA over time, by RIR or country, with an embeddable chart</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/resources-dark.jpg" alt="From allocation to ASPA: the AS numbers allocated, advertised and with an ASPA, by RIR"></td>
    <td width="50%"><img src="assets/screenshots/coverage-dark.jpg" alt="Valid routes by address space and by length of the AS path, with a bar of the three verdicts for each length"></td>
  </tr>
  <tr>
    <td align="center"><sub>From allocation to ASPA, by RIR</sub></td>
    <td align="center"><sub>Verdicts by address space and by length of the path</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/irr-dark.jpg" alt="The routing registry (IRR) of AS41327: the transit providers its aut-num declares, the intermediaries, and a table that puts the IRR object, CAIDA and the ASPA side by side with a reading for each neighbour"></td>
    <td width="50%"><img src="assets/screenshots/bulk-dark.jpg" alt="Check many paths at once: one path per line, with the verdict and the reason for each and the totals"></td>
  </tr>
  <tr>
    <td align="center"><sub>The IRR object, CAIDA and the ASPA side by side</sub></td>
    <td align="center"><sub>Many paths at once, with CSV and JSON download</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/counterpart-dark.jpg" width="70%" alt="The other side of the ASPAs that name AS41327 as a provider: 6 of 18 are not confirmed, and the table says for each AS what the IRR object of AS41327 declares, what CAIDA infers and the exchange points where both networks are"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Does the other side of an ASPA agree? The IRR object of the provider, CAIDA and the exchange points in common</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/report-dark.jpg" alt="A shared result: the summary, the table of paths and the note that the report is unverified"></td>
    <td width="50%"><img src="assets/screenshots/peek-light.jpg" alt="The quick look at AS3356: no ASPA, named as a provider by 249 ASPAs, seen in BGP"></td>
  </tr>
  <tr>
    <td align="center"><sub>A shared result, at a link of its own</sub></td>
    <td align="center"><sub>A quick look at any AS, from any table or path</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/status-months-light.jpg" width="70%" alt="Availability by month of each part of the service"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Availability by month on the status page</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/tromboning-dark.jpg" width="60%" alt="Tromboning of AS41327: the reading first (no trombone seen, and the probes whose place could be checked are where they are said to be), then a row for each probe of Globalping and RIPE Atlas in Italy with the networks on the way and the round trip"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Tromboning, measured: probes of Globalping and RIPE Atlas in the country, each checked for its place, the reading first</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/screenshots/tromboning-pair-dark.jpg" width="70%" alt="Tromboning of AS41327 over IPv4 and IPv6 on the same probes: the reading of each family first (no trombone seen), the comparison of the two, a probe that is not where it is said to be and a row for each probe"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Tromboning, IPv4 and IPv6 on the same probes: the reading of each family first, the comparison after</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/incidents-dark.jpg" alt="The Incidents page, the table by type of incident for 1,157 days of rrc00: each class with the types of the survey under it, the incidents, and the verdicts with the ASPAs of the time (routing leaks: 0.1% Invalid, 99% Unknown) and with complete ASPAs"></td>
    <td width="50%"><img src="assets/screenshots/incidents-chart-dark.jpg" alt="The chart of the Incidents page: the share of the incidents that would be Invalid against the share of the networks that publish an ASPA, the networks with the most customers first or in random order, without the persistent valleys"></td>
  </tr>
  <tr>
    <td align="center"><sub>Incidents: the verdicts of the ASPAs by type of incident</sub></td>
    <td align="center"><sub>If more networks published an ASPA: who publishes first matters</sub></td>
  </tr>
</table>

## What is it

An **ASPA** (Autonomous System Provider Authorization) is a signed RPKI object in which a *customer* AS lists the ASes that may act as its upstream *providers*. Routers use these lists to detect route leaks and some forged AS paths.

ASPA Explorer shows every ASPA that the validator currently considers valid, so you can search it, check AS paths and the routes seen in BGP against it, follow its changes and see the big picture. It runs at <https://aspa.ping6.it/> (Department of Information Engineering, University of Padova).

<sub>In numbers, on 29 October 2026: 3,519 of 88,495 networks seen in BGP have an ASPA (3.98%); 866 M routes of 50 collectors were checked that day: 87 M valid (10.1%), 777 M with no ASPA to say about some hop and 1.5 M invalid; 15,239 places of valley, with a daily history since 1 September 2026. The [Adoption page](https://aspa.ping6.it/statistics.html) has the numbers of today.</sub>

The ASPAs shown here come from a [Routinator](https://github.com/NLnetLabs/routinator) instance run at **[rpki.ping6.it](https://rpki.ping6.it/)**, which also publishes its own web UI (<https://rpki.ping6.it/ui/>) and the raw ASPA data (<https://rpki.ping6.it/jsonext?exclude=routeOrigins,routerKeys>). A second validator, [Fort](https://github.com/NICMx/FORT-validator), runs on the same host for comparison. When that instance fails or does not answer, the site reads the same three addresses from a second Routinator, the one that AS59715 runs for its own routers (`rpki.as59715.net`), and the status page says so; the second one is asked only then, through the same two-minute cache.

**No guarantee.** Everything this site gives, its pages, its API, the alerts and the messages by mail or webhook, is offered as it is, on a best-effort basis and with no guarantee of any kind. The data can be late, incomplete or wrong, and a message can be late or never arrive. Nothing here should be the only ground for a decision on a network: whoever uses it is expected to check the data on their own.

## Features

**Look up and check**

- **Lookup:** type `AS680`, `as 680` or `680` to see the AS's own ASPA, every ASPA that names it as a provider, its history and the quality findings about its ASPA. Each AS has a page of its own (`/as/AS680`) and a shareable address (`/#AS680`).
- **AS path check:** paste a path as your router shows it (neighbour first, origin last) and see whether it passes the ASPA verification procedure of the IETF draft (upstream or downstream), hop by hop, with the reason for a *Valid*, *Unknown* or *Invalid* verdict. It runs in the browser on the ASPA objects listed on the page, and a result can be shared with a link.
- **Routes seen in BGP:** for a prefix or an AS, the routes that the RIPE RIS collectors see (through RIPEstat; this box sends the prefix or the AS to RIPEstat, and the guide says so). It gives, on one page:
  - *the age of the snapshot*: RIPEstat reads the collectors from time to time, so the page says how long ago the routes were read, warns when that is more than an hour, and a button compares the shortest 24 prefixes with the looking glass of the RIPE RIS (the present state): which are no longer announced by an origin, which have a new one;
  - *origin validation*: every prefix and origin checked against the ROAs of the validator (valid, not found, invalid with the reason), asked of the page's own server;
  - *the AS paths* checked with the downstream procedure (valid, unknown, invalid);
  - *valleys*: the places that the ASPAs prove, grouped by place, with the feeders that see them, and a *why?* button that reads the IRR objects, CAIDA and RIPEstat for the hops that the ASPAs refuse and says whether the valley is probably a gap in an ASPA, with the evidence and who to ask (a reading, not a verdict);
  - *the neighbours of the origin*, with an evidence column that says which of them look like its providers because its routes go on through them to a Tier-1 network, and which of them its ASPA does not list; a button reads the IRR object of the origin and CAIDA and marks each neighbour as confirmed, probably or maybe missing from the ASPA, or declared as something else;
  - *tromboning*: a traceroute from probes in the country of the origin, of Globalping (up to twelve), of RIPE Atlas (up to eight, created by this site with its own account) or both, with the median round trip and a row for each probe, to tell a route that goes far away (100 ms or more inside a country) from a normal one, and the same probes over IPv4 and IPv6 side by side. Each probe is checked against points whose place is known: the exchange points its path crosses (the LANs and sites of PeeringDB, asked from the browser), the anchors of RIPE Atlas and, for the probes of RIPE Atlas, the instances of the DNS root servers that answer them. A round trip shorter than light in fibre allows from where the probe is said to be means that the probe is elsewhere, and it is left out of the reading.

  Evidence and tromboning are readings, with their limits stated in the page, not verdicts.
- **Live and graph:** under the routes of an AS, the updates that RIPE RIS Live hands out as they arrive, each one checked with the ASPAs (a leak shows up here while it happens); in the lookup, the neighbourhood of an AS drawn as a graph (`site/graph.js`).
- **Writing your ASPA:** an examples page with the rules, six cases, the common mistakes and a checker that reviews a list of providers and compares it with the published ASPA.

**Follow**

- **Changes:** the ASPAs that appeared, changed or disappeared in the last 14 days, an Atom feed of them (`/changes.atom`), and the history of one AS. The series is rebuilt from the RIPE NCC RPKI archive (`tools/backfill-history.py`) and extended by the `aspa-snapshot` job every day and by the `history-refresh` job every hour, so a new ASPA shows in its history within the hour.
- **A feed and a badge for every AS:** `/feed/AS3333.atom` lists the changes of its ASPA and of the ASPAs that add or drop it as a provider; `/badge/AS3333.svg` is a badge with its number of providers (Markdown and HTML to paste are in the lookup).
- **IRR next to the ASPA:** a button on the page of an AS reads its `aut-num` object (RIPE database and the mirrors of the other RIRs and JPIRR) and compares the transit providers that it declares with the providers of the ASPA, telling customers, peers and route servers (`import-via`) apart.
- **The other side of an ASPA:** an ASPA is written by the customer alone, so for every pair of customer and provider that an ASPA declares a nightly file (`/api/v1/counterpart.json`) says what the provider itself declares about that customer in its `aut-num` (the daily copies of the registries of RIPE, ARIN, APNIC, AFRINIC, LACNIC, JPIRR, NTTCOM and TC), what CAIDA infers and, when neither confirms the pair, the exchange points where both networks are (PeeringDB). The page of an AS counts the pairs that nothing confirms under its providers and under the ASPAs that name it, which is how an ASPA that lists its peers as providers shows up.
- **Alerts on invalid announcements:** a threshold on a subscription (5 to 1000 in ten minutes, once every six hours at most) from the live watcher; **recent checks** kept only in the browser, with what changed since; a **quick look at any AS** on a click, and its **name as a tooltip** when the pointer rests on an AS number (the registry name from RIPEstat, asked only for the ASes looked at, or what the number is when it is for private use, documentation or reserved; suggested by Leo Vegoda of PeeringDB), with the **flag of the country where the AS is registered** there, on the page of an AS, in the table of the RTR caches and on the Adoption page (SVG files of [flag-icons](https://github.com/lipis/flag-icons), MIT, in `site/img/flags`).
- **Many paths and shared results:** a box that checks one AS path per line (CSV and JSON download) and a *Share this result* button that turns a result into a link `/r/<id>` kept 30 days, with its own preview in a chat; `POST /api/v1/reports`.
- **Notifications:** subscribe an e-mail address (confirmed through a link, DKIM-signed mails with a one-click unsubscribe) or a webhook (verified by a challenge, signed with HMAC-SHA256, public https addresses only) to the changes of an AS, or to the state of the service (a part of it becoming late or down, and back). The people who run a cache that the site follows over RTR can be told of the anomalies of their own cache, with what the other caches did at the same time: the operator of the site adds them (`notifier/contact.mjs`) after they agreed. The service is `notifier/`, a small Node.js program with SQLite.

**Numbers**

- **Home page:** the network of the visitor first (whether it has an ASPA; one that has none comes with a button that opens the visitor's mail program with a short message to the network's contact on PeeringDB, as the page of the AS does, `site/ask-aspa.js`), a search that opens the page of an AS, the count of ASPAs with the share of the ASes seen in BGP that have one, and the four areas of the site, each with its colour: *Look up* (the tools, `/network.html`, and the page of an AS, `/as/AS680`), *Adoption* (the statistics, with the recent changes and the quality checks), *Right now* (`/now.html`: the invalid announcements as they happen, the valleys of the day, the validators compared and the RTR sessions) and *Incidents* (`/incidents.html`).
- **Statistics:** the charts of the ASPAs (over time since October 2023 by RIR, provider ASes, median providers, no-provider ASPAs or coverage, over the whole history, the last 12 months or the last 90 days, with a logarithmic scale and CSV/JSON download; per RIR; providers per ASPA; most-named providers) and the adoption: who has an ASPA by size of the network, RIR and country, and the 100 largest transit networks.
- **Valleys today:** every route of 50 collectors, twenty-one of RIPE RIS (rrc00, 01, 03, 04, 05, 06, 07, 10, 11, 12, 13, 14, 15, 16, 19, 20, 21, 23, 24, 25 and 26) and twenty-nine of RouteViews (Oregon, route-views3, 4 and 8, London, Palo Alto, Tokyo, New York, Perth, Atlanta, Singapore, Johannesburg, São Paulo, Sydney, Equinix, Amsterdam, Frankfurt (two), Rome, Hong Kong, Seoul, Bangkok, Manila, Dubai, Nairobi, Lagos, Querétaro, Santiago and Fortaleza), on five continents, checked with the downstream ASPA verification once a day (`scripts/build-leaks.mjs`, a small MRT reader in `scripts/mrt.mjs`), the places of valley grouped and told apart with the CAIDA relationships into possible leaks and ASPAs that seem to miss a provider, also as `/api/v1/leaks.json`.
- **Incidents:** a page in the menu that puts the ASPAs next to the routing incidents that the detectors of the research project (`data_scripts`, with the extensions of `tools/data_scripts/extra_detectors.py`) find in the updates of a RIPE RIS collector. For each incident the AS paths it kept are checked with the ASPAs known when it began (a timeline of the ASPAs with the time of each change, `scripts/aspa-timeline.mjs`; the verdicts that depend on an ASPA that changed around the incident are counted apart), with complete ASPAs (the providers CAIDA infers) and with a part of the networks publishing, at random or the largest first. For the prefix hijacks and the more specifics announced by another network it also says whether their origin had a route object in the IRR databases of the RIRs on that day, from a daily archive of them (`scripts/irr-registered.mjs`, `tools/irr-archive/`), which a prefix filter built from the IRR would need; and, for those and for the route leaks, whether the filter built from the AS-SET of the network that sent the routes would have let them through (`scripts/irr-asset.mjs`). A page, *False positives*, says how many of the Invalid routes come from an ASPA that forgot a provider, and how soon the networks fixed it (`tools/false-positives`). It has a table by type (with the leak types of the survey, upward, lateral and full propagation, and the other candidates, such as forged origin, poisoning, deaggregation by scale or a session ended by an update error, under their class), a chart, the whole taxonomy of the survey, and a table that says which of its 27 types the detectors observe; aggregates only (`scripts/build-incidents.mjs`, `/api/v1/incidents.json`). The page covers the time since the first ASPA (12 October 2023): the days before the recorder was started are read from the archive of RIPE RIS, the history of 22 more collectors of RIPE RIS and 28 of RouteViews is read from the archives of the two projects (a menu chooses the collector), a chart has a bar for each day, the period is a choice (everything, a year, the last 30 days), and every incident of a day is a file (`/api/v1/incidents-history.json`, `/api/v1/incidents/<collector>/<day>.jsonl.gz`).
- **Collectors compared:** a bar for each collector (places of valley seen, places that only it sees, invalid routes, feeders, routes read) and the same places told apart by who sees them, RIPE RIS only, both projects or RouteViews only (`comparison` and the figures of each collector in `/api/v1/leaks.json`).
- **Valleys over time, alerts and comparison:** the daily totals of the places of valley since 13 October 2023 (`/api/v1/leaks-history.json`, a chart on the Right now page), the places of valley that involve each AS (`/api/v1/leaks-by-as.json`, and one file for each of the last 60 days), an opt-in alert for the new places that involve a subscribed AS, and *Compare two dates* on the page of an AS (providers added and dropped, the ASPAs that began or stopped naming it, its places of valley).
- **A starting point for an ASPA:** from the evidence about the neighbours of an origin, the providers to list, the ones already declared and the weak leads, with a list ready to copy.
- **Validators compared:** the ASPAs of the two validators of this site, Routinator and Fort, of a second Routinator run by another operator (the one that AS59715 runs for its own routers, shown with its release next to ours), and of two rpki-client validators (the project's console and Cloudflare's), side by side every hour (`scripts/build-validators.mjs`), with the ASPAs on which they differ, also as `/api/v1/validators.json`; Fort has no web interface, so its ASPAs are published as they are in `/api/v1/fort-aspa.json`.
- **Manifests:** for how long the manifests of the RPKI are valid, by who runs the CA, how often they are signed again and how much time the old one still had, with what it means for security: an old copy can pass for the current one for as long as it is valid, and a CA that stops has only the time left before all that it lists is gone. A second table says how many ASPAs would still count after 12 hours, 24 hours, 2, 3 and 7 days if nothing new arrived. Measured every hour on the store of the site's Routinator (`scripts/build-manifests.mjs`), also as `/api/v1/manifests.json`.
- **The validator as a router sees it:** an independent RTR client ([RAVEN](https://github.com/nokia/bgp-routing-security-monitor), Nokia, BSD-3-Clause, in its `rtr monitor` mode; the idea is from the RIPE Labs article [*Your Router Trusts Its Validator. But Who's Watching the Validator?*](https://labs.ripe.net/author/ritesh-mukherjee/your-router-trusts-its-validator-but-whos-watching-the-validator/)) follows the site's Routinator over RTR version 2, which carries the ASPAs: the session, the last sync, the VRPs and ASPAs held and changed hour by hour for 30 days, the count of ASPAs next to the one of the JSON export, the anomalies that its adaptive detector finds in the stream of syncs and the session events, summed up every five minutes (`scripts/build-rtr.mjs`, `/api/v1/rtr.json`); a second validator of the site (Fort, on the same host as Routinator) and reference caches run by others (the Routinator of AS59715, the one of Connesi S.p.A., the first cache of Karsolink, the public RTR servers of level66.network and of DaKnObNET in Zurich, all five with the ASPAs, and the Fort of AS59715, the StayRTR of Connesi S.p.A. and the servers of DaKnObNET in Amsterdam and of Cloudflare, VRPs only) are followed by their own monitors and put side by side, so that a change seen by every cache is told from one of the site's validator alone. The status page has a check for the session, and whoever runs the site is told of every anomaly that could hurt a router: a fault of the session, or a sync that is out of the usual upwards and by more than a fault needs (a sync of 10 s, a thousand VRPs or twenty ASPAs changed at once); a sync sooner, faster or quieter than usual is not one, nor an ordinary churn of a few records, nor a serial that changed later than usual, which stays on the page. The messages come by episode, since one fault upstream of the caches shows on several of them for hours: the first anomaly at once, the ones that follow in one message when an hour and a half has passed without a new one (six hours after the first at the latest), a fault of a session as it is found. Each anomaly has an address of its own (`/now.html#rtr-a-<cache>-<time>-<trigger>`: the time in the table is the link), and so has a period (`/now.html#rtr-w-<from>-<to>`, to the minute, in UTC), which shows what every cache did in it: the records held before, at the lowest point and at the end, which caches went down and when they were back, with the anomalies of the period marked. Each cache is also set next to the others: a detector that knows only the past of a cache sees nothing in one that serves an old set, so a cache that holds a thousand VRPs or twenty ASPAs more or fewer than the median of the others says so in the table, and after three hours without a break the operator of the site and the contact of that cache are told.
- **Quality:** checks on every ASPA (AS0 mixed with other providers, a private or reserved provider, two ASes listing each other, providers no collector sees in BGP, expiring objects, very large provider sets) with counts and lists, a *Quality* block in the lookup and a *check now* link on the ASes that list each other.
- **What if:** for an AS, the routes the collectors see checked again as if its ASPA had other providers (the proposal, or the ones you type), with the routes that would become valid, unknown or invalid and the paths that change (`site/whatif.js`, pure functions with tests).
- **Over time, by RIR and country:** the networks with an ASPA month by month for all, each RIR (AFRINIC at zero is drawn too) or country (`scripts/build-trends.mjs`, `/api/v1/trends.json`), with a chart that other sites can embed (`/embed.html?country=IT`).
- **From allocation to ASPA:** the AS numbers allocated, advertised and with an ASPA by RIR, region and economy, with the figures per million Internet users, by year of allocation and width of the number, and the ASPAs that name numbers that are not allocated (`scripts/build-resources.mjs`, `/api/v1/resources.json`).
- **Valid routes by address space, IPv6 against IPv4:** the verdicts of the routes of 50 collectors weighted by the addresses they cover, by length of the AS path and by family, in a table with the ratio IPv6 / IPv4 (the `families` of `/api/v1/leaks.json`).
- **Invalid announcements, as they happen:** a sample of the RIPE RIS Live stream checked with ASPA, by hour, origin AS and prefix for 14 days, with the origins and prefixes that have most (`scripts/watch-invalid.mjs`, `/api/v1/invalid.json`).
- **Dated snapshots for research:** once a month a `.tar.gz` of the ASPAs, history, events, adoption, trends, leaks, validators and the RTR view of the caches with a manifest of SHA-256 sums (`scripts/build-dataset.mjs`, `/datasets/index.json`, CC BY 4.0); `.zenodo.json` has the metadata of the archive on Zenodo ([10.5281/zenodo.23450622](https://doi.org/10.5281/zenodo.23450622), always the latest version; every release of the GitHub copy gets its own DOI).
- **Status:** a page and a dot in the menu that say how fresh each piece of data is (validator, API files, history, BGP visibility, adoption numbers, valleys of the day, validators compared, the RTR session with the validator, notifications), a chart of the state of each part over the last 24 hours to 90 days, the availability of each part by month, kept for good, and alerts by e-mail or webhook when a part becomes late or down (`scripts/build-status.mjs` runs the checks every 15 minutes; the file is `/api/v1/status-history.json`).
- **Download:** the whole list of ASPAs as CSV or JSON, for one RIR or all.

**Open data**

- **Public API:** `/api/v1/as/3333` returns the ASPA, the ASPAs that name it, BGP visibility, quality findings and history as JSON (CORS open), next to `/api/v1/aspas.csv`, `/api/v1/aspas.json` and the files of the Adoption and Right now pages (adoption, valleys, validators, incidents, trends, resources, invalid announcements, status); see `site/api.html`, which lists them all, and the OpenAPI description in `site/api/openapi.json`.

**The project**

- **Built-in guide** (<a href="https://aspa.ping6.it/guide.html" target="_blank" rel="noopener">guide</a>), with an accessibility statement: <a href="https://aspa.ping6.it/guide.html" target="_blank" rel="noopener">read it on the site</a> (source: <a href="site/guide.html" target="_blank" rel="noopener"><code>site/guide.html</code></a>).
- **Accessible:** keyboard operable (tabs included), visible focus, skip link, light and dark themes, reduced-motion aware. Checked with axe-core in both themes (the rules of WCAG 2.0 and 2.1 at levels A and AA, and best practices) with no issues reported.
- **Plain code, no dependencies, no cookies.** The page is static JavaScript with no build step; the jobs that build the data and the services behind the notifications, the shared results and the tests on RIPE Atlas are small Node.js programs that use no npm package, and the recorder of the Incidents page is a small Python program. Strict Content-Security-Policy; remote data goes into the page only through `textContent`.

## How it works

```mermaid
sequenceDiagram
    autonumber
    actor V as Visitor
    participant B as :Browser
    participant N as aspa.ping6.it :nginx
    participant R as rpki.ping6.it :Routinator
    participant T as :RPKI repositories

    V->>B: open the page
    B->>+N: GET / (page, scripts, styles)
    N-->>-B: static files

    par ASPA objects
        B->>+N: GET /data/aspas.json
        alt response in the cache (less than 2 minutes old)
            N-->>B: cached JSON
        else cache miss
            N->>+R: GET /jsonext?exclude=routeOrigins,routerKeys
            R-->>-N: valid ASPA objects (JSON)
            N-->>B: JSON, stored in the cache
        end
        deactivate N
    and validator status
        B->>+N: GET /data/status.json
        N->>+R: GET /api/v1/status
        R-->>-N: status (JSON)
        N-->>-B: status (JSON)
    end

    B->>B: render the overview, the lookup and the path check

    loop about every 10 minutes
        R->>+T: fetch the repositories of the five RIRs
        T-->>-R: signed RPKI objects
        R->>R: validate, keep the valid ASPAs
    end
```

The diagram above is a UML sequence diagram of the data of the Look up page: the visitor's browser gets the static page from nginx and then the data, which nginx serves from its 2-minute cache or fetches from Routinator, while Routinator validates the RPKI repositories on its own schedule. Mermaid does not make the parts of a sequence diagram clickable, so here are their links: the browser is described in [Features](https://github.com/Antonio-Prado/aspa-explorer#features) and the [User guide](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide), nginx and its 2-minute cache in [Deployment](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#what-the-nginx-configuration-does), Routinator at [rpki.ping6.it](https://rpki.ping6.it/) and in the [NLnet Labs documentation](https://routinator.docs.nlnetlabs.nl/), and the RPKI repositories in [Where the data comes from](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide#where-the-data-comes-from). Around it there are a few more pieces, which the wiki describes in *Deployment*; in the next diagram the boxes are links:

```mermaid
flowchart LR
    V["Visitor's browser"] -->|"page, /data/*, /api/v1/*"| N["nginx<br>aspa.ping6.it"]
    N -->|"/jsonext, status,<br>validity"| R["Routinator<br>rpki.ping6.it"]
    N -->|"per-AS files, lists"| F[("JSON files<br>built by the jobs")]
    N -->|"/api/v1/subscriptions"| S["notifier<br>Node.js + SQLite"]
    S -->|"mail, webhooks"| U["subscribers"]
    R -.->|"fetch, validate"| T["RPKI repositories<br>of the five RIRs"]
    V -->|"routes"| P["RIPEstat"]
    N -->|"/api/v1/archive/*"| H["history branch,<br>copied every 10 minutes"]
    M["RTR monitors<br>RAVEN"] -.->|"RTR"| R
    M -.->|"RTR"| C["Fort and the<br>reference caches"]
    M --> F
    click V "https://github.com/Antonio-Prado/aspa-explorer#features"
    click N "https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#what-the-nginx-configuration-does"
    click F "https://aspa.ping6.it/api.html"
    click S "https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#notifications-optional"
    click H "https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#rebuilding-the-history"
    click M "https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-rtr-monitor-optional"
```

In a browser that allows it (GitLab does) the boxes of the diagram are links to the part of this README or of the wiki that explains them; the table below has the same links for everywhere else.

| Part | Where it is explained |
|---|---|
| The page, the lookup, the path check, the routes, the leaks | [Features](https://github.com/Antonio-Prado/aspa-explorer#features) here, and the [User guide](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide) of the wiki |
| nginx: cache, headers, proxy | [Deployment, what the nginx configuration does](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#what-the-nginx-configuration-does) |
| `build-api` (per-AS files, badges, feeds) | [Deployment, the per-AS API](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-per-as-api-badges-and-feeds) |
| `build-adoption` | [Deployment, the adoption numbers](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-adoption-numbers) |
| `build-leaks`, `build-validators` | [Deployment, the valley and validator builders](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-valley-and-validator-builders) |
| `build-rtr` and the RTR monitor | [Deployment, the RTR monitor](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-rtr-monitor-optional) |
| `build-status` and the chart of the status page | [Deployment, the status history](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-status-history) and [User guide, Status](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide#status) |
| The notifier | [Deployment, notifications](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#notifications-optional) and [User guide](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide#notifications-by-e-mail-and-webhook) |
| The history branch and the daily job | [Deployment, rebuilding the history](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#rebuilding-the-history) and [scheduled jobs](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#scheduled-jobs) |
| Behind Cloudflare or another proxy | [Deployment](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#behind-a-reverse-proxy-or-a-cdn) |

The main same-origin endpoints (the [API page](https://aspa.ping6.it/api.html) lists every file):

| Page path | What it is |
|---|---|
| `/data/aspas.json`, `/data/status.json` | Routinator's `/jsonext?exclude=routeOrigins,routerKeys` and `/api/v1/status`, proxied and cached for 2 minutes |
| `/data/validity/AS<n>/<prefix>` | Routinator's origin validation of one route |
| `/api/v1/as/<n>`, `/badge/AS<n>.svg`, `/feed/AS<n>.atom` | files built every 15 minutes for each AS; any other AS gets a generic answer |
| `/api/v1/aspas.json`, `/api/v1/aspas.csv`, `/api/v1/quality.json`, `/api/v1/meta.json` | the whole list, every finding of the quality checks, and when they were built |
| `/api/v1/adoption.json`, `/api/v1/asn-registry.json`, `/api/v1/leaks.json`, `/api/v1/resources.json`, … | numbers built once a day or every hour (the API page says which) |
| `/api/v1/archive/history.json`, `events.json`, `visibility.json` | the history branch, copied every 10 minutes |
| `/api/v1/subscriptions…` | subscriptions, confirmations, unsubscribe and health, served by the notifier |
| `/api/v1/reports`, `/r/<id>` | shared results, kept 30 days, served by the notifier |
| `/api/v1/verify?path=…` | the verdict of the ASPAs on an AS path, upstream or downstream, computed by the notifier from the ASPAs it holds |
| `/api/v1/atlas/…` | the tests of the tromboning box on RIPE Atlas, served by the Atlas service |
| `/changes.atom` | the Atom feed of the changes, proxied from the history branch |

More diagrams are in the wiki: the [jobs that build the files](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#the-jobs-at-a-glance), with their sources; the [notifier](https://github.com/Antonio-Prado/aspa-explorer/wiki/Deployment#notifications-optional), as a sequence diagram of a subscription and of the announcement of a change; and the [status history](https://github.com/Antonio-Prado/aspa-explorer/wiki/User-guide#status), as a sequence diagram of the job and of the chart. (GitLab draws the first few thousand characters of diagrams on a page and asks for a click before drawing more, which is why they are not all here.)

## Repository layout

```
site/                          the web root: the pages (index, guide, examples, incidents, api, statistics,
                               status, report, subscription, embed), their scripts and style.css, version.json,
                               api/openapi.json, paper/ and img/
notifier/                      the notification service (subscriptions, mail with DKIM, webhooks) and the shared results
atlas/                         the service that creates the tests of the tromboning box on RIPE Atlas
scripts/                       the builders of the per-AS API (build-api.mjs), of the numbers of the statistics
                               and incidents pages (build-*.mjs, with an MRT reader in mrt.mjs), the live watcher
                               (watch-invalid.mjs), the daily snapshot, release and wiki publishing, the CI
                               helpers and the unit tests (test-*.mjs)
tools/                         backfill-history.py rebuilds the history from the RIPE NCC RPKI archive;
                               data_scripts/ is the corrected copy of the research scripts of the Incidents
                               page (with extra_detectors.py and tests); replay/ runs them over past windows
docs/                          validation-known-incidents.md, the detectors over five known incidents; rpki-chain-incidents.md, the RPKI chain and its incidents; recommenders-compared.md, two ways of guessing providers against the ASPAs
deploy/nginx/                  server blocks and proxy cache zone (aspa.conf), the proxy settings shared by
                               the data endpoints (rpki-proxy.conf) and the security headers
deploy/freebsd/                rc scripts of the notifier, of the Atlas service and of the stream of the Incidents page, daily
                               refresh of the pkg vulnerability database, newsyslog rules for nginx and for the logs of the
                               RAVEN RTR monitors (rc script raven_rtr, with raven-rtr-reopen)
assets/                        logo, screenshots and credit logos used in this README
.gitlab/, .gitlab-ci.yml       issue and merge request templates, and the CI pipeline
eslint.config.mjs              security rules for the browser code (no innerHTML, eval, ...)
redocly.yaml                   rules for the validation of the OpenAPI schema (site/api/openapi.json)
.redocly.lint-ignore.yaml      the exceptions to those rules, one by one
```

## Deploy

1. Copy `site/*` to the web root (for example `/usr/local/www/aspa`).
2. Copy `deploy/nginx/aspa.conf` into nginx's `conf.d/`, and `deploy/nginx/rpki-proxy.conf` and `deploy/nginx/security-headers.conf` next to `nginx.conf`. Adjust the listen IP, server name, TLS certificate paths and the Routinator host in `rpki-proxy.conf`.
3. Write the build information shown in the footer next to `index.html`: `sh scripts/build-info.sh > build.json`.
4. For the per-AS API, badges and feeds, run `node scripts/build-api.mjs /var/db/aspa-gen` (Node.js 18+, with `site/history.js` and `site/quality.js` next to its `../site`) every 15 minutes as an unprivileged user; it builds into a new directory and switches a `current` symlink that nginx serves. Without it the AS endpoints still answer, with "no ASPA".
5. Notifications and shared results (optional): run `notifier/main.mjs` as an unprivileged user with the `deploy/freebsd/aspa_notify` rc script (Node.js 22.13 or later, for `node:sqlite`; the environment variables are listed at the top of `notifier/main.mjs`, and `site/history.js` and `site/verify.js` must be in its `../site`), route `/api/v1/subscriptions`, `/api/v1/reports`, `/api/v1/verify` and `/r/` to it as in `deploy/nginx/aspa.conf`, and publish SPF and DKIM records for the sending domain; see the wiki, Deployment.
6. Adoption numbers (optional): run `node scripts/build-adoption.mjs /var/db/aspa-gen/adoption.json` once a day (Node.js 18+ and `bunzip2`; it downloads the RIR delegation files and the CAIDA relationships into a cache next to the output). The other builders of the Adoption and Right now pages are described in the wiki, Deployment.
7. Tromboning on RIPE Atlas (optional): run `atlas/main.mjs` as an unprivileged user with the `deploy/freebsd/aspa_atlas` rc script, with `site/traceroute.js` in its `../site` and the key of a RIPE Atlas account (permission to schedule measurements, which spend the credits of that account) in a file that only that user can read, and route `/api/v1/atlas/` to it as in `deploy/nginx/aspa.conf`. Without it the box uses Globalping only.
8. Make sure the Routinator HTTP(S) port is reachable from the web server (it must expose `/jsonext`, `/api/v1/status` and `/api/v1/validity`), then `nginx -t && nginx -s reload`.

## Development

No build step and no dependencies. `make check` runs the same checks as the CI pipeline: JavaScript syntax, HTML validation, the validation of the OpenAPI schema, nginx configuration test, version consistency, a security lint of the browser code and the unit tests (`make test`: the ASPA path verification, the API and adoption builders, the evidence and traceroute readings, the status checks and the notifier). The pipeline also scans the git history for secrets (`make secrets`). Scheduled jobs audit the packages of the host weekly, log a daily snapshot of the ASPA data to the project's *Model experiments*, refresh the history branch every hour and copy the wiki to the public GitLab project and to the GitHub wiki; the builders and the notifier run on the host itself. See [CONTRIBUTING.md](CONTRIBUTING.md).

Releases follow [Semantic Versioning](https://semver.org/); the version shown in the footer lives in <a href="site/version.json" target="_blank" rel="noopener"><code>site/version.json</code></a> and must match the latest entry of the <a href="CHANGELOG.md" target="_blank" rel="noopener">changelog</a>.

## Project documents

| | |
|---|---|
| <a href="CHANGELOG.md" target="_blank" rel="noopener">CHANGELOG.md</a> | release history |
| <a href="CONTRIBUTING.md" target="_blank" rel="noopener">CONTRIBUTING.md</a> | how to contribute |
| <a href="SECURITY.md" target="_blank" rel="noopener">SECURITY.md</a> | how to report a vulnerability (also `/.well-known/security.txt`) |
| <a href="CODE_OF_CONDUCT.md" target="_blank" rel="noopener">CODE_OF_CONDUCT.md</a> | how we expect people to behave |
| <a href="docs/validation-known-incidents.md" target="_blank" rel="noopener">docs/validation-known-incidents.md</a> | the incident detectors run over five known incidents (A9, A1, A2, A10, A12): what they find, the noise, how to repeat it |
| <a href="docs/rpki-chain-incidents.md" target="_blank" rel="noopener">docs/rpki-chain-incidents.md</a> | the five links between a ROA and a router's decision, the documented incidents on each (RIR repositories, validators, routers) with their sources, and what the RTR monitor of the site sees of them |
| <a href="docs/recommenders-compared.md" target="_blank" rel="noopener">docs/recommenders-compared.md</a> | the heuristic of [RAVEN](https://github.com/nokia/bgp-routing-security-monitor)'s `aspa recommend` and the evidence of this site run over the same table dumps and judged against the published ASPAs (`tools/compare-recommenders.mjs`) |
| <a href="MAINTAINING.md" target="_blank" rel="noopener">MAINTAINING.md</a> | for the maintainers: the copies of the repository, applying a pull request, the services and the scheduled jobs |
| <a href="https://github.com/Antonio-Prado/aspa-explorer/wiki/Home#" target="_blank" rel="noopener">Wiki</a> | user guide, accessibility, deployment |
| <a href="LICENSE" target="_blank" rel="noopener">LICENSE</a> | MIT |

## Citation

The downstream verification implemented by the path check is analysed in the following paper, published in <a href="https://doi.org/10.1109/CSCN71666.2026.11771817" target="_blank" rel="noopener">IEEE Xplore</a>; the <a href="site/paper/prado-centenaro-vangelista-cscn2026.pdf" target="_blank" rel="noopener">author's accepted version (PDF)</a> is in the repository and at <a href="https://aspa.ping6.it/paper/prado-centenaro-vangelista-cscn2026.pdf" target="_blank" rel="noopener">aspa.ping6.it</a> (© 2026 IEEE; personal use is permitted, any other use requires permission from IEEE); the repository also provides a <a href="CITATION.cff" target="_blank" rel="noopener"><code>CITATION.cff</code></a>.

```bibtex
@inproceedings{prado2026aspa,
  author    = {Prado, Antonio and Centenaro, Marco and Vangelista, Lorenzo},
  title     = {Securing Multi-domain 5G/6G Routing: Towards Path Verification with {ASPA}},
  booktitle = {Proc. IEEE Conference on Standards for Communications and Networking (CSCN)},
  address   = {London, UK},
  month     = sep,
  year      = {2026},
  pages     = {484--490},
  doi       = {10.1109/CSCN71666.2026.11771817}
}
```

## Acknowledgements

Thanks to Leo Vegoda of PeeringDB for suggesting the names of the ASes as tooltips (1.52.0).

The RTR monitors are [RAVEN](https://github.com/nokia/bgp-routing-security-monitor) by Ritesh Mukherjee (Nokia, BSD-3-Clause), whose RIPE Labs article [*Your Router Trusts Its Validator. But Who's Watching the Validator?*](https://labs.ripe.net/author/ritesh-mukherjee/your-router-trusts-its-validator-but-whos-watching-the-validator/) prompted them (1.58.0); the [documentation of the monitor](https://ritmukhe.github.io/raven-docs/user-guide/cli-reference/#raven-rtr-monitor) links this site as a running instance. Connesi S.p.A. (AS15605) lets the site follow over RTR the two caches that it runs for its own routers, a Routinator and a StayRTR (1.86.0), Karsolink (AS204471) two of its own (1.91.0, 1.92.0), Roberto Santo the Routinator that he runs in the network of AS41720 (1.96.0), and HyperBit SRLs (AS208437) a Routinator of its own (1.99.0). The other reference caches are public RTR servers offered to the community: the ones of level66.network and of DaKnObNET in Zurich and in Amsterdam, which turned the ASPAs on in Zurich at our request, and the one of Cloudflare, whose JSON export is also one of the five validators compared. The second validator of the site is [Fort](https://github.com/NICMx/FORT-validator) by NIC México.

Twenty-nine of the collectors that the valleys and the study of the false positives are read from, and twenty-eight of the ones whose incidents have a history, are those of [RouteViews](https://www.routeviews.org/), the project of the Network Startup Resource Center at the University of Oregon. Their data is used under CC BY 4.0 and cited by its DOI, [10.7264/1y7v-2d90](https://doi.org/10.7264/1y7v-2d90).

## License

Released under the <a href="LICENSE" target="_blank" rel="noopener">MIT License</a>.

<p align="center">
  <a href="https://www.dei.unipd.it" target="_blank" rel="noopener"><img src="assets/credits/dei-logo.png" alt="Powered by DEI, Department of Information Engineering, University of Padova" title="Powered by DEI, Department of Information Engineering, University of Padova" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://www.freebsd.org" target="_blank" rel="noopener"><img src="assets/credits/freebsd-logo.png" alt="Served by FreeBSD" title="Served by FreeBSD" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://nlnetlabs.nl/projects/routinator/" target="_blank" rel="noopener"><img src="assets/credits/routinator-avatar.png" alt="Validated by Routinator, by NLnet Labs" title="Validated by Routinator, by NLnet Labs" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://nicmx.github.io/FORT-validator/" target="_blank" rel="noopener"><img src="assets/credits/fort-logo.svg" alt="Validated by Fort, by NIC México" title="Validated by Fort, by NIC México" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://www.rpki-client.org/" target="_blank" rel="noopener"><img src="assets/credits/rpki-client-logo.png" alt="Compared with rpki-client" title="Compared with rpki-client" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://github.com/bgp/stayrtr" target="_blank" rel="noopener"><img src="assets/credits/stayrtr-logo.png" alt="Compared with StayRTR" title="Compared with StayRTR" height="40"></a>
  &nbsp;&nbsp;&nbsp;
  <span role="img" aria-label="Inspired by passion" title="Inspired by passion">❤️</span>
</p>
