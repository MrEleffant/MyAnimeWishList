const fs = require("fs");
const puppeteer = require("puppeteer");

const SYSTEM_BROWSER_PATHS = process.platform === "win32"
    ? [
        process.env.PROGRAMFILES ? `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe` : null,
        process.env["PROGRAMFILES(X86)"] ? `${process.env["PROGRAMFILES(X86)"]}\\Google\\Chrome\\Application\\chrome.exe` : null,
        process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe` : null,
        process.env.PROGRAMFILES ? `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe` : null,
        process.env["PROGRAMFILES(X86)"] ? `${process.env["PROGRAMFILES(X86)"]}\\Microsoft\\Edge\\Application\\msedge.exe` : null,
    ]
    : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
        ]
        : [
            "/usr/bin/google-chrome-stable",
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/snap/bin/chromium",
        ];

function getBrowserExecutablePath() {
    const configuredPath = process.env.PUPPETEER_EXECUTABLE_PATH || process.env.CHROME_BIN;

    if (configuredPath && fs.existsSync(configuredPath)) {
        return configuredPath;
    }

    for (const candidatePath of SYSTEM_BROWSER_PATHS) {
        if (candidatePath && fs.existsSync(candidatePath)) {
            return candidatePath;
        }
    }

    return null;
}

async function launchBrowser() {
    const executablePath = getBrowserExecutablePath();
    const launchOptions = {
        headless: true,
        args: process.platform === "linux"
            ? ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
            : [],
    };

    if (executablePath) {
        launchOptions.executablePath = executablePath;
    }

    return puppeteer.launch(launchOptions);
}

module.exports = {
    getBrowserExecutablePath,
    launchBrowser,
};