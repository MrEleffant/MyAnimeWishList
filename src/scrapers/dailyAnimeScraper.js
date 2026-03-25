const puppeteer = require("puppeteer");

async function scrapeDailyAnimePlanning() {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    const currentDayKey = new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        day: "2-digit",
        month: "2-digit",
    }).format(new Date());

    await page.goto("https://anime-sama.to/planning/", {
        waitUntil: "networkidle2",
    });

    await page.waitForSelector(".planning-card");

    const scraped = await page.evaluate((dayKey) => {
        const rows = Array.from(document.querySelectorAll(".selectedRow, [id][class*='px-1'][class*='py-4']"));
        const rowForToday = rows.find((row) => {
            const dateText = row.querySelector("p")?.textContent?.trim() || "";
            return dateText.includes(dayKey);
        });

        const selectedRow = rowForToday || document.querySelector(".selectedRow") || rows[0] || document;
        const dayName =
            selectedRow.querySelector(".titreJours")?.textContent?.trim() || null;
        const dayDate =
            selectedRow.querySelector("p")?.textContent?.trim() || null;

        const extractCardsByType = (cardType) => {
            const cards = Array.from(
                selectedRow.querySelectorAll(`.planning-card[data-card-type="${cardType}"]`)
            );
            const entriesByTitle = new Map();

            cards.forEach((card) => {
                const title =
                    card.querySelector(".card-title")?.textContent?.trim() ||
                    card.getAttribute("data-title")?.trim() ||
                    null;

                if (!title) {
                    return;
                }

                const relativeLink = card.querySelector("a")?.getAttribute("href") || null;
                const link = relativeLink
                    ? new URL(relativeLink, window.location.origin).href
                    : null;
                const image = card.querySelector("img.card-image")?.getAttribute("src") || null;

                const infoTexts = Array.from(card.querySelectorAll(".card-info .info-text"))
                    .map((node) => node.textContent?.trim())
                    .filter(Boolean);

                const time = infoTexts[0] || null;
                const secondaryInfo = infoTexts[1] || null;

                const language =
                    card.getAttribute("data-carte-langue")?.trim() ||
                    card.querySelector(".flag-icon")?.getAttribute("title")?.trim() ||
                    null;

                const key = title.toLowerCase();
                if (!entriesByTitle.has(key)) {
                    entriesByTitle.set(key, {
                        title,
                        link,
                        image,
                        dayName,
                        dayDate,
                        season: cardType === "Anime" ? secondaryInfo : null,
                        cardType,
                        schedules: [],
                    });
                }

                const entry = entriesByTitle.get(key);
                if (!entry.season && secondaryInfo && cardType === "Anime") {
                    entry.season = secondaryInfo;
                }

                if (language || time) {
                    const exists = entry.schedules.some(
                        (schedule) =>
                            schedule.language === (language || null) &&
                            schedule.time === (time || null)
                    );

                    if (!exists) {
                        entry.schedules.push({
                            language: language || null,
                            time: time || null,
                        });
                    }
                }
            });

            return Array.from(entriesByTitle.values());
        };

        return {
            requestedDay: dayKey,
            dayName,
            dayDate,
            animes: extractCardsByType("Anime"),
            scans: extractCardsByType("Scan"),
        };
    }, currentDayKey);

    await browser.close();

    return scraped;
}

module.exports = scrapeDailyAnimePlanning;

if (require.main === module) {
    scrapeDailyAnimePlanning()
        .then((result) => {
            console.log("Planning journalier récupéré:", result.dayName, result.dayDate, `(cible ${result.requestedDay})`);
            console.log("Nombre d'animes:", result.animes.length);
            console.log("Nombre de scans:", result.scans.length);
        })
        .catch((error) => {
            console.error("Erreur pendant le scraping journalier:", error);
        });
}
