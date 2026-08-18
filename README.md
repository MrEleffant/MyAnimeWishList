# MyAnimeWishList

Bot Discord pour suivre automatiquement :
- les nouvelles saisons d'anime (MyAnimeList),
- le planning journalier anime + scans (Anime-Sama),
- avec publication dans des salons Discord configurés.

## Invitation Discord

Rejoins le serveur ici :

https://discord.gg/4uEdknK2Kj

## Fonctionnalités

- Scraping saisonnier depuis MyAnimeList.
- Création d'un salon forum par saison.
- Création d'un post forum par anime avec embed enrichi.
- Tags forum automatiques (genres + themes).
- Réaction par défaut 🔥 sur le forum saisonnier.
- Vue forum en galerie + archivage par défaut à 1 semaine.
- Scraping journalier depuis Anime-Sama (jour courant).
- Publication d'un embed par anime dans `config.guild.planing.anime`.
- Publication d'un embed par scan dans `config.guild.planing.scan`.
- Couleur d'embed basée sur la couleur moyenne de l'image.
- Activité du bot mise à jour toutes les minutes avec un anime aléatoire de la DB saisonnière.
- Exécution au démarrage + cron quotidien à 08:00 (Europe/Paris).

## Sources scrapées

- Saisonnier : https://myanimelist.net/anime/season
- Journalier (anime + scans) : https://anime-sama.to/planning/

## Structure

```text
index.js
src/
	config/
		config.json
	data/
		seasonal.json
	scrapers/
		seasonalAnimeScraper.js
		dailyAnimeScraper.js
	services/
		animeService.js
		seasonalPublicationService.js
		dailyPublicationService.js
		activityService.js
	utils/
		imageColor.js
		forumTags.js
		sleep.js
```

## Prérequis

- Node.js 18+ (recommandé : Node.js 20+)
- Un bot Discord avec permissions adaptées :
	- Gérer les salons
	- Créer des fils/posts
	- Envoyer des messages
	- Intégrer des liens
- Sur Linux/ARM ou en environnement serveur, Chrome/Chromium système peut être utilisé automatiquement.
- Si besoin, renseigne `PUPPETEER_EXECUTABLE_PATH` ou `CHROME_BIN` pour forcer un navigateur précis.

## Installation

```bash
npm install
```

## Configuration

### 1) Variables d'environnement

Crée un fichier `.env` à la racine :

```env
token=TON_BOT_TOKEN_DISCORD
```

### 2) Configuration Discord

Édite `src/config/config.json` :

```json
{
	"guild": {
		"id": "ID_DU_SERVEUR",
		"seasonal": {
			"id": "ID_DE_LA_CATEGORIE_FORUM_SAISON"
		},
		"planing": {
			"anime": "ID_DU_SALON_PLANNING_ANIME",
			"scan": "ID_DU_SALON_PLANNING_SCAN"
		}
	}
}
```

## Lancement

```bash
node index.js
```

Au démarrage, le bot :
- tente une update saisonnière,
- publie le planning journalier anime + scans,
- démarre le cron quotidien à 08:00,
- met à jour l'activité toutes les minutes.

## Notes

- Le scraping journalier n'écrit pas de base locale (publication directe).
- Le scraping saisonnier met à jour `src/data/seasonal.json`.
