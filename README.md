# DarFlow

DarFlow aide un foyer à organiser ses courses, les achats à ramener, ses repas et ses rappels. Les exemples proposés au premier lancement peuvent être modifiés ou supprimés.

## Démarrer

Prérequis · Node.js 20.19+ ou 22.12+ et npm.

```sh
npm ci
npm run dev
```

Ouvrez [DarFlow en développement](http://localhost:5173). Le projet utilise React, Vite, TypeScript, Tailwind CSS, Lucide React, Motion et React Router.

## Vérifier et essayer le mode hors connexion

```sh
npm run typecheck
npm run build
npm run preview
```

Ouvrez [le build de production](http://localhost:4173) une première fois en ligne. Une fois le service worker actif, vous pouvez recharger et continuer à travailler hors connexion. Sur smartphone, servez le dossier `dist` via HTTPS et installez DarFlow depuis le menu du navigateur ou l’action « Ajouter à l’écran d’accueil » sur iOS. Configurez votre hébergeur pour servir `index.html` sur les routes de l’application.

Chaque navigateur garde une copie locale des données. Sans foyer partagé, les données appartiennent à l’appareil et à l’origine utilisés. Les rappels s’affichent lorsque DarFlow est ouvert.

## Déploiement GitHub Pages

[DarFlow](https://kamal-sidki.github.io/darflow/) est publié directement depuis ce dépôt. Le [workflow GitHub Pages](.github/workflows/pages.yml) compile et publie l’application à chaque mise à jour de `main`. Le build utilise les variables de dépôt `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` pour retrouver le même foyer partagé.

## Activer un foyer partagé

1. Dans un projet Supabase dédié, appliquez la [migration SQL](supabase/migrations/202612180001_household_sync.sql) et activez les connexions anonymes dans Authentication. Elles identifient chaque appareil sans demander d’adresse e-mail.
2. Copiez [.env.example](.env.example) vers `.env.local`. Renseignez l’URL du projet et la clé publique `sb_publishable_…`. Les clés privilégiées doivent rester côté serveur.
3. Recompilez et publiez le build GitHub Pages. Sans configuration, DarFlow conserve son fonctionnement local.
4. Sur le téléphone dont vous voulez conserver les listes, ouvrez **Paramètres** → **Foyer partagé** → **Créer un foyer partagé** → **Inviter un téléphone**. Ouvrez le lien sur l’autre appareil et confirmez. L’invitation est utilisable une fois pendant 20 minutes. Le second appareil récupère le contenu du foyer partagé après confirmation du remplacement de ses données locales.

Les modifications faites hors connexion sont transmises au retour du réseau. DarFlow fusionne les modifications distinctes et conserve les suppressions déjà synchronisées. Si le même champ est modifié sur deux appareils, la dernière modification envoyée l’emporte. Chaque appareil conserve ses propres rappels masqués du jour. Pour réassocier un appareil dont le stockage a été effacé, envoyez-lui une nouvelle invitation depuis un appareil encore relié.

## Notifications push

Dans **Paramètres → Notifications sur ce téléphone**, activez les notifications et utilisez **Envoyer un test**. Faites cette opération sur chaque téléphone relié. Sur iPhone, ouvrez DarFlow depuis son icône sur l’écran d’accueil. Les rappels sans heure partent à 9 h dans le fuseau horaire enregistré par l’appareil. Le texte des listes et des rappels reste dans DarFlow.

Le serveur utilise la migration `push_notifications` et la fonction `darflow-push`. Après les avoir déployées, planifiez l’envoi chaque minute dans Supabase Cron avec `select darflow.push_tick('https://<projet>.supabase.co/functions/v1/darflow-push')`. La fonction crée sa paire VAPID au premier abonnement et conserve la clé privée dans le schéma privé `darflow`. Chaque abonnement est rattaché à un membre du foyer.

## Modifier le projet

Les écrans et leurs composants métier vivent dans `src/pages` et `src/features`. Le service `src/services/household.ts` centralise la copie locale et sa dernière version partagée. `src/services/supabaseSync.ts` contient le client du foyer partagé. Les écritures distantes vérifient la révision avant de valider une modification.

La navigation et les formulaires sont en français. Le document définit `lang` et `dir`, la mise en page utilise des propriétés CSS logiques et les dates passent par `Intl`. Une future traduction pourra déplacer les libellés dans un catalogue de messages.

Les visuels ont été générés avec l’outil ImageGen intégré. Les JPEG sont dans [public/media](public/media).

<details>
<summary>Prompts des visuels</summary>

> Create one photographic hero asset for DarFlow, a premium warm minimalist Moroccan household organizer. Editorial lifestyle still life, landscape 3:2. A natural beige canvas grocery tote full of a small baguette in a paper sleeve, a bunch of leafy greens, a few ripe tomatoes, on the RIGHT two-thirds of a matte deep forest green studio backdrop (#294D3B), with dark green shadows all around edges to integrate into a dark green web panel, especially left edge. Handle loosely folded, table at bottom. Warm light from upper right, tactile editorial photography, muted olive, weathered tan and warm red highlights. Tightly framed large hero subject, natural proportion, no logos no text no graphics no people. Single photograph.

> A single 3-panel horizontal photographic contact sheet, landscape aspect 3:2, with THREE equal-width side by side vertical panels, no gaps, absolutely no text. For a premium Moroccan domestic meal planning app. Left third: overhead photograph of reddish Moroccan harira with chickpeas and coriander in a shallow sand colored ceramic bowl on beige linen. Middle third: overhead photograph of Moroccan chicken tagine with golden braised chicken, olives, preserved lemon and coriander on a green ceramic plate. Right third: overhead photograph of Moroccan lunch box with rice and roast chicken strips and colorful vegetables in a rectangular cream container. Each dish independently centered in its own panel halfway down, close crop, highest editorial food photography quality, natural light, soft muted warm colors and light stone surface, appetizing. Hard boundaries at exactly one third and two thirds so it can be cropped.

</details>
