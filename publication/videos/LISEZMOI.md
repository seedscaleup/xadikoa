# Vidéos du site (page « Vidéos » de xadikoa.com)

Déposées par Perpétue au passage de 14 h 30. **La vidéo n'est jamais copiée dans le dépôt** : elle reste dans le
Google Drive du Génie Bulu et GitHub la télécharge puis l'envoie à Sanity (workflow « Publier les vidéos »).

Un dossier par vidéo : `publication/videos/<adresse>/` (a-z, 0-9, tirets ; ex. `20261218-03`, en minuscules).

`video.json` :

```json
{
  "titre": "Fini la prime pour les étudiants de licence ? Le débat qui divise",
  "format": "court",
  "rubrique": "societe",
  "driveId": "16yPL683Ys-E4M-f7oMNJgHPcNwfNIQ3l",
  "description": "",
  "url": ""
}
```

- `format` : `court` (vidéo verticale : Shorts, Fiers d'être nous, L'énigme, déclinaisons) ou `long` (16:9 : vidéo YouTube longue, enquête « Ce qu'on nous a fait croire »).
- `rubrique` : actualite, societe, culture, business ou tendance (le sport va en culture ou business). Obligatoire pour `court`.
- `driveId` : id du fichier dans le dossier Drive XADIKOA (le fichier doit être partagé « Tous les utilisateurs disposant du lien », comme pour Metricool).
- `description` : 1 ou 2 phrases, pour `long` seulement.
- `url` : facultatif (lien YouTube) ; la lecture se fait de toute façon depuis le fichier.
- `miniature.jpg` (facultatif) : couverture ; sinon une image est prise dans la vidéo.
- Fichier vide `remplacer` : renvoie la vidéo ; fichier vide `retirer` : la retire du site.

Un commit qui ne touche QUE `publication/videos/` déclenche la mise en ligne.
