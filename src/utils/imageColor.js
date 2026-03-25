const sharp = require("sharp");

const DEFAULT_EMBED_COLOR = 0x5865f2;
const imageColorCache = new Map();

async function getAverageImageColor(imageUrl) {
    if (!imageUrl) {
        return DEFAULT_EMBED_COLOR;
    }

    if (imageColorCache.has(imageUrl)) {
        return imageColorCache.get(imageUrl);
    }

    try {
        const response = await fetch(imageUrl);
        if (!response.ok) {
            throw new Error(`Impossible de télécharger l'image (${response.status})`);
        }

        const imageBuffer = Buffer.from(await response.arrayBuffer());
        const stats = await sharp(imageBuffer).stats();
        const red = Math.round(stats.channels[0]?.mean ?? 88);
        const green = Math.round(stats.channels[1]?.mean ?? 101);
        const blue = Math.round(stats.channels[2]?.mean ?? 242);
        const color = (red << 16) + (green << 8) + blue;

        imageColorCache.set(imageUrl, color);
        return color;
    } catch {
        imageColorCache.set(imageUrl, DEFAULT_EMBED_COLOR);
        return DEFAULT_EMBED_COLOR;
    }
}

module.exports = {
    DEFAULT_EMBED_COLOR,
    getAverageImageColor,
};
