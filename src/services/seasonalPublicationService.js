const fs = require("fs/promises");
const path = require("path");
const {
    ChannelType,
    EmbedBuilder,
    ForumLayoutType,
    ThreadAutoArchiveDuration,
} = require("discord.js");

const config = require("../config/config.json");
const scrapeSeasonalAnime = require("../scrapers/seasonalAnimeScraper");
const { sleep } = require("../utils/sleep");
const { getAverageImageColor } = require("../utils/imageColor");
const {
    MAX_APPLIED_TAGS,
    sanitizeChannelName,
    getAnimeTagNames,
    buildForumAvailableTags,
    mergeForumAvailableTags,
} = require("../utils/forumTags");

async function readSeasonalData() {
    const dataPath = path.join(__dirname, "..", "data", "seasonal.json");
    const rawData = await fs.readFile(dataPath, "utf-8");
    return rawData.trim() ? JSON.parse(rawData) : {};
}

function formatList(value) {
    if (!Array.isArray(value) || value.length === 0) {
        return "N/A";
    }

    return value.join(", ");
}

async function createForumPost(seasonForumChannel, anime) {
    const embedColor = await getAverageImageColor(anime.image);

    const embed = new EmbedBuilder()
        .setTitle(anime.title || "Titre inconnu")
        .setColor(embedColor)
        .setDescription(anime.synopsis || "Pas de synopsis disponible.")
        .addFields(
            { name: "Date de sortie", value: anime.releaseDate || "N/A", inline: true },
            { name: "Épisodes", value: anime.episodes || "N/A", inline: true },
            { name: "Durée", value: anime.duration || "N/A", inline: true },
            { name: "Score", value: anime.score || "N/A", inline: true },
            { name: "Membres", value: anime.members || "N/A", inline: true },
            { name: "Genres", value: formatList(anime.genres), inline: false },
            { name: "Studios", value: formatList(anime.studios), inline: false },
            { name: "Source", value: anime.source || "N/A", inline: true },
            { name: "Themes", value: formatList(anime.themes), inline: false },
            { name: "Demographic", value: formatList(anime.demographics), inline: true }
        );

    if (anime.link) {
        embed.setURL(anime.link);
    }

    if (anime.image) {
        embed.setThumbnail(anime.image);
    }

    const availableTagsByName = new Map(
        (seasonForumChannel.availableTags || []).map((tag) => [tag.name.toLowerCase(), tag.id])
    );

    const appliedTags = getAnimeTagNames(anime)
        .map((tagName) => availableTagsByName.get(tagName.toLowerCase()))
        .filter(Boolean)
        .slice(0, MAX_APPLIED_TAGS);

    await seasonForumChannel.threads.create({
        name: (anime.title || "serie").slice(0, 100),
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        appliedTags,
        message: {
            embeds: [embed],
        },
    });
}

async function publishSeasonalForumIfNewSeason(client) {
    const isNewSeason = await scrapeSeasonalAnime();
    if (!isNewSeason) {
        return false;
    }

    const guild = await client.guilds.fetch(config.guild.id);
    const parentCategoryId = config.guild.seasonal.id;
    const seasonalData = await readSeasonalData();
    const seasonNames = Object.keys(seasonalData);
    const currentSeason = seasonNames[seasonNames.length - 1];

    if (!currentSeason) {
        return false;
    }

    const currentSeasonAnimes = seasonalData[currentSeason] || [];
    const seasonChannelName = sanitizeChannelName(currentSeason);

    let seasonForumChannel = guild.channels.cache.find(
        (channel) =>
            channel.parentId === parentCategoryId &&
            channel.name === seasonChannelName &&
            channel.type === ChannelType.GuildForum
    );

    if (!seasonForumChannel) {
        const availableTags = buildForumAvailableTags(currentSeasonAnimes);

        seasonForumChannel = await guild.channels.create({
            name: seasonChannelName,
            type: ChannelType.GuildForum,
            parent: parentCategoryId,
            topic: `Saison ${currentSeason}`,
            availableTags,
            defaultReactionEmoji: {
                emojiName: "🔥",
            },
            defaultAutoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
            defaultForumLayout: ForumLayoutType.GalleryView,
        });
    } else {
        const mergedTags = mergeForumAvailableTags(
            seasonForumChannel.availableTags,
            buildForumAvailableTags(currentSeasonAnimes)
        );

        await seasonForumChannel.edit({
            availableTags: mergedTags,
            defaultReactionEmoji: {
                emojiName: "🔥",
            },
            defaultAutoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
            defaultForumLayout: ForumLayoutType.GalleryView,
        });
    }

    const animesToPublish = [...currentSeasonAnimes].reverse();
    for (let index = 0; index < animesToPublish.length; index += 1) {
        await createForumPost(seasonForumChannel, animesToPublish[index]);

        if (index < animesToPublish.length - 1) {
            await sleep(1000);
        }
    }

    return true;
}

module.exports = {
    publishSeasonalForumIfNewSeason,
};
