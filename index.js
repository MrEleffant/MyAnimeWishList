require('dotenv').config();

const cron = require('node-cron');
const { Client, GatewayIntentBits } = require('discord.js');
const {
    publishSeasonalForumIfNewSeason,
    publishDailyPlanningPosts,
} = require('./src/services/animeService');
const { startActivityRotation } = require('./src/services/activityService');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function runPlanningUpdates() {
    try {
        const hasPublished = await publishSeasonalForumIfNewSeason(client);
        console.log('Publication saisonnière effectuée :', hasPublished);
    } catch (error) {
        console.error('Erreur publication saisonnière :', error);
    }

    try {
        const hasPublishedDaily = await publishDailyPlanningPosts(client);
        console.log('Publication journalière effectuée :', hasPublishedDaily);
    } catch (error) {
        console.error('Erreur publication journalière :', error);
    }
}

client.once('ready', async () => {
	console.log(`Ready! Logged in as ${client.user.tag}`);

    await runPlanningUpdates();

    cron.schedule('0 8 * * *', () => {
        runPlanningUpdates().catch((error) => {
            console.error('Erreur cron planning :', error);
        });
    }, {
        timezone: 'Europe/Paris',
    });
    console.log('Cron planning activé : tous les jours à 08:00 (Europe/Paris)');

    startActivityRotation(client, 60000);
});

client.login(process.env.token);
