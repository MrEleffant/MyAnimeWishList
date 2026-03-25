const puppeteer = require("puppeteer");
const fs = require("fs/promises");
const path = require("path");

async function scrapeSeasonalAnime() {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    const outputPath = path.join(__dirname, "..", "data", "seasonal.json");
    let existingData = {};

    page.on("console", (message) => {
        console.log("[PAGE]", message.text());
    });

    await page.goto("https://myanimelist.net/anime/season", {
        waitUntil: "networkidle2",
    });

    const currentSeason = await page
        .$eval("a.on", (element) => element.textContent?.trim() || "Saison inconnue")
        .catch(() => "Saison inconnue");

    try {
        const existingRaw = await fs.readFile(outputPath, "utf-8");
        existingData = existingRaw.trim() ? JSON.parse(existingRaw) : {};
    } catch (error) {
        if (error.code !== "ENOENT") {
            await browser.close();
            throw error;
        }
    }

    if (existingData[currentSeason]) {
        console.log("Saison détectée:", currentSeason);
        console.log("Cette saison est déjà présente dans seasonal.json, scraping ignoré.");
        await browser.close();
        return false;
    }

    await page.waitForSelector(".seasonal-anime-list");

    const results = await page.evaluate(() => {
        const results = [];

        const getPropertyItems = (animeElement, captions) => {
            const properties = animeElement.querySelectorAll(".properties .property");
            for (const property of properties) {
                const caption = property.querySelector(".caption")?.textContent?.trim().toLowerCase();
                if (!caption) {
                    continue;
                }

                if (!captions.some((value) => caption === value)) {
                    continue;
                }

                const items = Array.from(property.querySelectorAll(".item"))
                    .map((item) => item.textContent?.trim())
                    .filter(Boolean);

                if (items.length > 0) {
                    return items;
                }

                const fallbackText = property.textContent
                    ?.replace(property.querySelector(".caption")?.textContent || "", "")
                    .trim();

                return fallbackText ? [fallbackText] : [];
            }

            return [];
        };

        const sections = document.querySelectorAll(".seasonal-anime-list");

        sections.forEach((section) => {
            const animes = section.querySelectorAll(".seasonal-anime");


            animes.forEach((anime) => {
                const infoItems = anime.querySelectorAll(".prodsrc .info .item");
                const releaseDate = infoItems[0]?.textContent?.trim() || null;
                const episodes =
                    infoItems[1]?.querySelector("span:first-child")?.textContent?.trim() || null;
                const duration =
                    infoItems[1]?.querySelector("span:last-child")?.textContent?.trim() || null;

                const title =
                    anime.querySelector(".title-text a")?.innerText || null;

                const link =
                    anime.querySelector(".title-text a")?.href || null;

                const imageElement = anime.querySelector("img");
                const image =
                    imageElement?.getAttribute("src") ||
                    imageElement?.getAttribute("data-src") ||
                    imageElement?.getAttribute("srcset")?.split(",")[0]?.trim().split(" ")[0] ||
                    imageElement?.getAttribute("data-srcset")?.split(",")[0]?.trim().split(" ")[0] ||
                    null;

                const score =
                    anime.querySelector(".score")?.innerText || null;

                const members =
                    anime.querySelector(".member")?.innerText || null;

                const synopsis =
                    anime.querySelector(".preline")?.innerText || null;

                const genres = Array.from(anime.querySelectorAll(".genres .genre a"))
                    .map((genre) => genre.textContent?.trim())
                    .filter(Boolean);

                const studios = getPropertyItems(anime, ["studio", "studios"]);
                const source = getPropertyItems(anime, ["source"])[0] || null;
                const themes = getPropertyItems(anime, ["theme", "themes"]);
                const demographics = getPropertyItems(anime, ["demographic", "demographics"]);

                results.push({
                    releaseDate,
                    episodes,
                    duration,
                    title,
                    link,
                    image,
                    score,
                    members,
                    synopsis,
                    genres,
                    studios,
                    source,
                    themes,
                    demographics,
                });
            });
        });

        return results;
    });

    const payload = {
        ...existingData,
        [currentSeason]: results,
    };

    await fs.writeFile(outputPath, JSON.stringify(payload, null, 2), "utf-8");

    await browser.close();

    return true;
}

module.exports = scrapeSeasonalAnime;

if (require.main === module) {
    scrapeSeasonalAnime()
        .then((isNewSeason) => {
            console.log("Nouvelle saison:", isNewSeason);
        })
        .catch((error) => {
            console.error("Erreur pendant le scraping:", error);
        });
}