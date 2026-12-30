#!/bin/sh
# Starts the workers that follow the collectors of RouteViews and are not running: one for each /data/rv/units/COLLECTOR-m
# (blocks-COLLECTOR-m.txt has the one line "FROM open --collector COLLECTOR --follow"). At boot (from start-workers.sh) and by hand.
# worker-rv.sh is code/worker.sh with a directory first in PATH whose curl keeps low the requests that all the workers make at the
# same time. The collectors are shared between the two copies of the archive. Stop one: touch STOP in its directory.
set -u
R=/data/rv; ST=$HOME/rv-stage; i=0
[ -e $R/STOP ] && { echo "$R/STOP is there: nothing started"; exit 1; }
for B in $R/units/*-m; do
  [ -d "$B" ] || continue
  u=$(basename "$B"); i=$((i + 1))
  [ $((i % 2)) -eq 0 ] && base=https://archive.routeviews.org || base=https://archive2.routeviews.org
  [ -e "$B/STOP" ] && { echo "$u: STOP is there"; continue; }
  if ! flock -n "$B/log/w.lock" true; then echo "$u: running"; continue; fi
  ( cd "$B" && ulimit -v 9000000 && BACKFILL_RV_BASE=$base BACKFILL_CHUNK_HOURS=1 BACKFILL_MIN_FREE_MB=5000 \
      BACKFILL_DETECTOR_LOCK=$R/live-detector.lock BACKFILL_DETECTOR_SLOTS=12 \
      nohup setsid nice -n 15 flock -n log/w.lock sh "$ST/worker-rv.sh" "$B" "$u" < /dev/null > /dev/null 2>&1 & )
  echo "$(date -u +%FT%TZ) $u started on $base" | tee -a "$B/log/RESTARTS.txt"
  sleep 1
done
