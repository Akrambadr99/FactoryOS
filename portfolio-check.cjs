const assert = require("node:assert/strict");
module.exports = async function check(page, base, n, dir) {
  for (const [width, height] of [
    [1360, 880],
    [820, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });

    await page.goto(base + "/");
    const more = page.locator(".architecture summary");
    await more.focus();
    await page.keyboard.press("Enter");
    assert(await more.evaluate((e) => e.parentElement.open));
    await page.keyboard.press("Enter");
    await page.locator(".quick-actions a").first().focus();
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    assert.equal(await page.locator("main").count(), 1);

    await page.waitForTimeout(450);
    const extent = await page.evaluate(
      () => globalThis.document.documentElement.scrollWidth,
    );
    await page.screenshot({
      path: dir + "/" + n + "-" + width + ".png",
      animations: "disabled",
    });
    console.log(n, width, extent);
    assert(extent <= width);
    const cards = page.locator(".suite-link-card");
    const destinations = await cards.evaluateAll(items => items.map(item => item.href));
    assert.equal(new Set(destinations).size, destinations.length);
    const chosen = cards.nth(1);
    const title = await chosen.locator("b").innerText();
    await chosen.press("Enter");
    const heading = page.getByRole("heading", { name:title,exact:true });
    await heading.waitFor();
    await page.reload();
    await heading.waitFor();
    const other = page.locator('aside button[aria-pressed="false"]').first();
    const picker = page.getByRole("combobox",{name:/Record category/});
    if (width <= 900) {
      await picker.selectOption({index:0});
    } else {
      await other.click();
    }
    await heading.waitFor({state:"hidden"});
    await page.goBack();
    await heading.waitFor();
    assert(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth));
    await page.goto(base + "/");
    {
      for (let i = 0; i < 3; i++) {
        const link = page.locator(".quick-actions a").nth(i);
        const target = await link.getAttribute("href");
        await link.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(base + target);
        await page.reload();
        await page.locator("main:not([aria-busy])").first().waitFor();

        await page.goto(base + "/");
      }
    }
  }
  console.log("PASS", n);
};

const { chromium } = require("@playwright/test");
async function run() {
  const base = process.argv[2]?.replace(/\/$/, "");
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base))
    throw Error("Pass a loopback server URL with port");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(base);
    require("node:fs").mkdirSync("test-results", { recursive: true });
    await module.exports(page, base, "FactoryOS", "test-results");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
