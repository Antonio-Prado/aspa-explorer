"""The incidents of the days before the recorder was started, from the archive of RIPE RIS: for each day of a block the
update files of rrc00 are downloaded and turned into records (tools/replay/mrt2records.py), incident.py reads them with the
relationships, the ROAs, the delegation files and the table of that day, and its incident file is kept compressed in
BASE/archive. The days of a block are read in order, with the state of incident.py kept from one to the next as in the
nightly job; a block starts with an empty state, so it reads some days before its first one only to fill the state
(the incidents written while it does are thrown away). The blocks can be run in any order: the newest first, to go back.

usage: backfill.py BASE FROM TO [--warmup N] [--until YYYY-MM-DDTHH:MM] [--limit-files N] [--collector NAME] [--chunk-hours N] [--follow]
  BASE    working directory (code/ with incident.py, extra_detectors.py, mrt2records.py, rib-links.mjs, mrt.mjs; venv/ with mrtparse;
          with code/incident-rs, tools/incident-rs built for the host, the incidents are found by it, and code/export_state.py
          brings over the state of a block that incident.py began)
  FROM TO first and last day of the block (YYYY-MM-DD, UTC)
  --warmup N     days read before FROM to fill the state (default 2)
  --until T      a last, partial day after TO: the update files before T (to meet the first record of the recorder)
  --limit-files N  only the first N update files of each day (a test)
  --collector NAME another collector than rrc00, of RIPE RIS (rrc06, rrc10, ...) or of RouteViews (any other name, as in its
                   archive: route-views2, route-views.sydney, amsix.ams): its update files and its table; each
                   collector has a working directory (BASE) of its own
  --chunk-hours N  read each day in parts of N hours (default 24, or BACKFILL_CHUNK_HOURS): the update files and the
                   records of one part are on the disk at a time, which a small disk needs (a day of a busy collector
                   takes 2 GB at once); the incidents are the same as in one reading of the day
  --follow       a block that has no end (TO is "open"): after the days that are over it waits for the day that is going on, and
                 so on for good. A day is read whole, an hour after its end, once the archive has all its files: a day with files
                 missing waits for them, six hours when the archive has later ones and BACKFILL_PATIENCE_HOURS (default 72) when
                 it has not, so that files that come late leave no hole. Its state is never closed: the incidents that are open
                 stay open. This is how a collector without a recorder is followed live: one such block for each, starting where
                 its other blocks end. BACKFILL_PAUSE_AFTER=YYYY-MM-DD ends it after that day, to be started again later
BACKFILL_DETECTOR_LOCK=FILE runs the detector under an exclusive lock on FILE: the blocks that follow several collectors on
one host give it the same file, so that their detectors (some GB each) do not all run at once at the top of the hour;
BACKFILL_DETECTOR_SLOTS=N lets N of them run at once (FILE.0 ... FILE.N-1), which a long catching up needs.
BACKFILL_DROP_DONE_WORK=1 removes the working files of a block when it is done (keep them for a block to be extended).
A day that is done is not read again: a block that was stopped starts again from the day it was reading. `touch BASE/STOP`
ends every block after the day it is reading. Each day adds a line to BASE/days.jsonl (incidents, files, notes, seconds).
The downloaded files come from outside: they stay under BASE/blocks/<block>/tmp, and the parser runs with python -I."""
import argparse, bz2, fcntl, gzip, json, lzma, os, re, shutil, subprocess, sys, time, urllib.request, urllib.error
from datetime import date, datetime, timedelta, timezone

UA = "aspa-explorer-backfill"
RIS = "https://data.ris.ripe.net"
# a collector whose name is not rrcNN is one of RouteViews (pilot of 26/11/2026); BACKFILL_RV_BASE: the copy of the archive to read,
# https://archive.routeviews.org (default) or https://archive2.routeviews.org, the same paths (OSDF: .../routeviews, with -L)
RV = os.environ.get("BACKFILL_RV_BASE", "https://archive.routeviews.org").rstrip("/")
UA_RV = "aspa-explorer (https://aspa.ping6.it)"   # the user agent that RouteViews knows
# OSDF (17/12/2026): while the file BACKFILL_OSDF_SWITCH holds a base URL (https://osdf-director.osg-htc.org/routeviews), the
# update files of a part of the day are first asked there, and only a file that comes whole is taken from it. What OSDF does
# not give (404, an error, a cut or strange file) is asked of the archive (RV) as before, which alone may say that a file is
# missing: OSDF lacks whole collectors (route-views2.saopaulo, route-views.amsix since 2/12/2026). The switch is read at every
# part of a day, so removing the file turns OSDF off at once. The table of the day too comes from OSDF first (a whole bzip2 file
# only); the index of the month stays on the archive.
OSDF_SWITCH = os.environ.get("BACKFILL_OSDF_SWITCH", "/data/rv/OSDF")
OSDF_SKIP = {"route-views2.saopaulo"}  # not on OSDF (16/12/2026): straight to the archive
# no number of OSDF connections is kept on our side (17/12/2026): every file of a part
# at once (a cache takes some seconds to answer a file it does not have), and a transfer that stalls is dropped for the archive
OSDF_CURL = ["--connect-timeout", "20", "--speed-limit", "10000", "--speed-time", "60"]
COLLECTOR = "rrc00"                # --collector NAME: another collector of RIPE RIS, in a working directory of its own
CAIDA = "https://publicdata.caida.org/datasets/as-relationships/serial-2"
ROAS = "https://ftp.ripe.net/rpki"
TALS = ("afrinic", "apnic", "arin", "lacnic", "ripencc")
MIN_FREE_MB = int(os.environ.get("BACKFILL_MIN_FREE_MB", "1200"))   # a day is not begun with less free space than this


def stopped(base):
    return os.path.exists(os.path.join(base, "STOP"))


def wait_until(base, t):
    """--follow: sleeps until t (UTC, naive), looking for STOP every minute. -> False when STOP is there."""
    while datetime.now(timezone.utc).replace(tzinfo=None) < t:
        if stopped(base):
            return False
        time.sleep(min(60, max(1, (t - datetime.now(timezone.utc).replace(tzinfo=None)).total_seconds())))
    return True


def log(*a):
    print(datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), *a, flush=True)


def fetch(url, path, tries=4):
    """-> True when the file is there, False when the server has none (404); other errors are tried again, then raised."""
    for i in range(tries):
        r = subprocess.run(["curl", "-sS", "-f", "-L", "-A", UA, "--max-time", "1800", "-o", path + ".part", url],
                           capture_output=True, text=True)
        if r.returncode == 0:
            os.replace(path + ".part", path)
            return True
        if os.path.exists(path + ".part"):
            os.remove(path + ".part")
        if "404" in r.stderr:            # curl says 22, or 56 when the server ends the answer early: either way it has no such file
            return False
        time.sleep(20 * (i + 1))
    raise RuntimeError(f"{url}: {r.stderr.strip()}")


def plain(path):
    """The bytes of a file that may be gzip, bzip2 or xz, told by its first bytes."""
    with open(path, "rb") as f:
        head = f.read(6)
    op = gzip.open if head[:2] == b"\x1f\x8b" else bz2.open if head[:3] == b"BZh" else lzma.open if head == b"\xfd7zXZ\x00" else open
    with op(path, "rb") as f:
        return f.read()


def delegation_urls(rir, d, this_year):
    n = f"delegated-{rir}-extended-{d:%Y%m%d}"
    if rir == "ripencc":
        return [f"https://ftp.ripe.net/pub/stats/ripencc/{d:%Y}/{n}.bz2", f"https://ftp.ripe.net/pub/stats/ripencc/{n}"]
    if rir == "apnic":
        return [f"https://ftp.ripe.net/pub/stats/apnic/{d:%Y}/{n}.gz", f"https://ftp.ripe.net/pub/stats/apnic/{n}"]
    if rir == "afrinic":
        return [f"https://ftp.ripe.net/pub/stats/afrinic/{d:%Y}/{n}", f"https://ftp.ripe.net/pub/stats/afrinic/{n}"]
    if rir == "arin":
        return [f"https://ftp.arin.net/pub/stats/arin/archive/{d:%Y}/{n}.gz", f"https://ftp.arin.net/pub/stats/arin/{n}"]
    return [f"https://ftp.lacnic.net/pub/stats/lacnic/archive/{d:%Y}/{n}", f"https://ftp.lacnic.net/pub/stats/lacnic/{n}"]


def day_inputs(base, work, tmp, d):
    """The relationships, the ROAs, the delegation files and the links of the table of the day, in the places where incident.py reads them."""
    notes = []
    # CAIDA: the file of the month of the day, or the newest one before it
    cache = os.path.join(base, "cache")
    os.makedirs(cache, exist_ok=True)
    m = d.replace(day=1)
    for _ in range(6):
        p = os.path.join(cache, f"{m:%Y%m%d}.as-rel2.txt.bz2")
        if os.path.exists(p) or fetch(f"{CAIDA}/{m:%Y%m%d}.as-rel2.txt.bz2", p):
            break
        m = (m - timedelta(days=1)).replace(day=1)
    else:
        raise RuntimeError(f"no CAIDA relationships for {d}")
    if m != d.replace(day=1):
        notes.append(f"caida {m:%Y-%m}")
    link = os.path.join(work, "20260901.as-rel.txt.bz2")      # CAIDA_FILE of incident.py
    if os.path.lexists(link):
        os.remove(link)
    os.symlink(p, link)

    # the ROAs: the daily export of the five trust anchors that RIPE NCC keeps, as the JSON that incident.py reads. They are
    # written as they are read (a million of them, kept as a list, stayed in the memory of this process for the whole day)
    n_roas, missing = 0, []
    os.makedirs(os.path.join(work, "roas"), exist_ok=True)
    roa_tmp = os.path.join(work, "roas", "current.json.xz.tmp")
    with lzma.open(roa_tmp, "wt", encoding="utf-8", preset=1) as out:
        out.write('{"roas": [')
        for tal in TALS:
            got = False
            for back in range(8):
                x = d - timedelta(days=back)
                p = os.path.join(tmp, f"roas-{tal}.csv.xz")
                if fetch(f"{ROAS}/{tal}.tal/{x:%Y/%m/%d}/roas.csv.xz", p):
                    try:
                        with lzma.open(p, "rt", encoding="utf-8", errors="replace") as f:
                            rows = f.read().splitlines()[1:]
                    except (lzma.LZMAError, EOFError):
                        continue
                    for row in rows:
                        c = row.split(",")
                        if len(c) >= 4 and c[1].startswith("AS"):
                            out.write((", " if n_roas else "") + json.dumps({"asn": c[1], "prefix": c[2], "maxLength": int(c[3]) if c[3].isdigit() else None}))
                            n_roas += 1
                    got = len(rows) > 0
                    del rows
                    if got:
                        if back:
                            notes.append(f"roas {tal} of {x}")
                        break
            if not got:
                missing.append(tal)
        out.write("]}")
    if missing:
        notes.append("no roas of " + " ".join(missing))
    if not n_roas:
        os.remove(roa_tmp)
        raise RuntimeError(f"no ROAs for {d}")
    os.replace(roa_tmp, os.path.join(work, "roas", "current.json.xz"))

    # the delegation files of the five RIRs (a file that is missing: the one of a day before, or the one already there)
    deleg = os.path.join(work, "delegations")
    os.makedirs(deleg, exist_ok=True)
    for rir in TALS:
        got = False
        for back in range(8):
            x = d - timedelta(days=back)
            p = os.path.join(tmp, f"deleg-{rir}")
            if any(fetch(u, p) for u in delegation_urls(rir, x, None)):
                with open(os.path.join(deleg, f"delegated-{rir}-extended.tmp"), "wb") as f:
                    f.write(plain(p))
                os.replace(os.path.join(deleg, f"delegated-{rir}-extended.tmp"), os.path.join(deleg, f"delegated-{rir}-extended"))
                got = True
                if back:
                    notes.append(f"delegations {rir} of {x}")
                break
        if not got:
            notes.append(f"no delegations of {rir}")

    # the links of the table of the collector at the start of the day, for the forged-link detector
    links = os.path.join(work, "links")
    os.makedirs(links, exist_ok=True)
    bview = os.path.join(tmp, "bview.gz" if is_ris() else "bview.bz2")
    if fetch_table(d, bview):
        # with Node.js the script of the site, without it the same reading in Python (rib_links.py)
        reader = (["node", os.path.join(base, "code", "rib-links.mjs")] if shutil.which("node")
                  else [os.path.join(base, "venv", "bin", "python"), "-I", os.path.join(base, "code", "rib_links.py")])
        r = subprocess.run(reader + [bview, os.path.join(links, f"{COLLECTOR}.txt")], capture_output=True, text=True)
        if r.returncode:
            notes.append("links of the table not read: " + r.stderr.strip()[-200:])
        os.remove(bview)
    else:
        notes.append("no table of the day: the links of before")
    return notes, n_roas


def is_ris():
    return len(COLLECTOR) == 5 and COLLECTOR[:3] == "rrc" and COLLECTOR[3:].isdigit()


def step_minutes():
    """How far apart the update files of the collector are: five minutes at RIPE RIS, fifteen at RouteViews."""
    return 5 if is_ris() else 15


def rv_base():
    return "bgpdata" if COLLECTOR == "route-views2" else f"{COLLECTOR}/bgpdata"


def table_url(d):
    """The table dump of 00:00 UTC of the day."""
    if is_ris():
        return f"{RIS}/{COLLECTOR}/{d:%Y.%m}/bview.{d:%Y%m%d}.0000.gz"
    return f"{RV}/{rv_base()}/{d:%Y.%m}/RIBS/rib.{d:%Y%m%d}.0000.bz2"


def update_url(d, name):
    if is_ris():
        return f"{RIS}/{COLLECTOR}/{d:%Y.%m}/{name}"
    # the folder of the month of the file, from its name: a file of 00:00 written a minute early has the name of the day before
    return f"{RV}/{rv_base()}/{name[8:12]}.{name[12:14]}/UPDATES/{name}"


def osdf_base():
    """The base URL of OSDF when its switch is on and the collector is there, otherwise None."""
    if is_ris() or COLLECTOR in OSDF_SKIP:
        return None
    try:
        with open(OSDF_SWITCH) as f:
            u = f.read().strip().rstrip("/")
    except OSError:
        return None
    return u if u.startswith("https://") else None


def osdf_table_url(ob, d):
    return f"{ob}/{COLLECTOR}/bgpdata/{d:%Y.%m}/RIBS/rib.{d:%Y%m%d}.0000.bz2"


def cache_of(url):
    """The host that served a transfer of OSDF (the cache the director sent us to), from curl's url_effective."""
    m = re.match(r"https?://([^/:]+)", url.strip())
    return m.group(1) if m else "?"


def osdf_whole(path):
    """A file from OSDF is taken only when it is bzip2 and reads to its end: never an error page or a cut file taken as data."""
    with open(path, "rb") as f:
        head = f.read(3)
    return head == b"BZh" and whole(path)


def fetch_table(d, path):
    """The table of 00:00 UTC of the day into path: from OSDF when it is on and gives it whole, otherwise from the archive.
    -> True, or False when the archive has none (fetch)."""
    ob = osdf_base()
    if ob:
        r = subprocess.run(["curl", "-sS", "-f", "-L", "-A", UA, "--max-time", "1800"] + OSDF_CURL + ["-o", path + ".part",
                           "-w", "%{url_effective}", osdf_table_url(ob, d)], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(path + ".part") and osdf_whole(path + ".part"):
            os.replace(path + ".part", path)
            log(f"{d}: table from OSDF ({cache_of(r.stdout)})")
            return True
        if os.path.exists(path + ".part"):
            os.remove(path + ".part")
        log(f"{d}: table not from OSDF (curl {r.returncode}, {cache_of(r.stdout)}): from the archive")
    return fetch(table_url(d), path)


def osdf_update_url(ob, d, name):
    """On OSDF every collector, route-views2 too, is under COLLECTOR/bgpdata (16/12/2026); the archive has route-views2 at bgpdata."""
    return f"{ob}/{COLLECTOR}/bgpdata/{name[8:12]}.{name[12:14]}/UPDATES/{name}"


def update_names(d, until=None, limit=None, base=None):
    """The update files of the day (or of the part before `until`), as (start, name), step_minutes() apart. With BASE, at
    RouteViews, the names are checked against the index of the archive (rv_real_names)."""
    t = datetime(d.year, d.month, d.day)
    end = until or t + timedelta(days=1)
    names = []
    while t < end:
        names.append((t, f"updates.{t:%Y%m%d.%H%M}.{'gz' if is_ris() else 'bz2'}"))
        t += timedelta(minutes=step_minutes())
    if base and names and not is_ris():
        names = rv_real_names(base, d, names)
    return names[:limit] if limit else names


RV_NAME = re.compile(r"updates\.(\d{8}\.\d{4})\.bz2")
RV_NEAR = timedelta(minutes=7)        # a file goes to the quarter from 7 minutes before it to 7 after (rv_real_names)


def rv_listing(base, month, fresh):
    """The names of the update files in the index of the UPDATES folder of a month ("YYYY.MM") at RouteViews, kept in
    BASE/listings/MONTH.txt and fetched again while that copy is older than `fresh` (UTC). -> a set, or None when the archive
    has no such folder (404) or no update file in it; another error is raised."""
    keep = os.path.join(base, "listings", f"{month}.txt")
    if os.path.exists(keep) and datetime.fromtimestamp(os.path.getmtime(keep), timezone.utc).replace(tzinfo=None) >= fresh:
        with open(keep) as f:
            return {x.strip() for x in f if x.strip()}
    os.makedirs(os.path.dirname(keep), exist_ok=True)
    page = keep + ".html"
    # an index that does not come (the network, the server) stops the block, which the worker tries again 15 minutes later,
    # as for an update file: with the names of the quarters only, the files off the quarter would be lost again
    if not fetch(f"{RV}/{rv_base()}/{month}/UPDATES/", page):
        log(f"index of {month}: none at RouteViews")
        return None
    with open(page, errors="replace") as f:
        found = {m.group(0) for m in RV_NAME.finditer(f.read())}
    os.remove(page)
    if not found:
        log(f"index of {month}: no update files in it")
        return None
    with open(keep + ".tmp", "w") as f:
        f.write("".join(n + "\n" for n in sorted(found)))
    os.replace(keep + ".tmp", keep)
    return found


def rv_real_names(base, d, names):
    """RouteViews now and then writes an update file a minute or so off the quarter hour (updates.20241130.0914.bz2 in place
    of 0915 at amsix.ams, updates.20261118.0401.bz2 in place of 0400 at route-views2.saopaulo), and at times a second, small
    one next to the file of the quarter (updates.20260224.0014.bz2, 368 bytes, before 0015 at route-views.wide: the records of
    the second 00:15:00, the ones of 0015 start at 00:15:01). Every file of the index of the archive is read, in the quarter
    nearest to it (from 7 minutes before to 7 after: the last minutes of the day go to 00:00 of the next one), in the order of
    the names. A quarter with no file keeps its name, and is counted as missing as before. Without the index of the month (404)
    the names stay the quarters. Before 10/12/2026 only the quarters were read: a file off the quarter was counted as missing and lost."""
    start, end = names[0][0], names[-1][0] + timedelta(minutes=step_minutes())
    fresh = min(end + timedelta(hours=1), datetime.now(timezone.utc).replace(tzinfo=None))
    files = {}
    for month in sorted({f"{start - RV_NEAR:%Y.%m}", f"{start:%Y.%m}"}):     # the files of a day are in its month, or a minute before it
        got = rv_listing(base, month, fresh)
        if got is None:
            if month == f"{start:%Y.%m}":
                return names
            continue
        for m in map(RV_NAME.fullmatch, got):
            if m:
                files[datetime.strptime(m.group(1), "%Y%m%d.%H%M")] = m.group(0)
    step = timedelta(minutes=step_minutes())
    by_quarter = {}
    for xt, x in files.items():
        q = datetime(xt.year, xt.month, xt.day, xt.hour) + step * ((xt.minute + RV_NEAR.seconds // 60) // step_minutes())
        if start <= q < end:
            by_quarter.setdefault(q, []).append((xt, x))
    out, off = [], []
    for t, n in names:
        here = sorted(by_quarter.get(t, []))
        if not here:
            out.append((t, n))
            continue
        for xt, x in here:
            out.append((t, x))
            if xt != t:
                off.append(f"{x[8:21]} (in {t:%H%M})")
    if off:
        log(f"{d}: update files off the quarter: {', '.join(off)}")
    return out


# --follow: how long after its end a day is waited for, when the archive has nothing later than it, and when it has
PATIENCE = timedelta(hours=float(os.environ.get("BACKFILL_PATIENCE_HOURS", "72")))
SETTLED = timedelta(hours=6)
# --follow: the block ends (its state kept, as with STOP) before the first day after this one; without it, it never ends
PAUSE_AFTER = os.environ.get("BACKFILL_PAUSE_AFTER", "")
UPDATE_NAME = re.compile(r"updates\.\d{8}\.\d{4}\.(?:gz|bz2)")


def index_names(base, month, now):
    """The names of the update files of a month ("YYYY.MM") that the archive has now. -> a set, empty when it has none."""
    if not is_ris():
        return rv_listing(base, month, now) or set()
    page = os.path.join(base, f"index-{month}.html")
    if not fetch(f"{RIS}/{COLLECTOR}/{month}/", page):
        return set()
    with open(page, errors="replace") as f:
        found = set(UPDATE_NAME.findall(f.read()))
    os.remove(page)
    return found


def day_state(base, d, now):
    """-> (the update files of the day that the index of the archive has not, whether the index has files of an hour or more
    after the day: the archive has gone on without them)."""
    end = datetime(d.year, d.month, d.day) + timedelta(days=1)
    have = set()
    for month in sorted({f"{d:%Y.%m}", f"{end:%Y.%m}"}):
        have |= index_names(base, month, now)
    missing = [n for _, n in update_names(d, base=base) if n not in have]
    after = f"updates.{end + timedelta(hours=1):%Y%m%d.%H%M}."
    return missing, any(n >= after for n in have)


def wait_for_day(base, d):
    """--follow: a day is read whole, an hour after its end, when the archive has all its files, with the ROAs and the delegation
    files of that day (until 29/12/2026 a day was read hour by hour, with the ones of the day before, and a ROA made in the day
    was not known: its routes looked like hijacks). While some files are missing the day waits: they may come late, and a day
    read without them would have a hole for good. After six hours it goes on without them when the archive has later files (they
    are lost), after PATIENCE in any case. -> False when STOP is there."""
    end = datetime(d.year, d.month, d.day) + timedelta(days=1)
    if datetime.now(timezone.utc).replace(tzinfo=None) < end + timedelta(hours=1):
        log(f"{d}: waiting for the day to end")
        if not wait_until(base, end + timedelta(hours=1)):
            return False
    said = None
    while True:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        missing, later = day_state(base, d, now)
        if not missing:
            return True
        if (later and now - end >= SETTLED) or now - end >= PATIENCE:
            log(f"{d}: read without {len(missing)} update files that the archive does not have")
            return True
        if said != len(missing):
            log(f"{d}: {len(missing)} update files are not in the archive yet: waiting")
            said = len(missing)
        if not wait_until(base, now + timedelta(minutes=30)):
            return False


def whole(path):
    """True when a gzip or bzip2 file reads to its end. A transfer cut halfway (curl 18) leaves a file that does not, and before
    7/12/2026 such a file was taken as downloaded: mrt2records then stopped on it ("Compressed file ended") and so did the day."""
    try:
        with open(path, "rb") as f:
            head = f.read(3)
        op = gzip.open if head[:2] == b"\x1f\x8b" else bz2.open if head[:3] == b"BZh" else None
        if op is None:                   # not compressed (an empty file of a part of the day with nothing): left to mrt2records
            return True
        with op(path, "rb") as f:
            while f.read(1 << 22):
                pass
        return True
    except (OSError, EOFError, ValueError):
        return False


def day_records(base, tmp, d, names, out):
    """Some update files of the day (names from update_names) -> the record file out. -> (files read, files missing).
    Each file is written as NAME.part and takes its name only when it reads to its end; one that does not is fetched again, and
    one that comes cut short at every attempt stops this part of the day."""
    names = [n for _, n in names]
    dl = os.path.join(tmp, "updates")
    os.makedirs(dl, exist_ok=True)
    cfg = os.path.join(tmp, "curl.cfg")
    good, cut = set(), set()

    def ready(n):
        p = os.path.join(dl, n)
        if n in good:
            return True
        if not os.path.exists(p):
            return False
        if whole(p):                     # a file left by a run of before is checked too
            good.add(n)
            return True
        os.remove(p)
        return False

    ob = osdf_base()
    if ob:
        # one pass on OSDF, then the archive for the rest: a file OSDF does not give whole is neither missing nor cut here
        todo = [n for n in names if not ready(n)]
        if todo:
            with open(cfg, "w") as f:
                for n in todo:
                    f.write(f'url = "{osdf_update_url(ob, d, n)}"\noutput = "{os.path.join(dl, n)}.part"\n')
            r = subprocess.run(["curl", "-sS", "-f", "-L", "-A", UA, "--max-time", "600", "--remove-on-error"] + OSDF_CURL +
                           ["--parallel", "--parallel-max", str(min(len(todo), 16)), "-w", "%{exitcode} %{http_code} %{url_effective}\n",
                            "-K", cfg], capture_output=True, text=True)
            got, bad = 0, []
            for n in todo:
                p = os.path.join(dl, n)
                if not os.path.exists(p + ".part"):
                    continue
                if osdf_whole(p + ".part"):
                    os.replace(p + ".part", p)
                    good.add(n)
                    got += 1
                else:
                    os.remove(p + ".part")
                    bad.append(f"{n[8:21]} not whole")
            fails = {}
            for line in r.stdout.splitlines():      # the transfers that failed, counted by curl's code, HTTP code and cache
                w = line.split(" ", 2)
                if len(w) == 3 and w[0] != "0":
                    k = f"curl {w[0]} http {w[1]} {cache_of(w[2])}"
                    fails[k] = fails.get(k, 0) + 1
            bad += [f"{c} x {k}" for k, c in sorted(fails.items())]
            log(f"{d}: OSDF {got} of {len(todo)} update files" + (f" ({'; '.join(bad)})" if bad else ""))

    for attempt in range(4):
        todo = [n for n in names if not ready(n)]
        if not todo:
            break
        with open(cfg, "w") as f:
            for n in todo:
                f.write(f'url = "{update_url(d, n)}"\noutput = "{os.path.join(dl, n)}.part"\n')
        subprocess.run(["curl", "-sS", "-f", "-L", "-A", UA, "--retry", "3", "--max-time", "600", "--remove-on-error",
                        "--parallel", "--parallel-max", "2", "-K", cfg], capture_output=True, text=True)
        for n in todo:
            p = os.path.join(dl, n)
            if os.path.exists(p + ".part"):
                if whole(p + ".part"):
                    os.replace(p + ".part", p)
                    good.add(n)
                else:
                    os.remove(p + ".part")
                    cut.add(n)
        time.sleep(5 * attempt)
    # a file that came cut short every time is not taken as missing (that is for the files the archive does not have): the part
    # of the day stops, and the worker tries it again later, as it did before with the file left cut
    if cut - good:
        shutil.rmtree(dl)
        raise RuntimeError(f"{d}: {', '.join(sorted(cut - good))}: cut short at every attempt")
    have = [os.path.join(dl, n) for n in names if os.path.exists(os.path.join(dl, n)) and os.path.getsize(os.path.join(dl, n)) > 0]
    if not have:                     # a part of the day when the collector wrote nothing
        shutil.rmtree(dl)
        return 0, len(names)
    py = os.path.join(base, "venv", "bin", "python")
    r = subprocess.run([py, "-I", os.path.join(base, "code", "mrt2records.py"), "--collector", COLLECTOR, out + ".tmp.gz"] + have,
                       capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"{d}: mrt2records: {r.stderr.strip()[-400:]}")
    os.replace(out + ".tmp.gz", out)
    shutil.rmtree(dl)
    return len(have), len(names) - len(have)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base"); ap.add_argument("first"); ap.add_argument("last")
    ap.add_argument("--warmup", type=int, default=2)
    ap.add_argument("--until")
    ap.add_argument("--limit-files", type=int)
    ap.add_argument("--collector", default="rrc00")
    ap.add_argument("--chunk-hours", type=int, default=int(os.environ.get("BACKFILL_CHUNK_HOURS", "24")))
    ap.add_argument("--follow", action="store_true")
    a = ap.parse_args()
    global COLLECTOR
    COLLECTOR = a.collector
    if not is_ris():
        global UA
        UA = UA_RV
    base = os.path.abspath(a.base)
    if a.follow and a.until:
        ap.error("--follow has no --until: it never ends")
    first = date.fromisoformat(a.first)
    last = None if a.follow else date.fromisoformat(a.last)
    until = datetime.fromisoformat(a.until) if a.until else None
    name_of_block = f"{first}_{a.last if a.follow else last}"      # --follow: FIRST_open
    block = os.path.join(base, "blocks", name_of_block)
    work, tmp, archive = os.path.join(block, "work"), os.path.join(block, "tmp"), os.path.join(base, "archive")
    for p in (os.path.join(work, "data"), archive):
        os.makedirs(p, exist_ok=True)
    done_file = os.path.join(block, "done.json")
    done = json.load(open(done_file)) if os.path.exists(done_file) else []

    def make_days():
        """The days of the block, the warm-up first; with --follow, up to the day that is going on (UTC)."""
        out = [(first - timedelta(days=i), True) for i in range(a.warmup, 0, -1)]
        end = datetime.now(timezone.utc).date() if a.follow else last
        d = first
        while d <= end:
            out.append((d, False))
            d += timedelta(days=1)
        if until:
            out.append((until.date(), False))
        return out
    py = os.path.join(base, "venv", "bin", "python")

    while True:
        days = make_days()
        if not run_days(a, base, first, name_of_block, block, work, tmp, archive, done, done_file, days, until, py):
            return
        if not a.follow:
            break
    # with BACKFILL_DROP_DONE_WORK=1 the working files of a block that is done (its state, ROAs, delegation files and links:
    # about 100 MB) go: no other block uses them, each starting from an empty state, but a block that is to be extended
    # later (--until, to meet the recorder) needs its state, so they stay by default; done.json and incident.log stay
    if os.environ.get("BACKFILL_DROP_DONE_WORK") == "1" and os.path.exists(work):
        shutil.rmtree(work)
    log(f"block {name_of_block}: done")


def run_detector(cmd, work, lg):
    """The detector, under the lock of BACKFILL_DETECTOR_LOCK when it is set: one of BACKFILL_DETECTOR_SLOTS files
    (FILE.0, FILE.1, ...; default 1, FILE itself), so that at most that many detectors of the workers that share it run at once."""
    lock = os.environ.get("BACKFILL_DETECTOR_LOCK")
    if not lock:
        return subprocess.run(cmd, cwd=work, stdout=lg, stderr=subprocess.STDOUT)
    slots = max(1, int(os.environ.get("BACKFILL_DETECTOR_SLOTS", "1")))
    paths = [lock] if slots == 1 else [f"{lock}.{i}" for i in range(slots)]
    while True:
        for p in paths:
            lf = open(p, "a")
            try:
                fcntl.flock(lf, fcntl.LOCK_EX | (fcntl.LOCK_NB if slots > 1 else 0))
            except BlockingIOError:
                lf.close()
                continue
            try:
                return subprocess.run(cmd, cwd=work, stdout=lg, stderr=subprocess.STDOUT)
            finally:
                fcntl.flock(lf, fcntl.LOCK_UN)
                lf.close()
        time.sleep(2)


def run_days(a, base, first, name_of_block, block, work, tmp, archive, done, done_file, days, until, py):
    """Reads the days of the block that are not done. -> False when STOP ended it."""
    for i, (d, warm) in enumerate(days):
        key = f"{d}"
        if key in done:
            continue
        if stopped(base):       # touch BASE/STOP: the workers end after the day they are reading
            log("STOP is there: ending")
            return False
        if a.follow and PAUSE_AFTER and key > PAUSE_AFTER:
            log(f"paused before {key} (BACKFILL_PAUSE_AFTER)")
            return False
        if a.follow and not wait_for_day(base, d):
            log("STOP is there: ending")
            return False
        # a day takes some hundreds of megabytes while it is read (update files, records, ROAs, table): on a small disk the
        # worker waits (it tries the block again every 15 minutes) instead of filling it
        free = shutil.disk_usage(base).free
        if free < MIN_FREE_MB << 20:
            raise RuntimeError(f"{d}: {free >> 20} MB free in {base}, less than {MIN_FREE_MB} (BACKFILL_MIN_FREE_MB)")
        t0 = time.time()
        if os.path.exists(tmp):
            shutil.rmtree(tmp)
        os.makedirs(tmp)
        epoch = int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp())
        name = f"records_{epoch}"
        partial = until if until and d == until.date() else None
        is_last = not a.follow and i == len(days) - 1      # --follow: the state is never closed
        # The day is read in parts of --chunk-hours hours (24: the whole day at once): the update files of a part are
        # downloaded, turned into a record file, read by the detector and removed before the next part, so a small disk
        # holds one part and not a whole day. The detector keeps its state from one part to the next, and its incidents are
        # added to the file of the day, the same lines in the same order as in one reading. day.json says how far a day that
        # was stopped had come, so that it goes on from there.
        names = update_names(d, partial, a.limit_files, base)
        # the parts by the hour of the quarter (at RouteViews a quarter may have two files, rv_real_names): the same parts as
        # by the count of the names when each quarter has one, so that day.json of a day stopped before 10/12/2026 still fits
        day0 = datetime(d.year, d.month, d.day)
        chunks = []
        for t, n in names:
            k = int((t - day0).total_seconds() // (max(1, a.chunk_hours) * 3600))
            while len(chunks) <= k:
                chunks.append([])
            chunks[k].append((t, n))
        chunks = [c for c in chunks if c] or [[]]
        acc = os.path.join(work, "day_incidents.jsonl.part")
        prog_file = os.path.join(block, "day.json")
        prog = json.load(open(prog_file)) if os.path.exists(prog_file) else {}
        if prog.get("day") != key:
            prog = {"day": key, "chunks": 0, "size": 0, "files": 0, "missing": 0}
            for f in os.listdir(os.path.join(work, "data")):      # what a run that was stopped left
                os.remove(os.path.join(work, "data", f))
            if os.path.exists(acc):
                os.remove(acc)
        log(f"{d}{' (warm-up)' if warm else ''}: inputs")
        notes, n_roas = day_inputs(base, work, tmp, d)
        t1 = time.time()
        t_rec = t_inc = 0.0
        rs = os.path.join(base, "code", "incident-rs")
        use_rs = os.access(rs, os.X_OK)
        cmd = None
        for c, part in enumerate(chunks):
            if c < prog["chunks"]:
                continue
            last_part = c == len(chunks) - 1
            ce = int(part[0][0].replace(tzinfo=timezone.utc).timestamp()) if part else epoch
            cname = f"records_{ce}"
            rec = os.path.join(work, "data", cname + ".jsonl.gz")
            cout = os.path.join(work, f"incidents_{cname}.jsonl")
            ta = time.time()
            if not os.path.exists(rec) and not os.path.exists(cout):
                if len(chunks) > 1:
                    log(f"{d}: update files {part[0][0]:%H:%M}-{part[-1][0]:%H:%M}")
                else:
                    log(f"{d}: update files")
                n_files, n_missing = day_records(base, tmp, d, part, rec)
                prog["files"] += n_files
                prog["missing"] += n_missing
            tb = time.time()
            t_rec += tb - ta
            if not os.path.exists(rec) and not os.path.exists(cout):
                # nothing in this part: the detector has nothing to read, unless it is the last part of the block, which
                # also writes the incidents that are still open
                if not (is_last and last_part):
                    prog["chunks"] = c + 1
                    with open(prog_file + ".tmp", "w") as f:
                        json.dump(prog, f)
                    os.replace(prog_file + ".tmp", prog_file)
                    continue
            # incident-rs (tools/incident-rs) when code/ has it, incident.py otherwise. A block that incident.py began goes on
            # from its state, brought over once (ref/export_state.py and import-state)
            if len(chunks) == 1:
                log(f"{d}: {'incident-rs' if use_rs else 'incident.py'}")
            with open(os.path.join(block, "incident.log"), "a") as lg:
                if use_rs and os.path.exists(os.path.join(work, "active_state.pkl")) and not os.path.exists(os.path.join(work, "active_state.rs.bin")):
                    dump = os.path.join(work, "state.jsonl")
                    subprocess.run([py, os.path.join(base, "code", "export_state.py"), "--code", os.path.join(base, "code"), "active_state.pkl", dump],
                                   cwd=work, stdout=lg, stderr=subprocess.STDOUT, check=True)
                    subprocess.run([rs, "import-state", dump], cwd=work, stdout=lg, stderr=subprocess.STDOUT, check=True)
                    os.remove(dump)
                    os.rename(os.path.join(work, "active_state.pkl"), os.path.join(work, "active_state.pkl.before-rs"))
                # the last part of the last day of the block also writes the incidents that are still open: no later day of
                # this block will close them
                cmd = ([rs, "run"] if use_rs else [py, os.path.join(base, "code", "incident.py")]) + (["--flush-open"] if is_last and last_part else [])
                r = run_detector(cmd, work, lg)
            if os.path.exists(rec) and (r.returncode or not os.path.exists(cout)):
                raise RuntimeError(f"{d}: {os.path.basename(cmd[0])} ended with {r.returncode} (see {block}/incident.log)")
            t_inc += time.time() - tb
            # the incidents of the part go to the file of the day; a copy that was stopped halfway is cut back first
            with open(acc, "ab") as o:
                o.truncate(prog["size"])
                if os.path.exists(cout):
                    with open(cout, "rb") as f:
                        shutil.copyfileobj(f, o)
                o.flush()
                os.fsync(o.fileno())
                prog["size"] = o.tell()
            prog["chunks"] = c + 1
            with open(prog_file + ".tmp", "w") as f:
                json.dump(prog, f)
            os.replace(prog_file + ".tmp", prog_file)
            if os.path.exists(cout):
                os.remove(cout)
            # the record files read before this one go; this one stays until the end of the day, so that a last part with
            # no update files still finds a file (already read) and the detector writes the incidents that are open
            for f in os.listdir(os.path.join(work, "data")):
                if os.path.join(work, "data", f) != rec:
                    os.remove(os.path.join(work, "data", f))
            for f in os.listdir(work):
                if f.startswith("summary_incidents_"):
                    os.remove(os.path.join(work, f))
        n_files, n_missing = prog["files"], prog["missing"]
        t2 = t1 + t_rec
        if not n_files and not is_last:
            notes.append("no update files")
            shutil.rmtree(tmp)
            if os.path.exists(acc):
                os.remove(acc)
            os.remove(prog_file)
            done.append(key)
            with open(done_file + ".tmp", "w") as f:
                json.dump(done, f)
            os.replace(done_file + ".tmp", done_file)
            with open(os.path.join(base, "days.jsonl"), "a") as f:
                f.write(json.dumps({"day": key, "block": name_of_block, "collector": COLLECTOR, "warmup": warm, "partial": bool(partial), "incidents": 0,
                                    "update_files": 0, "missing_files": n_missing, "roas": n_roas, "notes": notes}) + "\n")
            log(f"{d}: no update files, day skipped")
            continue
        out = os.path.join(work, f"incidents_{name}.jsonl")
        os.replace(acc, out)
        t3 = t2 + t_inc
        n_inc = 0
        outs = [(out, f"incidents_{name}.jsonl.xz")]
        if is_last and os.path.exists(os.path.join(work, "incidents_open.jsonl")):
            outs.append((os.path.join(work, "incidents_open.jsonl"), f"incidents_open_{epoch}.jsonl.xz"))
        for src, dst in outs:
            if not warm:
                with open(src, "rb") as f:
                    n_inc += sum(1 for _ in f)
                subprocess.run(["xz", "-T2", "-c", src], stdout=open(os.path.join(archive, dst + ".tmp"), "wb"), check=True)
                os.replace(os.path.join(archive, dst + ".tmp"), os.path.join(archive, dst))
            os.remove(src)
        for f in os.listdir(os.path.join(work, "data")):
            os.remove(os.path.join(work, "data", f))
        shutil.rmtree(tmp)
        os.remove(prog_file)
        done.append(key)
        with open(done_file + ".tmp", "w") as f:
            json.dump(done, f)
        os.replace(done_file + ".tmp", done_file)
        row = {"day": key, "block": name_of_block, "collector": COLLECTOR, "warmup": warm, "partial": bool(partial), "incidents": n_inc, "update_files": n_files,
               "missing_files": n_missing, "roas": n_roas, "notes": notes,
               "seconds": {"inputs": round(t1 - t0), "records": round(t2 - t1), "incidents": round(t3 - t2), "all": round(time.time() - t0)}}
        with open(os.path.join(base, "days.jsonl"), "a") as f:
            f.write(json.dumps(row) + "\n")
        log(f"{d}: done, {n_inc} incidents, {round((time.time() - t0) / 60)} min" + (f" ({'; '.join(notes)})" if notes else ""))
    return True


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        log("stopped:", e)
        sys.exit(1)
