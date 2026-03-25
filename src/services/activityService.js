const fs = require("fs/promises");
const path = require("path");
const { ActivityType } = require("discord.js");

const seasonalDataPath = path.join(__dirname, "..", "data", "seasonal.json");

async function getRandomAnimeTitleFromDb() {
    try {
        const raw = await fs.readFile(seasonalDataPath, "utf-8");
        const data = raw.trim() ? JSON.parse(raw) : {};
        const seasons = Object.values(data);
        const animes = seasons.flatMap((seasonList) =>
            Array.isArray(seasonList) ? seasonList : []
        );

        if (animes.length === 0) {
            return null;
        }

        const randomIndex = Math.floor(Math.random() * animes.length);
        return animes[randomIndex]?.title || null;
    } catch (error) {
        console.error("Erreur lecture seasonal.json :", error);
        return null;
    }
}

async function setRandomAnimeActivity(client) {
    const randomAnimeTitle = await getRandomAnimeTitleFromDb();
    const activityLabel = randomAnimeTitle ? randomAnimeTitle : "Anime";

    client.user.setActivity(activityLabel, { type: ActivityType.Watching });
}

function startActivityRotation(client, intervalMs = 60000) {
    setRandomAnimeActivity(client).catch((error) => {
        console.error("Erreur mise à jour activité :", error);
    });

    setInterval(() => {
        setRandomAnimeActivity(client).catch((error) => {
            console.error("Erreur mise à jour activité :", error);
        });
    }, intervalMs);
}

module.exports = {
    setRandomAnimeActivity,
    startActivityRotation,
};
