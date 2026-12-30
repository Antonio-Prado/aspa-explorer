"""Tests of --follow (backfill.py): when a day is read, with files late, lost or off the quarter, at RouteViews and RIPE RIS.
   python3 tools/backfill/test_backfill_follow.py      (no network: the index of the archive is made here)"""
import importlib.util, os, tempfile
from datetime import date, datetime, timedelta

spec = importlib.util.spec_from_file_location("bf", os.path.join(os.path.dirname(os.path.abspath(__file__)), "backfill.py"))
bf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bf)
bf.COLLECTOR = "route-views.sydney"
D, END = date(2026, 12, 31), datetime(2027, 1, 1)              # the day after is in the folder of another month
QUARTERS = [datetime(2026, 12, 31) + timedelta(minutes=15 * i) for i in range(96)]
name = lambda t: f"updates.{t:%Y%m%d.%H%M}.bz2"


def run(index, start):
    """index(now) -> the names the archive has at that time. -> (the time the day is read at or None, the log)."""
    clock, lines = [start], []

    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return clock[0].replace(tzinfo=tz)

    def wait(base, t):
        clock[0] = max(clock[0], t)
        return clock[0] < END + timedelta(days=9)
    old = bf.datetime, bf.wait_until, bf.rv_listing, bf.log
    bf.datetime, bf.wait_until, bf.log = Clock, wait, lambda *a: lines.append(" ".join(map(str, a)))
    bf.rv_listing = lambda base, month, fresh: {n for n in index(clock[0]) if n[8:14] == month.replace(".", "")} or None
    try:
        with tempfile.TemporaryDirectory() as b:
            ok = bf.wait_for_day(b, D)
    finally:
        bf.datetime, bf.wait_until, bf.rv_listing, bf.log = old
    return (clock[0] if ok else None), lines


def archive(times, delay=timedelta(minutes=20)):
    return lambda now: {name(t) for t in times if t + timedelta(minutes=15) + delay <= now}


NEXT = [END + timedelta(minutes=15 * i) for i in range(96 * 5)]
hours = lambda n: END + timedelta(hours=n)
got, lines = run(archive(QUARTERS + NEXT), datetime(2026, 12, 31, 12))
assert got == hours(1) and lines == ["2026-12-31: waiting for the day to end"], "a whole day is read an hour after its end"
got, lines = run(archive(QUARTERS + NEXT), hours(50))
assert got == hours(50) and not lines, "a day of the past is read at once"
late = lambda now: {name(t) for t in QUARTERS[:27]} | ({name(t) for t in QUARTERS + NEXT if t < now} if now >= hours(40) else set())
got, lines = run(late, hours(-2))
assert got == hours(40) and len(lines) == 2, "an archive that stops is waited for: nothing is lost"
got, lines = run(archive([t for t in QUARTERS if t.hour != 7] + NEXT), hours(-2))
assert got == hours(6) and "read without 4 update files" in lines[-1], "files that are lost are waited for six hours"
got, lines = run(archive(QUARTERS[:27]), hours(-2))
assert got == hours(72) and "read without 69 update files" in lines[-1], "never more than three days"
off = [t if t.hour != 9 or t.minute else t - timedelta(minutes=1) for t in QUARTERS]
got, lines = run(archive(off + NEXT), hours(-2))
assert got == hours(1), "a file a minute off the quarter is not missing"
# RIPE RIS: a file every five minutes, the index of the month is a page
bf.COLLECTOR, bf.fetch = "rrc18", lambda url, path: False
FIVE = [datetime(2026, 12, 31) + timedelta(minutes=5 * i) for i in range(288 * 6)]
gz = lambda t: f"updates.{t:%Y%m%d.%H%M}.gz"


def run_ris(there, start):
    """there(now) -> the times of the files that the archive has at that time."""
    now = [start]
    old = bf.fetch, bf.day_state

    def page(url, path):
        month = url.rstrip("/")[-7:].replace(".", "")
        with open(path, "w") as f:
            f.write("".join(f'<a href="{gz(t)}">{gz(t)}</a> <a href="bview.{t:%Y%m%d}.0000.gz">' for t in there(now[0]) if f"{t:%Y%m}" == month))
        return True

    def state(base, d, t):
        now[0] = t
        return old[1](base, d, t)
    bf.fetch, bf.day_state = page, state
    try:
        return run(lambda t: set(), start)
    finally:
        bf.fetch, bf.day_state = old


got, lines = run_ris(lambda now: [t for t in FIVE if t + timedelta(minutes=10) <= now], hours(-3))
assert got == hours(1) and len(lines) == 1, "RIPE RIS: a whole day is read an hour after its end"
got, lines = run_ris(lambda now: [t for t in FIVE if t + timedelta(minutes=10) <= (now if now >= hours(34.7) else hours(-16))], hours(-3))
assert got == hours(35) and "193 update files are not" in lines[-1], "RIPE RIS: files 35 hours late (rrc18, 19-21/12/2026) leave no hole"
print("ok: 8 cases of --follow")
