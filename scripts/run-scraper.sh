#!/usr/bin/env bash
# Runs gosom/google-maps-scraper in Docker and makes sure it stops.
# The scraper sometimes finishes its work ("scrapemate exited") but its container keeps running;
# this watches for that line and stops the container, with a hard time limit as a backstop.
#   bash scripts/run-scraper.sh <minutes limit> <scraper args...>
set -u
LIMIT_MIN="$1"; shift
mkdir -p out
docker rm -f gmaps >/dev/null 2>&1 || true
docker run -d --name gmaps -v "$PWD/queries.txt:/queries.txt:ro" -v "$PWD/out:/out" gosom/google-maps-scraper:v1.18.1 \
  -input /queries.txt -results /out/results.json -json "$@" >/dev/null
START=$SECONDS; END=$((SECONDS + LIMIT_MIN * 60))
while [ -n "$(docker ps -q -f name=^gmaps$)" ]; do
  if docker logs gmaps 2>&1 | grep -q "scrapemate exited"; then sleep 3; echo "Scraper finished."; break; fi
  if [ $SECONDS -ge $END ]; then echo "Time limit (${LIMIT_MIN} min) reached, stopping the scraper."; break; fi
  sleep 5
done
docker logs gmaps 2>&1 | grep -c '"job finished"' | xargs -I{} echo "Pages loaded: {}"
docker rm -f gmaps >/dev/null 2>&1 || true
echo "Scrape took $(( (SECONDS - START) / 60 ))m $(( (SECONDS - START) % 60 ))s. Results: $(wc -l < out/results.json 2>/dev/null || echo 0) rows"
