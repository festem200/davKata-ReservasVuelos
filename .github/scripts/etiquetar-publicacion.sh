#!/usr/bin/env bash
set -euo pipefail

etiqueta="$1"
evidencia="$2"
if git show-ref --verify --quiet "refs/tags/$etiqueta"; then
  test "$(git rev-list -n 1 "$etiqueta")" = "$(git rev-parse HEAD)"
  exit 0
fi
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  tag -a "$etiqueta" -m "$evidencia"
git push origin "refs/tags/$etiqueta"
