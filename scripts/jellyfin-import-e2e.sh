#!/usr/bin/env bash
# RFC-0010 S3 evidence: drive the Jellyfin import wizard in a browser against a real Tesserafin and
# a real Jellyfin indexing the same films under another folder.
#
# Run it through the server repository's serve-e2e.sh, with this repository's production build:
#   npm run build:production
#   ../tesserafin/ci/serve-e2e.sh --webdir "$PWD/dist" --exec "$PWD/scripts/jellyfin-import-e2e.sh"
# Optional: JELLYFIN_IMPORT_E2E_IMAGE (default jellyfin/jellyfin:12.4). Needs docker, curl and jq.
set -euo pipefail

: "${TESSERAFIN_E2E_BASE_URL:?run this through serve-e2e.sh --exec}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="${JELLYFIN_IMPORT_E2E_IMAGE:-jellyfin/jellyfin:12.4}"
WORK="$(mktemp -d)"
chmod 700 "$WORK"
CONTAINER="jellyfin-import-e2e-$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')"
cleanup() { docker rm -f "$CONTAINER" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

CLIENT='MediaBrowser Client="jellyfin-import-e2e", Device="rig", DeviceId="jellyfin-import-e2e", Version="1"'
tesserafin() {
    curl -fsS --max-time 30 -X "$1" "$TESSERAFIN_E2E_BASE_URL$2" -H "Content-Type: application/json" \
        -H "Authorization: $CLIENT${TT:+, Token=\"$TT\"}" ${3:+--data "$3"}
}
jellyfin() {
    curl -fsS --max-time 30 -X "$1" "http://127.0.0.1:$JF_PORT$2" -H "Content-Type: application/json" \
        -H "Authorization: $CLIENT${JT:+, Token=\"$JT\"}" ${3:+--data "$3"}
}

TT="$(tesserafin POST /Users/AuthenticateByName "$(jq -n --arg u "$TESSERAFIN_E2E_USER" --arg p "$TESSERAFIN_E2E_PASSWORD" '{Username:$u,Pw:$p}')" | jq -r .AccessToken)"
MOVIES="$(tesserafin GET /Library/VirtualFolders | jq -c '[.[] | select(.CollectionType == "movies")][0]')"
TARGET_FOLDER="$(jq -r '.Locations[0]' <<<"$MOVIES")"
MOVIES_LIBRARY="$(jq -r '.Name' <<<"$MOVIES")"
[ -d "$TARGET_FOLDER" ] || { echo "no Tesserafin movies folder" >&2; exit 1; }
echo "Tesserafin movies folder: $TARGET_FOLDER"

docker pull -q "$IMAGE" >/dev/null
echo "Jellyfin image: $(docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}')"
docker run -d --name "$CONTAINER" -p 127.0.0.1::8096 -v "$TARGET_FOLDER:/srv/films:ro" "$IMAGE" >/dev/null
JF_PORT="$(docker port "$CONTAINER" 8096/tcp | head -1 | sed 's/.*://')"
JT=""
stable=0
for _ in $(seq 1 150); do
    if jellyfin GET /System/Info/Public >/dev/null 2>&1; then stable=$((stable + 1)); [ "$stable" -ge 5 ] && break; else stable=0; fi
    sleep 2
done
[ "$stable" -ge 5 ] || { echo "Jellyfin did not start" >&2; exit 1; }

MEMBER=jf-member
jellyfin GET /Startup/User >/dev/null
jellyfin POST /Startup/User "$(jq -n --arg u "$TESSERAFIN_E2E_USER" '{Name:$u,Password:"jellyfin-admin-pass"}')" >/dev/null
jellyfin POST /Startup/Complete >/dev/null
AUTH="$(jellyfin POST /Users/AuthenticateByName "$(jq -n --arg u "$TESSERAFIN_E2E_USER" '{Username:$u,Pw:"jellyfin-admin-pass"}')")"
JT="$(jq -r .AccessToken <<<"$AUTH")"
ADMIN_ID="$(jq -r .User.Id <<<"$AUTH")"
MEMBER_ID="$(jellyfin POST /Users/New "{\"Name\":\"$MEMBER\",\"Password\":\"jellyfin-member-pass\"}" | jq -r .Id)"
OPTIONS='{"LibraryOptions":{"EnableRealtimeMonitor":false,"EnableInternetProviders":false,"MetadataSavers":[],"TypeOptions":[{"Type":"Movie","MetadataFetchers":[],"ImageFetchers":[]}]}}'
jellyfin POST "/Library/VirtualFolders?name=Films&collectionType=movies&paths=%2Fsrv%2Ffilms&refreshLibrary=true" "$OPTIONS" >/dev/null

SMOKE=""; PROBE=""
for _ in $(seq 1 90); do
    ITEMS="$(jellyfin GET "/Items?userId=$ADMIN_ID&recursive=true&includeItemTypes=Movie&fields=Path")"
    SMOKE="$(jq -r '.Items[] | select((.Path // "" | endswith("/Smoke Test Movie (2020).mp4")) and (.RunTimeTicks // 0) > 0) | .Id' <<<"$ITEMS")"
    PROBE="$(jq -r '.Items[] | select((.Path // "" | endswith("/Transcode Probe (2021).mp4")) and (.RunTimeTicks // 0) > 0) | .Id' <<<"$ITEMS")"
    [ -n "$SMOKE" ] && [ -n "$PROBE" ] && break
    sleep 2
done
if [ -z "$SMOKE" ] || [ -z "$PROBE" ]; then
    echo "Jellyfin did not index the films; it holds:" >&2
    jq -c '[.Items[] | {Name, Path, RunTimeTicks}]' <<<"$ITEMS" >&2
    docker exec "$CONTAINER" ls -lR /srv/films >&2 || true
    docker logs "$CONTAINER" 2>&1 | grep -iE "error|warn|denied" | tail -n 20 >&2 || true
    exit 1
fi

# Three importable records: the admin watched one film and favourited the other; the member can
# resume the first at 1 s (the fixtures last 2 s).
jellyfin POST "/UserPlayedItems/$SMOKE?userId=$ADMIN_ID" >/dev/null
jellyfin POST "/UserFavoriteItems/$PROBE?userId=$ADMIN_ID" >/dev/null
jellyfin POST "/UserItems/$SMOKE/UserData?userId=$MEMBER_ID" '{"PlaybackPositionTicks":10000000}' >/dev/null
jellyfin POST "/Auth/Keys?app=jellyfin-import-e2e" >/dev/null
(umask 077; jellyfin GET /Auth/Keys | jq -r '.Items[] | select(.AppName == "jellyfin-import-e2e") | .AccessToken' > "$WORK/key")

cd "$REPO_ROOT"
JELLYFIN_IMPORT_E2E_URL="http://127.0.0.1:$JF_PORT" \
JELLYFIN_IMPORT_E2E_KEY_FILE="$WORK/key" \
JELLYFIN_IMPORT_E2E_SOURCE_FOLDER=/srv/films \
JELLYFIN_IMPORT_E2E_TARGET_FOLDER="$TARGET_FOLDER" \
JELLYFIN_IMPORT_E2E_LIBRARY="$MOVIES_LIBRARY" \
JELLYFIN_IMPORT_E2E_MEMBER="$MEMBER" \
    npx playwright test tests/e2e/dashboard-jellyfin-import.spec.ts --reporter=list
