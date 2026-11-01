const {
  chromium,
} = require("/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const base = process.env.GAME_URL || "http://127.0.0.1:5403";
fs.mkdirSync("artifacts/ui", { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(300000);
    const errors = [],
      states = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("PAGE ERROR", e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("503")) {
        errors.push(m.text());
        console.log("CONSOLE ERROR", m.text().slice(0, 200));
      }
    });
    await p.route("https://**/*", (r) => r.fulfill({ status: 503, body: "" }));
    if (process.env.CAPTURE_TITLE === "1")
      await p.route("**/assets/ui/title-road.jpg*", (r) =>
        r.fulfill({ path: path.resolve("public/assets/ui/title-road.jpg") }),
      );
    await p.goto(base + "/?qa=1&menu=1&seed=evergreen", {
      waitUntil: "domcontentloaded",
    });
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/splash-game.png",
    });
    console.log("Splash captured");
    await p.waitForFunction(() => window.__everwild?.ui().screen === "home");
    await p.evaluate(() => __everwild.stop());
    await p.waitForSelector("#loading", { state: "detached" });
    await p.evaluate(() => document.fonts.ready);
    console.log("Home ready");
    const initial = await p.evaluate(() => __everwild.snapshot());
    assert(initial.paused);
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/home-before-background.png",
    });
    await p.locator("[data-menu-action=drive]").click();
    await p.evaluate(() => __everwild.stop());
    console.log("Started drive");
    await p.evaluate(() => __everwild.surveyTitle());
    await p
      .locator("#game-hud")
      .evaluate((el) => (el.style.visibility = "hidden"));
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/title-road-gameplay.jpg",
      type: "jpeg",
      quality: 92,
    });
    if (process.env.CAPTURE_TITLE === "1")
      fs.copyFileSync(
        "artifacts/ui/title-road-gameplay.jpg",
        "public/assets/ui/title-road.jpg",
      );
    await p.locator("#game-hud").evaluate((el) => (el.style.visibility = ""));
    console.log("Title scene captured");
    await p.evaluate(() => {
      __everwild.view("cockpit");
      __everwild.look(0, -0.28);
    });
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/hud-game.png",
    });
    await p.keyboard.press("Escape");
    assert((await p.evaluate(() => __everwild.snapshot())).paused);
    for (const panel of ["overview", "controls", "settings", "field-guide"]) {
      if (panel !== "overview")
        await p.locator(`[data-menu-action="${panel}"]`).click();
      await p.screenshot({
        animations: "disabled",
        path: `artifacts/ui/${panel}-game.png`,
      });
      states.push(await p.evaluate(() => __everwild.ui()));
      if (panel !== "overview") await p.keyboard.press("Escape");
      console.log("captured", panel);
    }
    const before = await p.evaluate(() => __everwild.snapshot());
    for (const key of ["r", "m", "c", "p", "ArrowUp"])
      await p.keyboard.press(key);
    const after = await p.evaluate(() => __everwild.snapshot());
    assert.deepEqual(after.position, before.position);
    assert.equal(after.recovery.count, before.recovery.count);
    assert.equal(after.photography.active, false);
    await p.locator("[data-menu-action=title]").click();
    await p.evaluate(async () => {
      const background = document.querySelector(".menu-backdrop");
      const url = "/assets/ui/title-road.jpg?review=" + Date.now();
      const image = new Image();
      image.src = url;
      await image.decode();
      background.style.backgroundImage = getComputedStyle(
        background,
      ).backgroundImage.replace(
        /url\([^)]*title-road\.jpg[^)]*\)/,
        "url(" + url + ")",
      );
    });
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/title-return-game.png",
    });
    assert(
      (await p.locator("[data-menu-action=drive]").innerText()).includes(
        "Continue",
      ),
    );
    await p.locator("[data-menu-action=drive]").click();
    await p.evaluate(() => __everwild.stop());
    await p.locator("#instant-camera").click();
    await p.evaluate(() => __everwild.tick(0));
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/camera-game.png",
    });
    await p.locator(".photo-gallery-button").click();
    await p.screenshot({
      animations: "disabled",
      path: "artifacts/ui/photographs-game.png",
    });
    await p.keyboard.press("Escape");
    await p.locator(".photo-put-down").click();
    assert.equal(
      (await p.evaluate(() => __everwild.snapshot())).photography.active,
      false,
    );
    assert.equal(errors.length, 0, errors.join("\n"));
    fs.writeFileSync(
      "artifacts/ui/native-review.json",
      JSON.stringify({ passed: true, errors, states }, null, 2),
    );
    console.log("Native interface checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
