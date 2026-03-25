const MAX_FORUM_TAGS = 20;
const MAX_APPLIED_TAGS = 5;

function sanitizeChannelName(value) {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 90);
}

function normalizeTagName(value) {
    return String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 20);
}

function getAnimeTagNames(anime) {
    const values = [
        ...(Array.isArray(anime.genres) ? anime.genres : []),
        ...(Array.isArray(anime.themes) ? anime.themes : []),
    ]
        .map(normalizeTagName)
        .filter(Boolean);

    return [...new Set(values.map((value) => value.toLowerCase()))].map(
        (lowerValue) => values.find((value) => value.toLowerCase() === lowerValue)
    );
}

function buildForumAvailableTags(animes) {
    const orderedUnique = [];
    const seen = new Set();

    for (const anime of animes) {
        for (const tagName of getAnimeTagNames(anime)) {
            const key = tagName.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                orderedUnique.push(tagName);
            }

            if (orderedUnique.length >= MAX_FORUM_TAGS) {
                return orderedUnique.map((name) => ({ name, moderated: false }));
            }
        }
    }

    return orderedUnique.map((name) => ({ name, moderated: false }));
}

module.exports = {
    MAX_APPLIED_TAGS,
    sanitizeChannelName,
    getAnimeTagNames,
    buildForumAvailableTags,
};
