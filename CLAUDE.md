
## Carte du code (Graphify) — mission M-021 du bureau, 5 décembre 2026

But : économiser les jetons. Au début de chaque session, `.claude/graphify-demarrage.sh`
construit une carte du code dans `graphify-out/` (analyse locale, **aucun jeton**,
dossier ignoré par Git).

Règles :
- Pour une question sur le code, lancer d'abord `graphify query "<question>"` (ou
  `graphify explain "<notion>"`, `graphify path "<A>" "<B>"`), AVANT tout grep ou
  lecture de fichier, et mettre cette règle dans le prompt de chaque sous-agent qui
  explore le code. Ne lire un fichier brut que pour les lignes que la carte a situées.
- `graphify-out/GRAPH_REPORT.md` seulement pour une revue d'architecture générale.
- Après une modification de code : `graphify update .` (local, sans coût).
- Si `graphify` est absent ou la carte manque, travailler comme avant : la carte
  est une aide, jamais une condition.
