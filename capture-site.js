
const { chromium } = require("playwright");
const fs = require("fs");
const readline = require("readline");

const START_URL =
    "https://necalumni.nec.edu.in/database-management/";

const OUTPUT = "website-screenshots";
const MAX_PAGES = 100;

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function main() {
    fs.mkdirSync(OUTPUT, { recursive: true });

    const browser = await chromium.launch({
        headless: false
    });

    const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        deviceScaleFactor: 1
    });

    const page = await context.newPage();
    const origin = new URL(START_URL).origin;

    await page.goto(START_URL, {
        waitUntil: "domcontentloaded"
    });

    console.log("\nLogin to your website if required.");

    await new Promise(resolve => {
        rl.question(
            "After login, press ENTER here to start capturing...",
            resolve
        );
    });

    const queue = [page.url()];
    const visited = new Set();
    let count = 0;

    while (queue.length && count < MAX_PAGES) {
        const url = queue.shift();

        if (visited.has(url)) continue;
        visited.add(url);

        try {
            console.log("Capturing:", url);

            await page.goto(url, {
                waitUntil: "domcontentloaded",
                timeout: 30000
            });

            await page.waitForTimeout(1500);

            // Skip pages redirected outside the intended website
            if (new URL(page.url()).origin !== origin) continue;

            // Create screenshot filename
            const slug = new URL(url).pathname
                .replace(/[^a-z0-9]/gi, "-")
                .slice(0, 80) || "home";

            count++;

            await page.screenshot({
                path: `${OUTPUT}/${String(count).padStart(3, "0")}-${slug}.png`,
                fullPage: true,
                animations: "disabled"
            });

            // Find internal navigation links
            const links = await page.locator("a[href]").evaluateAll(
                anchors => anchors.map(a => a.href)
            );

            for (const link of links) {
                try {
                    const parsed = new URL(link);

                    if (
                        parsed.origin === origin &&
                        !visited.has(parsed.href) &&
                        !/logout|signout|delete|remove/i.test(parsed.href) &&
                        !/\.(pdf|jpg|jpeg|png|zip|xlsx|docx?)$/i.test(parsed.pathname)
                    ) {
                        queue.push(parsed.href);
                    }
                } catch { }
            }

        } catch (error) {
            console.log("Skipped:", url, error.message);
        }
    }

    console.log(`\nCompleted! Captured ${count} pages.`);
    console.log(`Screenshots saved in: ${OUTPUT}`);

    rl.close();
    await browser.close();
}

main().catch(console.error);