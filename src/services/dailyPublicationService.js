const {
    ChannelType,
    EmbedBuilder,
    ForumLayoutType,
    ThreadAutoArchiveDuration,
} = require("discord.js");

const config = require("../config/config.json");
const scrapeDailyAnimePlanning = require("../scrapers/dailyAnimeScraper");
const { sleep } = require("../utils/sleep");
const { getAverageImageColor } = require("../utils/imageColor");
const {
    MAX_APPLIED_TAGS,
    getAnimeTagNames,
    buildForumAvailableTags,
    mergeForumAvailableTags,
} = require("../utils/forumTags");

const animeGenresCache = new Map();

function getAnimeCatalogLink(animeLink) {
    if (!animeLink) {
        return null;
    }

    try {
        const parsed = new URL(animeLink);
        const match = parsed.pathname.match(/^\/catalogue\/[^/]+/i);
        if (!match) {
            return animeLink;
        }

        return `${parsed.origin}${match[0]}/`;
    } catch {
        return animeLink;
    }
}

function normalizeThreadTitle(value) {
    return String(value || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

async function collectForumThreads(planningForum) {
    const threads = [];

    const activeThreads = await planningForum.threads.fetchActive();
    threads.push(...activeThreads.threads.values());

    const archivedThreads = await planningForum.threads.fetchArchived({ limit: 100 });
    threads.push(...archivedThreads.threads.values());

    return threads;
}

async function findExistingForumThread(planningForum, animeTitle) {
    const targetTitle = normalizeThreadTitle(animeTitle);

    if (!targetTitle) {
        return null;
    }

    const threads = await collectForumThreads(planningForum);

    return threads.find((thread) => {
        const threadTitle = normalizeThreadTitle(thread.name);
        return (
            threadTitle === targetTitle ||
            threadTitle.startsWith(targetTitle) ||
            targetTitle.startsWith(threadTitle)
        );
    }) || null;
}

async function fetchAnimeGenres(animeLink) {
    const catalogLink = getAnimeCatalogLink(animeLink);

    if (!catalogLink) {
        return [];
    }

    if (animeGenresCache.has(catalogLink)) {
        return animeGenresCache.get(catalogLink);
    }

    try {
        const response = await fetch(catalogLink, { headers: { "User-Agent": "Mozilla/5.0" } });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();
        const text = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<\/(p|div|h\d|br|li|section|article|header|footer)>/gi, "\n")
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&nbsp;/g, " ")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"');

        const lines = text
            .split(/\r?\n/)
            .map((line) => line.replace(/\s+/g, " ").trim())
            .filter(Boolean);

        const genresIndex = lines.findIndex((line) => /^genres?$/i.test(line));
        let genreText = null;

        if (genresIndex >= 0) {
            const collected = [];
            for (let index = genresIndex + 1; index < lines.length; index += 1) {
                const line = lines[index];
                if (/^(anime|manga)$/i.test(line)) {
                    break;
                }

                if (line) {
                    collected.push(line);
                }
            }

            genreText = collected.join(" ");
        }

        const genres = genreText
            ? genreText
                .split(/\s[-–—]\s|,/)
                  .map((genre) => genre.trim())
                  .filter(Boolean)
            : [];

        animeGenresCache.set(catalogLink, genres);
        return genres;
    } catch {
        animeGenresCache.set(catalogLink, []);
        return [];
    }
}

async function getOrCreatePlanningForum(guild, availableTags = []) {
    const configuredPlanningId = config.guild.planing?.["anime-sama"];
    const fallbackCategoryId = config.guild.planing?.anime;

    if (!configuredPlanningId && !fallbackCategoryId) {
        throw new Error("La catégorie planing > anime-sama est introuvable dans la configuration.");
    }

    const configuredChannel = configuredPlanningId
        ? await guild.channels.fetch(configuredPlanningId).catch(() => null)
        : null;

    let planningForum = configuredChannel?.type === ChannelType.GuildForum ? configuredChannel : null;
    let parentCategoryId = null;

    if (configuredChannel?.type === ChannelType.GuildCategory) {
        parentCategoryId = configuredChannel.id;
    } else if (configuredChannel && configuredChannel.type !== ChannelType.GuildForum) {
        throw new Error(
            "config.guild.planing.anime-sama doit pointer vers une catégorie ou un forum Discord."
        );
    }

    if (!parentCategoryId && fallbackCategoryId) {
        const fallbackCategory = await guild.channels.fetch(fallbackCategoryId).catch(() => null);
        if (fallbackCategory?.type === ChannelType.GuildCategory) {
            parentCategoryId = fallbackCategory.id;
        }
    }

    if (!planningForum && parentCategoryId) {
        planningForum = guild.channels.cache.find(
            (channel) =>
                channel.parentId === parentCategoryId &&
                channel.name === "anime-sama" &&
                channel.type === ChannelType.GuildForum
        ) || null;
    }

    if (!planningForum) {
        if (!parentCategoryId) {
            throw new Error(
                "Impossible de créer le forum anime-sama: aucune catégorie parent valide n'a été trouvée."
            );
        }

        planningForum = await guild.channels.create({
            name: "anime-sama",
            type: ChannelType.GuildForum,
            parent: parentCategoryId,
            topic: "Planning journalier Anime-Sama",
            availableTags,
            defaultAutoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
            defaultForumLayout: ForumLayoutType.GalleryView,
        });
    } else {
        planningForum = await planningForum.edit({
            availableTags: mergeForumAvailableTags(planningForum.availableTags, availableTags),
            defaultAutoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
            defaultForumLayout: ForumLayoutType.GalleryView,
        });
    }

    return planningForum;
}

async function createForumPost(planningForum, entry) {
    const embedColor = await getAverageImageColor(entry.image);
    const animeGenres = Array.isArray(entry.genres) && entry.genres.length > 0
        ? entry.genres
        : await fetchAnimeGenres(entry.link);
    const availableTagsByName = new Map(
        (planningForum.availableTags || []).map((tag) => [String(tag.name || "").toLowerCase(), tag.id])
    );
    const appliedTags = getAnimeTagNames({ genres: animeGenres })
        .map((tagName) => availableTagsByName.get(String(tagName || "").toLowerCase()))
        .filter(Boolean)
        .slice(0, MAX_APPLIED_TAGS);

    const embeds = (Array.isArray(entry.releases) ? entry.releases : []).map((release, index) => {
        const embed = new EmbedBuilder()
            .setTitle(index === 0 ? entry.title || "Titre inconnu" : `${entry.title || "Titre inconnu"} - sortie ${index + 1}`)
            .setColor(embedColor)
            .addFields(
                {
                    name: "Jour",
                    value: [entry.dayName, entry.dayDate].filter(Boolean).join(" ") || "N/A",
                    inline: true,
                },
                {
                    name: "Heure de sortie",
                    value: release.time || "N/A",
                    inline: true,
                },
                {
                    name: "Saison",
                    value: release.season || "N/A",
                    inline: true,
                },
                {
                    name: "Version",
                    value: release.language || "N/A",
                    inline: true,
                },
                {
                    name: "Genres",
                    value: animeGenres.length > 0 ? animeGenres.join(", ") : "N/A",
                    inline: false,
                },
                {
                    name: "Lien",
                    value: release.link ? `[Ouvrir l'anime](${release.link})` : entry.link ? `[Ouvrir l'anime](${entry.link})` : "N/A",
                    inline: false,
                }
            )
        ;

        const releaseLink = release.link || entry.link;
        if (releaseLink) {
            embed.setURL(releaseLink);
        }

        if (entry.image) {
            embed.setImage(entry.image);
        }

        if (release.languageIcon) {
            embed.setThumbnail(release.languageIcon);
        }

        return embed;
    });

    if (embeds.length === 0) {
        return;
    }

    const existingThread = await findExistingForumThread(planningForum, entry.title);
    let thread = existingThread;

    if (thread) {
        if (thread.archived) {
            await thread.setArchived(false);
        }

        if (appliedTags.length > 0 && typeof thread.setAppliedTags === "function") {
            await thread.setAppliedTags(appliedTags);
        }

        await thread.send({ embeds: [embeds[0]] });
    } else {
        thread = await planningForum.threads.create({
            name: (entry.title || "Titre inconnu").slice(0, 100),
            autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
            appliedTags,
            message: {
                embeds: [embeds[0]],
            },
        });
    }

    for (let index = 1; index < embeds.length; index += 1) {
        await thread.send({ embeds: [embeds[index]] });
    }
}

async function publishEntries(entries, planningForum) {
    for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        await createForumPost(planningForum, entry);

        if (index < entries.length - 1) {
            await sleep(1000);
        }
    }
}

async function publishDailyPlanningPosts(client) {
    const scraped = await scrapeDailyAnimePlanning();
    const animes = Array.isArray(scraped.animes) ? scraped.animes : [];

    if (animes.length === 0) {
        return false;
    }

    const enrichedAnimes = await Promise.all(
        animes.map(async (entry) => ({
            ...entry,
            genres: await fetchAnimeGenres(entry.link),
        }))
    );

    const guild = await client.guilds.fetch(config.guild.id);
    const planningTags = buildForumAvailableTags(enrichedAnimes);
    const planningForum = await getOrCreatePlanningForum(guild, planningTags);

    if (!planningForum || planningForum.type !== ChannelType.GuildForum) {
        throw new Error("Le forum Anime-Sama introuvable ou invalide.");
    }

    const entriesToPublish = [...enrichedAnimes].reverse();
    await publishEntries(entriesToPublish, planningForum);

    return true;
}

module.exports = {
    publishDailyPlanningPosts,
};
