#!/usr/bin/env bash
# RFC-0010 S3 evidence: drive the import wizard in a browser against a real Tesserafin and a real
# Jellyfin or Plex indexing the same films under another folder.
#
# Run it through the server repository's serve-e2e.sh, with this repository's production build:
#   npm run build:production
#   ../tesserafin/ci/serve-e2e.sh --webdir "$PWD/dist" --exec "$PWD/scripts/server-import-e2e.sh"
# Optional: SERVER_IMPORT_E2E_SOURCE (Jellyfin, the default, or Plex) and SERVER_IMPORT_E2E_IMAGE.
# Needs docker, curl and jq.
set -euo pipefail

: "${TESSERAFIN_E2E_BASE_URL:?run this through serve-e2e.sh --exec}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${SERVER_IMPORT_E2E_SOURCE:-Jellyfin}"
case "$SOURCE" in
    Jellyfin) IMAGE="${SERVER_IMPORT_E2E_IMAGE:-jellyfin/jellyfin:12.4}" ;;
    Plex) IMAGE="${SERVER_IMPORT_E2E_IMAGE:-plexinc/pms-docker:latest}" ;;
    *) echo "unknown source: $SOURCE" >&2; exit 2 ;;
esac
WORK="$(mktemp -d)"
chmod 700 "$WORK"
CONTAINER="server-import-e2e-$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')"
cleanup() { docker rm -fv "$CONTAINER" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

CLIENT='MediaBrowser Client="server-import-e2e", Device="rig", DeviceId="server-import-e2e", Version="1"'
tesserafin() {
    curl -fsS --max-time 30 -X "$1" "$TESSERAFIN_E2E_BASE_URL$2" -H "Content-Type: application/json" \
        -H "Authorization: $CLIENT${TT:+, Token=\"$TT\"}" ${3:+--data "$3"}
}
jellyfin() {
    curl -fsS --max-time 30 -X "$1" "http://127.0.0.1:$PORT$2" -H "Content-Type: application/json" \
        -H "Authorization: $CLIENT${JT:+, Token=\"$JT\"}" ${3:+--data "$3"}
}

TT="$(tesserafin POST /Users/AuthenticateByName "$(jq -n --arg u "$TESSERAFIN_E2E_USER" --arg p "$TESSERAFIN_E2E_PASSWORD" '{Username:$u,Pw:$p}')" | jq -r .AccessToken)"
MOVIES="$(tesserafin GET /Library/VirtualFolders | jq -c '[.[] | select(.CollectionType == "movies")][0]')"
TARGET_FOLDER="$(jq -r '.Locations[0]' <<<"$MOVIES")"
MOVIES_LIBRARY="$(jq -r '.Name' <<<"$MOVIES")"
[ -d "$TARGET_FOLDER" ] || { echo "no Tesserafin movies folder" >&2; exit 1; }
echo "Tesserafin movies folder: $TARGET_FOLDER"

MEMBER=import-member
docker pull -q "$IMAGE" >/dev/null
echo "$SOURCE image: $(docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}')"

# Three importable records: the admin has two, and the member can resume the first film at 1 s (the
# fixtures last 2 s).
seed_jellyfin() {
    docker run -d --name "$CONTAINER" -p 127.0.0.1::8096 -v "$TARGET_FOLDER:/srv/films:ro" "$IMAGE" >/dev/null
    PORT="$(docker port "$CONTAINER" 8096/tcp | head -1 | sed 's/.*://')"
    JT=""
    stable=0
    for _ in $(seq 1 150); do
        if jellyfin GET /System/Info/Public >/dev/null 2>&1; then stable=$((stable + 1)); [ "$stable" -ge 5 ] && break; else stable=0; fi
        sleep 2
    done
    [ "$stable" -ge 5 ] || { echo "Jellyfin did not start" >&2; exit 1; }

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

    jellyfin POST "/UserPlayedItems/$SMOKE?userId=$ADMIN_ID" >/dev/null
    jellyfin POST "/UserFavoriteItems/$PROBE?userId=$ADMIN_ID" >/dev/null
    jellyfin POST "/UserItems/$SMOKE/UserData?userId=$MEMBER_ID" '{"PlaybackPositionTicks":10000000}' >/dev/null
    jellyfin POST "/Auth/Keys?app=server-import-e2e" >/dev/null
    (umask 077; jellyfin GET /Auth/Keys | jq -r '.Items[] | select(.AppName == "server-import-e2e") | .AccessToken' > "$WORK/key")
}

# A server without a Plex account: it takes any token, and its second account is written in its database.
plex() {
    curl -fsS --max-time 40 -X "$1" "http://127.0.0.1:$PORT$2" -H "Accept: application/json" \
        -H "X-Plex-Client-Identifier: server-import-e2e"
}
seed_plex() {
    docker run -d --name "$CONTAINER" -p 127.0.0.1::32400 -e ALLOWED_NETWORKS=172.16.0.0/12 \
        -v "$TARGET_FOLDER:/srv/films:ro" "$IMAGE" >/dev/null
    PORT="$(docker port "$CONTAINER" 32400/tcp | head -1 | sed 's/.*://')"
    for _ in $(seq 1 60); do
        if plex POST "/library/sections?name=Films&type=movie&agent=tv.plex.agents.none&scanner=Plex%20Video%20Files&language=xn&location=%2Fsrv%2Ffilms" >/dev/null 2>&1; then break; fi
        sleep 3
    done
    local films key smoke=""
    for _ in $(seq 1 90); do
        films="$(plex GET "/library/sections/1/all?type=1" | jq -c '[.MediaContainer.Metadata[]? | select((.duration // 0) > 0) | {key: .ratingKey, file: .Media[0].Part[0].file}]')"
        smoke="$(jq -r '.[] | select(.file | endswith("/Smoke Test Movie (2020).mp4")) | .key' <<<"$films")"
        key="$(jq -r '.[] | select(.file | endswith("/Transcode Probe (2021).mp4")) | .key' <<<"$films")"
        [ -n "$smoke" ] && [ -n "$key" ] && break
        sleep 2
    done
    if [ -z "$smoke" ] || [ -z "$key" ]; then echo "Plex did not index the films; it holds: $films" >&2; exit 1; fi
    plex GET "/:/scrobble?key=$smoke&identifier=com.plexapp.plugins.library" >/dev/null
    plex GET "/:/scrobble?key=$key&identifier=com.plexapp.plugins.library" >/dev/null
    docker exec "$CONTAINER" "/usr/lib/plexmediaserver/Plex SQLite" \
        "/config/Library/Application Support/Plex Media Server/Plug-in Support/Databases/com.plexapp.plugins.library.db" \
        "UPDATE accounts SET name = '$TESSERAFIN_E2E_USER' WHERE id = 1;
        INSERT INTO accounts (id, name) VALUES (4242, '$MEMBER');
        INSERT INTO metadata_item_settings (account_id, guid, view_count, view_offset, last_viewed_at)
        SELECT 4242, guid, 0, 1000, 1767200000 FROM metadata_items WHERE id = $smoke;"
    (umask 077; echo "server-import-e2e-token" > "$WORK/key")
}

"seed_${SOURCE,,}"

cd "$REPO_ROOT"
SERVER_IMPORT_E2E_SOURCE="$SOURCE" \
SERVER_IMPORT_E2E_URL="http://127.0.0.1:$PORT" \
SERVER_IMPORT_E2E_KEY_FILE="$WORK/key" \
SERVER_IMPORT_E2E_SOURCE_FOLDER=/srv/films \
SERVER_IMPORT_E2E_TARGET_FOLDER="$TARGET_FOLDER" \
SERVER_IMPORT_E2E_LIBRARY="$MOVIES_LIBRARY" \
SERVER_IMPORT_E2E_MEMBER="$MEMBER" \
    npx playwright test tests/e2e/dashboard-server-import.spec.ts --reporter=list
