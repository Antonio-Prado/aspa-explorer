# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Each version is a tag, and its release, with these notes, is on [GitHub](https://github.com/Antonio-Prado/aspa-explorer/releases).
A few numbers were deployed and folded into the next release without a tag of their own (1.13.0, 1.14.0, 1.16.0, 1.17.0, 1.18.3, 1.20.1, 1.20.2, 1.39.3, 1.43.9, whose changes are in 1.43.10, 1.58.0, whose changes are in 1.58.1, and 1.95.0, corrected by 1.95.1 the same hour), and 1.23.2 was not used.

## [1.125.0] - 2027-01-02

### Added

- The Manifests tab says how many ASPAs would still count after 12 hours, one day, two, three and seven, if a validator received nothing new from now on, by who runs the CA. Each ASPA is followed up to the trust anchor: it counts until the first manifest on the way expires. The same numbers, with the ROAs, are in `/api/v1/manifests.json` (`nothing_new`).
- The text on security says that not every validator refuses a manifest older than the one it has: Fort does not yet (CVE-2024-56170).

## [1.124.0] - 2027-01-02

### Added

- The Right now page has a fifth tab, *Manifests*: for how long the manifests of the RPKI are valid, by who runs the CA (each registry, the national registries, the holders themselves), how often they are signed again and how much time the old one still had. With it, what this means for security: what a long and a short validity expose to, what a recent signature says and what it does not, the offline keys of the trust anchors, what happens when the signing goes wrong, and what an operator can do, with the sources. The numbers are measured every hour on the store of the Routinator of the site (`scripts/build-manifests.mjs`) and are also at `/api/v1/manifests.json`; the guide says how.

## [1.123.3] - 2027-01-02

### Fixed

- A cache told as apart from the others whose session then drops is no longer told as back in line: without a session it is not compared at all. The alert on its end comes when the cache is compared again and is in line.

## [1.123.2] - 2027-01-02

### Fixed

- A cache with which the RTR monitor has no session is told, to the operator of the site and to the contact of the cache: once when it has been so for an hour, and once when the session is back. Until now nothing was sent: the only sign of it, the data that stands still, was left out as a repetition of the alert on the serial, which is not given without a session. When at least half of the caches followed are without a session at the same time, the cause is the network of the monitor, and only the operator is told.

## [1.123.1] - 2026-12-30

### Fixed

- The incidents of 17 collectors of RIPE RIS (rrc04, rrc05, rrc06, rrc07, rrc10, rrc11, rrc13, rrc14, rrc15, rrc16, rrc18, rrc20, rrc21, rrc22, rrc23, rrc24 and rrc26) are read again from 1 November to 29 December 2026, and their history has the new days. From 25 November these collectors were read hour by hour while the day was going on, with the ROAs of the day before: a route whose ROA had been made on that day was counted as a prefix hijack (PRH). From 1 to 5 December the links were also compared with the relationships of CAIDA of November, because the file of December was not out yet. In these 59 days the prefix hijacks of the 17 collectors are 1,435,035 and not 1,518,648 (5.5% fewer), all the incidents 47,202,339 and not 47,369,012 (0.4% fewer), and the Invalid ones 3,423,143 and not 3,425,713 (0.1% fewer). The days that had been read whole, until 24 November and from 28 to 29 November, are the same as before, byte by byte.
- From today these collectors are read a whole day at a time, an hour after it ends, with the ROAs of the day itself, as those of RouteViews are. rrc01, rrc03, rrc12, rrc19 and rrc25 are being read again too, and their days are replaced as they are done. rrc00 has its own recorder, which refreshes the ROAs during the day, and does not change.

### Known limits

- The first days of a month are read with the relationships of CAIDA of the month before, until the file of the month is published.

## [1.123.0] - 2026-12-30

### Added

- *Incidents* has the history of **28 collectors of RouteViews**, next to the 23 of RIPE RIS: the menu *Collector* lists them in two groups, with the place of each. The days are read from the update files of the archive of RouteViews with the same detectors and thresholds, from 12 October 2023 or from the first day of the collector, and each has its periods, its chart, the files of its days and `/api/v1/incidents-history-<collector>.json`. The page, the guide and the README cite RouteViews by its DOI.
- A day for which the archive has not all the update files says so in the chart, and the note next to the period counts these days: `missing_files` in the line of the day, for the collectors of the two projects.
- `project` (RIPE RIS or RouteViews) in `/api/v1/incidents-collectors.json`.
- The collectors of RouteViews are followed from 29 December 2026: each day is read whole an hour after it ends and is on the page the same night. `tools/backfill/backfill.py` reads the collectors of RouteViews too.

### Changed

- A collector that was started after the first ASPA has a history that begins with its first day: the chart and the note say so (`begins`), and do not count the days before as days still to read. A day for which the archive has no update file at all is told apart from a day not read (`days_without_files`). A day that was read and has no incident is a day with zero, not a missing one, and the days end with the last one read: the few incidents that ended just after it no longer make a day of their own.
- `tools/backfill/backfill.py --follow` reads each day whole, an hour after it ends, with the ROAs and the delegation files of the day itself, for the two projects: until now it read a day of RIPE RIS hour by hour, with the ROAs of the day before. A day whose files are late waits for them, up to three days, instead of being read with a hole.

### Fixed

- The incidents of rrc18 (Barcelona) of 19, 20 and 21 December 2026 and the ones of rrc10 (Milan) of 22 December are read again: RIPE RIS published 599 and 5 of their update files after those days had been read, and 20 December had no incident at all.

## [1.122.1] - 2026-12-29

### Changed

- The tooltip of an AS number says what the number is when it is assigned to no network: private use, documentation, AS_TRANS, or reserved, with the RFC (for instance *AS4200000178: reserved for private use (RFC 6996)*). Until now these numbers had no tooltip, because the registries have no name for them. Nothing is sent to RIPEstat for them.

### Fixed

- The tooltip of an AS shows also when the pointer jumps to its chip or link straight from an AS number written in the text next to it.

## [1.122.0] - 2026-12-24

### Changed

- *False positives* reads 50 collectors: the 29 of RouteViews are added to the 21 of RIPE RIS, for the same 58 days (1 September to 29 October 2026, without 16 October), with the same rules, ASPAs, CAIDA files and copies of the IRR. The operator fixed 4,031 of 35,810 places (11.3%), with 178 providers added by 133 networks, and the median time to the fix is 3 days; with RIPE RIS alone they were 2,838 of 28,048 (10.1%), 170 providers by 130 networks, and 4 days. The page says the figures of before, and cites RouteViews by its DOI.
  - One network, whose routes reach a RouteViews collector, withdrew its own ASPA more than once and holds 99.6% of the routes of the class *An ASPA of the path withdrawn* (12.8% of all the Invalid routes), almost all of them with a private AS number next to it in the path: the note under the table says so when one network holds more than half of that class, from the new field `withdrawn_down` of `/data/false-positives.json`.
  - `tools/false-positives/merge-places.mjs` puts together two runs over different collectors.

## [1.121.0] - 2026-12-23

### Changed

- The alert on the invalid announcements of an AS says why they are invalid. The mail names the two hops of the path that the ASPAs exclude, with what each of those ASPAs lists, shows the path seen most with a link that checks it hop by hop, and says what the subscriber can look at: whether the hop is about their own ASPA or about the ones of other networks. It also says that it counts announcements and not routes. Until now it had only the count and the prefixes, and the reader could not tell a missing provider of their own from a problem elsewhere. The webhook `aspa.invalid` and `/api/v1/invalid-last.json` have the same in the new field `breaks`; nothing else in them changes.

## [1.120.0] - 2026-12-23

### Changed

- **The paths are judged as a router judges them.** A route server that does not put its own AS number in the paths (RFC 7947) is never in them and plays no part. One that does is in them, and the ASPA verification treats it as a provider of its members, which have to list it (the examples page already said so). Until now the valleys of the day, *check again* on *Valleys today*, the invalid announcements of the last 14 days and the evidence of the providers on the page of an AS left the ASes of the list of exchange points of CAIDA out of the paths: exactly the route servers that count, and with a list that misses some of them. The list is now used only to explain. The history of the valleys and the page of the false positives are computed again in this way.
  - The valleys: every day of the history, from 13 October 2023, is computed again from the same table dumps of 00:00 UTC, with the same collectors and the same CAIDA files, so that only the reading of the paths changes; 28 November and 6 December 2026, which had only the row of the latest dumps, now have their document too (6 December with 49 collectors: route-views.sg has no dump of 00:00 UTC of that day, and the row had read a later one). The files say `"ixp": "kept"`, each row of the history too; a note under the chart says from which day, should a row of before be left. The notifier takes the first such file as a new baseline: nobody is told about places that only the new way of reading brings.
  - The invalid announcements of the last 14 days count the routes through a route server that its member does not list; the note under the tables says from when, while hours of before are in them (`ixp_kept_from`).
  - *Check again* judges the paths as they are; for a file of before it still leaves the same ASes out, so that the place is the one the file found.
  - The page of an AS: an AS of the list right above the origin that the routes do not show as a provider in the ordinary way is labelled *route server?* in the Evidence column and named, to be checked by hand, in a note under the neighbours (with the routes through it that are Invalid now) and in *A starting point for the ASPA* (with a word for an ASPA that says AS0), not in the list to copy: the list cannot tell a route server from a network that peers, nor whether the origin is a client of it. The registry reading calls it maybe missing from the ASPA, probably missing when the object of the origin names it with `import-via`. An AS of the list that the routes do show as a provider (NetIX is both) stays a provider. In the IRR comparison, a provider of the ASPA that the object names only as an intermediary is no longer counted among those the ASPA "lists more than it should": a route server belongs there if it puts its AS in the paths.
  - The reading of a valley with an exchange-point AS in it (*why?*) names the ASes next to it that would clear the path by listing it, if it is a route server of which they are clients, and what the path would then be; none when no such listing clears it.
  - *Compare two dates* says when one of the two days left the ASes of the exchange points out of the paths.
  - *False positives*: the places are found again with the paths read in this way, and an AS of the list of exchange points that is missing at a failing end, and that CAIDA does not have as a provider, is evidence of transit (a route server that puts its own AS in the paths is a provider of its members), with a line of its own in the table of the evidence. The page says what it was before.
  - `tools/compare-recommenders.mjs` reads the paths in the same way; the numbers of `docs/recommenders-compared.md` are those of the run of 9 November 2026, with the method of then, as the document now says.
- `scripts/build-leaks.mjs --day` reads a table dump that is already in the cache when it is of 23:59:59 of the day before (route-views.eqix wrote it so on 6 September 2026), within the hour that it accepts anyway, instead of fetching the same file again.

## [1.119.7] - 2026-12-20

### Changed

- The operator of the site is told of the anomalies of the RTR sessions by episode, not poll by poll. The first anomaly is sent at once; the ones that follow are kept and come in one message, cache by cache and one line each, when 90 minutes have passed without a new one, or six hours after the first message. A fault of a session (a reset, an error, records against the protocol, a serial that stops, a return to older data) is still sent as it is found. On 20 December 2026 five of the fourteen caches followed lost up to 3,600 VRPs, a few hundred at a time over four and a half hours, and took them back at once: every poll that found an anomaly sent a message, thirteen in all, where by episode they are two. The open episode and what it keeps are in the database of the notifier, so a restart loses nothing. A webhook on the topic `status` gets the field `episode` (`opens`, `closes` or `null`) and, on the message that closes an episode, `since`. The contacts of the caches get the anomalies of their own cache as before.

## [1.119.6] - 2026-12-19

### Changed

- The proxy of `/data/` to the validator of the site (`deploy/nginx/rpki-proxy.conf`) no longer refreshes its copy in the background, and gives the validator 1 second to connect instead of 5. With the background update, a validator that did not answer was covered by its expired copy for as long as it stayed down, and the second validator was never asked for `status.json` or `aspas.json`. Now the second answers after about a second, and the Status page says so. Tested on 14 December 2026 with the first validator unreachable and with one that accepts the connection but never completes TLS.
- The proxy of `/data/` gives the validator of the site 5 seconds to answer once it is connected, instead of the 60 of nginx. A validator that took the connection and then said nothing kept a request waiting a minute before the second validator was asked, and in that minute the Status page showed *Checking* and then the old copy of the first validator as *OK*. Tested on 14 December 2026 with a validator that completes TLS and never answers: the second answers after 5 seconds, and the Status page says so.
- The incidents of the recorder of RIS Live are found with the records in the order of their time. RIS Live hands out the messages of some peers minutes after newer ones, and the detector, which ends an incident a quarter of an hour of data after its last update, then ended it early and opened a second one for the same actor, where the archive of RIPE RIS has one. From 29 November to 1 December 2026 that made thousands of incidents too many a day, with some records more than half an hour late; from 11 to 14 December no record was more than 13 minutes late, and the difference was small. The records now wait up to an hour (`INCIDENTS_REORDER_SECONDS` in `run-incidents.sh`, `tools/incident-rs/src/order.rs`), and the ones later than that go on as before; the incidents of the recorder are written up to an hour later. Tested on 14 December 2026 on eight hours of rrc00: the same incidents as the same records sorted by time, line by line; with no margin, the same bytes as before.

### Fixed

- The per-AS API, badges and feeds, and the trends, no longer stop when the GitLab of the Department does not answer: they read the files of the `history` branch from the copy that the host keeps every ten minutes (`scripts/history-files.mjs`), which is as new as the branch while GitLab is down, and GitLab is asked with a time limit. On 18 and 19 December 2026 GitLab answered 502 for 31 hours, and the API was not rebuilt in all that time; the trends had read the error page as JSON. The monthly dataset takes the three files of the history from that copy too, not from GitLab.

## [1.119.5] - 2026-12-14

### Changed

- The days of rrc00 from 23 October to 5 December 2026 are read again from the archive of RIPE RIS, like the days before them: in those weeks the recorder of the site stopped six times (the longest on 22 November, 12:36-22:12 UTC) and used the earlier detector until 16 November. The page takes the days of the recorder from 6 December; the guide and the page Incidents say so.

## [1.119.4] - 2026-12-12

### Changed

- The guide says what *check again* answers when not every prefix of a place could be read: *not on the prefixes read*, and not *gone*. On the page of an AS that is a place with more than 24 prefixes, or a read that failed; on *Valleys today*, a place whose eight prefixes kept by the job of the day may not be all it has. The page already answered so, and the wiki said it.
- The screenshots of the README are taken again from the site as it is today, 32 of 35: the two of the tromboning test, which would start real measurements, and the one of a shared result are the ones of before. Their descriptions have the numbers of today: fourteen RTR caches, 50 collectors, five validators.

## [1.119.3] - 2026-12-12

### Fixed

- On a screen narrower than about 340 pixels (a phone 320 pixels wide), a visitor with a long IPv6 address had a page that scrolled sideways: *Your IP* in the footer could not go on two lines, and the address ran past the edge. The label and the address now take two lines when one is not enough, and the address breaks only where even that is too narrow. With an IPv4 address, and on a wider screen, the footer is as before.

## [1.119.2] - 2026-12-12

### Fixed

- On the Status page, *Availability by month* cut the names of the parts inside a word when the page was narrower than the three months need (at 760 pixels the column was left with the width of three letters). A name now breaks only between two words: when there is no room, the note of late and down goes under its percentage, and on a phone the table scrolls sideways. The table *with the stretches* above it did the same on a phone, and cut the percentages too: its names and numbers are whole now, and the two long titles take two lines.
- The note under *Networks with an ASPA over time* (State of ASPA) still said that an ASPA of a network that is not seen in BGP counts as unknown. Since 1.114.2 it is counted where its number was registered, seen in BGP or not, and unknown is left to the numbers that no registry lists as allocated: the note says so, as the guide already did.

## [1.119.1] - 2026-12-11

### Changed

- The footer no longer has the Contribute link. The repository on GitHub is still one click away, from the release and the last commit in the same line.

## [1.119.0] - 2026-12-11

### Added

- *Places of valley over time* (Right now, *Valleys today*) has a time window, as the chart of the incidents by day: buttons for the last 30 days, 90 days and 12 months and for all the days, two dates, and a drag of the pointer over the chart from the first day wanted to the last one; two clicks show every day again. The vertical axis is made for the days drawn, so that the small numbers of the first years can be read, and the lines of the years become lines of the months when the window is a year or less. With the pointer on the chart, a box says the day and its numbers: the places through a peer or a customer, the gaps in ASPAs, all the places with the unclear ones, and the collectors read that day. A chart drawn while its section was closed is drawn again for the real width when the section is opened.

### Fixed

- The logs of the RAVEN RTR monitors (`/var/log/raven-rtr.<profile>.log`) are rotated. The rule used until now had no `G` flag, so newsyslog took the pattern for the name of one file, made an empty file with that name, and never rotated the logs; and the rc script ran daemon(8) without `-H`, so a rotated log would have kept the output. Now `deploy/freebsd/raven_rtr` runs daemon with `-H`, `deploy/freebsd/newsyslog-raven-rtr.conf` rotates the logs at 1000 KB (60 compressed files for each profile, mode 644) and `deploy/freebsd/raven-rtr-reopen` makes each daemon open its log again after a rotation.

## [1.118.1] - 2026-12-10

### Fixed

- The name of an AS under the pointer (`site/asnames.js`): a request to RIPEstat that failed (no network, an error of RIPEstat, its limit of requests) was kept as "no name" for the rest of the life of the tab, in `sessionStorage` too, so the box of that AS never came again, not even after reloading the page (seen with AS6453 on the page of AS41327). A failure is no longer kept: the AS is asked again when the pointer comes back to it, at most once every 30 seconds, and the empty names kept by the versions before are not read back. The tooltip of the charts of the statistics draws itself again only when a name arrives, so that a failure does not make it ask again and again.

## [1.118.0] - 2026-12-08

### Added

- Check again: next to each place of valley, on the page of an AS (*Valleys seen now*) and on the page of the valleys (*Valleys through a peer or a customer*), a button reads the routes that the collectors of RIPE RIS hold now for the prefixes of the place (the RIPEstat looking glass, from the browser, only when pressed) and judges them with the ASPAs of that moment: the valley is still there, gone, or the prefixes have no routes. A change made to the routes can be checked a few minutes later instead of the next day or the next snapshot, press after press. The daily build keeps for each place up to eight prefixes seen with it at a collector of RIPE RIS (`prefixes` in `/api/v1/leaks.json`; empty for a place that only RouteViews saw), and the MRT reader gives the prefix of a route as text, made only when it is asked for.

- A unit test that compares the verdicts of the site with those of another implementation, BIRD 3.4.1 (`scripts/test-bird-verdicts.mjs`, with its data in `scripts/fixtures/bird-aspa-verdicts.json`): 2,058 paths of the table dump of `rrc00` of 8 December 2026 at 00:00 UTC, picked without chance among the 4 million that cross an ASPA so that each pair of downstream and upstream verdicts and a few shapes (prepending, short and long paths, an AS0 ASPA) are there, with the ASPAs of that day; and every path of one to five ASes over five documentation AS numbers with four ASPAs (1,705 paths). The path check of the page (`site/verify.js`) and `GET /api/v1/verify` (`notifier/verify.mjs`, which reads the path as text), both directions, and the classifier of the places of valley, of the invalid announcements and of the incidents (`classify` of `scripts/build-leaks.mjs`, downstream) give the same verdict as BIRD on every one. The test needs only Node; `tools/bird-oracle` makes the data again with BIRD (an unprivileged BIRD with static routes and static ASPA records, no installation needed) and says how.

## [1.117.0] - 2026-12-07

### Changed

- *Places of valley over time* (`/api/v1/leaks-history.json`) starts on 13 October 2023, the first day with ASPAs in the archive, and no longer on 1 September 2026. The 1,054 days from 13 October 2023 to 31 August 2026 are built in the way of the days since 1 September: from the table dumps of 00:00 UTC, with the ASPAs known at that time and the relationships dataset of the month of the day. Each day is read from the collectors that have a table dump of 00:00 UTC that day, since going back some did not exist yet or have holes: 41 on 13 October 2023, 50 in most of 2026, between 40 and 50 in all (the `collectors` of each row). Until 28 November 2025 there are fewer than a hundred places of valley a day, since few networks had an ASPA; they pass a thousand on 9 January 2026.
- The chart writes its dates with the year, draws a line at 1 January of each year, places each day by its date (a missing day leaves its room), ends its axis at a rounder number over the highest point (12,000 and not 20,000 for 10,824), and its note gives the first and the last number of collectors read and their range instead of the last change only. The guide, the API reference and the README say where the history starts.
- `tools/replay/mrt2records.py` reads on its fast path also the entries that carry microseconds (BGP4MP_ET), which is how the RouteViews collectors that were tried write their update files (`route-views.sydney`, `route-views.linx`, `amsix.ams`): before, every entry of such a file went to mrtparse, and a 15-minute file took about 30 seconds instead of about 3. The records are the same: five files read both ways, 20,000 entries of each read one at a time, three times, with bytes changed at random, and entries cut short, all as mrtparse gives them. Nothing changes for the files of RIPE RIS, which have no such entries (two files of `rrc12` give the same records as before).

## [1.116.2] - 2026-12-02

### Changed

- The guide (*Where the data comes from*) and the README name the source of the RouteViews table dumps as RouteViews asks: the project of the Network Startup Resource Center at the University of Oregon, its licence (CC BY 4.0) and its DOI, [10.7264/1y7v-2d90](https://doi.org/10.7264/1y7v-2d90).

## [1.116.1] - 2026-12-02

### Changed

- *Places of valley over time* (`/api/v1/leaks-history.json`): the days from 1 September to 25 November 2026 are rebuilt in the way the days since 26 November are made, from the table dumps of 00:00 UTC of the 50 collectors (49 since 8 November, when route-views.sg had stopped), with the ASPAs known at that time and the relationships dataset of the month of the day. The rows of before were read from 30 collectors (33 since 9 November); those until 16 October were judged with the ASPAs of the day before and with one relationships dataset for all of them, the later ones were read from the latest dumps with the ASPAs of the morning. On the average of the 86 days a row has 856 M routes instead of 619 M, 1.15 M Invalid instead of 667 k and 12,884 places of valley instead of 10,187 (2,829 through a peer or a customer instead of 2,141, 7,415 gaps in ASPAs instead of 5,902). 3 November, which was missing, is there. 28 November keeps the row of the page of that day, without `rule`: one collector (decix.fra) has no table dump of 00:00 UTC on that day, its first one is of 01:28. Every row of those days has `rule` 2, `collectors` and the counts that depend on the state the ASPAs had at 00:00 (`invalid_soft`, `invalid_could`, `leak_soft`, `gap_soft`, `unclear_soft`).
- Two things show in the rebuilt rows. The Invalid routes of 1 to 9 September and of 27 October to 2 November are about 1.7 M a day, against about 1 M on the other days: nearly all of the difference is the table of one feeder of route-views8, whose ASPA does not name the private AS numbers that its provider puts in the path; on 9 September, when that ASPA was withdrawn during the day, 892 k of the Invalid routes are Invalid with one of the two states only. And the gaps in ASPAs step up on 1 October and on 1 November, the days when the relationships dataset changes: the unclear places fall on the same days (from 2,804 to 1,457 and from 4,149 to 2,334). The note of the chart and the guide say it.
- The numbers of the README are those of the rebuilt row of 29 October 2026.

### Fixed

- The note of *Places of valley over time* wrote "The 1 days" when one day only was read from the table dumps of 00:00 UTC.

## [1.116.0] - 2026-12-01

### Changed

- The alerts on an RTR cache name its machine: the first line on each cache says its host name, its IP address and the port of the session, as in *Fort of AS59715 (rpki-01-ap.as59715.net, 185.5.202.121, port 8323)*. The people who run more than one cache could not tell from the name alone which machine an alert was about. A cache that the monitor reaches by name has the addresses that the name had when the alert was queued; a name that cannot be looked up within five seconds is written with its port, without the address. `/api/v1/rtr.json` has a new field `endpoint` for each cache: what the monitor dials, the same text that every line of the cache's telemetry already has.

## [1.115.0] - 2026-11-29

### Changed

- The page *False positives* reads the 21 RIPE RIS collectors of the site, not rrc00 alone, and four more days, from 1 September to 29 October 2026 (58 days, without 16 October): 26.2 billion routes read instead of 3.0, 40.3 million Invalid instead of 1.9, 27,737 places of valley instead of 5,137. The share of the places fixed by the operator stays the same: 2,831 places (10.2%), against 505 (9.8%) with rrc00 alone. The fixes come from 170 providers added by 130 networks (122 by 93 before), and the median time to the fix is 4 days (5 before). The page says the earlier figures of rrc00, and the dates of the routing registries are those of the new copies: 28 November 2026 for the five RIRs, 29 November for JPIRR, NTTCOM and TC.
- The note on the places fixed by a feeder of a collector says how many they are and what share of the routes of the fixed places they hold.

## [1.114.2] - 2026-11-28

### Fixed

- The table of *Validators compared* (Right now) wrote the providers of each validator as one piece of text, so they had neither a flag nor a name of their own: each provider is an element now, with the flag of the country where it is registered.
- An AS that is not seen in BGP had no flag anywhere: `/api/v1/asn-registry.json` listed only the ASes in the tables of the RIPE RIS collectors, and about one AS in eleven with an ASPA is not there. The file now has every AS number that the five registries list as allocated or assigned (about 123,000, from about 88,000), so the flag depends only on the registration. For the same reason the chart of the ASPAs over time by RIR and country (`/api/v1/trends.json`) no longer counts the ASPA of a network that is not seen in BGP as *unknown*: it is counted where its number was registered, and *unknown* is left to the numbers that no registry has given out. The file is rebuilt once a day.
- The description of `/api/v1/asn-registry.json` in the OpenAPI schema said that a value is a pair of registry and country: it is the country code and one letter for the registry, as in `NLr`.

### Changed

- The Incidents page says where its classes and types come from, above the table *By type of incident*: the taxonomy of the survey of Servillo and others (IEEE Communications Surveys & Tutorials, 2026), with its DOI and the links to the parts of the guide that explain each type and say which ones the detectors observe. The full reference was only in the guide.

## [1.114.1] - 2026-11-28

### Fixed

- In a table with several ASes in a row (the valleys seen now on the page of a network, for instance) only the first AS of the row had the flag of the country where it is registered: the rule that leaves the ASes without a flag in a row that shows the flag of a country took the flag of the first AS for one. Every AS of the row has its flag now.
- In the graph of the neighbourhood of a network, the box of the network itself did not show its name under the pointer, as the boxes of its neighbours do.

## [1.114.0] - 2026-11-28

### Changed

- The anomalies of the RTR sessions follow RAVEN 0.5.0, which no longer scores the time since the previous sync: a cache decides by itself how soon it is asked again, so that time said little about its data. It scores the time between two changes of the serial in the same session instead (`serial_change_interval_ns` in the telemetry). The *RTR caches* tab names the new measure in the table of the anomalies; the anomalies written before keep the old one. The alerts leave the new measure out: it is known only when the serial moves again, so it says that a stall is over, and a serial that stands still for three hours is already told once while it lasts. With it goes the floor of half an hour between syncs, which no new anomaly can cross. The guide, the README and the description of the baseline in the API say the same.

## [1.113.4] - 2026-11-28

### Changed

- The False positives page says when its data were collected, in one place under the question: the days of the table dumps, the day up to which the history of the ASPAs was followed, the files of CAIDA, the day of the copies of the routing registries, and the day the figures were computed. The days of the dumps were inside the description of the method, and the other dates were not on the page.

## [1.113.3] - 2026-11-26

### Changed

- The history of the incidents: in a run that may read only so many files, the ones never read (a day that was just computed, a file that changed) come before the ones that are only read again with the rule of now. While the histories of the other collectors are read again with the timeline of the ASPAs, the days that their backfill had finished waited behind those files: a collector that was computed in full showed 777 of its 1,141 days.


## [1.113.2] - 2026-11-26

### Fixed

- The Adoption page: the moment of the numbers is at the top of every part, in the same place. *By age of the AS number*, *The largest transit networks*, the ASPAs that name numbers that should not be there, *Who has an ASPA* and *IPv6 and IPv4 side by side* did not say it (the first three use the numbers of another part, which did).
- The files of the Adoption page are asked to the server at every visit (`cache: 'no-cache'`: the server answers that nothing changed, or sends the new file). A browser kept them for up to an hour, and after the numbers were built again it showed the ones of before: the new column of the ROAs was empty until then.


## [1.113.1] - 2026-11-26

### Fixed

- *The changes of another day* on the Adoption page: the calendar does not go before 12 October 2023, the first day of the history, from the moment the page opens (the limit was set only when the changes had been read), and a date typed before the first day or after the last one is taken to that day, with a line that says so, instead of only saying that the history does not go that far.


## [1.113.0] - 2026-11-26

### Changed

- Every part of the Adoption page says what moment its numbers are of. The page had one line, the time the numbers of adoption were built, and its other parts, built at other times from other files, said nothing. Now: the line under the title and the sources name the time of each source (the run of the validator that made the ASPAs and the ROAs, the time of the tables of the RIPE RIS collectors in which RIPEstat counted the networks, which is 00:00 UTC of the day for the build of the morning, the days of the delegation files, the day of the CAIDA file); *By country* repeats it; *From allocation to ASPA* and *By age* say theirs; *Networks with an ASPA over time* says that each point is the end of a month and the last one the time of the build; *Valid routes by address space* says between which times the table dumps were taken and with the ASPAs of which time they are checked; *ASPAs over time* says that a point is the end of a UTC day; the recent changes say which UTC days they cover and the day of the newest change; the quality checks and *The ASPAs by RIR and by provider* say the time of the run of the validator that the page read when it was opened. `/api/v1/adoption.json` and `/api/v1/resources.json` have `measured`, the moment of each source (`scripts/build-adoption.mjs`, `scripts/build-resources.mjs`).
- Every AS that stands on a page as an element of its own (a chip, a link whose text is the number) has in front the flag of the country where its number is registered: in the tables of the invalid announcements, of the valleys, of the incidents and of the changes, in the lists of providers and customers, in the paths. `site/asnames.js`, which already knows where the ASes of a page are for their names, puts it once when the element comes into the page, from the file of the registries that it used for the box of the name. An AS written inside a sentence, the ASes of a chart or of the graph, AS0 and an AS that is in no registry have none, and a row of a table that shows the flag of a country already is left as it is.


## [1.112.0] - 2026-11-26

### Added

- *By country* on the Adoption page has the networks with a ROA next to the ones with an ASPA: how many of the networks of a country seen in BGP are named by at least one ROA as the origin of a prefix, and their share, so that the ASPAs can be read against the use of the RPKI in that country; the table can be sorted by that share. `scripts/build-adoption.mjs` reads the validated ROAs of the validator once a day (`ROA_DATA`, default the `/json` of Routinator: some 90 MB, searched for the origin ASes and not parsed; AS0 is not a network) and `/api/v1/adoption.json` has `roa` and `roa_pct` in its totals and in every row by RIR, country and size. On a day the ROAs cannot be read the rest is published without them, and the page shows a dash.


## [1.111.0] - 2026-11-26

### Changed

- The valleys, the coverage by address space and the comparison of the collectors read 50 collectors instead of 33: 21 of RIPE RIS and 29 of RouteViews. Twelve are for the zones that had no collector, or one alone: Hong Kong (hkix.hkg), Seoul (kinx.icn), Bangkok (route-views.bknix), Manila (getafix.mnl), Dubai (route-views.uaeix and rrc26), Nairobi (route-views.kixp), Lagos (ixpn.los), Montevideo (rrc24), Queretaro (pitmx.qro), Santiago (pit.scl) and Fortaleza (route-views.fortaleza); five are the ones that see most places of valley that the others do not: route-views8, Rome (namex.fco), the two of Frankfurt (locix.fra, decix.fra) and Amsterdam (amsix.ams). They were chosen with a trial of one day (25 November 2026) of every collector of the two projects that was not read, 46 of them, each one counted against the 32 read that day (669.6 M routes, 630 feeder networks, 14,230 places): the collectors of Asia, the Middle East and Africa bring feeder networks, from one to ten each, and almost no place that was not seen already (Hong Kong, Seoul, Dubai and Nairobi none); route-views8 brings 611, locix.fra 407, namex.fco 331. Not every new place is a new problem: a place is the AS where the climb stops, the first AS after it and the AS where the descent stops, and a feeder that has an ASPA of its own gives a new end to problems that were already seen. Counted by the first two alone (1,329 pairs in the collectors read that day), route-views8 brings 182 pairs that were not seen and Rome 75; the two of Frankfurt and Amsterdam bring 12 between them, and their other new places, some 1,100, are known pairs that end at a network they are fed by (most at AS24940). The seventeen together: 1,704 new places, 268 new pairs. The seventeen have a table dump of 00:00 UTC on every day since 1 September 2026. route-views.sg (Singapore) stays in the list and is left out while it writes no dump: its transit has been down since 7 November (a notice of RouteViews of 24 November), so 49 are read for now. The history of the valleys is being rebuilt with the same collectors for every day.
- A place of valley that appears because a collector was added is not a new place. `/api/v1/leaks-by-as.json` names the collectors that were read (`collectors`), and the notifier, when they are not the ones of the build before (a collector added, one left out because it writes no table dump, one that came back), takes what it sees as known and announces nothing that day; before, the subscriptions that ask for the places of valley would have been told of every place that only the new collectors see.


## [1.110.0] - 2026-11-26

### Added

- *Recent changes* on the Adoption page lists the last 14 days; under it, *The changes of another day* takes a date and shows the ASPAs that appeared, changed their providers or disappeared on that day, in the same form, for any day since 12 October 2023 (the first ASPA). A day with no change says so, and in both cases the days with changes right before and right after it are one press away. Nothing new is fetched: the page already has the whole history of the changes.

### Fixed

- The pages said that the validator refreshes about every 10 minutes: it begins a run ten minutes after the end of the one before, and a run lasts some four minutes, so new data comes about every quarter of an hour (measured on 770 runs of its log, 18 to 26 November 2026). The API page, the examples, the page of a network and the status page say so; the API page also says that the site keeps the answers of the validator for two minutes, and that no other source is mixed into the ASPAs it serves: the other validators and the RTR caches are compared with them, and the history before 16 October 2026 comes from the daily archive of the RIPE NCC.


## [1.109.0] - 2026-11-26

### Added

- *Day by day* on the Incidents page: the time window can be chosen on the chart itself. A press and a drag of the pointer from one day to another show only those days, as the two dates do (they take the days chosen, and no button of the last days stays pressed); while the pointer is dragged the days under it are marked and a box says how many they are and from which day to which. A press let go on the same day is still a click, which chooses the file of that day, and two clicks show every day again. With a finger the drag works sideways; a drag up or down scrolls the page as before.


## [1.108.0] - 2026-11-26

### Changed

- The timeline of the ASPAs counts a look for what it knows, not for the time it was written at. A commit of the hourly job reads the last run of the validator, which began some minutes before it (twelve at the median, twenty-one at most, in eight days of the log of the validator), and a published change takes some more minutes to be in a run: the ASPAs were taken as known until the time of the commit, and an incident in those minutes before a look could be told firm when the change that the next look found was already there. A step of the timeline now begins at the time until which the commit before it knew the ASPAs, and the horizon is that time for the newest commit (`scripts/aspa-timeline.mjs`, version 2 of the document: `asOf`). The verdicts do not change, only which of them are firm. Measured on rrc00 (12 October 2023 to 24 November 2026, 235,458,620 incidents with a path): the 196,194 Invalid are the same on every day; the ones that are not firm are 14,890, they were 14,773, and the incidents with another verdict that could be Invalid 3,204, they were 3,148, on 35 days from 19 October 2026 on; the count of the Invalid lies between 181,304 and 199,398 (it was between 181,421 and 199,342).
- The hourly job records every look, also the ones that find no change, with the time of the data it read: the file `look.json` of the `history` branch (`looked`, `data`, `aspas`), committed alone when nothing changed and with the other files when something did (`scripts/log-snapshot.mjs`). Until now a run that found nothing new wrote nothing, about one hour in five: the time before a change was known only as far back as the change before it, and the incidents that ended after the last change waited, sometimes for hours, to be told firm or not (22,587 of them on the morning of 26 November 2026, three hours after the last change). With the time of the data in each look the ASPAs are known until ten minutes before it; a validator that stands still gives the same time at every look, so nothing is said of the time after it. The commits of before do not say it: for them the ASPAs are taken as known until forty minutes before each commit. A look whose validator does not give the time of its data says nothing new.
- `scripts/build-incidents-history.mjs` reads again, once, the files of the days of the job (since 13 October 2026) that were read with the timeline of the version before; the files of the days of the RIPE NCC archive are not touched, their times did not change. `scripts/build-timeline.mjs` refuses a commit that is not later than the one before it.
- The false positives counted again with the timeline of version 2 (the dumps of 20 to 25 October 2026 have one more change that may or may not have been there at 00:00 UTC): the same 5,137 places, the same 505 fixed by 93 networks with 122 providers, the same times; one place passes from the probable false positives to the ones where an ASPA of the path was withdrawn.


## [1.107.0] - 2026-11-26

### Changed

- The point of each day in *Places of valley over time* is read from the table dumps of 00:00 UTC of that day and judged with the ASPAs known at that time (the timeline of the ASPAs), as the days rebuilt afterwards are. The job of the day wrote it from the latest dumps (the ones of 00:00 UTC for RIPE RIS, of 04:00 for RouteViews) with the ASPAs of 05:10 UTC: ASPAs up to five hours newer than the routes they judged. `scripts/run-leaks.sh` is now the job of the day: `build-leaks.mjs` for the page of today, as before, then `build-leaks.mjs --day` for the row of the day, with the collectors that the page read. A dump of 00:00 UTC that is already in the cache of the page (the latest one of a RIPE RIS collector) is read from there and not fetched again. When the dumps of 00:00 UTC cannot all be read the row stays the one of the page, with no `rule`. On the host the line of cron runs `run-leaks.sh` instead of `build-leaks.mjs`.

## [1.106.1] - 2026-11-26

### Fixed

- The valleys of the day counted the routes of a collector that had stopped. route-views.sg (Singapore) wrote its last table dump on 7 November 2026 at 00:00 UTC, and since then the job read that file again every day as the newest one: some 30 M of the 700 M routes of a day, and the places that only that collector saw, were the ones of 7 November. `scripts/build-leaks.mjs` now reads the time each dump says it was taken at (`dumpTime` in `scripts/mrt.mjs`: the name of a file and the time of its download do not say it) and leaves out of the day a collector whose newest dump is more than a day old; a RouteViews file whose name is that old is not fetched at all. `/api/v1/leaks.json` names the collectors left out in `stale` and gives for each collector read the time of its dump (`dump`, next to `built`, the time of the download); a row of `/api/v1/leaks-history.json` says how many collectors were read (`collectors`); the page and the status page name the collector left out, and the note of the chart says from which day the number of collectors is another. A collector with no table dump at all in this month and the last is left out in the same way (it ended the run of the day, and nothing would have been published); an archive that answers with an error is still an error, and the run is tried again. With more than three collectors left out the day is not published. A day of the past (`--day`) whose file is not of 00:00 UTC of that day, within the hour, is not written.
- The valleys of a day of the past where no change of the ASPAs was open at 00:00 UTC are written as a row of the rule of the timeline too (`rule: 2`, with `invalid_soft` and `invalid_could` at 0): the row had none of those fields, as if the day had been judged with the rule before.

## [1.106.0] - 2026-11-26

### Changed

- The incidents are judged with the ASPAs known when each one began, not with the state of the day before. The history of the ASPAs has one state a day, and for the days read from the RIPE NCC archive (until 15 October 2026) that state is taken in the early morning: the state of the day before an incident was from 19 to 43 hours old, and an ASPA completed or withdrawn in those hours still counted. The builders now read a timeline of the ASPAs (`scripts/aspa-timeline.mjs`, kept by `scripts/build-timeline.mjs`): every change with the time it was first seen and the time of the look before it, from the archive (the time each daily file says it was generated at) and from the commits of the job of the site, hourly since 19 October 2026 (the job commits when something changed, so the look before a change is taken to be the commit before it). An incident takes the newest state seen by its start, never a later one. Measured on the whole history of rrc00 (12 October 2023 to 24 November 2026, 235,458,620 incidents with a path): the Invalid are 196,194, they were 207,591 (5.5% fewer), and the count changes on 360 of the 1,140 days; on 4 April 2026 they are 800, not 2,833, on 30 June 2026 1,583, not 3,078, on 6 October 2026 855, not 1,775. On the page, which covers the last 30 days, they were 43,119 and are 42,237 on the same incidents.
- A verdict says whether it is firm. When an ASPA of the paths of an incident changed between the look before its start and its end, and the verdict is not the same with and without the change, the history cannot say which state held: the incident keeps the verdict of the ASPAs known at its start and is counted apart. `/api/v1/incidents.json`, the history files and the files of each day have `soft` (the incidents of each verdict that are not firm) and `could` (the ones that would have that verdict with the other state) next to `real`, and a record that is not firm has `firm: false` and the other verdicts in `or`. The page gives the two numbers between which the Invalid lie. An incident that ended after the newest record of the ASPAs (the `horizon` of the timeline) is not firm yet, because a change around it may still be seen: its record has `firm: false` and `late: true`, it is in neither count until the next record is written and its file is read again, and `timeline.late` of `incidents.json` says how many they are.
- Every day of the history of the incidents is read again with this rule (`rule` 2 in the files), the collector of the recorder at once and the others in the following runs, the newest files first: until a collector is done its file says how many files are still of the rule before (`files_of_the_rule_before`) and the page says so. The files of the days (`/api/v1/incidents/{collector}/{day}.jsonl.gz`) change with it.
- The valleys of a day of the past (`build-leaks.mjs --day`) are judged with the same timeline, at 00:00 UTC, the time of the table dumps; the rows of `/api/v1/leaks-history.json` rebuilt so have `rule` 2 and say how many Invalid routes and how many places depend on a change of an ASPA that may or may not have been there at midnight (`invalid_soft`, `invalid_could`, `leak_soft`, `gap_soft`, `unclear_soft`), and the chart says it in its note.
- The builders never fall back on another state of the ASPAs: without a timeline that passed its checks and was looked at in the last three hours they end with an error, and what was published stays.

## [1.105.2] - 2026-11-25

### Fixed

- The page *False positives* overstated what it measured, and its figures are computed again. Each table dump of 00:00 UTC was checked with the state of the ASPAs of the day before, which for the days of the RIPE NCC archive is a snapshot some 19 hours older than the dump: the routes whose ASPA had been completed in those hours counted as Invalid, and then as fixed the next day. Each dump is now checked with the two states around it, the one known at 00:00 and the one after the changes that may or may not have been there (the timeline of the ASPAs, `scripts/aspa-timeline.mjs`, with the time each daily file of the archive says it was generated at and the time of each commit of the hourly job), and a route counts only when it is Invalid with both. The dump of 16 October, which falls between the archive and the job, is left out. The places fixed by the operator are 505 of 5,137 (9.8%), not 1,336 of 6,136 (21.8%); the median time to the fix is 5 days, not 1; and the one feeder whose own ASPA accounted for most of the routes of the fixed places is gone, being such a case itself.
- The same page counted a pair of customer and missing AS as fixed when either end of its place had been fixed: it now counts what the operators added, 122 providers by 93 networks. The line of the evidence on the feeders, which counted every place that ends at a feeder, is removed, and so is the table of the route leaks of the detector, whose incidents were judged with a daily state. The text no longer says that a fix proves the AS to be a provider (it is what the operator says), nor that the fixed ASPAs had forgotten a provider (one that follows a change of provider late looks the same).

### Added

- `scripts/aspa-timeline.mjs` and `scripts/build-timeline.mjs`: the history of the ASPAs with the time each change was first seen and the time of the look before it, from the RIPE NCC archive (the time is the one each file says it was generated at, `scripts/data/archive-times.json`: on some thirty days that is hours after the usual 04:00 to 06:00 UTC) and from the commits of the hourly job; the builder checks the whole document against the events at each run and writes nothing when a check fails.

## [1.105.1] - 2026-11-25

### Fixed

- The page *False positives* could be found only from a closed box of the Incidents page: it is now in the links at the foot of every page, and the top of the Incidents page points to it.

## [1.105.0] - 2026-11-25

### Added

- A page, *False positives* (`/false-positives.html`, linked from the Incidents page): how many of the routes that the ASPAs prove Invalid come from an ASPA that forgot a provider, and how soon the networks fix it. Every route of the table dumps of 00:00 UTC of the RIPE RIS collector rrc00, each day from 1 September to 25 October 2026, is checked against the ASPAs of that day; the Invalid ones are grouped by place of valley, and each place is followed for 30 days in the history of the ASPAs. A place whose customer then added exactly the AS it was missing is a false positive confirmed by the operator; the others are structural (siblings, scrubbing), probable false positives (CAIDA or the IRR say transit, and the place lasted), or undetermined. The page also says how soon the fixes came, which evidence goes with a fix, the share of the routes that a feeder's own ASPA accounts for, and the route leaks of the detector sorted the same way. The code is in `tools/false-positives`, the figures in `/data/false-positives.json`, with no AS number.

## [1.104.2] - 2026-11-25

### Changed

- The two IRR tables of the Incidents page give their percentages over the incidents that were checked, not over all of them: most incidents began before the archive of the IRR databases, and a share of all of them made the ones checked look rare (a prefix hijack let through read 0.6% instead of about 16%). The column of the incidents that began before the archive keeps its count, with no percentage.

## [1.104.1] - 2026-11-25

### Fixed

- The AS-SET check of the Incidents page kept the table of a snapshot even when an input was missing: a database file of the day, or the PeeringDB copy at CAIDA, which is published a day after the IRR snapshot is taken. The sets that come from PeeringDB, most of them, would have been counted for good as naming none. The table and the verdicts are now kept only when nothing was missing, so that the next run builds them again; PeeringDB falls back to the copy of one of the two days before; and the table is tied to the time of its snapshot. The text above the table says that the more specifics of the route objects count too.

## [1.104.0] - 2026-11-25

### Added

- The Incidents page also asks whether the filter that most networks build from the AS-SET of a customer or a peer would have stopped an incident: the route objects of every AS in the set of the network that sent the routes, with their more specifics, as the network that received them would build it (`scripts/irr-asset.mjs`, `irr_set` in `/api/v1/incidents.json` and in the detail file). The sender is the origin for a prefix hijack (PRH) and a more specific of another network (DEG-MA), and the AS that leaked for a route leak, which this makes checkable; the receiver is the AS after the origin in the paths, or the one the leak was sent to. The set is the one that the aut-num of the sender exports to the receiver, else the one it gives in PeeringDB (`irr_as_set`, from the daily copy at CAIDA), else none, and then only its own route objects count. An incident is let through, in part, stopped, or *cannot tell* when the set has members that the five databases do not hold and none of its prefixes was admitted; a set that admits half or more of all the route objects is counted as wide. Only the first filter after the sender is looked at, and the persistent valleys (RLK-PV) are left out of the table. The tables of a snapshot and the verdicts are kept in the cache (`IRR_SET_CACHE`).

## [1.103.0] - 2026-11-24

### Added

- For a network with no ASPA, the home page and the page of the AS have a button, *Ask ASx to publish one*: it looks up the contact that the network publishes on PeeringDB (NOC, else technical, else policy; never abuse or sales) and opens the visitor's mail program with a short message to it, for the visitor to read and send (`site/ask-aspa.js`). The site sends nothing and keeps nothing; PeeringDB is asked from the browser only when the button is pressed.

## [1.102.0] - 2026-11-24

### Added

- The Incidents page says whether a prefix filter built from the IRR would have stopped the prefix hijacks (PRH) and the more specifics announced by another network (DEG-MA) of the last 30 days: for each one, whether its origin had a route object for the prefix in the IRR databases of AFRINIC, APNIC, ARIN, LACNIC and the RIPE NCC on the day it began, only one for a less specific prefix, or none (`scripts/irr-registered.mjs`, `irr` in `/api/v1/incidents.json` and in the detail file). The incidents that began before the archive of these databases are counted as such, never as having no route object. Route leaks are not checked: their origin is the legitimate one.
- A daily archive of the IRR databases of the five RIRs, the authoritative ones only (`tools/irr-archive/`): route, route6, aut-num, as-set and route-set objects, one folder a day since 24 November 2026, with an index of the route objects in canonical form.

## [1.101.3] - 2026-11-24

### Added

- The collectors without a recorder can be followed live from the archive of RIPE RIS: `tools/backfill/backfill.py --follow` reads a block that has no end (`FROM open`), each hour of the day that is going on as soon as its update files are published (`BACKFILL_FOLLOW_DELAY`, 20 minutes after the end of the hour), and goes on day after day with its state never closed. The days it writes are the same as those of the backfill, in the same working directory, so the host and the page take them as they are. `start-workers.sh` starts such a worker for a line `COLLECTOR MEMLIMIT_KB live` of `~/workers.conf`, and these workers run their detector three at a time at most (`BACKFILL_DETECTOR_LOCK`, `BACKFILL_DETECTOR_SLOTS`), so that catching up on the days since the end of the backfill does not take days.

### Changed

- Level66 is named as its operator asks, level66.network, on the site, in the guide and in the documents.

## [1.101.2] - 2026-11-23

### Changed

- The author's accepted version of the paper carries the IEEE copyright notice and the reference to the published version (proceedings, pages and DOI) at the foot of its first page. Nothing else in the file has changed.

## [1.101.1] - 2026-11-23

### Changed

- The paper behind the path check is now in the proceedings of IEEE CSCN 2026 (pp. 484–490, doi: 10.1109/CSCN71666.2026.11771817): the guide, the README and `CITATION.cff` give pages and DOI and link to IEEE Xplore, and the note next to the author's accepted version carries the IEEE notice for a published paper.

## [1.101.0] - 2026-11-23

### Added

- Every delivery to a webhook carries a `notice` field with the same words as the last line of the mails: best effort, no guarantee, check the data on your own. The page of the API and the guide say so.

## [1.100.1] - 2026-11-23

### Fixed

- The notice at the foot of the pages starts where the other lines of the footer start: it took the padding of a box of the subscription page, which has the same class name.

## [1.100.0] - 2026-11-23

### Added

- A notice that everything the site gives is best effort, with no guarantee, and that whoever uses it is expected to check the data on their own: a line at the foot of every page, a section of the guide (*No guarantee*), a paragraph on the page of the API and in the description of its schema, in the README, and a closing line in every message by mail.

## [1.99.0] - 2026-11-23

### Added

- A fourteenth RTR cache on the *RTR caches* tab of *Right now*: the Routinator that HyperBit SRLs (AS208437) runs and lets this site follow (`hyperbit`), with the same addresses for its telemetry, baseline and metrics as the others. It speaks RTR version 2, with the ASPAs; its version is read from the validator itself. Nine operators run the fourteen caches.

## [1.98.1] - 2026-11-22

### Changed

- The notes on the routing registries, on the page of an AS, in the guide and in the description of the API, name the registries that are read and nothing else.

### Fixed

- The guide names the thirteenth RTR cache, the Routinator of Roberto Santo, where it lists the caches that are followed (it was only in the credits).

## [1.98.0] - 2026-11-22

### Changed

- The other side of an ASPA (1.97.0) is read from a file built every night, not asked to the RIPE database from the browser. The page of an AS shows it at once: under *Its own ASPA* and under *Named as a provider*, a line says how many pairs the other side does not confirm (*6 of 18 not confirmed by the other side*), with their chips, and *What each source says* opens the table. `scripts/build-counterpart.mjs` takes every pair of customer and provider that an ASPA declares and reads the `aut-num` of the provider in the daily copies of the routing registries (RIPE, ARIN, APNIC, AFRINIC, LACNIC, JPIRR, NTTCOM, TC), with CAIDA next to it; the result is `/api/v1/counterpart.json`. The request for each provider, which the RIPE database refused when they came too fast, is gone, and so is the wait.
- The *Registry (IRR)* tab asks the RIPE database for the object in RIPE and in the mirrors of the registries of the other RIRs and of JPIRR.

### Added

- For the pairs that nothing confirms, the table says at which exchange points both networks are present (*Both at*, from PeeringDB, or from its daily copy at CAIDA when PeeringDB refuses the request): AS24492 names AS41327 as a provider and both are at NetIX, AS18001 does and both are at AMS-IX and DE-CIX. It is where a peer that an ASPA calls a provider usually comes from.

## [1.97.0] - 2026-11-22

### Added

- The page of an AS asks the other side of an ASPA whether it agrees. An ASPA is written by the customer alone, and some list far more than their transit providers: AS24492 names 43 providers and AS18001 95, among them networks that only peer with them, so AS41327 was shown as *named as a provider* by ASes that are not its customers. Under *Named as a provider*, *Check them against what AS… declares* reads the `aut-num` object of the AS in the routing registry and, for every AS whose ASPA names it, says whether the object announces ANY to that AS, as to a customer, and whether CAIDA puts the AS among its providers. Under *Its own ASPA*, *Check them against what the providers declare* does the same from the side of the customer, with the object of each provider (one request for each, two at a time, a refused one asked again). The rows that neither source confirms come first and read *only the ASPA says it*, with a count above the table (*6 of 18 not confirmed*); a neighbour that the object describes with sets of prefixes only reads *the IRR object describes it otherwise*. Nothing is asked before a button is pressed, and the text says that it is a reading, not a verdict: an object can be out of date, many large networks name no customer one by one, and CAIDA can miss a link. `namedBy` and `claimedProviders` in `site/irr.js`, with tests.

## [1.96.0] - 2026-11-22

### Added

- A thirteenth RTR cache on the *RTR caches* tab of *Right now*: the Routinator 0.16.1 that Roberto Santo runs in the network of AS41720 and lets this site follow (`rsanto`), RTR version 2 with the ASPAs, with the same addresses for its telemetry, baseline and metrics as the others. Eight operators run the thirteen caches.


### Changed

- The tooltip with the name of an AS stays on one line: with the flag and the country after the name it often took two, the country alone on the second (*AS206810: UGLETELECOM GUP DNR "UGLETELECOM"* and, under it, *· Russia*), because the box was never wider than 24 rem. It is now as wide as its text, and takes a second line only when the text is longer than the window.

## [1.95.1] - 2026-11-22

### Fixed

- The new credit in the footer, *Compared with rpki-client and StayRTR*, was wider than a narrow screen where the letters are wider than on the machine it was tried on, and the page scrolled sideways by 12 px (the accessibility check of the pipeline on GitHub found it, a few minutes after 1.95.0 went online). A credit that does not fit takes two lines.

### Changed

- *Inspired by passion*, which the longer credits had left alone on a line of its own, is at the top of the footer, on the right of the links to the pages.

## [1.95.0] - 2026-11-22

### Added

- Flags. A small flag says where an AS is registered: in the tooltip with its name, after the name (*AS137: ... · Italy*); in the answer at the top of the page of an AS (*registered in Italy*); in the *AS* column of the table of the RTR caches; and next to the countries of the Adoption page (the largest transit networks, the table by country). The country is the one of the delegation files of the registries, which `/api/v1/asn-registry.json` already gave: where the number was registered, not where the network works. The flags are SVG files of the site (`site/img/flags`, from [flag-icons](https://github.com/lipis/flag-icons), MIT), so they are the same on every system, Windows included, where the flags of the emoji are two letters. A code that is no country (ZZ, AP) has no flag.
- `rtr.json`: a cache has `country`, the two-letter code of where its AS is registered, when the list of the caches gives it (`country` in `rtr-caches.json`).

### Changed

- The credits in the footer: *Compared with* rpki-client and StayRTR, with the logos of the two projects, takes the place of *Made with vi*. They are the software of the caches that other people run and that the site sets next to its own Routinator and Fort.

### Fixed

- RTR caches: the titles of the last two columns of the table of the caches, *Syncs, 24 h* and *Anomalies, 7 days*, were cut in the middle of a word ("Sync s," and "Anomali es,"). A word of a title is no longer cut, and the note on a count that is apart from the others (*1,026 fewer than the others*) hangs to the left of its number instead of widening the column, which gives the room back.

## [1.94.2] - 2026-11-22

### Changed

- Incidents, *If more networks published an ASPA*: with the pointer on the chart (or a touch), a line marks the nearest point that was computed and a box says the two values there: the share of the networks that publish, and for each of the two orders the share of the incidents that would be Invalid, with the count behind it.

## [1.94.1] - 2026-11-21

### Fixed

- Notifications, e-mail: an address was refused with *the domain of that address has no mail server on the public Internet* when the name servers were only slow to answer, which says nothing about the domain. The lookup of the mail servers is now made a second time when the first gets no answer (a failure of the name servers, or nothing in five seconds), and if the second fails too the answer is a `503` that says the mail servers could not be looked up and to try again in a moment. A domain is refused, with the `400` and the words of before, only on an answer: no such domain, a domain that takes no mail, a mail server on a private network. The schema of the API declares the `503` of `POST /api/v1/subscriptions`.

## [1.94.0] - 2026-11-20

### Changed

- RTR caches: a record that the monitor could not read (a prefix length or a maxLength out of range, an ASPA record of the wrong length: error 0 of RFC 8210, which RAVEN reports from its main of 19 November 2026) has its own words in the session events, in the anomalies and in the alerts, and an anomaly `protocol_error` of `rtr.json` says how many as `unreadable`.
- The workers of a backfill machine start again after a reboot (`tools/backfill/start-workers.sh` and `backfill-workers.service`, from the list in `~/workers.conf`).
- A backfill machine sends its incident archives to the host by itself (`tools/backfill/ship-to-aspa.sh` with a systemd timer, and `tools/backfill/receive.py`, the forced command of its key on the host, which lets through only an rsync that receives into the two directories of the archives).
- The first message to the contact of a cache can carry a paragraph of its own: `node notifier/contact.mjs add ADDRESS CACHE_ID... --note TEXT`, for what is to be said of those caches in particular (one of them does not answer yet, for instance).
- The rc script of the RTR monitors (`deploy/freebsd/raven_rtr`) has a variable for the version of RTR of each profile, `raven_rtr_<profile>_rtr_version` (default `auto`, which negotiates from 2 down): `1` pins a monitor to that version. The monitor of Cloudflare's server is pinned to version 1, which the server speaks: the monitor went from 2 straight down to 0, where End of Data carries no intervals, and asked again for version 2 every hour.

## [1.93.0] - 2026-11-20

### Changed

- The table of the caches side by side says who runs each cache, its AS number and its software in three columns, where it had a name and a note: *Run by* (with the place, when an operator has two caches), *AS*, and *Software*, with the version of the software and the version of RTR of the session. RTR does not carry the version of the software: the builder reads it from the software where it has an address for it (`version_url` in the list of the caches: Routinator answers at `/version`), takes it from the list where the operator told it (`version`), and leaves it out otherwise. The note under a row is kept for what is peculiar to a cache. `rtr.json` has the new fields for each cache: `operator`, `asn`, `place`, `software`, `version`.

## [1.92.0] - 2026-11-20

### Added

- A twelfth RTR cache: the second one that Karsolink (AS204471) runs for its own routers (`karsolink2`), with the same addresses for its telemetry, baseline and metrics as the others.

### Changed

- Every cache of the *RTR caches* tab has a name of the same form, the software and who runs it, with the place when one operator has two alike: *Routinator of Connesi S.p.A.*, *Routinator of DaKnObNET, Zurich*, *StayRTR of DaKnObNET, Amsterdam*, *RTR server of Level66 Network*. What some names said in brackets (the AS number, a public server, VRPs only) is in the note and in the columns of the table.

## [1.91.0] - 2026-11-20

### Added

- An eleventh RTR cache on the *RTR caches* tab of *Right now*: the one that Karsolink (AS204471) runs for its own routers and lets this site follow (`karsolink`). Another network, RTR version 2, with the ASPAs. Its telemetry, baseline and metrics have the same addresses as the other caches (`/api/v1/rtr/karsolink.ndjson`, `-baseline.json`, `.metrics`), and Karsolink is in the credits of the guide and of the README.

## [1.90.3] - 2026-11-20

### Changed

- The table *By type of incident* shows the tree of the types: the rows of a class have a light ground, and the types under it hang from a line, with a branch to the code of each and the last one closing it.

## [1.90.2] - 2026-11-20

### Changed

- The table *By type of incident*, on the *Incidents* page, takes two lines for each type and fits the page. The first line has the code, the name and the counts; the second has, under the name, what the name said in brackets, and under each count its percentage. The explanation was in the first column with the name, in rows of four or five lines, and the last column fell out of a window of ordinary width.

## [1.90.1] - 2026-11-20

### Changed

- The table of the caches side by side, on the *RTR caches* tab of *Right now*, is shorter and easier to read. The note of a cache has a line of its own under its row, as wide as the table: it was in the first column, a dozen short lines for each cache. The name of a cache drops what it said in brackets, which the note and the columns say. The *RTR* column gives the version only (the *ASPAs* column says when they are not carried), *Last sync* names the kind of sync only when it is a full one, and the version probes left out of the anomalies are counted in the note, not next to the number.

## [1.90.0] - 2026-11-20

### Added

- A tenth RTR cache on the *RTR caches* tab of *Right now*: the Fort that AS59715 runs for its own routers next to its Routinator (`as59715_fort`). Different code from the Routinator in the same network, RTR version 1, VRPs only. Its telemetry, baseline and metrics have the same addresses as the other caches (`/api/v1/rtr/as59715_fort.ndjson`, `-baseline.json`, `.metrics`).

## [1.89.1] - 2026-11-19

### Changed

- The line under the title of a page fills the row: it was held to two thirds of it on a wide window.
- Incidents: the menu of the collectors gives the place of every collector of RIPE RIS, for the ones whose history is being added (rrc12, rrc14, rrc15, rrc20 and rrc21 among them).

## [1.89.0] - 2026-11-19

### Added
- Incidents: the history of other collectors of RIPE RIS, next to the one of the recorder. The days of rrc00 before the recorder was started are read from the archive of RIPE RIS, and the same reading goes on for other collectors, whose incidents were computed and kept but not shown. A menu *Collector* above the page now offers every collector that has a history, with the days read so far: the first is rrc18 (Barcelona), read in full from 12 October 2023 to 31 October 2026. Choosing one (`/incidents.html?collector=rrc18`) shows its periods, its chart day by day and the file of each of its days; the window of the last 30 days is of the recorder only, and the chart opens on the last week that has data. On the host, `scripts/run-incidents-collectors.sh` builds `/api/v1/incidents-history-<collector>.json` and the files of the days for each directory of `collectors/` (links to the working directories of the backfill), a few hundred files a run, and `scripts/build-incidents-collectors.mjs` writes the list, `/api/v1/incidents-collectors.json`. A collector read on another host needs its archive, its `days.jsonl` and the CAIDA files of its months copied here.

## [1.88.0] - 2026-11-19

### Added
- Right now, RTR caches: each cache is set next to the others. The detector of a monitor compares a cache with its own past, so a cache that serves an old set of records, or loses them a few at a time, looks ordinary to it. `/api/v1/rtr.json` now says for each cache how many VRPs and ASPAs it holds more or fewer than the median of the other caches that are up (`apart`, with `beyond` for the measures further than a thousand VRPs or twenty ASPAs; the ASPAs are compared among the caches that hold some, and at least three others are needed), and the table of the caches says so under the number. When a cache has been apart for three hours without a break, the operator of the site and the contact of that cache are told once, and once more when it is back in line. The case that asked for it: a cache added today holds about 6,000 VRPs fewer than the other eight, and a comparison of its records with those of a validator of the same operator showed 16,820 that it lacks and 10,708 that it still has, an old set that no sync of its own would give away; an earlier one was a public cache that lost about 2,000 VRPs over ten hours.

## [1.87.0] - 2026-11-19

### Added
- Notifications: the people who run a cache that the site follows can be told of the anomalies of their own cache. The operator of the site adds the contact after they agreed (`notifier/contact.mjs add ADDRESS CACHE_ID...`, with `list` and `remove`): it is a subscription whose topic names its caches, which the public form cannot make. The contact gets a first message that says what will come, and then the anomalies that the operator is told (a session that drops or misbehaves, a thousand VRPs or twenty ASPAs announced or withdrawn at once, records against the protocol, a serial that stands still), for its caches only. Each one says how many of the other caches had an anomaly within twenty minutes, and which: an anomaly that others share comes from upstream of the cache, as on 18 November 2026, and one that a cache has alone is its own. The link of the message is the period around the anomalies on the Right now page. At most three messages in 24 hours, and a fourth that says that the next ones wait; every message has the link to stop them.

## [1.86.0] - 2026-11-19

### Added
- Right now, RTR caches: two more caches, nine in all, which Connesi S.p.A. (AS15605) runs for its own routers and lets this site follow, after we asked operators for more validators to compare. The first is a Routinator, another release in another network, over RTR version 2 with the ASPAs: 1,037,035 VRPs and 4,212 ASPAs at its first sync. The second is a StayRTR, which accepts RTR version 2 and sends Router Key PDUs but no ASPA: 1,030,953 VRPs. Their monitors are the profiles `connesi` and `connesi_stayrtr` (`/api/v1/rtr/<id>.ndjson`, `-baseline.json`, `.metrics`); the detector says nothing about a cache before 100 syncs. Connesi S.p.A. is in the credits.

## [1.85.0] - 2026-11-19

### Added
- Right now, RTR caches: a period has an address too, and shows what every cache did in it. `/now.html#rtr-w-<from>-<to>`, to the minute and in UTC (for example [18 November 2026 from 14:10 to 14:40](https://aspa.ping6.it/now.html#rtr-w-20261118T1410Z-20261118T1440Z), when the certificate of the RIPE NCC trust anchor was not valid yet), opens the tab on a table with a row for each cache: the VRPs and the ASPAs it held before the period, at the lowest point when it was down by more than a thousand VRPs or twenty ASPAs and by more than 1% of them, and at its last sync in the period, with the time it went down and the time it was back; the caches that went down are marked, and so are the anomalies of the period in the table below, the older ones added to it. On that example two of the seven caches, both Routinator, were down by about 377,500 VRPs and 2,352 ASPAs for a quarter of an hour, and the other five were not. The numbers come from the raw telemetry of each monitor, read when the address is opened (`windowOf` in `site/rtr-anomaly.js`); a period is a day at most. Under the table of the anomalies, the address of one anomaly now offers the period around it (a quarter of an hour before, half an hour after). An event that several caches see took one link for each anomaly, and said nothing of the caches that did not see it.

## [1.84.0] - 2026-11-19

### Added
- Right now, RTR caches: every anomaly has an address of its own. The time in the first column of the table of the anomalies is a link (`/now.html#rtr-a-<cache>-<time>-<trigger>`, for example [the withdrawal of 18 November 2026 on the Routinator of the site](https://aspa.ping6.it/now.html#rtr-a-routinator-20261118T141802Z-vrp_withdrawn)); opened, it shows the RTR caches tab with the row of that anomaly marked and in view, among the ten shown or among all of them. `/api/v1/rtr.json` keeps the fifty newest anomalies of each cache: for an older one the page reads the raw telemetry of the monitor (`/api/v1/rtr/<cache>.ndjson`) and puts the anomaly in the first row, so the link goes on working (`site/rtr-anomaly.js`; on the telemetry of the seven caches, the 169 anomalies of the file read this way are the entries that the file has). The table showed the ten newest anomalies and the others on request, so an anomaly could be pointed to only by saying where to look.

### Changed
- Backfill of the incidents: `backfill.py --chunk-hours N` (or `BACKFILL_CHUNK_HOURS`) reads each day in parts of N hours, downloading, turning into records, reading and removing one part before the next. A day of a busy collector took about 2 GB of disk at once (the update files and the records of the whole day), more than the small nodes that run some collectors had free; with parts of one hour it takes a few tens of megabytes besides the state. The incidents of the day are the same: on a day of rrc19 (four hours of updates, with a day of warm-up) the files of the incidents and of the open incidents were the same bytes as in one reading, also when the run was stopped in the middle of the day and started again, which goes on from the part it was reading (`day.json` in the block). The default, 24, keeps the reading of before. With `BACKFILL_DROP_DONE_WORK=1` the working files of a block that is done (about 100 MB: its state, ROAs, delegation files and links) are removed, which no other block uses; by default they stay, since a block to be extended to meet the recorder needs its state.

## [1.83.1] - 2026-11-18

### Fixed
- History, feed and notifications: a sudden mass removal of ASPAs is taken as a fault of the validator and not as news. On 18 November 2026, from 14:18 to 14:33 UTC, the Routinator behind the site dropped every object under the RIPE NCC trust anchor (377,520 VRPs and 2,352 ASPAs; another Routinator, DaKnOb ZRH2, did the same from 14:24 to 14:37, while Fort, Level66 and the Routinator of AS59715 did not) and then took them back. The hourly snapshot wrote 2,372 changes to the `history` branch and the feed, which the next run corrected, and the notifier confirmed the removals and their return and sent the messages of both. Now the snapshot job and the notifier compare the data with the last state they kept: when more than 200 ASPAs and more than a tenth of them are gone at once (`massRemoval` in `site/history.js`), the job writes nothing and fails, and the poll of the notifier counts as failed and announces nothing. `ACCEPT_MASS_REMOVAL=1` makes the job write a removal that is real.

## [1.83.0] - 2026-11-16

### Added
- My network, Valleys seen now: a Prefixes column lists the prefixes that each place of valley carries (the first three, the others in the tooltip). The table named the ASes but not which of the network's prefixes the valley is about, which had to be found by opening each path.
- `incident-rs` has every detector of `incident.py` and `extra_detectors.py`: after the flaps, the valleys and the origins that no ROA authorises, the more specifics of another origin under an aggregate (with the ones that waited for it), the space that is not allocated, the AS numbers and the links of the path, the deaggregation by scale, the delayed convergence, the amplified churn and the session (mass withdrawals, NOTIFICATIONs), and the peers that see a prefix flap. It writes the same lines as the Python functions (`ref/detections_ref.py`): 1,030,498 on three million records of rrc00, in 15 s where Python takes 214. `incident-rs incidents` then groups the detections into incidents as `process_record` does (one for each actor, the messages kept, the timeouts, the withdrawals that belong to an incident) and writes the incident file: on the same three million records, from an empty state, the 2,722 incidents written and the 4,460 still open are the ones of `incident.py`, field by field, in 22 s and 1.1 GB where Python takes 233 s and 2.1 GB. `incident-rs run` takes the place of `incident.py` in its working directory: the same input, the same incident and summary files, the files already read left out, and a state of its own (`active_state.rs.bin`) that the next run starts from; two runs with the state between them write what one run writes. A state of `incident.py` is brought over with `ref/export_state.py` and `incident-rs import-state`: Python on the first half of a file and Rust on the second write the incidents of one run. `tools/incident-rs/README.md` says how each step is checked and what differs.

### Fixed
- Valleys: a table dump is read through once after it is downloaded, and fetched again when it is not whole. On 16 November the dump of rrc00 came whole as far as HTTP could tell but did not decompress ("invalid stored block lengths"), the job stopped there, and no collector was read that day.
- `incident.py` and `incident-rs`: an IPv6 prefix is written as `ipaddress` writes it (`2605:9cc0:c0d::/48`) as soon as the record is read. The withdrawals of some peers write it in full (`2605:9cc0:c0d:0:0:0:0:0/48`), and every table of the detectors is keyed by the text: for them the announcements and the withdrawals of a prefix were two prefixes, so the prefix never flapped and a withdrawal never reached the incidents of the prefix. Found by the first night of `incident-rs` next to `incident.py`, which counts the flaps by the network: on the file of rrc00 of 15 November it had 14,328 flap incidents more, all on prefixes of that kind, and every other incident the same. On three million records of that file the two now write the same 6,652 incidents and the same 4,584 open ones. `compare_incidents.py` says which incidents only one file has, by type, when two files differ.

### Changed
- The Incidents page is brought up to date every hour: `stream.py` closes a file of records at the end of each UTC hour (it was each day), and `run-incidents.sh` runs five minutes past the hour on the hours that have ended. With `incident-rs` an hour of rrc00 takes well under a minute. The ROAs are fetched again when they are older than six hours (`INCIDENTS_ROAS_MAX_AGE`, minutes), and the links of the table only when the dump of rrc00 is new. The chart of every day leaves out the day that is going on until it has ended.
- The incidents are found by `incident-rs`: in the nightly job (`run-incidents.sh`, step 3, when `work/` has its state) and in the backfill (`backfill.py`, when `code/incident-rs` is there; a block that `incident.py` began goes on from its state, brought over once). `incident.py` is left as the fallback when the binary or its state is missing. The binary built on Ubuntu 22.04 writes the same bytes as the ones built on macOS and FreeBSD.
- `incident.py` keeps the events of a flap window as numbers (the time and one bit for an announcement; a single number when there is one event, as nearly always) instead of a list of pairs. A whole day of rrc00: the same 177,943 incidents and the same state at the end, peak memory from 8.9 to 6.7 GB, time from 10,173 to 8,258 s. A state saved by an earlier version is read as it is.

## [1.82.0] - 2026-11-15

### Added
- A second validator, the Routinator that AS59715 runs for its own routers (`rpki.as59715.net`), in three places.
  - Spare source: when the validator of the site fails or does not answer within five seconds, `/data/aspas.json`, `/data/status.json` and `/data/validity/` are answered by the second one, through the same two-minute cache, and the last copy of the first is used only when both fail. Until now an old copy covered a validator that was down, for hours. The second validator is asked only then. The response says who answered (`X-ASPA-Validator`), and the check of the validator on the status page becomes a warning: the data is fresh, the validator of the site is not answering.
  - *Validators compared* has five validators: the second Routinator is read once an hour and shown with its release, as the one of the site now is (`version` in `/api/v1/validators.json`, source `routinator2`). The few ASPAs on which the two differ are in the table of the differences like the others.
  - *RTR caches* follows its RTR session with a monitor of its own (`as59715`: `/api/v1/rtr/as59715.ndjson`, its baseline and its metrics).
- `incident-rs` (`tools/incident-rs`): the first detectors of `incident.py` in Rust, the flaps, the valleys in the path and the origins that no ROA authorises, with a reference in Python (`ref/detections_ref.py`) that writes the same lines from the functions of `incident.py`. On three million records of rrc00 they give the same 872,373 detections, line for line, in a ninth of the time. The incidents that group the detections are still to come.

## [1.81.1] - 2026-11-15

### Fixed
- RTR caches: after a serial that did not advance, "the serial of the cache advances again" was told as soon as the monitor connected again and received everything with a full sync, as when the monitor is started again or reaches another node of the cache. That is not the cache moving: it is told now when the serial moves on after it (`last_change_resync` in `/api/v1/rtr.json` says which of the two the last change was).

## [1.81.0] - 2026-11-15

### Changed
- Alerts on the state of the service and on the RTR sessions are for whoever runs the site, and nobody else can subscribe to them: the form is gone from the status page, with its link at the foot of every page, and the notifier refuses the topic `status` (403) unless the operator opens it (`NOTIFY_STATUS_OPEN=yes`). The subscriptions to an AS are as before: they bring the changes of that AS and nothing about the service. A subscription to the status that exists goes on.

## [1.80.1] - 2026-11-15

### Changed
- RTR caches: the page and the alerts know the records that the monitor writes about stale data (RAVEN after 0.4.0, with a fingerprint of the set of each cache): *data stopped changing*, *data changing again* and *back to data served before* among the session events, and their anomalies in words. The return of a cache to data it had served before is told to the subscribers; data that stopped changing is not told twice, the alert on the serial that does not advance already says it.
- Incidents, `incident.py`: less memory, with the same incidents and the same saved state (checked on a whole day of rrc00, 177,943 incidents: peak from 10.3 to 8.9 GB, 6% faster). The more specifics that wait for an aggregate are kept only under the covering prefixes that can be one (/16 to /22, and the /32 for IPv6: the others were never read and were a gigabyte of the state), the index of the prefixes of the open incidents holds tuples and is not saved, the two copies of the state kept in memory during a file are gone (a file that fails is taken back by reading the state file again), and every prefix is one string.
- Backfill: `tools/backfill/backfill.py --collector NAME` and `tools/replay/mrt2records.py --collector NAME` read any collector of RIPE RIS, each in a working directory of its own (the records of rrc00 are unchanged, byte for byte); `tools/backfill/rib_links.py` reads the links of the table on a host without Node.js (the same file as `scripts/rib-links.mjs`); the ROAs of the day are written as they are read, half a gigabyte less for the process that waits for `incident.py`.

## [1.80.0] - 2026-11-15

### Changed
- Check an AS path: an AS whose ASPA is AS0 is said to *declare no provider*, in the verdict and in the table, instead of "does not list" the next AS: the path cannot climb beyond it. The verdict is the same as before, the procedure treats an AS0 ASPA as any other.
- Check an AS path: the table always has both ramps, also for a route from a customer or a peer, and a line under the verdict says what the check of the other direction would make of the same path.

### Added
- Check an AS path: when the two ramps do not meet, the page names the ASes left between them and the two that close them in, with the two readings: a route leak, or an ASPA that misses a provider, and what the path would be with that provider added. An AS that declares no provider cannot be missing one.

## [1.79.1] - 2026-11-15

### Changed
- Incidents: the day by day chart opens on the last week (a new button, *7 days*), not on the whole time since 2023.

## [1.79.0] - 2026-11-15

### Added
- Incidents: the day by day chart has a time window of your choice: the last 30 days, 90 days or 12 months, everything, or any two dates. With a window of a year or less the lines mark the months.
- `deploy/freebsd/routinator-watch`: a cron job for the host of the validator that starts Routinator again when its process is gone (on 15 November 2026 the kernel killed it for lack of memory and it stayed down for two hours).

## [1.78.3] - 2026-11-15

### Fixed
- Incidents: the day by day chart was drawn while its section was still hidden, for a width it did not have, and came out enlarged.

## [1.78.2] - 2026-11-15

### Fixed
- Incidents: the incident files of the recorder are kept since 22 October 2026 only, and of the days from 4 to 21 October they hold the few incidents that were closed late. The history takes the recorder from the first day it covers in full (23 October, `--live-from` of `build-incidents-history.mjs`, read by `run-incidents.sh` from `live-from`), and the days before are read from the archive of RIPE RIS like the others.

## [1.78.1] - 2026-11-15

### Fixed
- Incidents: the link to the file of a day is built from the data of the day that is chosen, not from the value of the menu (a finding of the code scanning; the value was already one of the days of the list).
- Incidents: an incident is counted on the day it ended, read from the incident and not from the name of its file. The first files of the recorder hold all the days from 4 to 22 October 2026 (they were read again on 23 October), and the day by day chart of 1.78.0 would have put them all on 22 October.

## [1.78.0] - 2026-11-15

### Added
- Incidents: the page covers the time since the first ASPA (12 October 2023), not only the last 30 days. A new chart, *Day by day*, has a bar for each day that has been read (incidents, share Invalid or Unknown with the ASPAs of the day, or one type), and a choice of period (everything, a year, the last 30 days) applies to the numbers at the top, to the table by type and to the chart of adoption. The days before the recorder was started (4 October 2026) are read from the archive of RIPE RIS by `tools/backfill` and appear as they are done.
- Incidents: every incident of each day, with its verdicts, is a file of its own (`/api/v1/incidents/rrc00/YYYY-MM-DD.jsonl.gz`), chosen from the page or with a click on the chart; `/api/v1/incidents-history.json` has the days and the periods. The paths name the vantage point, so that other collectors can be added.
- `scripts/build-incidents-history.mjs` (with its tests) builds both at the end of the daily job, reading only the days that are new.

## [1.77.4] - 2026-11-15

### Changed
- RTR caches: no anomaly of Fort is left out of the alerts any more. The Fort of this site runs since 14 November 2026, 14:57 UTC, with the correction of its deltas proposed in [FORT-validator #205](https://github.com/NICMx/FORT-validator/pull/205): over the 35 serials that followed the monitor received no record against the protocol, where every delta had some before ([FORT-validator #204](https://github.com/NICMx/FORT-validator/issues/204)). `mute` is gone from Fort in `deploy/freebsd/rtr-caches.json.example`, the note under its name names the correction, and the guide says so. A site that runs Fort 1.7.0 as released still needs `"mute": ["protocol_error"]` on it.

## [1.77.3] - 2026-11-14

### Changed
- RTR caches: the VRPs and ASPAs announced and withdrawn (last 24 hours, hourly chart) are the records that the cache came to hold or stopped holding, which the monitor writes in each sync from RAVEN's main of 14 November 2026 on (`vrp_added`, `vrp_removed`, `aspa_added`, `aspa_removed`, next to the counts of the PDUs received). A VRP announced again while held is no longer taken off by this site: the monitor's own count leaves it out, whatever the cache does with it afterwards. An ASPA announced for a customer that has one already, whose providers it replaces, no longer counts as an ASPA announced. The syncs written before the change are counted as they were. The monitor's detector scores the same net values, so a delta that repeats records raises the records against the protocol alone, and the values of a statistical anomaly no longer carry the repeated VRPs next to them.

## [1.77.2] - 2026-11-14

### Added
- Right now, Invalid announcements: the chart of the share by hour has the same choice of period as the RTR charts (24 hours, 3 days, 7 days, all). It opens on all the hours, as before; on 3 days or less the axis shows the hour as well as the day. The tiles and the tables stay on the whole period.

## [1.77.1] - 2026-11-14

### Added
- `tools/replay/check_mrt2records.py` checks the converter below against mrtparse: whole files read both ways, then entry by entry with bytes changed at random.

### Changed
- `tools/replay/mrt2records.py` reads a day of `rrc00` in about 11 minutes, where it took two and a half hours. An UPDATE of a four-byte AS session with nothing odd in it, which is nearly all of a file, is read by the script itself; every other entry, and any UPDATE where a length does not add up, a prefix has bits after its length or appears twice, or an attribute is one that mrtparse reads in a way of its own, is still read by mrtparse, so the records are the same (two whole days of 2026, 142 and 157 million records, and files of 2023, 2024 and 2025 give the same output, byte for byte, as do some 70,000 entries damaged on purpose). An entry that mrtparse cannot get out of (an error of its own, or a loop without end) is now an M record: before, the conversion stopped there. The record file is compressed at the lowest level of gzip: it is read once and deleted.

### Fixed
- Home: the opening sentence and the answer about the network of the visitor no longer leave a word or two alone on a second line. Both may be wider, so that they fit on one line where the window allows it, and where they do not the two lines are of like length.
- The builder of the Incidents page could leave the temporary file of the detail behind when the reading of the incidents failed at once: it removed the file before it had been opened. It waits for the file to be closed first (the test of this case failed one time in four).

## [1.77.0] - 2026-11-14

### Added
- Right now, RTR caches: the two charts of the records held and changed hour by hour have a choice of period (24 hours, 3 days, 7 days, 30 days, which is all that is kept). They open on 7 days; the note under them says when the telemetry is shorter than the period.
- The nightly job of the Incidents page keeps every incident file for good: `scripts/run-incidents.sh` copies each one, compressed with xz (about a sixteenth of its size), into `archive/` next to the working directory, so the days that leave the page are not lost.
- `tools/backfill/`: the incidents of the days before the recorder was started (4 October 2026), from the archive of RIPE RIS. `backfill.py` reads a block of days in order: for each day it downloads the update files of `rrc00`, turns them into records, and runs `incident.py` with the CAIDA relationships of the month, the ROAs of the day (the daily export that RIPE NCC keeps for the five trust anchors), the delegation files of the day and the table of the collector at 00:00, keeping the state from one day to the next as the nightly job does; the incident file of each day goes compressed into an archive. A block starts with an empty state and reads two days before its first one to fill it. `worker.sh` reads a list of blocks, the newest first.

## [1.76.2] - 2026-11-14

### Fixed
- The name of a network shows wherever its AS number is written, not only on links and chips: in a sentence (the answer on the page of an AS, the notes under the tables), in a cell (the hops of a path that was checked), in the history of an ASPA and in the headings. The box is about the number under the pointer, so a line with several numbers names each of them. Text that has a tooltip of its own, and the charts, keep theirs.
- The Status page and the page of a subscription show the names too.

## [1.76.1] - 2026-11-14

### Fixed
- The home page shows the name of the network of the visitor when the pointer rests on its AS number, as the other pages do: the page did not load the script of the names, and the number was not marked as an AS.

## [1.76.0] - 2026-11-14

### Added
- The RTR monitor, from RAVEN's main of 13 November 2026 on, checks each delta against the records it holds: a VRP announced again while held and a record withdrawn while not held are errors 7 and 6 of RFC 8210, written as an error of the session found by the monitor and as a high structural anomaly, `protocol_error`, after which the monitor asks the cache for everything again on the same session. The RTR section shows them: *records against the protocol* among the anomalies, with how many VRPs were announced again and how many records withdrawn while not held, and among the session events. In `rtr.json`: `repeated` and `unknown` on an anomaly, `found_by_monitor` and `count` on an event, `vrp_repeated` on a sync and `vrp_repeated` and `protocol_errors` in `last_24h` (OpenAPI schema updated).
- The status alerts tell a `protocol_error` with its counts and what it means for a router.

### Changed
- The VRPs announced again while held changed nothing, and each is withdrawn in the same delta by the cache that repeats them: they are left out of the VRPs announced and withdrawn of the last 24 hours and of the hourly chart, and the alerts judge a sync on the VRPs that did change. The values of an anomaly stay as the monitor measured them, with the repeated ones named next to them.
- `mute` in the list of the caches also takes a fault of the session (`protocol_error`): until now a structural anomaly was told whatever the list said. On this site Fort no longer has its counts of VRPs muted: its deltas that repeat records ([FORT-validator #204](https://github.com/NICMx/FORT-validator/issues/204)) are now named as records against the protocol, shown on the page and left out of the alerts.

## [1.75.6] - 2026-11-13

### Fixed
- Tromboning over IPv4 and IPv6: the headline said "No trombone seen, over IPv4 or IPv6" when the median of each family was normal, even if the line of a family under it counted a probe with a trombone. It now says "No trombone on most paths", as the measurement of one family already did.

## [1.75.5] - 2026-11-13

### Changed
- The builder of the Incidents page (`scripts/build-incidents.mjs`) no longer holds the incidents of the whole period in memory: it reads the incident files twice, a line at a time, first for the ASes that leak to many neighbours or all day and then for the verdicts, and writes each line of the detail file as soon as it is known. On the forty days of today (4,267,431 incidents) the result is the same byte for byte, with 1.4 GB of memory in place of 6.2 GB and about the same time. The job of the night no longer asks Node for a larger heap (`INCIDENTS_HEAP_MB` is gone).
- If the detail file cannot be completed, the one of before stays and no temporary file is left.

## [1.75.4] - 2026-11-13

### Changed
- The OpenAPI schema says the error answers of every operation: a 404 for a file that the job of the host has not written yet, a 429 where there is a limit for each address (the unsubscribe request, the health of the notifications, the feed of the changes, the origin validation of a route), a 400 for a prefix that is not valid, a 404 for a cache that does not exist. The rule of the validator that asks for them is on again; the two addresses passed to the validator as they are, which have no such answer, are the only exceptions (`.redocly.lint-ignore.yaml`).

## [1.75.3] - 2026-11-13

### Changed
- The OpenAPI schema is validated at every change: `make openapi` (part of `make check`), a job of the pipeline and the *Checks* workflow on GitHub run Redocly on it with the rules of `redocly.yaml`, and an error stops the release. The API page says so.

## [1.75.2] - 2026-11-13

### Changed
- The OpenAPI schema passes a validator (Redocly) with no error: it says at the top that no operation needs a key (`security: []`), and every operation has an `operationId`, which the generators of clients use for the names of the functions.

## [1.75.1] - 2026-11-13

### Changed
- The API page describes the confirmation of a subscription by a program (`POST /api/v1/subscriptions/confirm`), the unsubscribe request and `GET /api/v1/subscriptions/health`, and says which addresses serve the pages only and are not part of the API (`/client-ip`, `/api/v1/atlas/`).
- The OpenAPI schema has what the page described and the schema did not: the shared results (`/api/v1/reports`, `/api/v1/reports/{id}`), `/changes.atom`, `/api/v1/invalid-last.json`, `/api/v1/leaks-by-as/{day}.json` and `/api/v1/subscriptions/health`. Its version, which had stayed at 1.5.3, is now the version of the site, and `scripts/check-version.sh` checks that it is.

## [1.75.0] - 2026-11-13

### Added
- `GET /api/v1/verify?path=3356+1299+680` answers with the verdict of the ASPAs on an AS path, upstream (the default) or downstream with `direction=downstream`: the result, each hop with what the two ASPAs say about it, the lengths of the ramps, the ASes without an ASPA and the time of the ASPAs used. It is the procedure of the page (`site/verify.js`), run by the notifier on the ASPAs it already reads from the validator; open to other sites, up to 64 ASes in a path, 1,200 requests an hour from one address. The service needs `site/verify.js` next to `site/history.js`, and nginx the new location `/api/v1/verify`.
- `/api/v1/quality.json`: every finding of the quality checks on the ASPAs, with the kinds of finding, their meaning and their counts; the list of the tab *ASPA quality* of the Adoption page, which until now was only computed in the browser. Written by `scripts/build-api.mjs` with the per-AS files; nginx has a location for it.
- The API page and the OpenAPI schema describe three files that were served and not documented: `/data/status.json` (the state of the validator), `/data/validity/AS<n>/<prefix>` (the origin validation of one route) and `/data/root-sites.json` (the places of the instances of the DNS root servers).

### Changed
- No text says "statistics page" any more: the notification of many RTR anomalies ends with "on the Right now page", and the README, a note in `docs/`, the guide and the comments of the scripts name the Adoption or the Right now page.

## [1.74.1] - 2026-11-13

### Changed
- On the Adoption page the three charts *ASPAs by RIR*, *Providers per ASPA* and *Most-named providers* are the first box under *Go deeper*, *The ASPAs by RIR and by provider*, instead of standing between the chart of the ASPAs over time and the latest changes: the page now goes from the numbers and the history straight to what changed and who has an ASPA.
- The guide, the README and the note on the incidents of the RPKI chain call the pages by the names of the menu, *Adoption* and *Right now*, where they still said "statistics page".

## [1.74.0] - 2026-11-13

### Changed
- The Right now page has one number for each of its four parts above the tabs: the share of invalid announcements, the places of valley of the day, how many ASPAs are the same in all the validators, how many RTR caches are connected. Pressing one opens its tab.
- With the pointer on the chart of the share of invalid announcements by hour, a line marks the nearest hour and a small box says the share, the hour and how many announcements of that hour were invalid. The two charts of the RTR caches say the value and the hour in the same way. The empty space under these charts is gone.
- On the Adoption page the adoption by size of the network and by RIR are two tabs of one box, *Who has an ASPA*, instead of two boxes one after the other (the old addresses `#size-title` and `#rir-title` select their tab); each box under *Go deeper* says the question it answers next to its title; the chart of the ASPAs over time is a little lower.

## [1.73.1] - 2026-11-13

### Fixed
- The guide still had the old names of two areas, *My network* and *State of ASPA*, in its table of contents and in one paragraph: they are *Look up* and *Adoption*, as in the menu.

## [1.73.0] - 2026-11-13

### Changed
- The menu names what a visitor comes to do: *Look up* (it was *My network*: an AS, an AS path, the routes of an AS in BGP), *Adoption* (it was *State of ASPA*), *Right now* and *Incidents*, which had no entry of its own. The guide, the examples, the API and the status follow, lighter, and every page ends with the list of the pages.
- Each of the four areas has a colour (blue, violet, teal, plum), in the light and in the dark theme. It marks the area in the menu, the top of its pages, where the title and one line on what the page is for stand on a tint of that colour, and its card in the home page. It is used for nothing else: links and buttons stay blue, the verdicts green, amber and red.
- The home page opens on the network of the visitor, larger, with a link to its page; the search follows, with the check of a path, the routes of an AS and the examples next to it; the ASPAs of today are a number, a sentence and a bar (the chart of their growth is on the Adoption page); the four areas are cards.
- The page of an AS keeps the title, the tabs of the three tools and the full width of the other pages. The lines "Also: check an AS path, check the routes seen in BGP", repeated in three places, are gone. The Adoption page has the links to its parts under its title.

## [1.72.1] - 2026-11-13

### Fixed
- The Incidents page stopped at 11 November: with the incidents of 27 days the builder of the page ran out of the memory that Node gives itself, and the job of the night ended there. The job now gives it more (`INCIDENTS_HEAP_MB`, 8 GB by default).
- The file with the verdict of each incident (`/api/v1/incidents-detail.jsonl`) had not been written since 5 November: it had grown past the longest string that Node can hold, and it was built in memory before being written. It is now written line by line.

## [1.72.0] - 2026-11-13

### Changed
- The home page has a look of its own. It opens on the search and on one line about the network of the visitor (whether it has an ASPA, with a link to its page or to what it should publish), then shows the count of ASPAs of the validator of the site over a chart of their growth since October 2023, with three numbers under it: the share of the networks seen in BGP that have an ASPA, how many of the 100 largest transit networks have one, and the validators compared. The three areas of the site are rows of text, and a few lines with links to the guide are for who is new to ASPA. The question with a highlighted word, the coloured table of the largest transit networks (still on the State of ASPA page) and the questions that opened one at a time are gone.

## [1.71.3] - 2026-11-12

### Changed
- The alerts on the RTR session leave out the counts of VRPs announced and withdrawn by Fort. The deltas of Fort 1.7.0 announce and then withdraw records that did not change ([FORT-validator #204](https://github.com/NICMx/FORT-validator/issues/204)), so a few of its syncs every day looked like thousands of VRPs changed at once and each was an alert. The anomalies stay on the page and in `/api/v1/rtr.json`, where a cache says the measures left out of the alerts in `alerts_muted`; the list of the caches sets them for each cache (`mute`), and the note under the name of Fort says why.

## [1.71.2] - 2026-11-12

### Fixed
- A cache stalled on its serial sent an alert every hour to the subscribers of the status alerts. A cache whose serial stands still is asked again only when its refresh interval ends (an hour on the public server of Cloudflare), and the detector saw each of those empty syncs as one that came late. A sync that announces and withdraws nothing is no longer told for the time since the previous one: the stall itself is told once, when the serial has stood still for three hours. The anomalies stay on the page and in `/api/v1/rtr.json`.

## [1.71.1] - 2026-11-11

### Changed
- The RTR monitors run a later RAVEN (main of 11 November 2026, after 0.4.0), whose detector measures each sync in the deviation of the previous ones with a minimum for each measure (a second, or 1% of the usual time; 0.01% of the VRPs held; 0.1% of the ASPAs held): a cache polled on a fixed timer no longer has an anomaly for a sync a little slower than the others, and a few records changed out of a million are not one either. The anomalies recorded before stay in the telemetry and in the counts.
- A cache that refuses RTR version 2 is recorded by the later monitor as a `version_downgrade` event, with no anomaly: the session events show it as a version probe refused, with the version the monitor goes on with (`next_protocol` in `/api/v1/rtr.json`), and leave out the closing of the session that was refused. The anomalies that the earlier monitor wrote for the same thing are still left out of the counts.
- The guide says the minimum deviation of the detector, and that the monitor asks for version 2 at the start of each session and again every hour. The alerts to the subscribers keep their own floors (half an hour between syncs, a sync of 10 s, a thousand VRPs or twenty ASPAs changed at once).

## [1.71.0] - 2026-11-11

### Changed
- *Status* gives the answer first, as the home page does, in a coloured band: *All good*, *A little late* or *A problem*, with when the browser checked. The chart over time keeps its percentages; its table with the late and down stretches is in a closed box, the last problems show the five most recent and a button for the others, and *Availability by month* is a closed box. The parts are no longer in frames, and the first column of the months reads as in the other tables.

### Added
- The job that keeps the history of the status writes why a part was late or down (`status-problems.log`, next to the history, the last 2,000 lines, not served): the history says only which state it found.

## [1.70.0] - 2026-11-11

### Changed
- The guide follows the areas of the site. Its contents are grouped as the menu is (start here, My network, State of ASPA, Right now, data and API, help), and its sections are in that order. *The home page* is new: the answer for the network of the visitor, the sentence on where ASPA stands and the table of the largest transit networks. The charts of the overview are under *The state of ASPA*. *Right now* has a section of its own for its four tabs, and the parts that it took from the statistics page moved with it. The text no longer describes the line of numbers at the top of the old home page.
- The API page starts with a *Quick start*: one AS, the whole list and a badge, each in one line, and the OpenAPI schema. Its contents are grouped (one network, everything, rules), and the line under the title no longer speaks of "this page".

## [1.69.0] - 2026-11-11

### Changed
- *Right now* (about 16 screens long) has four tabs, one for each of its parts: the invalid announcements, the valleys of the day, the validators compared and the RTR caches. The less used tables are in closed boxes (the highest shares and the prefixes of the invalid announcements; the valleys over time and the collectors compared; the records of the RTR caches hour by hour and the session events), and the anomalies of the RTR sessions show the ten most recent first. Each tab is one to three screens. A link to a part, or to anything inside one, selects its tab and opens its box; choosing a tab puts it in the address.
- *Incidents* keeps the numbers and the chart; "How to read this" is a closed box, and the method (the taxonomy of the incidents, which of its types the detectors observe, and the check against five known incidents) moved to the guide, under *Incidents and ASPA*. The old links to those parts lead there. The page goes from about 14 screens to under 4.

## [1.68.0] - 2026-11-10

### Changed
- *State of ASPA* (the statistics page, about 30 screens long) keeps open what tells how ASPA grows: the numbers, the ASPAs over time and by registry, the providers per ASPA, the latest changes and quality, and the adoption by size and by registry. The other tables are under *Go deeper* at the end, each opened in place (the largest transit networks, networks with an ASPA over time, by country, from allocation to ASPA, by age, AS numbers that should not be there, valid routes by address space, IPv6 and IPv4); a link to one of them opens it. The table of contents is gone.
- *Right now* is a page of its own, `/now.html`: the invalid announcements as they happen, the valleys of the day, the validators compared and the RTR sessions, moved from the statistics page, with a link to the incidents. An old link to those sections of the statistics page follows them there, and the messages about the RTR sessions link the new page.

### Fixed
- The comparison of the validators was marked late whenever the console of rpki-client, slow at times, dropped a connection: the builder now tries it three times before giving up.

## [1.67.0] - 2026-11-10

### Changed
- *My network* and the page of an AS look like the home page: no frame around the tools, and the line with the count of the ASPAs and the last validation moved to the footer. The page of an AS reads as one centred column, with larger text and the number of the AS in large type; the path check and the routes keep the full width that their tables need.

## [1.66.0] - 2026-11-10

### Changed
- The page of an AS gives the answer first, as the home page does: *Yes* (it has an ASPA, with how many providers and how many quality checks find something to look at) or *Not yet* (with how to publish one), with the registry that publishes it, until when it is valid and how many ASPAs name it as a provider. The details are in five tabs instead of nine blocks one under the other: *ASPA* (its providers, who names it, the object and its quality), *Routes and neighbours*, *History* (with the comparison of two dates), *Registry (IRR)* and *Alerts and sharing*. Above the answer only the search is left, with a line to the other two tools; their tabs come back when one of them is chosen.

## [1.65.0] - 2026-11-10

### Changed
- The home page reads as one page that answers one question, in the manner of isbgpsafeyet.com: a band with the question and a search that opens the page of an AS (and a line to the path check, the routes seen in BGP and the examples), then one column of large text: where ASPA stands in one sentence, the 100 largest transit networks as a table of status (the first 15, then all), and four questions that open. The tools moved to the *My network* page (`/network.html`), which also answers the page of an AS (`/as/AS680`); *Recent changes* and *ASPA quality* moved to the *State of ASPA* page, in a section of their own near the top (`latest.js`). Every old address still leads to the same thing: `/#AS680` to the page of the AS, `/#path=…` and `/#routes=…` to the tools, `/#changes` and `/#quality` to their tabs. How to cite moved from under the title of every page to the first row of the footer.

### Added
- The home page answers for the network the visitor is on, at once, as isbgpsafeyet.com does for an ISP: *Yes* (it has an ASPA, with how many providers, or none with AS0, and the checks to look at) or *Not yet* (with how to publish one), and the address it is seen from. The server knows the network: nginx answers `/client-ip` with the address and the AS that originates it, from a map that `scripts/build-client-origin.mjs` builds every day from the RIPE RIS whois dumps (the origin seen by the most RIS peers, at least ten, for each prefix); the address is not stored and leaves the server for nobody.

## [1.64.0] - 2026-11-10

### Changed
- The first step of a simpler interface. The menu has three areas, *My network* (the home page and its tools), *State of ASPA* (the statistics) and *Right now* (the incidents), then the guide, the API and the status, set apart; the examples belong to *My network*. The home page opens on the search, under the question it answers, with a line to the guide and to the examples in place of the two paragraphs of introduction; below the tools come three numbers (the networks with an ASPA, their share of the ASes seen in BGP, and how many of the 100 largest transit networks have one, which opens their list), the three areas, and *Recent changes* and *ASPA quality*. The other numbers of the old overview are among what *ASPAs over time* draws on the statistics page; `#overview` goes to the three numbers.

## [1.63.2] - 2026-11-10

### Fixed
- The notifier still sent a high RTR anomaly for an ordinary churn: 23 VRPs withdrawn in one sync of the public cache of DaKnObNET in Zurich, against a usual 2, scored 7 deviations. The counts now have a floor as the times do: a thousand VRPs or twenty ASPAs announced or withdrawn in one sync (about 0.1% of the VRPs and 0.5% of the ASPAs).

## [1.63.1] - 2026-11-10

### Fixed
- The sentence above *Validators compared* named "this site's" twice: the two validators of the site are now named once together, before the others.

## [1.63.0] - 2026-11-10

### Added
- Fort, the second validator of the site, is the fourth validator of *Validators compared*: every hour its ASPAs are set next to the ones of Routinator, of rpki-client and of the rpki-client of Cloudflare, in the tiles, in the table of the differences and in the agreement of each pair. Fort has no web interface of its own, so the ASPAs it writes are also published as they are, as `/api/v1/fort-aspa.json` (OpenAPI 1.5.2). On the host of the validators a small nginx serves them to the host of the site only.

### Changed
- The home page says that a second validator, Fort, reads the same repositories and is compared every hour; the guide, the API page, the README and the description of the dataset speak of four validators.

## [1.62.5] - 2026-11-10

### Changed
- Fort, the second validator of the site, has its logo next to the one of Routinator: in the credits of the footer ("Validated by Routinator and Fort", linking the site of Fort) and at the end of the README. The logo is the one of the Fort project (NIC México), with dark lettering on a white ground so that it reads in both themes.

## [1.62.4] - 2026-11-10

### Fixed
- The notifier sent a high RTR anomaly every ten or twenty minutes for Fort, which was working: a cache that syncs every 600 s to the millisecond gives RAVEN 0.4.0 a deviation near zero, so a sync 9 s after the previous one (after a Serial Notify) scored -90000 deviations and a sync of 0.7 s scored 341. A statistical anomaly is now told only when a measure is above its median and, for the times, above a floor that a fault would cross (half an hour between syncs, a sync of 10 s); a correlated anomaly needs two such measures, and the message names the one that counts. The statistics page still lists every anomaly that RAVEN writes.

## [1.62.3] - 2026-11-09

### Fixed
- The alert on a serial that stops advancing was raised wrongly, and several times, on a cache whose validator was being restarted: a full resync, which a new session brings, delivers everything the cache holds and proves its data fresh, so it restarts the clock of the check (the gauge of the monitor does not count it), and the notifier tells one stall once, whatever the session does meanwhile: a session that drops and comes back with the same serial is the same stall, and the recovery is a serial later than the one that stalled, not the session coming back. The message says that the node answering the session, not only the validator, may be the one that stalled: an anycast cache has many.

## [1.62.2] - 2026-11-09

### Added
- A fifth reference cache: the public RTR server of DaKnObNET in Amsterdam (rpki-client with StayRTR), back in service after three days down, which its operator fixed when we asked. It speaks RTR version 0, so it checks the VRPs only, as the one of Cloudflare. Six caches are followed.

## [1.62.1] - 2026-11-09

### Changed
- The RTR section of the statistics page links RAVEN, the documentation of its monitor and the RIPE Labs article, as the guide and the README do; the README links the article and the documentation as well.

## [1.62.0] - 2026-11-09

### Added
- The raw telemetry of each RTR monitor is public: `/api/v1/rtr/<id>.ndjson`, with the id of the cache as in `rtr.json` (one JSON record a line for each session event, sync and anomaly, as RAVEN writes it), in the API page and in the OpenAPI description (1.5.0). Nothing personal is in it, and a baseline from a public cache is of use to the author of the monitor and to anybody studying validators.
- More of the data behind the pages is public: the baseline of the anomaly detector of each monitor (`/api/v1/rtr/<id>-baseline.json`) and its Prometheus metrics (`/api/v1/rtr/<id>.metrics`), the invalid announcements of one day of the last fourteen (`/api/v1/invalid-days/YYYYMMDD.json`) and every incident of the detectors with its verdicts, one record a line (`/api/v1/incidents-detail.jsonl`).

## [1.61.0] - 2026-11-09

### Added
- The OpenAPI description (`site/api/openapi.json`, 1.4.0) now covers every file of the statistics as well: valleys and their history and by-AS file, validators compared, the RTR caches, trends, incidents, invalid announcements, resources, status history and months, relationships and registry, the three files of the history archive and the index of the snapshots; 28 paths instead of 11.
- A cache that keeps answering while its serial has not advanced for three hours is told apart: `session.serial_stale` and `session.last_serial_change` in `rtr.json`, the status check of the RTR session goes late, and the status alerts get a message when a cache becomes stale and when its serial advances again (a point raised by the author of RAVEN, whose detector does not catch it yet).
- Credits for Fort, RAVEN and the operators of the reference caches, in the guide and in the README; the tagline of the project names two validators watched over RTR.

### Fixed
- The adoption job stopped for two days after a single network failure of one of its requests: every request is now tried three times with a timeout, as the downloads already were.

## [1.60.0] - 2026-11-09

### Added
- A table of contents at the top of the statistics page (fourteen sections) and of the Incidents page (five), as the examples, guide and API pages already had.
- The monthly snapshot for research includes `rtr.json`; the API page documents the `aspa.rtr` webhook message, whose anomalies now name the cache (`cache`, `cache_id`).

## [1.59.3] - 2026-11-09

### Added
- A fourth reference cache: the public RTR server of DaKnObNET in Zurich (Routinator, RTR version 2), whose operator turned the ASPAs on at our request the same evening. Five caches are followed.

## [1.59.2] - 2026-11-09

### Fixed
- The caches side by side: the note of a cache is on its own line under the name, and the sentence above the table counts the validators of the site (two since Fort) and the references instead of calling every other cache a reference.

## [1.59.1] - 2026-11-09

### Fixed
- The RTR version of a cache that answered in version 0 was shown as 2: the monitor leaves a zero out of its records, and the gauge says the version asked for. The version is now the one of the connection that brought the last sync.

## [1.59.0] - 2026-11-09

### Added
- **The caches side by side**: the RTR monitor can follow several caches, one monitor for each (`deploy/freebsd/raven_rtr` with profiles), and `scripts/build-rtr.mjs` sums them all up (`RTR_CACHES`, `deploy/freebsd/rtr-caches.json.example`): the first is the validator of the site, then a second validator of the site with different code (Fort 1.7.0, RTR version 2, on the same host as Routinator), then reference caches run by somebody else. The references are the public RTR servers of Level66 Network (RTR version 2, so with the ASPAs) and of Cloudflare (on its rpki-client validator, RTR version 0, so VRPs only). The section of the statistics page gets a table of the caches (session, RTR version, VRPs, ASPAs, last sync, syncs, anomalies) and the anomalies of every cache, with the cache they belong to; the status alerts say on which cache an anomaly was found, and each cache is watched on its own.
- A cache that refuses RTR version 2 (Cloudflare's answers in version 0, so it carries no ASPA) is shown as checking the VRPs only; the monitor's hourly version probe, refused with error 4, is listed among the session events as a probe and not counted as an anomaly.

### Changed
- The valleys, the coverage by address space and the comparison of the collectors read 33 collectors instead of 30: rrc13 (Moscow), rrc20 (Zurich) and rrc25 (Amsterdam, multihop) are added. A trial of the day with every RIPE RIS collector not yet read (rrc13, 18, 20, 22, 24, 25, 26) found that these three bring over 95% of the places of valley that only a new collector sees (1,034, 684 and 493 of 2,283) and 110 more feeder networks, for about 100 M more routes a day; rrc18, rrc22 and rrc26 brought none, rrc24 71.
- `/api/v1/rtr.json` has `cache_id`, `cache_name`, `caches` (every cache followed, the first included), `session.carries_aspa` and `anomalies.probes`; the top-level fields are still those of the validator of the site.


## [1.58.1] - 2026-11-09

### Fixed
- The note under the charts of the RTR section said that a count "went from 4,042 to 4,042" when it did not change.

## [1.58.0] - 2026-11-09

### Added
- **The validator as a router sees it**, a section of the statistics page: an independent RTR client ([RAVEN](https://github.com/nokia/bgp-routing-security-monitor), Nokia, BSD-3-Clause, in its `rtr monitor` mode) follows the site's Routinator over RTR version 2, which carries the ASPAs as well as the VRPs, records every sync and runs an adaptive detector on them. The section shows the session, the last sync, the last 24 hours, the VRPs and ASPAs held and changed hour by hour for 30 days (two charts, ASPAs or VRPs), the count of ASPAs over RTR next to the one of the JSON export, the anomalies and the session events. `scripts/build-rtr.mjs` sums the telemetry up every five minutes as `/api/v1/rtr.json`; `deploy/freebsd/raven_rtr` runs the monitor as a service. The idea comes from the RIPE Labs article *Your router trusts its validator. But who's watching the validator?* (Ritesh Mukherjee).
- Status: a check for the RTR session with the validator (down when the session is not up or its data expired, late when the summary or the last sync is old), on the page, in the dot of the menu and in the status history.
- Notifications: the subscribers to the status alerts are told of every anomaly that the detector finds (one message for the anomalies of a poll, `aspa.rtr` for webhooks). Tests in `scripts/test-rtr.mjs` and `scripts/test-notify.mjs`.


## [1.57.1] - 2026-11-01

### Security
- The notifier and the RIPE Atlas service listen on Unix sockets that only nginx and root can reach (a directory of the group of nginx, made by their rc scripts), instead of ports on 127.0.0.1 that every local process could reach: none of them can send a request past the limits of nginx, or choose the X-Real-IP header that the services trust for their limits. An empty `aspa_notify_socket` or `aspa_atlas_socket` in `rc.conf` keeps the ports.
- `deploy/nginx/realip.conf.example`: what to add behind a reverse proxy or a CDN, so that the limits for each address count visitors and not the addresses of the proxy.

## [1.57.0] - 2026-11-01

A security review of the whole code: the limits of the notifier and of the RIPE Atlas service, the agreement between nginx and the services on the route of a request, and the inputs of the builders.

### Security
- RIPE Atlas test: a request that is refused (a target outside the prefixes of the AS, a country without probes) no longer uses the budget of the day; 150 refused requests used to switch the test off for everybody until the next day. A separate, larger cap bounds the lookups that refused requests cause.
- RIPE Atlas test: the place among the three measurements in flight is taken before the first lookup, and given back when no measurement is created; concurrent requests could all pass the check and create more than three at once.
- RIPE Atlas test: the measurement is created only for requests of the pages of the site (Origin and `application/json` are checked, as the notifier already did), and the target is sent written the one way it was checked.
- Notifications: requests that nobody confirmed no longer count towards the 20 subscriptions of an address. Anybody could fill the 20 places of somebody else's address with requests renewed every day, and the owner's own request was then dropped without a word. A network can now ask for at most three confirmation messages to one address a day, which also keeps a mailbox from being filled with them.
- The limits for each address of the notifier and of the RIPE Atlas service count an IPv6 address by its /64, which one host usually has to itself; when the tables of the limits are full, the keys used least recently are forgotten one at a time instead of all at once.
- The notifier and the RIPE Atlas service refuse a path that the URL parser would change (`\`, `..`): nginx chose the location, and its limits, by the path as sent, while the service would have answered another route.
- nginx: `/data/validity/` refuses a prefix with `..`; `/changes.atom` has a rate limit, one cached copy, and a query string goes back to the plain address (it reached GitLab and failed); `server_tokens off` and `Strict-Transport-Security`.
- Builders: AS numbers that are not `AS` and digits are dropped before they become names of files or markup (`build-api.mjs`); the customer is escaped in the HTML of the entries of `changes.atom`; the files of the `history` branch are published only with their expected shape; the downloads of the table dumps accept only https and stop at 2 GiB; a day of `watch-invalid.mjs` keeps at most 200,000 pairs of prefix and origin, and only prefixes; `build-validators.mjs` refuses a server that ignores the byte range; `build-trends.mjs` and `build-resources.mjs` ignore dates and delegation records that are out of range.
- Notifications, webhooks: the challenge of the verification is in the `X-ASPA-Challenge` header, no longer in the body, and the address must answer `{"challenge": "…"}` with it. Repeating the challenge anywhere in the body was enough before, so a service that only echoes what it gets (somebody else's) could be subscribed by anybody. Receivers written for the old verification have to change; there were none subscribed.
- Notifications, e-mail: an address answers alike, and as fast, whether or not it is subscribed already (the limits come first and the confirmation is sent after the answer); an address whose domain has no mail server on the public Internet is refused, so that the mailer cannot be aimed at a private network; one subscription gets at most 24 messages about changes in 24 hours, then one notice (`aspa.notice` for a webhook), because anybody holding an ASPA can name any AS as a provider over and over.
- Notifications: the health answer through nginx has only what the status page reads; the queue and the counts of subscriptions and reports are given only to a request made on the host. A body far beyond its limit closes the connection. The AS112 servers are not webhook receivers.
- The short report ids made before 1.47.6 are read until 20 November 2026, when the last of them has expired, and refused from then on.
- Builders: the places of valley kept in memory by `build-leaks.mjs` are bounded; two runs of `build-api.mjs` in the same second no longer share a directory; `build-status.mjs` and `build-resources.mjs` write a temporary file of their own process.
- `pkg-audit-refresh` takes any message of `pkg audit -F` as a failure, instead of a few words: a failure it did not know marked the database as fresh.
- CI and supply chain: the packages of the accessibility test come from `scripts/a11y/package-lock.json`, with their integrity hashes (`npm ci`); `eslint` 10; a lint rule refuses attribute names that are not literals, outside the element builders, which are marked.

### Fixed
- The notifier refuses to start with an empty key for the links, which would have signed every link with nothing; a mail header can never carry a line break, whatever the configuration.
- The link of a subscription that was switched off after failed deliveries said it was active; it now says to subscribe again.
- A subscription that answers just before the deadline every time no longer holds a worker of the delivery for its whole queue: it has 30 seconds a round, and the rest waits for the next round.
- The size of the stored reports is counted once and then kept up to date, instead of read from every report at each new report and each health check.
- `incident.py`: an error halfway through a file no longer leaves what that file added in the open incidents, so the file read again the next day is not counted twice.
- A page address with a broken `%` after `#` no longer stops the page; the link of a shared result is checked again in the page before it is made.

- The bulk check reports a line longer than 4,000 characters instead of parsing it.

### Added
- `tools/data_scripts/requirements.txt` pins the Python package used on the host; `requirements-research.txt` there and `tools/replay/requirements.txt` pin those of the research tools.

## [1.56.0] - 2026-10-29

A review of all the documentation (site, guide, README, wiki and the other documents of the repository) against the code and the data, with the defects it found in the code.

### Fixed
- *ASPA % of advertised* (From allocation to ASPA) counted the ASPAs of AS numbers that are not advertised: the share now has only advertised numbers with an ASPA on top (`aspa_advertised` in `/api/v1/resources.json`), so it matches the adoption numbers; the figures per million users keep all the ASPAs.
- `seen_in_bgp` of `/api/v1/as/<n>` said `true` for ASes that were never checked: it is `null` outside the ASes of the current ASPAs, and the quick look says *not checked*. The quick look also printed `[object Object]` for the findings of an ASPA.
- The neighbourhood graph: the boxes of a row no longer overlap (they are placed by their width), the line that says some ASes are left out counts the ASes that list each other, every AS box says to a screen reader what it is (a provider, a customer, seen in the routes), and the legend covers the neighbours with weak evidence.
- Networks with an ASPA over time: the middle line of the axis was labelled with a rounded value (42.5 as 43); the top of the axis now has a whole half.
- The quality check of the provider AS numbers, and the checker of the examples page, now know the range that IANA keeps reserved, 65552 to 131071.
- *no ASPA from…*: for a route from a customer or a peer, the neighbour is no longer named, because its ASPA is not read.
- The link of a prefix in *Invalid announcements* went nowhere; the shared result of a tromboning test now runs the test again; the caption of the routes table named the upstream procedure instead of the downstream one.
- In another country, the tromboning box said that choosing the country of the target gives a reading; the reading is given only in the country where the AS is registered, and the box says so.

### Changed
- The path check calls its columns *Up-ramp check* and *Down-ramp check*, the words of the draft and of the line under the table.
- Charts: axis titles on the time charts of the statistics and incidents pages, a note on the days missing from the history (13 and 28 June 2026), the colour key of the verdict bars and the note on the prefixes shorter than /8 and /16, a table under the chart of RIS and RouteViews that anybody can open, a note that the bar of a country is full at 50%, and titles that say what is counted (customer ASes, trust anchors, weekly coverage before 16 October 2026).
- Texts of the site checked one by one: the stub tier includes the ASes not in the CAIDA data, the time of the table dumps is the time they were downloaded, the status check *Valleys of the day* (was *Route leaks*), the history check is hourly, an ASPA that disappears leaves the hops from its AS unchecked (not "its routes back to unknown"), the notification form says what the service keeps, AS0 next to other providers *contradicts itself* (it is not refused by every validator), spelling made British throughout.
- The guide: privacy summaries that name every service the page asks, the IRR rule for customers, the webhook retries (10 minutes, 30 minutes, 1 and 2 hours; the fifth failure switches any subscription off), the files under `/api/v1/archive/` and the feed, the RIPE Atlas limits, the incident detectors since 1.51, the Invalid verdict of the downstream procedure, the chip click, the table of the neighbours and its place, the AS0 quote of the draft, a table of contents with every section; *Incidents and ASPA* is a section of its own.
- The API page: the snapshot contents, the licence and the citation, the report limits, the webhook timeouts, and every file of *Everything at once*.
- README, MAINTAINING, SECURITY, CONTRIBUTING, CITATION.cff and `.zenodo.json`: the RIPE Atlas service and the shared results, the endpoints, the services and jobs on the host, the scheduled jobs, the figures of 29 October 2026, Node.js 22.13 for `node:sqlite`, the WCAG rules that the test runs, the release badge and the repository on GitHub, the version and date of the release in `CITATION.cff` (checked by `scripts/check-version.sh`); the old link block of this changelog is gone.
- The wiki on GitHub keeps the sizes of the logos and drops the GitLab table of contents; the GitHub releases are called *ASPA Explorer X.Y.Z*, as on GitLab; the GitHub accessibility test uses the same versions of Playwright and axe-core as the pipeline; the CI validates the Incidents page too.

## [1.55.0] - 2026-10-29

### Added
- Incidents: the code of each type of incident in the table (RLK, RLK-UL, PRH-AB, DEG-MA and the others) has a tooltip that says what it stands for in the taxonomy of Servillo and others (IEEE COMST 2026) and what the detectors look for. RLK-PV says that it is not a type of the taxonomy, and DEG-XS that it is one line for two types (careless and exploitative deaggregation). The codes are buttons, so the tooltip opens on hover, on keyboard focus and on a tap.
- `site/asnames.js`: an element with `data-tip` shows that text in the same box as the names of the ASes; the Incidents page loads it, so the AS numbers there get their names too.

## [1.54.1] - 2026-10-29

### Fixed
- The note under the tromboning test: the limits for the probes of RIPE Atlas are kept by this site, not by the RIPE Atlas account; RIPE Atlas, which the page reads the results from, and PeeringDB see the address of the visitor too; and the check with the anchors costs up to seven more Globalping measurements for each probe.

## [1.54.0] - 2026-10-29

### Added
- Tromboning test: the probes can also be of RIPE Atlas, besides Globalping (a menu next to the button: both, which is the default, or one of the two). The page cannot hold the key of a RIPE Atlas account, so a new service of this site (`atlas/main.mjs`, behind nginx at `/api/v1/atlas/`, with its own rc.d script `deploy/freebsd/aspa_atlas`) creates the measurements for it: it checks that the address to aim at is inside a prefix that the AS announces (RIPEstat), chooses up to eight connected public probes of the country, one for each network, and creates a one-off traceroute for each family and pings from the same probes to anchors of RIPE Atlas. It keeps a limit for each address and for each day, and three tests in flight at most. The page reads the results, which are public, from RIPE Atlas; the comparison of IPv4 and IPv6 runs the two traceroutes on the same probes, told apart by their numbers.
- The check of the place of the probes uses two new kinds of reference points besides the exchange points, with the same rule (a round trip shorter than light in fibre allows from the declared place proves that the probe is elsewhere): the anchors of RIPE Atlas (a few in the country and one near each of eleven points of the world), pinged by the probes of RIPE Atlas and, if the visitor asks for it, by those of Globalping; and, for the probes of RIPE Atlas, the instances of the DNS root servers that answer them in the built-in `hostname.bind` measurements, the method of Izhikevich and others (IMC 2026). The place of an instance is read from the code of its city or airport in the naming scheme of each operator (A, B, C, E, F, H, J, K, L and M; G, D and I are not read), and kept only when the anchors confirm it (`scripts/build-root-sites.mjs`, `site/data/root-sites.json`); its margin is 300 km instead of 100. On all the connected probes of 29 October, 1.1% of them are not where their hosts place them by this check.
- `site/traceroute.js`: `summariseAtlas`, `soiCheck`, `soiFloor`, `rootPlace`, `rootRefs`, `pickAnchors`, `anchorRefs`, with tests; `scripts/test-atlas.mjs` tests the service with RIPEstat and RIPE Atlas faked.

### Changed
- The content security policy allows `https://atlas.ripe.net` in `connect-src`. The guide explains the probes of RIPE Atlas, what this site and RIPE Atlas see, and the three kinds of reference points.

## [1.53.6] - 2026-10-28

### Fixed
- Incident detector (`tools/data_scripts/incident.py`): the start and the end of an incident now follow the time of the updates, not the order in which they are read. The updates of a file are not always in time order, and an update read late moved the end of its incident back, up to before the start (493 of the 584,868 route-leak candidates from 22 to 27 October, by up to 100 seconds), and brought its timeout closer. An incident now starts at its earliest update and ends at its latest; a late update still counts, but no longer moves the end back. Outputs written before this version may contain incidents whose end precedes their start. The window of the withdrawals of a peer keeps its latest second in the same way.

## [1.53.5] - 2026-10-28

### Changed
- The note under the tromboning test says that PeeringDB is asked once a day, and links to the paragraph of the guide that explains how the place of each probe is checked (`#probe-place`).

## [1.53.4] - 2026-10-28

### Changed
- The page of an AS links to bgpthingy (`https://bgpthingy.xindi.eu/asn/N`) instead of bgp.tools, next to RIPEstat. The guide says so.

## [1.53.3] - 2026-10-28

### Changed
- The chart of the places of valley over time starts on 1 September 2026 instead of 2 October: the days from 1 September to 16 October were rebuilt again with `build-leaks.mjs --day` of 1.53.2, that is with the ASPAs at the start of each day and the CAIDA relationships of its month, and the by-AS files of those days were replaced too. The guide says so.

## [1.53.2] - 2026-10-27

### Fixed
- A day of the past was checked with the ASPAs as they were at the end of that day: the history keeps the last state of each day (the hourly job rewrites the changes of the day), so the table dumps of 00:00 UTC rebuilt with `build-leaks.mjs --day`, and the incidents of a day in `build-incidents.mjs`, were checked with ASPAs published up to a day after them. Both now take the state at the start of the day, the last one of the day before (`replayBefore` in `site/history.js`, with a test). The days of the chart of the places of valley that were rebuilt before this version were checked the old way.
- `build-leaks.mjs --day` failed on a day whose RouteViews dump of midnight is named after the minute before: route-views.eqix wrote the one of 6 September 2026 as `rib.20260905.2359.bz2`. When the dump of 00:00 is not there, the one of 23:59 of the day before is used (`dayDumpUrls`, with tests).

### Added
- `build-leaks.mjs --day` also keeps the whole document of the day in `leaks-full/YYYYMMDD.json` next to the output, for the study of a period (the figures of each collector and the comparison of RIS and RouteViews that the by-AS file does not have).

## [1.53.1] - 2026-10-27

### Fixed
- The check of the probes asked PeeringDB for its five tables at every page load, and PeeringDB throttles an address that asks for them often (an hour of wait). The list of the exchanges, once made, is kept in the browser of the visitor for a day (about 190 kB), and when PeeringDB does not answer the result says that it limits how often an address can ask.

## [1.53.0] - 2026-10-27

### Added
- The tromboning test checks where each probe is. Globalping places a probe by the address it connects from, and a probe that is not in the country makes a trombone that is not there. A traceroute has its own reference points: a hop that answers from the LAN of an exchange point is on the other side of its switch, so the packet went at least to the nearest site of that exchange and came back. The page asks PeeringDB, from the browser and while the probes run, for the prefixes of the LANs and the coordinates of the facilities of the exchanges (the data are not copied to this site), and a probe whose round trip to such a hop is shorter than light in fibre (2/3 of c) allows from its place, with a margin of 100 km, is elsewhere: it is left out of the reading and marked in the table, with the figures under its row, over one family and in the comparison of IPv4 and IPv6. The same test as Izhikevich and others (IMC 2026) with the DNS root servers, which Globalping cannot ask which instance answers. The result says how many probes could be checked. `site/traceroute.js` (`ixpsFrom`, `ixpIndex`, `ixpOf`, `placeCheck`), with tests in `scripts/test-traceroute.mjs`; the content security policy lets the page ask `www.peeringdb.com`, and the guide says that PeeringDB sees the address of the visitor.

### Fixed
- `incident.py` counted the withdrawals, the flaps and the resets of a peer by its AS number alone, so a stream with several collectors (the Parquet files of RIS) would add up the sessions of one AS at two collectors (X-12). A peer is now a session, the collector and the peer AS: the mass withdrawals, the flaps of a session, the state of a session and the withdrawals that belong to an incident are by session, and the key of an ATR incident names the collector (`ATR_rrc00_34800`, with `collector` in its details); what counts independent views (the peers that see a prefix flap, the more specifics that two peers have, the churn seen from many peers) stays by AS. A state saved before is read as the sessions of `rrc00`. On 15 minutes of `rrc00` the incidents are the same, one for one; tests for two collectors and for the saved state.

## [1.52.3] - 2026-10-27

### Added
- The guide says where the probes of the tromboning test come from and why that matters: Globalping places a probe by the address it connects from, with five geolocation sources (ipinfo, IP2Location, MaxMind, RIPE IPmap and Fastly), and for RIPE Atlas Izhikevich and others (IMC 2026, doi:10.1145/3777912.3839804) found with the round trips to the DNS root servers that 2.4% of the probes could not be where they were said to be, about half of them more than 1,000 km away. A probe that is not in the country makes a trombone that is not there, so a long delay from one probe only is a lead to check against the others.

## [1.52.2] - 2026-10-27

### Added
- A10 of the survey replayed: on 11 February 2025 UPX Technologies (AS52863) leaked the routes of its provider EdgeUno (AS7195) through its sibling AS400282 to its US providers. The valley detector opens a candidate on AS7195–AS52863–AS400282 at 18:16:02, with the first leaked update: 10,087 prefixes, the first of all the 27,766 incidents of the window by updates, although CAIDA of the month calls the provider a peer and the sibling a provider. `rrc00` saw 10,090 of the 21,119 leaked routes that Kentik reports, from 46 peers, most of them gone by 18:31; the volume is above that of the half hour before in one minute only. The Incidents page (*Checked against five known incidents*), the README and `docs/validation-known-incidents.md` say it; `tools/replay/events.json` has the event and `analyse.py` the time profile of the routes through the leak.

## [1.52.1] - 2026-10-27

### Fixed
- The name of an AS came late: it was the title of the element, and the browser shows a title only after a second or more, and not at all when it is set while the pointer is already resting (the name arrives from RIPEstat after the pointer stops). It is now a small box of the page under the AS number, shown after a tenth of a second (at once for a name already asked), with the number while the name is on its way, also inside the summary of an AS and on the keyboard; Escape, a scroll or leaving the element close it. On the bars of the charts of the statistics, which have a tooltip of their own, the name is a third line of it instead of a second box. A title or an SVG title that a page sets itself is kept, and nothing is shown on touch screens. The place of the box, under the element or over it and inside the window, and the name without the number are tested in `scripts/test-asnames.mjs`.

## [1.52.0] - 2026-10-27

### Added
- The name of an AS as a tooltip: when the pointer rests on an AS number (a chip, a link in a table or a path, a node of the graph, a bar of a chart) or the keyboard reaches it, the name that the registry of its RIR gives shows as its tooltip, for instance *AS41327: FIBERTELECOM-AS Fiber Telecom S.p.A.* The name is the `holder` of RIPEstat's as-overview, asked only for the ASes looked at (after a quarter of a second, so that moving the pointer across a table asks for nothing) and kept for the visit; the guide says that this sends the AS number to RIPEstat. A title that a page sets itself is kept. On the pages with AS numbers: home, statistics, examples, shared results, guide and API. `site/asnames.js`, with tests in `scripts/test-asnames.mjs`. Suggested by Leo Vegoda of PeeringDB: thank you.

## [1.51.5] - 2026-10-27

### Fixed
- `incident.py` stopped on a session reset: on 25 October at 12:34 UTC one peer of `rrc00` withdrew about 98,000 prefixes in two seconds, and the withdrawals of a peer in the last 10 s (the ATR count) were a list rebuilt at every withdrawal, so the cost grew with the square of the burst. The daily job of 26 October ran for more than a day without getting past it, and the next one did not start. The withdrawals are now counted by second, with the same count as the list also when the timestamps of a peer come out of order (a state saved with lists is converted): on those 150,000 updates the run takes 26 s instead of 328 s, with the same incidents and the same state.
- The saved state is no longer deep-copied when it is loaded (it doubled the memory and took more than a minute), and the deaggregation check keeps the covering prefixes of each prefix instead of computing them with `ipaddress` at every announcement (44% of the time of a run). On 1.5 million updates of the same day, with the state of the host: 149 s instead of 344 s, with the same 774 incidents.
- The more specifics that wait for their aggregate (`pending_specifics`, for DEG-MA) are kept for a day instead of 30: after three days of data they were 5.7 million entries, and with 30 days the state would not fit in the memory of the host. A more specific is compared with an aggregate that arrives up to a day later.
- The cron line of `run-incidents.sh` opens the log inside `lockf`: a run that found the lock taken emptied the log of the run that held it.
- Two tests of `tools/data_scripts` still expected one flapping incident for each peer, as before X-9; new tests for the count of the withdrawals, a reset of 100,000 prefixes and the day of the more specifics.

## [1.51.4] - 2026-10-23

### Fixed
- Documentation brought in step after a review of all of it: the route-server example named the wrong receiver of the path through a second exchange; the Incidents page did not name the line DEG-XS that DEG-CA and DEG-EX share, and said DEG-MA shared it too; the guide's list of the status checks lacked the comparison of the validators; the contents of the API page lacked *Shared results* and *Dated snapshots*; the README's repository layout lacked `tools/data_scripts`, `tools/replay`, `docs/` and the Incidents page; MAINTAINING and the copy of the scripts' README said that every threshold was in `extra_detectors.py` (the flapping ones are in `incident.py`, the propagation ones in `build-incidents.mjs`); that README also kept the project's rules for VOL, DEG and ASM instead of the copy's, did not list the delegation and link files among the inputs, linked a `CROSS-CHECK.md` that is not in the copy, and listed a "jump" beside excessive and flood (it counts as DEG-XS). The wiki (user guide, deployment, home) was the furthest behind: five cases instead of six, the detectors of 1.47, the history read from GitLab instead of `/api/v1/archive/`, no mention of the GitHub mirror, links to the Department's GitLab, which is not reachable from outside.

## [1.51.3] - 2026-10-23

### Removed
- The tile *Invalid, complete ASPAs* of the Incidents page: with the persistent valleys in the count it read 75%, a number that says what CAIDA says, not what the ASPAs would. The column *complete ASPAs* stays in the table by type, where each line can be read for what it is.

## [1.51.2] - 2026-10-23

### Changed
- A9 and A12 were replayed with the thresholds of 1.51.0 and the links of the table of the collector before each event: A9 goes from 128,290 incidents to 65,157 and A12 from 110,351 to 18,508, the real case of A9 is still the first of its type by updates (and opens a minute earlier), and A12 shows the same five mass withdrawals. The section *Checked against four known incidents* and `docs/validation-known-incidents.md` say it, with the numbers side by side; `tools/replay/run_event.sh` takes the links file and the `PYTHON` interpreter, and `events.json` names the `bview` of each event.

## [1.51.1] - 2026-10-23

### Changed
- The chart *If more networks published an ASPA* leaves out the persistent valleys (RLK-PV): with the first full day rebuilt, 51,753 of the 60,345 leak incidents were persistent (69 ASes in the valley all day, one of them 40,598 times), and the line *the biggest networks publish first* jumped to 58% at 10% only because complete ASPAs built from CAIDA prove a CAIDA error Invalid by construction. `incidents.json` has `adoption.base`, the incidents with a path that each curve is a share of; the table still counts the persistent valleys, under RLK.

## [1.51.0] - 2026-10-23

### Changed
- The thresholds of the incident detectors, after the first full day of data (534,660 incidents in twelve hours, most of them noise):
  - **flapping (VOL-FO)**: one incident for the prefix instead of one for each peer that sees it, ten flaps in five minutes instead of five, and three peers or more flapping it in the same window (a prefix that flaps for one peer alone is that peer's session). It was 379,000 incidents from 48 peers.
  - **full propagation (RLK-FP)**: ten different neighbours within one hour instead of three in the whole period, and a new line **RLK-PV, persistent valley**, for an AS whose leaks begin in twelve different hours or more of the period: a relationship that CAIDA gets wrong, not a leak, kept out of UL, LL and FP. One such AS was 40,598 of the 60,345 leaks.
  - **forged links (ASM-FI, ASM-PS)**: a link that was in the routing table of the collector at the start of the day is not a candidate, whether CAIDA knows it or not. `scripts/rib-links.mjs` writes the links of the table dump that the valley job keeps, `run-incidents.sh` runs it, `extra_detectors.load_links` reads them (`INCIDENTS_LINKS`, default `links/*.txt`). 89% of the FI candidates and 48% of the PS candidates of the first day were such links.
  - **deaggregation with another origin (DEG-MA)**: not a candidate when a ROA authorises the origin of the more specific, or when CAIDA knows a link between the two origins (a customer announcing its part of the provider's block). Three quarters of the first day.
  The coverage table and the lines of the table by type say the new rules. Every threshold is still a constant at the top of `incident.py` (`VOL_FO_*`), `extra_detectors.py` and `build-incidents.mjs` (`FP_*`, `PERSISTENT_MIN_HOURS`).

## [1.50.7] - 2026-10-23

### Fixed
- In the table of the Incidents page a number could break in two lines in a narrow column (27,157 came out as 27,15 and 7): the numbers never wrap now, only the percentage under them is a line of its own.

### Changed
- The README and the wiki have two screenshots of the Incidents page, with the first full day of data: the tiles and the table by type, and the chart of adoption.

## [1.50.6] - 2026-10-23

### Fixed
- The daily job of the Incidents page stopped at its last step on the first full day of data: `build-incidents.mjs` spread the incidents of a file into one call (`push(...)`), which overflows the call stack above a hundred thousand or so, and a day has half a million of them (the files are a quarter of a gigabyte each). The builder now reads the files line by line, plain or gzipped, and keeps of each incident only what the analysis reads (type, actor, times, details, the paths): a day of incidents takes 11 seconds and 1.1 GB of memory. The page of 23 October 2026 was rebuilt by hand.

## [1.50.5] - 2026-10-23

### Changed
- The Examples page explains the **route server of an exchange point**: what it does, and that what counts for ASPA is whether it puts its own AS number in the paths. A transparent one (RFC 7947, what most exchanges do) is not in the question and is never listed; a non-transparent one stands above its clients in the paths, and the verification draft (section 4) asks every client to list it together with its providers, or the routes sent through it come out Invalid with no leak anywhere; a client of a non-transparent route server cannot publish AS0; a bilateral peer at the exchange is never listed; the route server itself publishes AS0. The rules, the AS0 case and the mistake *Forgetting a provider* say it in one line each, and the note of the path check for an exchange-point AS in an Invalid path says the same instead of calling it a hop that nobody declared.

## [1.50.4] - 2026-10-22

### Added
- The detectors were run over the updates of `rrc00` during four known incidents of the survey (A9 Safe Host, A2 Rostelecom, A1 Twitter, A12 Prefix-SID), with the CAIDA relationships of the time. The Incidents page has a section *Checked against four known incidents* with what they saw (for A9, a path-shortening candidate on a link that CAIDA does not know, one minute after the start, the first of 15,802 by updates; the valley detector sees nothing), and `docs/validation-known-incidents.md` the method, the numbers, the limits and how to repeat it, with the tools in `tools/replay/` (`fetch.py`, `mrt2records.py`, `run_event.sh`, `analyse.py`, `events.json`).

## [1.50.3] - 2026-10-22

### Added
- The Examples page has the case of a **DDoS scrubbing center**: when it announces your routes with your AS number behind its own, it stands above you in the paths and belongs in the ASPA with the other providers (also when it is used only on demand, and before the first diversion); when it announces your prefixes with its own AS number as the origin (you authorise it in a ROA), it is the origin and not a provider. The first rule of the page and the mistake *Forgetting a provider* mention it.

## [1.50.2] - 2026-10-22

### Changed
- The routing registry (IRR) reading no longer needs a remark to see a provider. A neighbour that the object accepts ANY from and announces only a set of prefixes to (not ANY) is now shown as a **probable transit provider**, even with no part called transit, upstream or provider: that is how the policy of an upstream looks. An exchange-point route server looks the same, so the exchange-point ASes of CAIDA are left out (and are shown as intermediaries); without that list the neighbour stays a candidate as before. The probable providers take part in the comparison with the ASPA and in the three sources side by side (named as probable, and a declared one stays stronger), and the page says why. An object with a section called transit, upstream or provider is read as before.

## [1.50.1] - 2026-10-22

### Changed
- The chart *If more networks published an ASPA* is easier to read: both axes have a title (across, the networks that publish an ASPA; up, the incidents that are Invalid), the computed points are drawn as dots (the lines only join them), the lines say who publishes first (*the biggest networks*, *networks in random order*), and the text under the chart reads two points of it in words (10% and half of the networks) and, for a valley, says that the right end is always 100% because the detector and the ASPAs use the same CAIDA relationships. The text above it says in two lines what each axis is.

## [1.50.0] - 2026-10-22

### Added
- More kinds of incident in the copy of the scripts that runs here (`tools/data_scripts/extra_detectors.py`; items X-4 to X-7 of the `CROSS-CHECK.md` of the project `data_scripts`, which is not changed):
  - **PRH-AB**: a prefix that is not for the public Internet, or that the RIRs list as available or reserved (the delegation files of the adoption job; no ROA needed).
  - **ASM-PE and ASM-EX**: an AS that comes back in the path after another one, or an AS number that no registry has allocated (poisoning); a private AS number (extension).
  - **DEG-XS and DEG-FF**: the more specifics of one origin under a /16 (IPv4) or a /32 (IPv6), counted for a UTC day from two peers or more: 32 or more is an excessive deaggregation, 1,024 or more under a /32 (or 1,000 IPv4 of one origin) a flood; and a jump of an origin against the median of its last days. The thresholds are constants at the top of the module.
  - **VOL-DC and VOL-AC**: a prefix that keeps receiving updates for ten minutes without a pause of a minute (delayed convergence), and one origin with 3,000 updates in five minutes for 300 prefixes seen from 8 peers (amplified churn). The flapping of one prefix at one peer has its type, VOL-FO.
  - **ATR-EH and ATR-MA**: `stream.py` also records the NOTIFICATION messages and the changes of state of the sessions of the peers (records `N` and `S`, a few an hour); a session that ends with an UPDATE message error is an ATR incident, of the malformed-attribute type when the error is in an attribute. A mass withdrawal that follows a change of state of the session is marked.
- The table of the Incidents page shows these types under their class, and the table of coverage has 5 types detected, 15 partly (as candidates, or by a symptom) and 7 that cannot be observed. In a first sample of 23 minutes of `rrc00` (1.5 million updates) there were 2,136 candidates of forged origin and 469 of path shortening, many more than real attacks: most are links that CAIDA does not know, and the page says so.

### Changed
- `incident.py` is faster, three times on 1.5 million updates of `rrc00` (577 s before, 252 s after, on this host): the ROA check is remembered for each prefix and origin (the same announcement comes from many peers), a withdrawal finds the incidents of its prefix through an index instead of looking at every open one, and the events of a flapping prefix are kept in a queue instead of a list that was rebuilt for every update. The output is the same (12,297 incidents on the same updates before and after). A day of data is about 95 million updates, so a run should take about four and a half hours instead of twelve or more.
- `run-incidents.sh` links the delegation files of the adoption job into the working directory.

## [1.49.2] - 2026-10-22

### Changed
- The guide, read again. *Incidents and ASPA* says what the detectors look for now (the leak types, the candidates of forged origin and path shortening) without repeating the page, and points to the table of coverage. *Where the data comes from* names the source of the Incidents page and has its list punctuated. *Adoption* has back the paragraph on its numbers, which had ended up under *Validators compared*, and the definition of a feeder is given once. *About this page* says that the footer links to GitHub (it said GitLab since 1.48.2). The README has the new types in its feature list.

## [1.49.1] - 2026-10-22

### Changed
- The text of the Incidents page, without repetitions. The two tables of the detectors are one: in the table of coverage each class says what an ASPA can say about it (the table by class is gone). *How to read this* comes before the taxonomy, and says each thing once: what an incident is and what the counts are, the verdicts (and that an ASPA judges the path), the complete ASPAs, the time frame; what the chart does is in the text above it. The note under the table, the introduction of the taxonomy and the line of the sources are shorter, and the DOI of the survey is in its reference.

## [1.49.0] - 2026-10-22

### Added
- Three kinds of incident that the detectors did not tell apart, in the copy of the scripts that runs here (`tools/data_scripts/`, new module `extra_detectors.py`; the project `data_scripts` is not changed, the extensions are documented in its `CROSS-CHECK.md`, items X-1 to X-3):
  - **RLK-UL and RLK-LL**: the valley detector records the type of the leak (`rlk_type`, `learned_from`): a route sent to a provider is an upward leak, one sent to a peer a lateral one.
  - **RLK-FP**: when the page is built, a leaking AS that sent leaks to three or more different neighbours counts as a full propagation (a proxy of the definition of the survey, which needs the policy of that AS).
  - **ASM-FI and ASM-PS**: a link of the path that the CAIDA relationships do not know is a candidate of forged origin injection (the link to the origin) or path shortening (any other). They are candidates: CAIDA lacks real links too.
- `/api/v1/incidents.json` has `subtypes` (the same counts and verdicts as `by_type`), and the table of the Incidents page shows them under their class.

### Changed
- The table of coverage of the Incidents page: 5 types detected, 8 partly (the three above, PRH-AB, DEG-MA and the three ATR), 8 observable but not implemented, 6 not observable.

## [1.48.3] - 2026-10-22

### Added
- The Incidents page has a table of coverage that goes through the 27 types of the taxonomy of the survey and says, for each, whether the detectors of the project observe it: 5 are detected (PRH-CH, PRH-IH, VOL-FO, RLK-UL, RLK-LL), 5 only partly (PRH-AB, DEG-MA, ATR-EH, ATR-MA, ATR-VE), 11 are observable but not implemented (the four ASM types, VOL-AC, VOL-DC, DEG-CA, DEG-EX, DEG-FF, RLK-DL, RLK-FP) and 6 cannot be observed from the updates of a collector (PRH-MIT, VOL-DF and the four POL types). Under the table, the limits of one window on the Internet (a single collector, updates only, prefixes with ROAs only) and what the counts of the page do and do not measure.

## [1.48.2] - 2026-10-22

### Changed
- No page asks GitLab any more. The footer (shared by all the pages, the status page included) used to read the latest tag and the last commit from the GitLab API on every load, which from the Internet hangs until it fails, and its links *Release* and *Source* went to GitLab, which visitors outside the University cannot open. It now reads `/version.json` and `/build.json` only, and the links go to the public copy on GitHub (`/releases/tag/vX.Y.Z` and `/commit/<sha>`). The Content-Security-Policy no longer lists the GitLab of the Department in `connect-src`. The link to `CITATION.cff` in the API page goes to GitHub, and the guide and the API page name `/api/v1/archive/` as the place of the history files.

## [1.48.1] - 2026-10-22

### Added
- The Incidents page explains the whole taxonomy of routing incidents of our survey of Internet routing security (Servillo et al., *IEEE Communications Surveys & Tutorials*, vol. 28, 2026, Sec. III): the four macro-categories (route manipulation, routing consistency, policy violation, session-based), their micro-categories and types with the acronyms of the survey (PRH, ASM, VOL, DEG, RLK, POL, ATR), the documented incidents it cites, and a table of what each detector of the project sees and what an ASPA can say about it.

### Changed
- The Incidents page says the time frame exactly: the updates of the collector from one date and time to another (UTC), with its length (`period` of `/api/v1/incidents.json` has the time of the day), and that the page covers the last 30 days at most (`run-incidents.sh` drops the older incident files).
- The types in the table of the Incidents page have the names of the survey (*Routing leak*, *Prefix hijack*, *Prefix deaggregation*, *State volatility*, *Attribute-based session reset*), with how the detector sees them in brackets.

## [1.48.0] - 2026-10-22

### Added
- **Incidents**, a new page in the menu (`/incidents.html`): what the ASPAs say about the routing incidents that the detectors of the research project find in the updates of a RIPE RIS collector (`data_scripts`, `incident.py`). For each incident the AS paths it kept are checked with the downstream procedure with the ASPAs of the day it began (replayed from the history of changes), with complete ASPAs (the providers that CAIDA infers) and with a part of the networks publishing, from none to all, at random or the largest first. A table by type of incident and a chart; aggregates only, no AS number.
- `scripts/build-incidents.mjs` builds `/api/v1/incidents.json` from the incident files (`incidents_*.jsonl[.gz]`) and, with `--detail`, a file with the verdict of each incident that is not published; `scripts/test-incidents.mjs` tests it.
- `tools/data_scripts/`: the scripts of the research project (`record.py`, `stream.py`, `incident.py`) with the corrections of the cross-check of 2026-10-22 and their tests. On the host, the service `aspa_stream` (`deploy/freebsd/aspa_stream`) collects the updates of RIPE RIS Live and `scripts/run-incidents.sh` runs `incident.py` and the builder once a day.

## [1.47.12] - 2026-10-22

### Fixed
- The history of the ASPAs (the chart *ASPAs over time*, the recent changes, the quality checks, and the status page) was read from the GitLab of the Department in the browser of the visitor, and that GitLab is not reachable from the Internet: for visitors outside the University the chart and the changes came out empty and the status page said that *Daily history and changes* and *BGP visibility* were Down. The host now copies the three files (`history.json`, `events.json`, `visibility.json`) every ten minutes (`scripts/fetch-archive.mjs`) and serves them as `/api/v1/archive/<name>.json`; the pages read them from there. The builders, which run on the host, still read GitLab.

## [1.47.11] - 2026-10-22

### Changed
- The words "route leak" are not the label of what the statistics page counts any more. The section is *Valleys today* (and *Valleys seen now* in the lookup), without the parenthesis; the table that said *Possible route leaks* is *Valleys through a peer or a customer*, and its tile, the chart and the comparison say *Via peer or customer*. The hint says what a valley can be: a route passed on when it should not have been, or an ASPA or a relationship that is missing; the operators are the ones who know.
- The text under *Valleys seen now* does not point at the ASes in the valley any more: it says that a valley can be a leak, a forged path or, more often, a gap in the ASPAs, and asks to read the neighbours first.
- The e-mail of the notifier has the subject *New place of valley that involves ASx* (it was *Route leak or valley that involves ASx*), and the confirmation and the form do not say "possible route leak". The name of the check on the status page and the identifiers of the API (`leak`, `/api/v1/leaks.json`) are unchanged.

## [1.47.10] - 2026-10-22

### Fixed
- The summary line that `scripts/watch-invalid.mjs` writes at the end of a run is cleaned of line breaks too, like the message of a failed collection: code scanning followed the same flow to it.

## [1.47.9] - 2026-10-22

### Fixed
- The same line of `scripts/watch-invalid.mjs` is still reported by code scanning after 1.47.8, which cleaned only the error text: the whole message of a failed collection is now cleaned of line breaks before it is written.

## [1.47.8] - 2026-10-22

### Fixed
- `scripts/watch-invalid.mjs` wrote the error text of the RIS Live stream to the log as it came: a line break in it could have forged a line of the log (code scanning, `js/log-injection`). Line breaks are removed.

## [1.47.7] - 2026-10-22

### Fixed
- The home page stayed half faded (opacity 0.5 on the whole page) until the slow requests behind the overview (the BGP snapshot, the registry data) had finished, and went back to normal only after a query. The page is now dimmed only while the ASPA data itself is loading.

## [1.47.6] - 2026-10-21

### Fixed
- A shared report that had expired (30 days) was still served until the hourly clean-up deleted it, and for as long as the clean-up failed. `getReport()` and the page `/r/<id>` now answer 404 after the expiry; the clean-up only frees the room.
- The CI pipeline of GitLab checked fewer files than `make check`: `site/bulk.js`, `irr.js`, `valley.js`, `recent.js`, `peek.js`, `share.js`, `report.js` and several tests were not in its lists. The Makefile and the pipeline now call the same two scripts (`scripts/check-js.sh`, `scripts/run-tests.sh`) which take the files by pattern, and the security lint takes `site/*.js`; a new file is covered without anybody adding it to a list.
- The confirmation e-mail waited up to 60 seconds for `sendmail` while nginx gives up on a subscription after 20: the mailer now has 15 seconds.

### Changed
- The identifiers of the shared reports have 128 bits (32 characters) instead of 48. The ones made before are read until they expire. The nginx rule and `site/report.js` accept both.
- A report is not cached any more (`Cache-Control: no-store`, page and JSON): its address is its only key, and it has to disappear when it expires.
- An address can make at most 100 reports a day, besides the 20 an hour: the hourly limit alone let one address take the room over a few hours.
- `/api/v1/subscriptions/health` gives the number and the bytes of the shared reports (`reports`, `report_bytes`), to see the room fill before it is full.

## [1.47.5] - 2026-10-20

### Fixed
- A subscription with a long queue took the whole round of 2,000 messages and the others waited: the round now takes at most ten messages for each subscription (in order, with the retries as before), and a drain goes on in rounds until nothing is due.
- A run of `watch-invalid` that crossed midnight UTC put the announcements of the first minutes of the new day in the document of the day before. Each announcement now goes to the document of the day it arrived.
- `invalid-last.json` kept only the 300 busiest origins, so that an AS with exactly the threshold chosen by a subscriber was left out in a large incident, and nobody was told. The file now holds every origin that reached the minimum (up to 5,000; `omitted` says how many were cut, if any); only the busiest 300 carry their prefixes.
- The subscriptions to RIS Live are asked to be confirmed. The run is called partial (`collected.ok` false) when RIS Live answers `ris_error`, when a subscription is not confirmed, or when a collector that was asked for (`WATCH_HOSTS`) never spoke; the file says how many subscriptions were confirmed and how many collectors were heard. A socket that is silent for 30 seconds is closed and opened again.
- The health called a source `ok` when it was read well, although its data was days old (the web server keeps answering with the last file when the job that makes it stops). The notifier now looks at the date of the data of each source: ASPAs and state of the service one hour, invalid announcements 30 minutes, places of valley 36 hours; the health shows `data_generated` and `data_age_seconds`.
- An error of the database after a delivery that had gone (the answer of the webhook was fine, the write of the result failed) was counted as a failure of the recipient: five of them could switch off a subscription that works. The delivery of the network and the writes are now apart: only the first counts against the recipient, and the result of a delivery (`last_sent` and the removal from the queue) is written in one transaction. An error of the database reaches the caller and the health.
- A `drain()` that came while another one was running returned at once, and the health took it for a success. The second call now waits for the first and has its outcome.
- `scripts/pkg-audit.sh` took a failure of `pkg audit`, or of `pkg upgrade -n`, for "vulnerabilities without a fix" and ended with the status of a warning. A failure of pkg is now status 5, which fails the job.

## [1.47.4] - 2026-10-20

### Fixed
- A run of `watch-invalid` that could not listen to RIPE RIS Live wrote `invalid-last.json` like a quiet one: new time, no origin. The file now says how the run went (`collected`: connections, seconds listened, messages, announcements, error), and the seconds of the hours of `invalid.json` are only those in which the socket was open. The notifier does not take a file with `collected.ok` false, nor one that is more than an hour old: the source `invalid` of the health goes down after three such reads, and nobody is told that "nothing is invalid" when nothing could be seen.
- An error on the pipe to `sendmail` (`EPIPE`, when the mailer ends before it has read the message) was not handled and ended the whole notifier. It now fails that delivery only, once, together with the time limit and the exit of the process.
- The health said the delivery was fine when the queue itself failed (the database cannot be written): the errors of the pool were logged and not given back. `drain()` now fails when a subscription could not be processed; the failure of a recipient is still a normal retry.
- `scripts/mirror-wiki.sh` ended with the status of `sed`, so that a `git push` that failed still printed *published* and left the job green. The status of git is kept, the output is filtered afterwards, and the token is still hidden.

## [1.47.3] - 2026-10-20

### Fixed
- A webhook that had been switched off and was subscribed again kept its old choices: the answer said that the places of valley and the alert on invalid announcements were on, and the record had them off. The record goes back to *pending* first, as the e-mail ones do, and then takes what was asked.
- A message and the state that says "this was seen" were written one after the other: a crash between them queued the same event again, with another `event_id`. The two are now written in one transaction (ASPA changes, places of valley, state of the service, invalid announcements).
- A webhook answering a few bytes at a time was never cut: `timeout` of Node.js is for a silent socket, and the exchange could last for as long as the peer wanted while the other deliveries (and the next poll) waited. The whole exchange, from the name to the end of the answer, now has a limit of 15 seconds, and the socket is closed.
- `sendmail` had no limit of time either: a mailer that hangs is killed after a minute and the delivery is tried again later.
- A failure of the queue was cleared by the next successful read of the ASPAs, so that `failures_in_a_row` stayed at 1 and the health stayed `ok`. The delivery is now a source of its own in `sources` (`delivery`), and counts its failures by itself.
- The subscriptions that were switched off were deleted thirty days after their last message or confirmation, so that one confirmed long before was deleted the day it was switched off. The day is now kept (`disabled_at`); the ones that are off at the update count from that day.
- The AS path checker accepted AS0 (`0`, `AS0`, or inside a path) and answered *Valid*. AS0 cannot be in an AS_PATH (RFC 7607): the path is refused.

## [1.47.2] - 2026-10-20

### Fixed
- Two requests together to subscribe the same webhook to the same AS could work on one record: the second changed the secret and, when its check failed, deleted the record that the first had just activated, so that the first one was told *active* and had nothing. Only one check of an address and AS runs at a time; the other is answered with 409.
- The subscriptions that were switched off counted for the limit of 20 for an address (and were never deleted): an address that had lost 20 of them could not follow a new AS, and was answered *pending* without a mail. They no longer count, and are deleted after thirty days.
- The Atom feed of the changes said every day was updated at 06:30 UTC, even when the hourly run added changes to that day, so that a reader that goes by *id* and *updated* did not see them. An entry now takes the time of the run when its content changes and keeps its time when it does not (`scripts/feed.mjs`, with tests).
- `/api/v1/subscriptions/health` was `ok` when only the ASPAs were read: the places of valley, the state of the service and the invalid announcements could be unreadable for days. Each source now has its own last success and failures in a row (`sources`), and the answer is not `ok` if one of them has failed three times.

### Changed
- The queue is read with an index and with a limit (2,000 messages in a round), and a subscription is grouped in linear time: the query that picks the subscriptions whose oldest message is due grew with the square of their number.
- `scripts/mirror-wiki.sh` gives the tokens to git in its environment and no longer in the address and the arguments, which every user of the host can read with `ps`.
- `scripts/run-a11y.sh` installs exact versions of Playwright and axe-core, and without running their install scripts.

## [1.47.1] - 2026-10-20

### Fixed
- A new message of a subscription could go out before an older one that was waiting to be tried again. The queue now takes a subscription only when its oldest message is due, and sends its messages in order.
- The limit of subscriptions of an AS is checked again when a subscription starts to work (the confirmation of an address, the end of the check of a webhook), not only when it is asked for, so that many requests made together cannot go over it.
- The files of the notifier that already existed (the database and its journal) get permission 0600 at each start, not only the new ones.

### Added
- Every webhook delivery has an `event_id` (`aspa-<number>`) that is the same in all the attempts of a message, to drop the second copy after a crash. The API page says it, and corrects the line that said deliveries were not retried.
- `/api/v1/subscriptions/health` also says how many messages wait (`outbox_pending`), how old the oldest is (`oldest_pending_seconds`) and how many subscriptions were switched off (`disabled_subscriptions`); it is not `ok` when a message has waited more than twelve hours, which is more than all its retries take. No address is shown.

## [1.47.0] - 2026-10-20

### Changed
- Notifications are kept until they have gone. An event is written to a queue in the database, one row for each subscription that must hear about it, **before** the state that says it was seen is saved; a row is deleted only when the message has been delivered. A webhook that is down, a restart or a crash delays a notification and no longer loses it (it can come twice after a crash between the delivery and the delete). A failed message is tried again after 10 minutes, then 30 minutes, 1, 2 and 4 hours; the messages of one subscription go out in order and one at a time, the subscriptions eight at a time; after five failures in a row the subscription is switched off and its queue emptied; a message older than two days is dropped. The queue is read again at every start and every minute. It lives in `notifier/outbox.mjs` and the `outbox` table, with tests for the order, the retries, the five failures and the old messages.

### Fixed
- A subscription by e-mail that had been switched off was asked again, answered *active* after the confirmation, and stayed switched off, so that its owner believed to receive alerts that never came. Asking again now makes it pending, and the confirmation makes it active.
- The limit of 500 subscriptions of an AS counted the requests that nobody had confirmed, so that a few hundred of them could fill it. It counts the working subscriptions; the unconfirmed ones have their own limits (100 for each AS, 5,000 in all).
- Two deliveries to the same subscription could run at the same time, so that five quick failures disabled a subscription whose next message had gone. They are now one after the other.

### Security
- `3ffe::/16` (the old 6bone block) is refused as a webhook address.
- The notifier creates its files (the database, its journal, the keys) readable by its own user only, whatever the directory allows (`umask 077`).

## [1.46.4] - 2026-10-20

### Security
- The check that a webhook name resolves to public addresses only compares the 128 bits of an IPv6 address, not its text. The same network written another way (`2001:0000::1`, `2001:00::1`) used to pass as public, and the documentation block `3fff::/20` and the SRv6 block `5f00::/16` were missing. The special-purpose space of `2001::/23` is refused as a whole. The tests try the same networks in all their written forms.
- The sample nginx configuration logs the subscription endpoints without the query string, because the links to confirm and to unsubscribe carry a token in it.

### Changed
- Notifications are delivered eight at a time instead of one after the other (changes of ASPAs, places of valley, invalid announcements), so that a few webhooks that answer slowly do not hold up the others.

## [1.46.3] - 2026-10-20

### Security
- The quota of the reports counts bytes: SQLite's `LENGTH()` of a text counts characters, so reports full of emoji weighed a quarter of what they take. The size of the report that arrives is added before it is kept.
- The preview of a link to a report (title and description of the page, `og:` tags) says *Unverified report* as well, because it shows what a visitor wrote.
- The sample nginx configuration verifies the certificate of GitLab when it fetches the Atom feed of the changes (`proxy_ssl_verify on`, as the proxy to Routinator already did).

## [1.46.2] - 2026-10-20

### Security
- Shared reports say what they are: the page now reads *Shared by a visitor ... this site has not checked that the content is true*, and the note below it says that anybody can create a report. The old note claimed that the site had computed everything in it, which the service cannot guarantee.
- The reports kept are limited by the bytes stored (512 MiB) and not only by their number, and the global rate of new reports is 300 an hour instead of 600.
- The clean-up of expired reports and unconfirmed requests runs on its own, every hour, and no longer waits for the ASPA data to be read: if the upstream fails for days, the old ones still go.
- The Content-Security-Policy has an explicit `object-src 'none'`, and `/data/validity/` (which asks Routinator) has a rate limit per address in the sample nginx configuration (300 a minute, burst 100).

## [1.46.1] - 2026-10-20

### Changed
- User guide: the *Links and keyboard use* section describes the back-to-the-top button.

## [1.46.0] - 2026-10-20

### Added
- Every page but the embeddable chart: a round button, bottom right, that goes back to the top of a long page. It appears after the reader has scrolled down a screen, has a name for screen readers (*Back to the top of the page*), is 44 px wide, clear of the safe areas of phones, hidden when printing, scrolls without animation for people who ask for less motion, and moves the focus to the top so that the next Tab reaches the skip link. It lives in `footer.js`, which every page already loads; the accessibility test scrolls the guide, checks that the button appears, that axe finds nothing with it shown, and that it takes the reader to the top.

## [1.45.1] - 2026-10-20

### Changed
- Statistics page and guide: the section *Route leaks today* is now *Valleys today (possible route leaks)*, as the table of the routes check was renamed in 1.43.12: a valley is a candidate, which a leak makes but an ASPA that misses a provider makes too, and the title should not accuse. The text of the section already said so. README likewise.

## [1.45.0] - 2026-10-20

### Changed
- Routes seen in BGP, *Neighbours of the origin in these routes*: a button reads the IRR object of the origin and CAIDA (one request) and rewrites the Evidence column for every neighbour: *confirmed* (listed in the ASPA and said to be a provider by the registry, CAIDA or the routes), *only the ASPA* (listed, and nobody else says it), *probably missing* (not listed, and the IRR object declares it as transit, or three sources agree), *maybe missing* (one source says it), *not a provider?* (not listed, and the object describes it as a peer, a customer or an exchange point). The sources and the objections are written under the label, and a sentence says which providers the ASPA seems to miss. Before the button the column shows what the routes alone say, as before. The *Invalid* column is gone: those routes are the places of valley above, with their *why?*. `neighbourReading` in `site/valley.js`, with tests.

## [1.44.0] - 2026-10-20

### Added
- Routes seen in BGP: each place of valley has a *why?* button. It reads, for the hops that the ASPAs refuse, the IRR objects of the two ASes (the RIPE database and its mirrors), CAIDA and the paths that RIPEstat sees before the customer of the hop, and says what they make of it: *probably a gap in an ASPA* (the IRR object of the customer declares the provider as transit, or the provider's object calls the customer its own, with CAIDA or RIPEstat agreeing), *possibly* (some evidence, with the objection said), *an exchange-point AS in the valley*, *nothing read here explains it* (not an accusation: it can still be an ASPA that misses an undeclared provider, a leak or a forged path), or *not enough data*. It tries the ASPA of the customer with the provider added and tells whether the path would stop being a valley, names who to ask, says when the valley sits next to the AS that reports the path to the collector (which only listens), and lists every hop with what the ASPAs, the IRR objects and CAIDA say. It is a reading with its evidence, not a verdict. `site/valley.js` (pure, tested in `scripts/test-valley.mjs` with the valleys of AS41327 of 2026-10-20: Connesi and Zayo, RASCOM and Rostelecom, FNXTEC and Hurricane Electric, NetIX, Hopus), and a page of the accessibility test with a valley in its routes.

## [1.43.12] - 2026-10-20

### Changed
- Routes seen in BGP: the table of the valleys is now titled *Valleys seen now (possible route leaks)*, it was *Route leaks (valleys) seen now*. A valley is a place where the ASPAs cannot explain the path, which a leak produces but an ASPA that misses a real provider produces too (the first valleys of AS41327 on 2026-10-20 all went away when the neighbours published a complete ASPA), so the title should not accuse. The guide uses the same name.

## [1.43.11] - 2026-10-19

### Added
- Routes seen in BGP: when *Compare with the looking glass* finds routes of the snapshot that the looking glass no longer holds, it says so in plain words ("1 route of the snapshot is gone from the looking glass: 0.0.0.0/0 (AS41327). It was withdrawn after the snapshot, so the verdicts below still count it") and the yellow notice above changes to say that some of the routes have been withdrawn since. A default route of AS41327, withdrawn at 13:00 UTC, was still in the RIPEstat snapshot of 15:59. `withdrawn()` in `site/live.js`, with a unit test.

## [1.43.10] - 2026-10-19

### Added
- Routes seen in BGP: the age of the snapshot. The line above the verdicts says how long ago RIPEstat read the routes ("as of 19 Oct 2026, 09:59 UTC (3 h 39 min ago)"), and a notice appears when the snapshot is more than an hour old: a route announced or withdrawn since then is not in it. The snapshot can be hours old, and a default route that the owner had already withdrawn was still shown.
- Routes seen in BGP: *Compare with the looking glass*. A button reads, from RIPEstat, what the peers of the RIPE RIS collectors hold now for the shortest 24 prefixes of the snapshot (four requests at a time, only when pressed) and lists the prefixes whose origins changed (a default route has dozens of origins: the six busiest are shown, and how many more): *no longer announced by AS…* or *now also by AS…*, with the number of routes in the snapshot and of peers in the looking glass. Pure helpers in `site/live.js`, with unit tests.

## [1.43.8] - 2026-10-19

### Changed
- The history of the ASPAs (the changes of the last 14 days, the History box of an AS and the Atom feed) is brought up to date every hour, not once a day: a new job `history-refresh` (`SCHEDULE=history`, `scripts/log-snapshot.mjs --history-only`) commits to the `history` branch only when something changed. The daily snapshot still logs the model experiment run and the coverage figures, which the hourly job keeps in the row of the day. The note added in 1.43.7 now says "in the validated list now, but newer than the archive, which is updated every hour".

## [1.43.7] - 2026-10-19

### Fixed
- The History box of an AS said "has never published an ASPA" for an AS whose ASPA had appeared after the daily snapshot of the archive (AS6762 published its ASPA on 19 October), next to a valid ASPA shown in the box beside it. When the validated list has an ASPA, or an ASPA naming the AS as a provider, that the archive does not know yet, the box now says that it is newer than the archive and will appear the next day.

## [1.43.6] - 2026-10-19

### Changed
- The summary tiles (ASPAs, Provider ASes, Median providers, ...) are smaller: less padding, smaller label, value and note.

## [1.43.5] - 2026-10-19

### Changed
- The page footer text is two points smaller (12 px instead of 14 px).

## [1.43.4] - 2026-10-19

### Changed
- The commit link in the page footer now reads "Source <sha>@<date>" instead of "Last commit <sha>@<date>", and "Contribute on GitHub" is shortened to "Contribute".

## [1.43.3] - 2026-10-18

### Fixed
- In the table of the three sources the word *provider* broke into *provide* and *r* in the CAIDA and ASPA columns, squeezed by the long text of the IRR column. Those two columns do not wrap now, and the accessibility test checks it.

## [1.43.2] - 2026-10-18

### Fixed
- The routing registry box called *a peer* every neighbour that the object declares with sets of prefixes in both directions. That is only the form of the policy: a peer, a private interconnect or a service that is bought (the DDoS scrubbing of Voxility in the object of Fiber Telecom) are written the same way. It now says *sets of prefixes only (a peer, a private link or a service)* and does not claim a relationship that the object does not state.

## [1.43.1] - 2026-10-18

### Fixed
- In the routing registry box, an AS that came after a section called *Customers* in a large object (Voxility in the object of Fiber Telecom) was read as a customer, because the sections after it do not always say that they have begun. A customer is now one that the AS announces ANY to, not one that is in a section with that name; and a header of a section is at most four words, so that the long remarks that document communities no longer open a section.

## [1.43.0] - 2026-10-18

### Added
- **The three sources side by side**: in the routing registry box of an AS, a table with the providers of the AS according to the IRR object, to CAIDA and to the ASPA, and a reading for each (all agree, IRR and CAIDA say it and the ASPA does not, only one source says it…), with a line when the ASPA is the odd one out. CAIDA is read from a new compact file, `/api/v1/relations.json` (the providers that CAIDA infers for each AS, from the same file as the adoption numbers, written by `scripts/build-adoption.mjs` once a day); without it the table compares the two others. `providersOf` in `scripts/build-adoption.mjs`, `threeWay` in `site/irr.js`.

## [1.42.0] - 2026-10-18

### Added
- **The routing registry (IRR) next to the ASPA**: on the page of an AS, a button reads the `aut-num` object from the RIPE database (and the mirrors of the other registries that it serves) and compares what its owner declared with the ASPA: the neighbours that the object calls transit providers (accepted from ANY, in a part called transit, upstream or provider) against the providers of the ASPA, with the customers, the peers and the intermediaries (`import-via`, in practice route servers of exchange points) told apart. It shows what the IRR has and the ASPA misses, and the other way round, says when an object has no policy (ARIN keeps only the name) and never guesses without the sections of the remarks (`site/irr.js`; asked from the browser only when the button is pressed; `rest.db.ripe.net` added to the content security policy).

## [1.41.0] - 2026-10-18

### Added
- When a path that is not Valid goes through an exchange-point AS (the CAIDA list), the table of the routes says so in its *Why* column, and the detail of the path (also in the AS path check and in the live updates) has a note: a route server should not put its own AS number in the AS path (RFC 7947, section 2.2.2.1: *SHOULD NOT*, a recommendation kept for compatibility with old clients), and where it does the ASPA verification meets a hop that nobody declared and the path is Invalid without any leak; but the same AS number can belong to a real network that peers and sells transit, as NetIX does, and then the valley may be real. The note does not decide; it says what to look at.

## [1.40.0] - 2026-10-18

### Added
- A link to the privacy information of the University of Padova (<https://www.unipd.it/en/privacy>) in the footer of every page, next to the form to be notified and the alerts of the status page, in the guide and in the confirmation mails.
- The logs of the web server (`access.log` and `error.log`, which hold the address of each visitor) are rotated every day, compressed and kept 365 days (`deploy/freebsd/newsyslog-nginx.conf`); before, they were never rotated.

### Changed
- The guide said that the visitor's address is not stored; the service itself only counts it in memory, but the web server writes it in its access log. The sections *What is kept* and *Sharing a result* now say so, with the 365 days.

## [1.39.5] - 2026-10-18

### Fixed
- The tiles of the ROA check that open a list of prefixes turned blue under the mouse and the text became unreadable: the style of a button (a blue background on hover) reached them. They keep the colours of their verdict, with a slight shading under the mouse.

## [1.39.4] - 2026-10-18

### Fixed
- In the form to be notified, the line of the threshold of invalid announcements ("Also tell me when ASn is the origin of [10 or more] invalid announcements…") broke into three lines; it is one row now, that wraps between its parts only when it must.

## [1.39.3] - 2026-10-18

Not tagged: it went out with 1.39.4.

### Fixed
- The badge address in the README got a `?v=2`: Cloudflare, in front of the site, keeps the badges for a day for the browsers (a `max-age` of 86400, whatever the server says), so a badge that changed stayed old. The setting is in the Cloudflare dashboard (*Browser Cache TTL*: respect the existing headers).

### Added
- In *Routes seen in BGP*, the three tiles of the ROA check (*Valid*, *Not found*, *Invalid*) open the list of their prefixes when the check is over, with the origin and the number of routes of each (and the reason, for the invalid ones): so that "Not found, 1" says which prefix it is. The invalid ones are still listed at once when there are any.

## [1.39.2] - 2026-10-18

### Fixed
- In the tables of the tromboning the column of the probes was so narrow that a name broke inside its words ("Amsterd am · DELUXH OST"); it now keeps at least nine characters' width and wraps between words only.

## [1.39.1] - 2026-10-18

### Fixed
- The list *Recent checks* made the home page taller than a screen (it was a row of its own under the tools). It now sits in the corner of the tools card, in the row of the tabs, and opens over the page, so it takes no height; on a narrow screen, where there is no room next to the tabs, it goes under them. The accessibility test checks that the list adds no height.

## [1.39.0] - 2026-10-18

### Added
- **Contributing on GitHub**: a *Contribute on GitHub* link in the footer of every page, a paragraph in the guide, a rewritten README note and a section *Sending a pull request* in `CONTRIBUTING.md` that says how it works (the GitHub copy is made from the private repository, so a pull request is read there, applied by hand keeping the author, and closed with a link to the commit), forms for a bug and for a suggestion, a template for pull requests, and a file that points security problems to `SECURITY.md`.

### Removed
- The Italian guide (`/guida.html`) and every other translation: the site, the guide and the documents are in English only. The old address of the Italian guide redirects to the guide.

## [1.38.3] - 2026-10-18

### Changed
- What *AS0* means is said as the IETF drafts say it: the customer declares that it has **no transit providers** (an *AS0 ASPA*; draft-ietf-sidrops-aspa-verification, section 4, and draft-ietf-sidrops-aspa-profile, sections 1 and 3.3, which allows AS0 only as the single element of the list), not that it has no providers or no peers at all. The guides (English and Italian), the examples page, the chips, the tiles and the statistics, the badge (*no transit providers (AS0)*) and the messages of the tools now use that wording, and the guides cite the two drafts. The behaviour is the same.

## [1.38.2] - 2026-10-18

### Changed
- The badge of an AS says which AS it is about: *ASPA AS137: not configured yet*, *ASPA AS8283: 5 providers*. The grey badge of an AS with no data is made by nginx with the number in the address (its width follows the digits), no longer a single file that was the same for every AS.

## [1.38.1] - 2026-10-18

### Fixed
- The badge of an AS that has no ASPA and is named by none (`/badge/AS137.svg`) answered 404 instead of the grey "no ASPA" badge: the last argument of `try_files` is an address, which was looked for in the wrong web root. It is now a named location that serves `none.svg` from the right place. The grey badge now says *ASPA: not configured yet* instead of *none*, so that an AS that has not published its ASPA has a badge that tells it.

## [1.38.0] - 2026-10-18

### Changed
- The result of the comparison of IPv4 and IPv6 starts with the reading of the tromboning, for each family ("No trombone seen, over IPv4 or IPv6", "Trombone over IPv6 only"…), read on the probes that got into the AS; the comparison of the two families and who answered come after, as what goes with it, and a probe's round trip says when it is a trombone.

### Added
- **Alerts on invalid announcements, with a threshold**: a subscription to an AS can ask to be told when the AS is the origin of 5, 10, 50, 100, 500 or 1000 announcements that the ASPAs prove invalid in a ten-minute run of the live watcher, at most once every six hours (`notifier/invalid.mjs`; `scripts/watch-invalid.mjs` writes `invalid-last.json`, served as `/api/v1/invalid-last.json`; a column `invalid_min` in the subscriptions; `aspa.invalid` for webhooks).
- **Recent checks**: the page remembers, in the local storage of the browser only, the last twenty ASes and paths that were checked, says what changed when one is checked again (providers added or dropped, a verdict that moved) and lists them under the tools with what is different now; the list can be cleared (`site/recent.js`).
- **A quick look at any AS**: a click on the name of an AS opens a small window with its ASPA, the ASPAs that name it, whether it is seen in BGP, the findings on its ASPA and its last change; Ctrl, Cmd or Shift still go to its page (`site/peek.js`, a native `<dialog>`, on the home page and the statistics).

## [1.37.2] - 2026-10-18

### Added
- **Tromboning, IPv4 and IPv6 on the same probes**: a box in the tromboning panel runs the traceroute over IPv6 and then over IPv4 on the very same Globalping probes (the second measurement reuses the places of the first), and shows the median round trip of each family and their difference, the probes that are faster over each, those that answer on one family only, and the networks crossed over each (`pairProbes` and `comparePairs` in `site/traceroute.js`). The result can be shared like the others. A probe whose traceroute stops before the AS that is aimed at (the last router that answers is not in it) is not compared, because its round trip is the one of a router on the way: found trying it on AS137, where many IPv6 traceroutes stopped early and looked like "IPv6 faster". The two addresses can be changed (they must be inside prefixes that the AS announces): the first host of a prefix often does not answer, and then a traceroute stops before the AS; the page says so instead of comparing. (1.37.0 and 1.37.1 were on the site for a few minutes and have no tag.)

## [1.36.0] - 2026-10-18

### Added
- **Many paths at once**: under *Check an AS path*, a box that takes one path on each line (a prefix in front is kept), gives the verdict and the reason of each with the totals, and downloads the table as CSV (formula-safe) or JSON (`site/bulk.js`, up to 5000 lines).
- **Shared results**: *Share this result* under a path check or a list of paths makes a link `/r/<id>` (30 days) that shows the frozen result with the data it was computed with; the page of the link has its own title and summary for the preview in a chat or on a social network. `POST /api/v1/reports`, `GET /api/v1/reports/<id>`, `notifier/reports.mjs`, `site/share.js`, `site/report.html`; plain text only, validated by the service, drawn with `textContent`.
- `<meta name="author">` on the public pages.

## [1.35.0] - 2026-10-18

### Added
- The standard files that were missing: `/.well-known/security.txt` (RFC 9116, with the contact and the policy), `robots.txt`, `sitemap.xml`, the web app manifest with its icons (`/manifest.webmanifest`, 192 and 512 px, one maskable, and the Apple touch icon), and the preview image `og.png` (1200 x 630) with the Open Graph and Twitter tags on every page, so that a link pasted in a chat or a social network shows a title, a description and a picture. `hreflang` links join the English and the Italian guide. nginx serves the manifest with its own type.
- `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1), linked from `CONTRIBUTING.md`.

## [1.34.0] - 2026-10-18

### Fixed
- The link to confirm a subscription could fail: the token ended in `-` or `_` for one in thirty, and Gmail leaves that character out of the link, so the token arrived truncated and was refused ("this link is not valid any more"). The tokens are now hex; the links in the mails sent before still work.

### Added
- **Availability by month** on the status page: for each month and part, the share of the checks that found it OK (with late and down when they matter), and how many checks were recorded against a full month. The tallies are kept for good in `status-months.json` (`/api/v1/status-months.json`), written by `scripts/build-status.mjs` next to the history, which keeps 90 days; the first run counts the whole history.
- The alerts on the state of the service were tried with a real message: two parts that changed state together came in one mail.

## [1.33.0] - 2026-10-18

### Added
- **Alerts on the state of the service.** The status page has a form to subscribe an e-mail address or a webhook to the state of the parts of the service: a message when a part becomes late or down, and when it is back to OK. A change is announced when two samples of the status history, 15 minutes apart, show it, and the parts that changed together come in one message. The monitor is a part as well: when no sample has been recorded for 45 minutes, subscribers are told that nothing is being watched. The API takes `"topic": "status"` instead of an AS, a webhook gets `aspa.status` (`notifier/status.mjs`, tests in `scripts/test-notify.mjs`).
- The software is archived on Zenodo, DOI [10.5281/zenodo.23450622](https://doi.org/10.5281/zenodo.23450622) (the latest version; 1.32.1 is 10.5281/zenodo.23452070). Badge in the README, `doi` in `CITATION.cff`, and a line *Cite as* under the title of every page (`site/footer.js`) and next to the datasets on the API page.

### Fixed
- In the neighbourhood graph the link *Add the neighbours that the routes show* is gone once the neighbours are drawn; it stays when the routes could not be read, to try again.

## [1.32.1] - 2026-10-18

### Fixed
- The bars with the three verdicts, in the table of the valid routes by length of the path, were empty: their widths were set with a `style` attribute, which the content security policy blocks. They are set on the elements now.
- The region names in the table *From allocation to ASPA* no longer break inside a word.

## [1.32.0] - 2026-10-18

### Fixed
- **The count of valid routes was too high.** The leaks job counted as valid every route that had no hop attested as *not a provider*, including the routes with no ASPA at all along the path, which the procedure calls unknown (from three ASes up). The verdict of every route is now the one of the procedure (`classify` in `scripts/build-leaks.mjs`, tested against `verify()` on random paths), so the share of valid routes is much lower and the unknown one much higher than the numbers published before (for example 61% valid and 38% unknown on 17 October 2026 were in reality about 9% valid). The places of valley, the leaks and the gaps are not affected. The history of the leaks has been rebuilt.

### Added
- *From allocation to ASPA* on the statistics page, from `/api/v1/resources.json` (`scripts/build-resources.mjs`, daily): the AS numbers allocated, advertised and with an ASPA by RIR, region and economy, with reserved and available numbers, and the figures per million Internet users (World Bank open data); *By age of the AS number* (by year of allocation, 16-bit and 32-bit); *ASPAs that name AS numbers that should not be there* (customers and providers that are not allocated, reserved, private or documentation).
- *Valid routes by address space and by length of the path* and *IPv6 and IPv4 side by side*, from the new `families` of `/api/v1/leaks.json`: routes and address span (IPv6 in /48s) by verdict, by number of ASes in the path, origin ASes and average path length, also weighted by address space; the history file has the valid share of the address space of each family.
- *Invalid announcements, as they happen*: `scripts/watch-invalid.mjs` listens to the RIPE RIS Live stream for about nine minutes in every ten, checks every announcement and keeps 14 days of counts; `/api/v1/invalid.json` has the share of invalid announcements by hour, the profile and the origins and prefixes with the most.
- `scripts/mrt.mjs` passes the prefix length and the family to the callback; the snapshots of the data have `resources.json` and `invalid.json`.
- The manual `a11y` job of the GitLab pipeline can run the accessibility test on the runner now that a Chromium is installed there.

## [1.31.0] - 2026-10-18

### Added
- *What if the ASPA of ASn listed...* in the check of the routes of an AS: the routes checked again with another list of providers for that AS (the proposal by default, or the ones typed; AS0 alone for none), with the routes valid, unknown and invalid before and after and the paths whose verdict changes (`site/whatif.js`, `scripts/test-whatif.mjs`).
- Networks with an ASPA over time, by RIR and country: a chart on the statistics page, `/api/v1/trends.json` (built once a day by `scripts/build-trends.mjs`) and a page to embed the chart in another site (`/embed.html?country=IT`, `?rir=ripe`), with the iframe code to copy.
- Dated snapshots for research: `scripts/build-dataset.mjs` makes once a month a `.tar.gz` with the ASPAs, history, events, adoption, trends, leaks and validators, a `MANIFEST.json` (size and SHA-256) and a README, listed in `/datasets/index.json` and on the API page; `.zenodo.json` for a DOI.
- The *ASPAs over time* chart, its legend, tooltip and table now have AFRINIC, at zero, with its line along the axis.

### Changed
- The leaks job of the day and the rebuild of past days (also in 1.30.2) are all complete: the days of the history have the 30 collectors.

## [1.30.2] - 2026-10-18

### Fixed
- The route leaks job tries a download again (four attempts, with growing pauses) when the archive cuts it. A single cut ("terminated") ended the whole run, so the daily file was not written and, in the rebuild of past days, the old file stayed (that is why some days of the history had 18 collectors and others 30).

## [1.30.1] - 2026-10-18

### Added
- The status history can mark a period as assumed (`assumed` in `/api/v1/status-history.json`): the chart says that the states in it were not measured but taken as OK. It is used for 16-18 October 2026, before the job existed.

## [1.30.0] - 2026-10-18

### Added
- The status page has an *Over time* chart: one strip for each part of the service with its state in the last 24 hours, 7, 30 or 90 days (the worst state in each stretch; grey where nothing was recorded), the share of the checks that found it OK, the last problems and a table with the same figures. It reads from the keyboard (left and right arrows) as well as with the mouse.
- `scripts/build-status.mjs` runs the checks of the status page on the server every 15 minutes and keeps 90 days of results in `/api/v1/status-history.json` (a sample is the time and one letter for each check: `o`, `l`, `d`). The checks are now built by `makeChecks` in `site/status-checks.js`, with an `id` each, so the page and the job use the same code.
- `scripts/test-status-history.mjs` (the recorder and the helpers of the chart); `nginx` location for the new file.

## [1.29.1] - 2026-10-17

### Changed
- With the probes in another country than the one of the AS, the measurement gives the median and the range and no reading (normal, longer than it should be, trombone): the bands are for two points of one country, and from another country the delays are those of an international trip.

## [1.29.0] - 2026-10-17

### Added
- A menu next to the button of the measurement of the tromboning lets the visitor choose the country of the probes: the one where the AS is registered comes first, then about sixty others. The result says whether the probes are where the AS is registered or in the country that was chosen.

## [1.28.1] - 2026-10-17

### Changed
- The tromboning panel says that the probes are chosen in the country where the AS is registered, which is an approximation and sometimes a bold one (an AS can work elsewhere, or in several countries, and the address that is measured may not be in that country), and that then a long delay is the distance and not a trombone. The same is in the guides and the result of the measurement.

## [1.28.0] - 2026-10-17

### Added
- The routes check takes a single address, alone or as a /32 (IPv4) or /128 (IPv6): RIPEstat answers with the routes of the most specific prefix that covers it, and the page says which prefix that is. Before, `94.136.22.155/32` found no route because that exact prefix is not announced.

## [1.27.1] - 2026-10-17

### Removed
- The places and the countries of the hops of the measurement of the tromboning (RIPE IPmap): the estimates are not sure enough to be shown, and the page does not use `ipmap-api.ripe.net` any more. The measurement says what the delays say, the networks on the way and where the delay rises.

## [1.27.0] - 2026-10-17

### Changed
- The route leaks are read from 30 collectors instead of 18: sixteen of RIPE RIS (rrc00, 01, 03, 04, 05, 06, 07, 10, 11, 12, 14, 15, 16, 19, 21 and 23) and fourteen of RouteViews (Oregon, route-views3 and 4, London, Palo Alto, Tokyo, New York, Perth, Atlanta, Singapore, Johannesburg, Sao Paulo, Sydney and Equinix). The history of the leaks is rebuilt with them, so the numbers before and after are comparable only once the rebuild is done.

## [1.26.2] - 2026-10-17

### Changed
- The countries of the measurement of the tromboning are written with their names (Tunisia, not TN). The versions 1.26.0 and 1.26.1 were deployed and then folded into this one: they have no tag.

## [1.26.1] - 2026-10-17

### Changed
- The result of the measurement says that the places of the hops are estimates of RIPE IPmap, and that a place that looks odd is more likely a wrong estimate than a detour; the link *hops* of the table of the probes no longer breaks over two lines.

## [1.26.0] - 2026-10-17

### Added
- The hops of the measurement of the tromboning are placed with RIPE IPmap (the best candidate that the delay allows, since a packet covers about 100 km each way in a millisecond of round trip): each hop has its place, each probe the countries on the way and whether it goes through another country, and the result says how many probes do, and where. The connection to `ipmap-api.ripe.net` is allowed by the content security policy.

## [1.25.1] - 2026-10-17

### Changed
- The result of the measurement of the tromboning is a headline (*No trombone seen*, *No trombone on most paths*, *Longer than it should be*, *Trombone*) in a box, with the median, the range and the bands under it, and what the measurement cannot tell: a short detour inside Europe cannot be told apart from a far target inside the country. When almost no probe gets within 10 ms of the target, it says so.

## [1.25.0] - 2026-10-17

### Removed
- The table *Possible tromboning* (the networks registered in another country that the domestic routes go through, from the routes that the collectors see) and `site/tromboning.js` with its tests: it depended on the country where an AS is registered, which says little about where it works. The panel is now *Tromboning of ASx*: the measurement from twelve probes in the country, with the median first. The country of the AS only chooses where the probes are.

## [1.24.10] - 2026-10-17

### Removed
- The line on RIPE Atlas (the number of probes and the command to run) under the possible-tromboning table: the measurement is now made by the page, and the connection to `atlas.ripe.net` is no longer allowed by the content security policy.

## [1.24.9] - 2026-10-17

### Changed
- In the table of the probes the two round trips are called *net* (from the first public address, the one that is read) and *total* (to the end).

## [1.24.8] - 2026-10-17

### Changed
- The probes of the measurement of the tromboning are in a table, the slowest first, with the median in the first row: the networks on the way, the round trip from the first public address and to the end, and a reading (normal, longer than it should be, trombone); the hops of each probe open under its row.

## [1.24.7] - 2026-10-17

### Changed
- The band of the round trip that is normal inside a country goes up to 50 ms instead of 40, as in the LACNIC 2022 Connectivity Study, and the guide says where the figures come from (LACNIC, Shah and others, Edmundson and others).

## [1.24.6] - 2026-10-17

### Changed
- The measurement of the tromboning uses up to twelve probes instead of three, and says the median round trip of all of them (from the first public address), the range and how many are normal, longer than they should be, or a trombone; the probes are listed under it, the slowest first. The test uses twelve of the 250 measurements an hour that Globalping allows to an address, and the page says so.

## [1.24.5] - 2026-10-17

### Changed
- A trombone is now told by its delay: from the first public address to the end, the round trip is normal up to 40 ms, longer than it should be above that, and a trombone at 100 ms or more (a packet that crosses an ocean or goes round Europe twice), supposing that the target is in the country of the probes.

## [1.24.4] - 2026-10-17

### Changed
- The measurement of the tromboning says nothing about kilometres, and nothing about the country where a network is registered: it gives the networks on the way, the delay of each hop, where the delay rises and stays up, and when the round trip is long. The country is only used to choose where the probes are.

## [1.24.3] - 2026-10-17

### Fixed
- The reading of the delays of a traceroute was too bold: a rise of the delay is now a jump only when it stays up to the end of the path (a slow answer of one router is not), not when it comes out of a private address (the access network of the probe: a tunnel, a mobile network), and the round trip is called long counting from the first public address, with a note when the probe already has a long delay there. The text also says that the delay is an upper bound of a distance, not a distance.

## [1.24.2] - 2026-10-17

### Fixed
- The measurement of the tromboning chose the default route (`0.0.0.0/0`) as the prefix of an AS that has one in its routes, and Globalping refused the target `0.0.0.1`. The target is now taken from the prefixes of a usual length (12 to 24 for IPv4, 24 to 48 for IPv6), leaving out a default route, very short prefixes and private addresses.

## [1.24.1] - 2026-10-17

### Fixed
- In the table *Route leaks (valleys) seen now* of the routes check the ASes in the valley were shown as a web address instead of AS numbers (the same fault as in the statistics page, in 1.18.2): a list of nodes is now always taken as a list of children.
- The measurement of the tromboning no longer counts the network of the probe itself as a foreign network.

## [1.24.0] - 2026-10-17

### Added
- *Measure it now* in the possible-tromboning panel: a traceroute from up to three probes in the country of the AS, through Globalping, towards an address of one of its prefixes; each hop is mapped to its network by RIPEstat and shown with its country and delay, with the networks on the way, the first foreign one, the biggest jump of the delay and a note when the round trip is long for two points of one country. It starts only when the visitor presses the button, and the page says who sees what. The connection to `api.globalping.io` is allowed by the content security policy.
- In the tables of the paths, the ASes, the feeder and the prefix are links (to the page of the AS and to the routes of the prefix), and each announcement of the live updates has *details*, the hop-by-hop check of its path, as in the table of the routes.

## [1.23.4] - 2026-10-17

### Fixed
- Two points flagged by CodeQL: the secret of the links of the notifier is created with an exclusive flag (no gap between checking for the file and writing it), and the page that confirms or cancels a subscription chooses its address from two fixed ones instead of building it from the link. The other alerts are by design (the builders write to files the data that they fetch, the release job sends the notes of the CHANGELOG) or false positives (an id looked up in the tabs).

## [1.23.3] - 2026-10-17

### Added
- CodeQL on the GitHub copy (`.github/workflows/codeql.yml`): static analysis of the JavaScript on each push to the main branch and once a week, with the alerts in the Security tab of that repository.

### Fixed
- The tables of the new charts, kept for screen readers, made the statistics page scroll sideways at 320 px (found by the accessibility check on the GitHub copy): they are now inside a hidden block, as a table cannot be clipped by itself.

## [1.23.1] - 2026-10-17

### Added
- *Collectors compared* on the statistics page: one bar for each of the 18 collectors, coloured by project, for the figure chosen in the menu (places of valley seen, places that only that collector sees, invalid routes as a share of its routes, feeder networks, routes read).
- *RIS and RouteViews on the same places*: the same places of valley told apart by who sees them (RIS only, both, RouteViews only), for all of them, for the possible leaks, for the gaps in ASPAs and for the ones seen by three feeders or more, with the feeder networks of each project.
- `leaks.json` has, for each collector, the routes, the invalid routes, the feeders, the places it sees and the ones that only it sees, and the comparison of the two projects.

## [1.22.0] - 2026-10-17

### Added
- More numbers under the title of the statistics page, in two small lines: the changes to ASPAs recorded since 12 October 2023; the share of valid, unknown and invalid routes; the number of feeder networks; and the routes checked in all the days of the history. The builder of the leaks counts the feeder networks and keeps them in the history.

## [1.21.1] - 2026-10-17

### Added
- The numbers of the project in one small line under the title of the statistics page: the networks that have an ASPA, the routes of the collectors checked today, how many are valid, unknown and invalid, and the places of valley. The README has them too, with a date.

## [1.21.0] - 2026-10-17

### Added
- The route leaks are read from RouteViews as well, the other large collection project, whose collectors have other peers than RIPE RIS: eight collectors (Oregon, route-views3 and 4, Singapore, Johannesburg, Sao Paulo, Sydney, Equinix) next to the ten of RIS, 18 in all. The files are bzip2 (read with the system's `bzip2`) and the newest RIB is found in the listing of the month; `FORCE=1 scripts/backfill-leaks.sh` rebuilds the history of the past days with them.
- The MRT reader understands the tables with a path identifier (RIB entries with ADD-PATH).

### Changed
- A feeder is now a network (an AS) that sends its routes to a collector, counted once however many collectors it feeds; before, the same network at two collectors counted twice. The history of the leaks is rebuilt with the 18 collectors and this definition, so the numbers before and after are comparable only once the rebuild is done.
- The copy on GitHub is pushed from GitLab: the job `github-mirror` (`scripts/mirror-github.sh`) pushes the commit of each pipeline of the main branch and each tag, with a deploy key that can write to that repository only (the protected variable `GITHUB_DEPLOY_KEY`). It replaces the workflow that copied the project every 30 minutes (GitHub did not start it). On GitHub, `.github/workflows/release.yml` makes a release for each tag and `accessibility.yml` runs the accessibility check after each push.
- Version numbers that were never tagged because they were deployed and then folded into the next one: 1.13.0, 1.14.0, 1.16.0, 1.17.0, 1.18.3, 1.20.1 and 1.20.2. Their changes are in 1.13.1, 1.15.0, 1.16.1, 1.17.1, 1.18.4 and 1.20.3. The release 1.15.0 was tagged afterwards, on its own commit.

## [1.20.3] - 2026-10-17

### Added
- A sign of activity wherever a click is followed by a wait (reading the routes, fetching them from RIPEstat, loading the data, sending a subscription): three dots that appear one at a time after the text (nothing moves, so it is kept for people who ask for less motion too).

## [1.20.0] - 2026-10-17

### Changed
- The route leaks are read from ten RIPE RIS collectors (rrc00, 01, 03, 04, 10, 11, 12, 15, 19 and 23: Europe, North and South America, Africa and Asia) instead of three.
- The history of the leaks is filled in backwards: `build-leaks.mjs --day=YYYYMMDD` rebuilds a past day from the table dumps of 00:00 UTC and the ASPAs as they were that day, and `scripts/backfill-leaks.sh` does it for the last days.
- An accessibility check (`scripts/test-a11y.mjs`, Chromium and axe-core): every page, at desktop width and at 320 px, in both themes, must have no axe violation and must not scroll sideways. It runs on the GitHub copy after each push to the main branch (`.github/workflows/accessibility.yml`; the GitLab runner is a FreeBSD shell executor, where Playwright does not run), and `make a11y` runs it locally.

### Added
- A read-only mirror on GitHub: the commit or the tag of each pipeline of the main branch is pushed by the job `github-mirror` (`scripts/mirror-github.sh`, with a deploy key that can write to that repository only), and GitHub makes a release for each tag (`.github/workflows/release.yml`).

### Fixed
- The neighbourhood graph is a group of links, no longer an image with links inside (an axe violation, *nested-interactive*, found by the new check).


## [1.19.0] - 2026-10-17

### Added
- *A starting point for the ASPA* after the neighbours table of the routes check: the providers with strong evidence, the ones already declared, weak leads, and a list ready to copy.
- The history of the leaks: `leaks-history.json` (one row of totals a day), the chart *Over time* on the statistics page, and the by-AS files `leaks-by-as.json` and one for each of the last 60 days.
- Alerts for places of valley, opt-in at subscription (`leaks: true`): once a day, the new places that involve the AS, by mail or as an `aspa.leak` webhook. The places present at subscription are not announced.
- *Compare two dates* on the page of an AS: providers added and dropped, the ASPAs that began or stopped naming it, and the places of valley that involve it.

## [1.18.4] - 2026-10-17

### Changed
- An AS whose routes are too many to load (AS6762, for example) no longer ends in an error, in the routes check and in the neighbourhood graph: the view is limited to the routes of a sample of its prefixes (the 24 shortest) and the page says so.

## [1.18.3] - 2026-10-17

### Changed
- The neighbourhood graph says when it draws only part of the providers or of the ASes that name the AS as a provider.

## [1.18.2] - 2026-10-17

### Fixed
- The *ASes in the valley* column of the route-leaks table showed a list of web addresses instead of AS numbers.

## [1.18.1] - 2026-10-17

### Added
- The guide in Italian (`/guida.html`), linked from the English guide and the reverse; the English text stays the reference.

### Fixed
- The neighbourhood graph said that neighbours were "drawn on the right" even when every neighbour seen in the routes was already in the graph; it now says what was added, or that there is nothing to add.

## [1.18.0] - 2026-10-17

### Added
- **Validators compared** on the statistics page: every hour `scripts/build-validators.mjs` reads the ASPAs of this site's Routinator and of two rpki-client validators (the project's console, `console.rpki-client.org`, and Cloudflare's, `rpki.cloudflare.com`), taking only the head and the tail of their 100 MB exports, and compares them. The section shows the counts and the build time of each, how many customers have the same providers in all of them, and the ASPAs on which they differ with a possible reason (the AS0 next to other providers that the profile forbids, a different moment, an object that fails in one of them), and `/api/v1/validators.json`. On the first run 3,585 of 3,592 ASPAs were identical. A check in the status page.
- **Watch the updates live** under the routes of an AS: a WebSocket from the browser to RIPE RIS Live (`site/live.js`), every announcement checked with the ASPAs as it arrives (the last fifteen, with totals), for the updates announced by the AS or going through it; it stops after five minutes or 300 announcements. The Content-Security-Policy allows `wss://ris-live.ripe.net`.
- **The neighbourhood as a graph** in the lookup (`site/graph.js`): providers above, the ASPAs that name the AS below, two ASes that list each other as one red box, and on request the neighbours that the routes show, with their evidence. Every box links to the lookup of that AS.
- **RIPE Atlas** in the possible-tromboning table: how many probes are connected in the country and in the AS, and the `ripe-atlas measure traceroute` command to confirm a candidate with a measurement. The Content-Security-Policy allows `https://atlas.ripe.net`.
- Tests: `scripts/test-validators.mjs`, `scripts/test-graph.mjs`, `scripts/test-live.mjs`.

## [1.17.1] - 2026-10-17

### Fixed
- The leaks file keeps the most seen places of each kind (leaks, gaps, unclear) and not the first 150 overall, which left only a few possible leaks in it; the notes in the tiles of invalid and unknown have enough contrast on their background.

## [1.17.0] - 2026-10-17

### Added
- **Route leaks today** on the statistics page: once a day `scripts/build-leaks.mjs` reads the table dumps of three RIPE RIS collectors (`rrc00`, `rrc01`, `rrc03`, with the small MRT reader `scripts/mrt.mjs`), checks every route with the downstream ASPA verification and groups the paths that the ASPAs prove to have a valley by the place of the valley. A place is told apart by what the CAIDA relationships say of the first AS after the climb: a peer or a customer means a *possible leak*, a provider means that the ASPA of the AS before it *seems to miss a provider*, no relation leaves it *unclear*. Two tables (possible route leaks, ASPAs that seem to miss a provider), the totals, and `/api/v1/leaks.json`. About 55 million routes take 75 seconds and 340 MB per collector. `scripts/test-leaks.mjs` tests the reader and the grouping.
- A check of the freshness of the leaks in the status page and in its dot.

## [1.16.2] - 2026-10-17

### Fixed
- The details of a path under its row (the verdict and the hop-by-hop table) no longer make the table wider than the screen: the row inherited the rule that keeps the first column on one line, so its text did not wrap and the table had to be scrolled to the right.

### Changed
- Documentation brought up to date with the project: the README (features grouped, a second diagram with all the pieces, the list of endpoints, the repository layout, the checks), `CONTRIBUTING.md` (Node.js 22, the services of the host, the third scheduled job, the cache of assets), `SECURITY.md` (the notification service, the webhooks and the API are in scope) and `CITATION.cff` (abstract and keywords).

## [1.16.1] - 2026-10-17

### Changed
- The text of the route-leaks table says that many valleys can be the fault of an ASPA that forgets one of its providers, and points to the evidence table.

## [1.16.0] - 2026-10-17

### Added
- **Route leaks (valleys) seen now** in *Routes seen in BGP*: the paths that the ASPAs prove to have a valley, grouped by the place of the valley (the two ASes it lies between and the ASes inside it), with paths, routes and feeders, and a link to the path check. Valleys are route leaks, not tromboning.
- **Possible tromboning** in *Routes seen in BGP*: of the routes that collectors fed by networks of the origin's own country see for it, how many go through a network registered in another country or another RIR region, and which ones. It is a candidate only, shown when three networks of the country feed the collectors, with the reasons why (the registration country is not where a network works) and the way to confirm (a traceroute from a probe in the country). The definition follows the literature (Edmundson et al.), which measures it with traceroutes. New `site/tromboning.js` with tests (`scripts/test-tromboning.mjs`).
- `/api/v1/asn-registry.json`: the country and registry of every AS seen in BGP, built with the adoption numbers (`asn-registry.json` next to `adoption.json`).

## [1.15.4] - 2026-10-17

### Changed
- **The home page fits one screen** (757 px high on a laptop) without scrolling: less space around the header, the intro text and the footer, a 32 px logo, tighter tiles with shorter notes, a shorter pointer to the statistics page. Nothing was removed.
- In the README and the wiki, where the credits are icons without words, the heart stands alone, without *Inspired by passion*.

## [1.15.3] - 2026-10-17

### Fixed
- The README credits, the wiki and the guide now carry *Inspired by passion* and the heart too, not only the footer of the site.

## [1.15.2] - 2026-10-17

### Added
- The footer ends with *Inspired by passion* and a heart, after *Made with vi :wq*.

## [1.15.1] - 2026-10-17

### Fixed
- The download form on the API page has a real submit button (*Download CSV*), as the HTML check asks; pressing Enter in the form now downloads the CSV.

## [1.15.0] - 2026-10-17

### Added
- **A dot next to *Status* in the menu of every page**: green when all the checks of the status page are green, red when all are red, orange otherwise (a late check counts as not green). It has a text for screen readers and a tooltip, and the result is kept for a minute so that moving between pages does not repeat the checks. The checks moved to the new `site/status-checks.js`, shared with the status page (`scripts/test-status.mjs`).
- **Evidence of who is the provider** in the neighbours table of *Routes seen in BGP*: a neighbour whose route to the origin goes on up to a Tier-1 (path `T1 N origin`) is a provider of the origin, because a peer or a provider that is not asked to carry it upwards would not pass it up. Labels *provider* (at least three feeders and a fifth of the informative paths), *weak*, or none; paths of two ASes are ignored and exchange-point ASes are left out. The table says when the ASPA of the origin does not list a neighbour that is a provider with strong evidence, or, with no ASPA, which are the ones to list. The new `site/evidence.js` has tests (`scripts/test-evidence.mjs`).
- The daily adoption numbers carry the Tier-1 clique and the exchange-point ASes, read from the header of the CAIDA file.
- *Mutual* findings of the quality checks link to a *check now* that opens the routes of the ASes involved.

### Changed
- The neighbours table comes before the long table of paths in the routes result.
- The README tagline and the descriptions of the projects no longer say that the site is only a small static page.

## [1.13.1] - 2026-10-17

### Changed
- *Status* is now the last item of the menu at the top, and no longer in the footer, where the longer line wrapped inside *Your IP*.

### Changed
- **The *All ASPAs* tab is gone from the home page**: a table of 3,593 rows read 20 at a time duplicated the lookup, and whoever wants the list wants the file. The home page keeps *Overview*, *Recent changes* and *ASPA quality*. An old `#all` link goes to the new download.

### Added
- **Download the whole list** on the API page: one RIR or all, as CSV or JSON, made in the browser from `/api/v1/aspas.json`. The files `/api/v1/aspas.json` (one object per ASPA: customer, providers, rir, valid_from, valid_until) and `/api/v1/aspas.csv` are built every 15 minutes with the per-AS files and are in the OpenAPI description.

## [1.12.0] - 2026-10-17

### Changed
- **The charts moved to a statistics page.** ASPAs over time, ASPAs by RIR, providers per ASPA and the most-named providers are now on `statistics.html`, together with the adoption numbers (the page that was `adoption.html`, which redirects there). The home page keeps the overview tiles and links to it. The chart code is in the new `site/stats.js`; the coverage tile on the home page now comes from the daily adoption numbers. The navigation says *Statistics* instead of *Adoption*.

## [1.11.0] - 2026-10-17

### Changed
- **The home page is less dense.** The three tools (look up an AS, check an AS path, routes seen in BGP) share one card with three tabs, one tool at a time; the overview with its charts, the recent changes, the ASPA quality and the table of all ASPAs share a second set of tabs, with the overview open. Nothing was removed: every address (`#AS680`, `#path=…`, `#routes=…`) still opens its tool, and `#overview`, `#changes`, `#quality` and `#all` open the data tabs. The tabs follow the ARIA tabs pattern (arrow keys, Home and End). The README and wiki screenshots were retaken.

## [1.10.2] - 2026-10-17

### Added
- A *Home* item at the start of the navigation on every page (it is marked on the home page).

## [1.10.1] - 2026-10-17

### Fixed
- The navigation at the top (Adoption, Examples, API, Guide) was only on the home page; it is now on every page, with the current page marked.

## [1.10.0] - 2026-10-17

### Added
- **Adoption page** (`adoption.html`): the networks seen in BGP that have an ASPA, by size of the network (customer cone, from the CAIDA AS Relationships dataset), by RIR and by country (from the delegation files of the five RIRs), and the 100 largest transit networks with a filter for those without an ASPA. The numbers come from `scripts/build-adoption.mjs`, run once a day, and are also served as `/api/v1/adoption.json`. `scripts/test-adoption.mjs` tests it.
- **Status page** (`status.html`, linked from the footer): when the validator, the per-AS API files, the daily history, the BGP visibility file, the adoption numbers and the notifier were last updated, judged against how often each should change. The notifier answers `GET /api/v1/subscriptions/health` for it.
- **Examples page** (`examples.html`): the rules for writing an ASPA, five cases (one upstream, several providers with a backup, a transit network, no provider, an IXP member), the common mistakes, and a checker that reviews a list of providers and compares it with the ASPA that is published.
- Navigation: Adoption, Examples, API and Guide at the top.

## [1.9.0] - 2026-10-17

### Added
- **Notifications by e-mail and webhook** for any AS: the *Get notified* form under a lookup, a new `notifier/` service (Node.js, SQLite) that checks the validator every ten minutes, announces a change when two checks in a row show it, and sends it to the subscribers. E-mail needs a confirmation link and carries `List-Unsubscribe`; mails are DKIM-signed and go out through the local mailer. Webhooks must answer a challenge, are signed with HMAC-SHA256 (`X-ASPA-Signature`) and are called only on public https addresses (no private networks, no redirects). Limits per visitor, per address and per AS; unconfirmed requests are deleted after two days.
- `subscription.html` to confirm or cancel from the links in the mails; `deploy/freebsd/aspa_notify` rc script; nginx location for `/api/v1/subscriptions`; guide and API page describe the service and what is kept.
- `scripts/test-notify.mjs`, 18 tests.

### Fixed
- A new lookup made on the page of an AS (`/as/AS3333`) did nothing: the code that turns the address back into `/#AS680` called `history.replaceState`, but `history` is the name of the daily series in `app.js`. It now calls `window.history`.

### Changed
- The definition of an ASPA moved from the page footer to the top, under the title.

## [1.8.0] - 2026-10-17

### Added
- **Origin validation (ROAs)** in *Check the routes seen in BGP*: every distinct prefix and origin of the routes is checked against the ROAs of the validator (valid, not found, invalid with the reason), above the ASPA verification of the paths. At most 200 pairs per request. nginx exposes Routinator's validity check at `/data/validity/AS<n>/<prefix>`.
- **A page for every AS**: `/as/AS3333` (or `/as/3333`) is the same page already showing that AS. Looking up an AS has a *Share and follow* block with the links, a badge and the Markdown and HTML to paste.
- **Badge** `/badge/AS3333.svg`: the number of providers in the ASPA of the AS, *none*, *no providers (AS0)* or *published, with errors*.
- **Atom feed per AS** `/feed/AS3333.atom`: the latest 100 changes of its own ASPA and of the ASPAs that add or drop it as a provider.
- **Public API** `/api/v1/as/3333`: the ASPA, the ASPAs that name it, BGP visibility, quality findings and history, as JSON (CORS open), with an `api.html` page and an OpenAPI 3.1 description at `/api/openapi.json`.
- `scripts/build-api.mjs` builds the files of the API, the badges and the feeds from the validator data and the `history` branch; the host runs it every 15 minutes. `scripts/test-api.mjs` tests it.

## [1.7.3] - 2026-10-17

### Added
- The paper can be downloaded: `site/paper/prado-centenaro-vangelista-cscn2026.pdf` (author's accepted version, with the IEEE notice), linked from the guide and the README.

## [1.7.2] - 2026-10-17

### Added
- The guide, the README and a new `CITATION.cff` cite the paper that analyses the downstream procedure: A. Prado, M. Centenaro and L. Vangelista, *Securing Multi-domain 5G/6G Routing: Towards Path Verification with ASPA*, IEEE CSCN 2026 (London, 7–9 September 2026; proceedings forthcoming).

## [1.7.1] - 2026-10-16

### Fixed
- *Open this path in the AS path check* (under a route) now scrolls the page up to the AS path box, where the result appears, instead of leaving the reader where they were; clicking it a second time works too. The same applies to any link that fills the AS path box or the routes box from elsewhere on the page.

## [1.7.0] - 2026-10-16

### Added
- ASPA quality: checks on every ASPA (AS0 together with other providers, an AS listed as its own provider, a private or reserved provider, two ASes listing each other, a provider not seen in BGP, an ASPA that expires within 30 days, a customer not seen in BGP, a provider set of 30 or more) with counts and lists in a new section, and a *Quality* block in the lookup. The checks are in `site/quality.js`, with tests.
- In the routes check, a table of the neighbours of the origin: the AS before the origin in each path, its routes, whether the ASPA of the origin lists it and how many of those routes are valid, unknown or invalid, with the providers that are listed but not seen.
- The daily job also writes `visibility.json` (the ASes of the ASPAs that the RIPE RIS collectors do not see) on the `history` branch.

## [1.6.2] - 2026-10-16

### Changed
- Routes seen in BGP: the *details* of a path now open right under the row that was clicked (and close again with *hide details*), instead of appearing in the AS path box at the top of the page. If the row is near the bottom of the screen the page scrolls just enough to show them, and a link opens the same path in the AS path check.

## [1.6.1] - 2026-10-16

### Changed
- The table of all ASPAs shows 20 rows at a time instead of 100; the button under it reads *Show 20 more*.

## [1.6.0] - 2026-10-16

### Added
- The chart of ASPAs over time can show the ASPAs by RIR, their total, the provider ASes, the median providers per ASPA, the no-provider ASPAs or the coverage (the share of the ASes seen by the RIPE RIS collectors that have an ASPA), over all the period, the last 12 months or the last 90 days, with an optional logarithmic scale. The daily data can be downloaded as CSV or JSON, and a new tile shows the coverage.
- Recent changes: the ASPAs that appeared, changed their providers or disappeared in the last 14 days, and an Atom feed (`/changes.atom`) of the same.
- The history of an AS in the lookup result: every change of its ASPA and the day an ASPA first named it as a provider. The events behind it were rebuilt from the RIPE NCC RPKI archive (`tools/backfill-history.py`) and the daily job adds the changes of each day.
- Check the routes seen in BGP: for a prefix or an AS, the routes that the RIPE RIS collectors see (RIPEstat) are checked with the downstream verification (feeders send full tables), with a count of valid, unknown and invalid routes and the distinct paths. This box sends the prefix or the AS to RIPEstat (the guide says so).
- `site/history.js` (events, replay and daily diff, with tests) and the Atom feed in `deploy/nginx/aspa.conf`; the content security policy allows `stat.ripe.net` for the routes.

### Fixed
- In the table view of the chart the numbers sit under their headings and the day is on the same line as its values.

## [1.5.0] - 2026-10-16

### Added
- A chart of the adoption of ASPA over time: ASPAs per day since 12 October 2023, stacked by RIR, with a tooltip, keyboard use and a table of month ends.
- The series lives in `history.json` on the protected `history` branch. It was filled from the daily output of the RIPE NCC RPKI repository archive (1098 days; two days with a missing or partial archive left out) and the `aspa-snapshot` job now appends one row per day. The page reads it from the public project through the GitLab API.

## [1.4.4] - 2026-10-16

### Changed
- The logo and the title in the page header now link to the home page: a click reloads it without any search or path check appended to the URL.

## [1.4.3] - 2026-10-16

### Fixed
- Footer: the vi icon, which already contains the word "vi", was followed by a second "vi" as link text. The icon alone is now the link (its text alternative is "vi").

## [1.4.2] - 2026-10-16

### Changed
- The vi icon in the footer is now a link, like the other credits, to the Wikipedia article on vi; the guide says so. Until now it was not clickable.
- README: a single logo, readable on both the light and the dark theme of GitLab (the two variants were both shown), and the vi logo links out like the other credit logos.
- Deployment notes for sites behind a reverse proxy or a CDN: comments in the nginx templates and a section in the wiki.

## [1.4.1] - 2026-10-16

### Changed
- The contact address in the security policy and in the accessibility statement is now the institutional one, as in the README and CONTRIBUTING.
- The guide documents the link of an AS-path check and says that path-check results are announced to screen readers; the accessibility statement says "text and controls" for the contrast.

### Changed
- README: the architecture diagram is now a UML sequence diagram (lifelines, activations, `par`, `alt` and `loop` fragments) instead of a flowchart.

## [1.4.0] - 2026-10-16

### Added
- **Check an AS path:** enter a path as a router shows it and see whether it passes the ASPA verification procedure (upstream or downstream) of draft-ietf-sidrops-aspa-verification, with the check of every hop, the ramps and the reason for a Valid, Unknown or Invalid verdict. It runs in the browser on the ASPA objects of the page; results can be shared with a link (`#path=3356+680&from=up`).
- `site/verify.js`, the verification as a pure module, with unit tests (`scripts/test-verify.mjs`, `make test`) based on the worked examples of the paper behind the procedure, and a `unit-tests` job in the CI.
- A section on the path check in the guide.

## [1.3.3] - 2026-10-16

### Changed
- Development moved to a private project of the department; the public repository is a read-only push mirror of it. README and CONTRIBUTING describe the new workflow.

### Added
- Jobs `publish-release` (releases of new tags, in both projects) and `mirror-wiki` (daily copy of the wiki to the public mirror).

### Added
- Scheduled `host-package-audit` job (`scripts/pkg-audit.sh`): fails when an installed package of the host has a known vulnerability that a package update fixes, and warns when no fix exists yet; the vulnerability database is refreshed daily (`deploy/freebsd/`).
- Scheduled `aspa-snapshot` job (`scripts/log-snapshot.mjs`): a daily snapshot of the ASPA data (ASPAs, providers, split per RIR) logged to the project's model experiment, to chart the adoption over time.
- The regular jobs no longer run in scheduled pipelines; job logs are visible to project members only.

## [1.3.2] - 2026-10-16

### Fixed
- Links to the validator (under the title, "jsonext" and "json" in the footer, and in the guide) pointed to a port that is not reachable from outside; they now use the public address `https://rpki.ping6.it/`.

### Changed
- README, guide and wiki mention the Routinator instance at rpki.ping6.it.

### Changed
- README and wiki: links to project files, releases and the wiki open in a new tab; the guide link points to the live guide.

### Added
- CI security checks: `js-security-lint` (ESLint rules against `innerHTML`, `eval` and similar sinks, `eslint.config.mjs`) and `secret-detection` (gitleaks over the whole git history). Also available locally as `make lint-security` and `make secrets`.

## [1.3.1] - 2026-10-16

### Changed
- All outside links in the pages now open in a new tab and announce it to screen readers, including the Routinator link under the title, the links in the guide and the bgp.tools / RIPEstat links of a lookup.
- The footer shows the Routinator avatar (the rocket used in the Routinator README) with its name, instead of the wordmark. README and wiki use the same logo.

## [1.3.0] - 2026-10-16

### Added
- The logo next to the title in the page header, and on top of the guide (where it links back to the main page).

## [1.2.7] - 2026-10-16

### Fixed
- Footer first row could overflow the viewport (horizontal scroll at 320 px wide) when the last commit was shown: the items had no break opportunity between them. Found by a re-audit; the page reflows again down to 320 px.

## [1.2.6] - 2026-10-16

### Changed
- The link to the guide moved from the footer and the line under the title to a "Guide" entry at the top right of the page header.

## [1.2.5] - 2026-10-16

### Changed
- The visitor's address in the footer links to RIPEstat (new tab). Nothing is sent to a third party unless the link is followed.

### Changed
- README and wiki: the credits section is replaced by a row of logos only.

## [1.2.4] - 2026-10-16

### Added
- "Validated by Routinator" with the Routinator logo in the footer credits, the guide, the README and the wiki.

## [1.2.3] - 2026-10-16

### Changed
- Footer links open in a new tab and announce it to screen readers ("opens in a new tab").
- README credits show the DEI, FreeBSD and vi logos, as in the page footer.

## [1.2.2] - 2026-10-16

### Added
- `scripts/build-info.sh` and `/build.json`: the footer now shows "Last commit <sha>@<date>" for the commit the running page was built from, even when the GitLab project is private. The GitLab API still takes precedence when the project is readable.

### Changed
- README redesigned: logo, badges, screenshots, architecture diagram, table of contents of the project documents.
- A project wiki with the user guide, the accessibility statement and deployment notes.

## [1.2.1] - 2026-10-16

### Changed
- Footer first row aligned with the other sites of the family: "Release vX.Y.Z", "Last commit <sha>@<YYYYMMDDhhmmss>" (Italian time, links to the project) and the accessibility link; the separate "Source" link is gone.

## [1.2.0] - 2026-10-16

### Added
- Two-row footer: source project, release, last commit, accessibility link and the visitor's address; below it the credits "Powered by DEI", "Served by FreeBSD" and "Made with vi :wq". The logos stay readable in the dark theme.
- `/client-ip` endpoint in the nginx configuration, used by the footer.
- Accessibility section and credits in the guide; skip-to-content link, table caption and support for reduced motion.

### Changed
- nginx security headers moved to `deploy/nginx/security-headers.conf`, included by every location that sets its own headers.
- Primary button colours chosen for WCAG AA contrast in the light and dark themes.

### Fixed
- Heading order on the main page and missing role on focusable chart items, found with axe-core.

## [1.1.1] - 2026-10-16

### Fixed
- Browsers that had cached the previous stylesheet showed the footer build line unstyled. Pages now request `style.css`, `app.js` and `footer.js` with a `?v=<version>` parameter, and CI checks that it matches the released version.

## [1.1.0] - 2026-10-16

### Added
- User guide in English (`site/guide.html`), linked from the page header and footer.
- Footer build line (`site/footer.js`): link to the GitLab project with the version number highlighted and, when the project can be read, the latest tag and last commit.
- `site/version.json` as the static source of the displayed version, with a CI check that it matches this changelog.
- Project logo (`assets/`), used in the README and as the site favicon.

### Changed
- Content-Security-Policy allows `connect-src https://gitlab.dei.unipd.it` for the footer.

### Fixed
- HTML validation errors: uppercase `DOCTYPE` and explicit `type` on the search input.
- CI nginx check no longer requires `apk`, so it also runs on shell runners, and uses unprivileged ports.

## [1.0.0] - 2026-10-16

### Added
- Static single-page ASPA Explorer: look up an AS to see its own ASPA and every ASPA that names it as a provider, with deep links (`#AS680`).
- Summary tiles and charts: ASPAs per RIR, providers per ASPA, most-named providers.
- Filterable, paginated table of all validated ASPAs.
- nginx configuration that proxies and caches the Routinator data endpoints (`/data/aspas.json`, `/data/status.json`) with TLS verification.
- Strict Content-Security-Policy and security headers; no external dependencies.
- Project documentation, MIT license, contribution and security policies.
- GitLab CI pipeline with JavaScript, HTML and nginx configuration checks.
