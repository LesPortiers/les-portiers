# Les Portiers

Page d'accueil minimaliste **LES PORTIERS** (`lesportiers.fr`) en direction artistique Minecraft.

## Fichiers
- `index.html` — Page d'accueil
- `styles.css` — Style pixel / Minecraft (ciel, nuages, colline, sol en herbe/terre/pierre, bouton)
- `script.js` — Interaction "Toquer à la porte" + splash texts aléatoires
- `favicon.svg` — Icône pixel porte
- `vercel.json` — Configuration statique prête pour Vercel

## Déploiement sur Vercel
1. Importer ce repo GitHub dans [Vercel](https://vercel.com/new).
2. Laisser **Framework Preset** sur `Other` (site statique, aucune étape de build).
3. Cliquer sur **Deploy**.
4. Dans **Settings → Domains**, ajouter `lesportiers.fr` (et `www.lesportiers.fr`).
5. Configurer les DNS chez Dynadot :
   - **A** `@` → `76.76.21.21`
   - **CNAME** `www` → `cname.vercel-dns.com`
