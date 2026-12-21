// Met en ligne sur xadikoa.com (Sanity, page « Vidéos ») les vidéos déposées par Perpétue dans publication/videos/<adresse>/.
// La vidéo elle-même n'est PAS dans le dépôt : elle est téléchargée depuis le Google Drive du Génie Bulu
// (fichier partagé « Tous les utilisateurs disposant du lien »), puis envoyée à Sanity.
// Chaque dossier contient :
//   video.json — { titre, format: "court" | "long", rubrique (actu|actualite|societe|culture|business|tendance),
//                  driveId (id du fichier Google Drive), description?, url? (lien YouTube, facultatif), datePublication? }
//   miniature.jpg|png (facultatif) — couverture ; sinon une image est prise dans la vidéo
//   remplacer (fichier vide, facultatif) — renvoie la vidéo même si elle est déjà en ligne
//   retirer   (fichier vide, facultatif) — retire la vidéo du site
// Usage : SANITY_WRITE_TOKEN=... node scripts/publier-videos.mjs [dossier...]   (sans argument : tous les dossiers)
import { readFileSync, readdirSync, existsSync, statSync, lstatSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, resolve, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const base = resolve(root, '..', 'publication', 'videos')
const config = JSON.parse(readFileSync(resolve(root, 'config.json'), 'utf8'))
const token = process.env.SANITY_WRITE_TOKEN
const dryRun = process.argv.includes('--dry-run')
const host = `https://${config.projectId}.api.sanity.io/v${config.apiVersion}`
const RUBRIQUES = { actu: 'rubrique-actualite', actualite: 'rubrique-actualite', societe: 'rubrique-societe', culture: 'rubrique-culture', business: 'rubrique-business', tendance: 'rubrique-tendances', tendances: 'rubrique-tendances', sport: 'rubrique-culture' }
const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
const MAX = 150 * 1024 * 1024

if (!token && !dryRun) { console.error('✗ SANITY_WRITE_TOKEN manquant.'); process.exit(1) }
if (!existsSync(base)) { console.log('Aucun dossier publication/videos : rien à faire.'); process.exit(0) }
const lien = (p) => { try { return lstatSync(p).isSymbolicLink() } catch { return false } }
const fichier = (p) => existsSync(p) && !lien(p)
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const dossiers = (args.length ? args.map((a) => a.split('/').filter(Boolean).pop()) : readdirSync(base)).filter((d) => {
  if (!existsSync(join(base, d)) || !statSync(join(base, d)).isDirectory()) return false
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(d) || lien(join(base, d))) { console.log(`::warning::${d.replace(/[^A-Za-z0-9._-]/g, '?')} : nom de dossier non permis, ignoré`); return false }
  return true
})

const auth = { authorization: `Bearer ${token}` }
async function mutate(mutations) {
  if (dryRun) { console.log('  (simulation)', JSON.stringify(mutations).slice(0, 300)); return }
  const r = await fetch(`${host}/data/mutate/${config.dataset}?visibility=sync`, { method: 'POST', headers: { 'content-type': 'application/json', ...auth }, body: JSON.stringify({ mutations }) })
  const b = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Sanity a refusé (HTTP ${r.status}) : ${JSON.stringify(b.error || b)}`)
}
async function existant(id) {
  if (dryRun) return null
  const r = await fetch(`${host}/data/doc/${config.dataset}/${id}`, { headers: auth })
  const b = await r.json().catch(() => ({}))
  return (b.documents || [])[0] || null
}
async function envoyer(type, chemin, mime) {
  if (dryRun) return type + '-simulation'
  const r = await fetch(`${host}/assets/${type}/${config.dataset}?filename=${encodeURIComponent(chemin.split('/').pop())}`, { method: 'POST', headers: { 'content-type': mime, ...auth }, body: readFileSync(chemin) })
  const b = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Envoi refusé par Sanity (HTTP ${r.status}) : ${JSON.stringify(b.error || b)}`)
  return b.document._id
}
async function telecharger(driveId, dest) {
  if (!/^[A-Za-z0-9_-]{10,80}$/.test(driveId)) throw new Error('driveId invalide')
  const url = `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`
  const r = await fetch(url, { redirect: 'follow' })
  const type = r.headers.get('content-type') || ''
  if (!r.ok || type.includes('text/html')) throw new Error(`Google Drive refuse le téléchargement (HTTP ${r.status}, ${type}) : le fichier doit être partagé « Tous les utilisateurs disposant du lien ».`)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 100000) throw new Error('fichier téléchargé trop petit (' + buf.length + ' octets)')
  if (buf.length > MAX) throw new Error('vidéo de plus de 150 Mo : à compresser')
  writeFileSync(dest, buf)
  return buf.length
}
const sonde = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f]).toString())
const duree = (s) => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; return s >= 600 ? Math.round(s / 60) + ' min' : `${m}:${String(r).padStart(2, '0')}` }

let erreurs = 0
for (const d of dossiers) {
  const dir = join(base, d)
  const id = 'video-xdk-' + slugify(d)
  let tmp = null
  try {
    if (fichier(join(dir, 'retirer'))) { await mutate([{ delete: { id } }, { delete: { id: 'drafts.' + id } }]); console.log(`✓ Retirée du site : ${d}`); continue }
    if (!fichier(join(dir, 'video.json'))) { console.log(`- ${d} : pas de video.json, ignoré`); continue }
    const v = JSON.parse(readFileSync(join(dir, 'video.json'), 'utf8'))
    const manque = ['titre', 'format', 'driveId'].filter((k) => !v[k])
    if (manque.length) throw new Error('champs manquants : ' + manque.join(', '))
    const long = /^(long|episode|youtube|enquete)$/i.test(v.format)
    const rub = RUBRIQUES[slugify(v.rubrique || '').replace(/-/g, '')]
    if (!long && !rub) throw new Error('rubrique inconnue : ' + v.rubrique)
    const avant = await existant(id)
    const doc = {
      _id: id, _type: 'video', format: long ? 'episode' : 'short', titre: String(v.titre).replace(/\s*#shorts\b/ig, '').trim().slice(0, 120),
      datePublication: v.datePublication || avant?.datePublication || new Date().toISOString(), exemple: false, driveId: v.driveId,
    }
    if (long) doc.description = String(v.description || '').slice(0, 400)
    if (rub) doc.rubrique = { _type: 'reference', _ref: rub }
    if (v.url && /^https:\/\//.test(v.url)) doc.url = v.url
    const dejaLa = avant?.fichier?.asset && avant.driveId === v.driveId && !fichier(join(dir, 'remplacer'))
    if (dejaLa) {
      doc.fichier = avant.fichier; doc.duree = avant.duree; if (avant.miniature) doc.miniature = avant.miniature
    } else {
      tmp = mkdtempSync(join(tmpdir(), 'xdk-'))
      const mp4 = join(tmp, slugify(d) + '.mp4')
      const taille = await telecharger(v.driveId, mp4)
      const info = sonde(mp4)
      doc.duree = duree(+info.format.duration)
      doc.fichier = { _type: 'file', asset: { _type: 'reference', _ref: await envoyer('files', mp4, 'video/mp4') } }
      let mini = ['miniature.jpg', 'miniature.jpeg', 'miniature.png'].map((f) => join(dir, f)).find(fichier)
      if (!mini) { mini = join(tmp, 'miniature.jpg'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.min(3, +info.format.duration / 3)), '-i', mp4, '-frames:v', '1', '-q:v', '3', mini]) }
      doc.miniature = { _type: 'image', asset: { _type: 'reference', _ref: await envoyer('images', mini, extname(mini) === '.png' ? 'image/png' : 'image/jpeg') } }
      console.log(`  vidéo envoyée : ${(taille / 1048576).toFixed(1)} Mo, ${doc.duree}`)
    }
    await mutate([{ createOrReplace: doc }, { delete: { id: 'drafts.' + id } }])
    console.log(`✓ En ligne (page Vidéos) : ${doc.titre}`)
  } catch (e) { erreurs++; console.error(`✗ ${d} : ${e.message}`) }
  finally { if (tmp) rmSync(tmp, { recursive: true, force: true }) }
}
process.exit(erreurs ? 1 : 0)
