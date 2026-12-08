#!/bin/sh
# Runs a throwaway BIRD on the bird.conf of make-cases.mjs, as an ordinary user, with its own socket and pid file (no kernel
# protocol, no BGP), and writes the networks BIRD puts under each verdict, for each group and direction, into OUT_DIR/verdicts/.
# Downstream is aspa_check_downstream(table); upstream is aspa_check(table, bgp_path, true).
#   BIRD=/path/to/bird BIRDC=/path/to/birdc sh run-bird.sh OUT_DIR
set -eu
D=$(cd "$1" && pwd)                 # absolute: BIRD may change its directory when it starts
BIRD=${BIRD:-bird}
BIRDC=${BIRDC:-birdc}
S="$D/bird.ctl"
"$BIRD" -p -c "$D/bird.conf"
"$BIRD" -c "$D/bird.conf" -s "$S" -P "$D/bird.pid" 2>"$D/bird.log"
trap 'kill "$(cat "$D/bird.pid")" 2>/dev/null || true' EXIT
i=0
until [ "$("$BIRDC" -s "$S" show protocols 2>/dev/null | grep -c ' up ')" -ge 4 ]; do
  i=$((i + 1)); [ "$i" -le 60 ] || { echo "BIRD did not bring its protocols up"; "$BIRDC" -s "$S" show protocols; exit 1; }
  sleep 1
done
mkdir -p "$D/verdicts"
"$BIRDC" -s "$S" show status > "$D/verdicts/status"
"$BIRDC" -s "$S" show protocols > "$D/verdicts/protocols"
for g in ris exhaustive; do
  "$BIRDC" -s "$S" "show route table t_$g count" > "$D/verdicts/$g.count"
  "$BIRDC" -s "$S" "show route table at_$g count" > "$D/verdicts/$g.aspa-count"
  for v in VALID UNKNOWN INVALID; do
    "$BIRDC" -s "$S" "show route table t_$g where aspa_check_downstream(at_$g) = ASPA_$v" > "$D/verdicts/$g.down.$v"
    "$BIRDC" -s "$S" "show route table t_$g where aspa_check(at_$g, bgp_path, true) = ASPA_$v" > "$D/verdicts/$g.up.$v"
  done
done
head -1 "$D/verdicts/status"
cat "$D/verdicts/"*.count "$D/verdicts/"*.aspa-count
