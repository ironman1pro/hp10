#!/usr/bin/env bash
# Runs gosom/google-maps-scraper in Docker and makes sure it stops.
# The scraper sometimes finishes its work ("scrapemate exited") but its container keeps running;
# this watches for that line and stops the container, with a hard time limit as a backstop.
# Prints a progress line every minute.
#   bash scripts/run-scraper.sh <minutes limit> <scraper args...>
#   QUERIES=out/retry.txt RESULTS=out/results-retry.json bash scripts/run-scraper.sh ...   (other files)
set -u
LIMIT_MIN="$1"; shift
QUERIES="${QUERIES:-queries.txt}"; RESULTS="${RESULTS:-out/results.json}"
mkdir -p out "$(dirname "$RESULTS")"
TOTAL=$(grep -c . "$QUERIES" || true)
if [ "${TOTAL:-0}" -eq 0 ]; then echo "Nothing to look up."; exit 0; fi
rm -f "$RESULTS"; touch "$RESULTS"
docker rm -f gmaps >/dev/null 2>&1 || true
docker run -d --name gmaps -v "$PWD/$QUERIES:/queries.txt:ro" -v "$PWD/$(dirname "$RESULTS"):/res" gosom/google-maps-scraper:v1.18.1 \
  -input /queries.txt -results "/res/$(basename "$RESULTS")" -json "$@" >/dev/null
START=$SECONDS; END=$((SECONDS + LIMIT_MIN * 60)); NEXT=$((SECONDS + 60))
while [ -n "$(docker ps -q -f name=^gmaps$)" ]; do
  if docker logs gmaps 2>&1 | grep -q "scrapemate exited"; then sleep 3; echo "Scraper finished."; break; fi
  if [ $SECONDS -ge $END ]; then echo "Time limit (${LIMIT_MIN} min) reached, stopping the scraper. Finished work is kept."; break; fi
  if [ $SECONDS -ge $NEXT ]; then
    DONE=$(grep -c . "$RESULTS" || true)
    echo "Progress: ${DONE:-0} of $TOTAL looked up ($(( ${DONE:-0} * 100 / TOTAL ))%), $(( (SECONDS - START) / 60 )) min"
    NEXT=$((SECONDS + 60))
  fi
  sleep 5
done
docker rm -f gmaps >/dev/null 2>&1 || true
echo "Done in $(( (SECONDS - START) / 60 ))m $(( (SECONDS - START) % 60 ))s: $(grep -c . "$RESULTS" || echo 0) of $TOTAL looked up"
# The scraper misses the hours of many businesses without a street address: read those from the Google profile itself
[ -s "$RESULTS" ] && timeout 480 node scripts/fill-hours.cjs "$RESULTS" || true
