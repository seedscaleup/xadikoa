#!/usr/bin/env bash
# Mission M-021 (AI TECH OFFICE, 5 déc. 2026) — carte du code par Graphify.
#
# Lancé au début de chaque session Claude Code : installe Graphify s'il manque,
# puis (re)construit la carte du code du dépôt dans graphify-out/ (ignoré par Git).
# Construction « code seul » : analyse locale, AUCUN jeton consommé.
# Ne bloque jamais la session : toute erreur est avalée.
set -u
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
if ! command -v graphify >/dev/null 2>&1; then
  pip install -q --break-system-packages "graphifyy[sql]==0.9.126" >/dev/null 2>&1 \
    || pip install -q "graphifyy[sql]==0.9.126" >/dev/null 2>&1 || exit 0
fi
command -v graphify >/dev/null 2>&1 || exit 0
if [ -f graphify-out/graph.json ]; then
  graphify update . >/dev/null 2>&1 || true
else
  graphify extract . --code-only >/dev/null 2>&1 || true
fi
graphify cluster-only . --no-label --no-viz >/dev/null 2>&1 || true
exit 0
