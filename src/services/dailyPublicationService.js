const { EmbedBuilder } = require("discord.js");

const config = require("../config/config.json");
const scrapeDailyAnimePlanning = require("../scrapers/dailyAnimeScraper");
const { sleep } = require("../utils/sleep");
const { getAverageImageColor } = require("../utils/imageColor");

function formatDailySchedules(schedules) {
    if (!Array.isArray(schedules) || schedules.length === 0) {
        return "N/A";
    }

    return schedules
        .map((schedule) => `${schedule.language || "?"} - ${schedule.time || "?"}`)
        .join("\n");
}

async function publishEntries(entries, channel, kindLabel) {
    for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        const embedColor = await getAverageImageColor(entry.image);

        const embed = new EmbedBuilder()
            .setTitle(entry.title || "Titre inconnu")
            .setColor(embedColor)
            .addFields(
                {
                    name: "Jour",
                    value: [entry.dayName, entry.dayDate].filter(Boolean).join(" ") || "N/A",
                    inline: true,
                },
                {
                    name: kindLabel === "Anime" ? "Saison" : "Type",
                    value: kindLabel === "Anime" ? entry.season || "N/A" : "Scan",
                    inline: true,
                },
                { name: "Planning", value: formatDailySchedules(entry.schedules), inline: false },
                {
                    name: "Lien",
                    value: entry.link ? `[Ouvrir la fiche](${entry.link})` : "N/A",
                    inline: false,
                }
            )
            .setFooter({ text: `Planning journalier Anime-Sama - ${kindLabel}` });

        if (entry.link) {
            embed.setURL(entry.link);
        }

        if (entry.image) {
            embed.setImage(entry.image);
        }

        await channel.send({ embeds: [embed] });

        if (index < entries.length - 1) {
            await sleep(1000);
        }
    }
}

async function publishDailyPlanningPosts(client) {
    const scraped = await scrapeDailyAnimePlanning();
    const animes = Array.isArray(scraped.animes) ? scraped.animes : [];
    const scans = Array.isArray(scraped.scans) ? scraped.scans : [];

    if (animes.length === 0 && scans.length === 0) {
        return false;
    }

    const guild = await client.guilds.fetch(config.guild.id);
    const animePlanningChannelId = config.guild.planing?.anime;
    const scanPlanningChannelId = config.guild.planing?.scan;
    const animePlanningChannel = await guild.channels.fetch(animePlanningChannelId);
    const scanPlanningChannel = await guild.channels.fetch(scanPlanningChannelId);

    if (!animePlanningChannel || typeof animePlanningChannel.send !== "function") {
        throw new Error("Salon planning anime introuvable ou non textuel.");
    }

    if (!scanPlanningChannel || typeof scanPlanningChannel.send !== "function") {
        throw new Error("Salon planning scan introuvable ou non textuel.");
    }

    await publishEntries(animes, animePlanningChannel, "Anime");
    await publishEntries(scans, scanPlanningChannel, "Scan");

    return true;
}

module.exports = {
    publishDailyPlanningPosts,
};
