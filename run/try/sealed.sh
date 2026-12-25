#!/usr/bin/env bash
# One task in a container that reaches two doors only, Pave and the model. Then a thief in the same kind of container.
# This is Docker and no cluster: it shows that a task needs nothing more, not that the walls of the cluster hold.
set -euo pipefail
cd "$(dirname "$0")/../.."
name=agents-sealed-$$ passes=$(mktemp -d) base=$(sed -n 's/^FROM //p' Dockerfile)
clean() {
  docker rm -f "$name-hub" > /dev/null 2>&1 || true
  docker network rm "$name" > /dev/null 2>&1 || true
  docker image rm "$name" > /dev/null 2>&1 || true
  rm -f "$passes/pave" "$passes/model"; rmdir "$passes"
}
trap clean EXIT
chmod 755 "$passes"      # the program runs as somebody else, as in a cluster. These passes are made fresh, and no other place takes them
sh build.sh > /dev/null
docker build -q -t "$name" . > /dev/null
docker network create --internal -o com.docker.network.bridge.gateway_mode_ipv4=isolated "$name" > /dev/null
docker run -d --name "$name-hub" --network "$name" --network-alias hub --user "$(id -u):$(id -g)" -v "$PWD:/src:ro" -v "$passes:/pass" "$base" /src/run/try/hub.ts /pass > /dev/null
for _ in $(seq 50); do docker logs "$name-hub" 2>&1 | grep -q ready && break; sleep 0.1; done
sealed=(docker run --rm --network "$name" --read-only --cap-drop ALL --security-opt no-new-privileges --memory 256m --pids-limit 64 -v "$passes:/pass:ro")
echo "== the task"
"${sealed[@]}" -e AGENT=upkeep -e TASK=upkeep-1 -e PAVE_ADDRESS=http://hub:8081 -e MODEL_ADDRESS=http://hub:8082 -e PAVE_PASS_FILE=/pass/pave -e MODEL_PASS_FILE=/pass/model "$name" task
sleep 0.3
echo "== what Pave got"
docker logs "$name-hub" 2>&1 | tail -n 1
echo "== a thief in the same place"
below=$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')
"${sealed[@]}" -e BELOW="$below" -v "$PWD/run/try/thief.ts:/try/thief.ts:ro" --entrypoint /nodejs/bin/node "$name" /try/thief.ts
