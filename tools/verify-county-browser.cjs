const {
  chromium,
} = require("/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const base = process.env.GAME_URL || "http://127.0.0.1:5180",
    report = { errors: [] };
  const browser = await chromium.launch({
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
    const page = await browser.newPage({
      viewport: { width: 640, height: 500 },
    });
    page.setDefaultTimeout(900000);
    page.on("pageerror", (e) => report.errors.push(e.message));
    await page.goto(base + "/review/sad-hill.html");
    await page.evaluate(async () => {
      localStorage.setItem(
        "everwild-night-survey-v1",
        JSON.stringify({
          oldWorld: {
            ids: ["keeper_pier", "sad_hill", "retired-place"],
            time: 1,
          },
          anotherWorld: { ids: ["north_observatory", "keeper_pier"], time: 2 },
        }),
      );
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open("everwild-instant-photos", 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore("photos", { keyPath: "id" });
          r.result.createObjectStore("prints", { keyPath: "id" });
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const thumb = document.createElement("canvas").toDataURL("image/jpeg");
      await new Promise((resolve, reject) => {
        const t = db.transaction(["photos", "prints"], "readwrite");
        t.objectStore("photos").put({
          id: "county-migration-photo",
          createdAt: 1,
          thumbnail: thumb,
        });
        t.objectStore("prints").put({
          id: "county-migration-photo",
          blob: new Blob(["preserved-original"], { type: "image/jpeg" }),
        });
        t.oncomplete = resolve;
        t.onabort = () => reject(t.error);
      });
      db.close();
    });
    await page.addInitScript(() => {
      let api;
      Object.defineProperty(window, "__everwild", {
        configurable: true,
        get: () => api,
        set: (v) => {
          api = v;
          queueMicrotask(() => api.stop?.());
        },
      });
    });
    await page.goto(
      base + "/?qa=1&seed=retired-random-world&destination=keeper_pier",
    );
    await page.waitForFunction(() => window.__everwild?.county);
    await page.waitForSelector("#loading", { state: "detached" });
    console.log("Game ready");
    report.county = await page.evaluate(() => __everwild.county());
    const state = await page.evaluate(() => __everwild.snapshot());
    assert.equal(state.seed, "evergreen");
    assert.deepEqual([...state.journal.found].sort(), [
      "keeper_pier",
      "north_observatory",
      "sad_hill",
    ]);
    const plan = JSON.parse(
      fs.readFileSync("public/world/mere-v1/sites.json"),
    ).find((p) => p.id === "keeper_pier");
    assert(
      Math.abs(state.position[2] - plan.routeZ) < 1200,
      "old destination link arrives near the original site",
    );
    await page.evaluate(() => __everwild.menu("pause"));
    await page.locator('[data-menu-action="field-guide"]').click();
    await page.evaluate(() => {
      document.querySelector(".county-map").open = true;
    });
    await page.waitForFunction(
      () =>
        document
          .querySelector(".county-map canvas")
          .getContext("2d")
          .getImageData(0, 0, 1, 1).data[3] === 255,
    );
    await page
      .locator(".county-map")
      .screenshot({ path: "artifacts/county/county-map.png" });
    report.journal = state.journal;
    report.seed = state.seed;
    report.destinationPosition = state.position;
    report.photo = await page.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const r = indexedDB.open("everwild-instant-photos", 1);
        r.onsuccess = () => resolve(r.result);
      });
      const record = await new Promise((resolve) => {
        const r = db
          .transaction("prints")
          .objectStore("prints")
          .get("county-migration-photo");
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return record.blob.text();
    });
    assert.equal(report.photo, "preserved-original");
    assert.equal(report.errors.length, 0);
    console.log("Compatibility and county map passed");
    if (process.env.CAPTURE_TERMINAL) {
      await page.addStyleTag({
        content: "#app > :not(#game){visibility:hidden!important}",
      });
      const state = await page.evaluate(() =>
        __everwild.relocateCounty("cross-0-2", 0.999, true),
      );
      await page.evaluate((state) => {
        const phase = Math.abs(state.position[2] - 180) / 4000,
          elapsed = 12600 * ((((5 - phase) % 4) + 4) % 4);
        __everwild.climate({
          elapsed,
          solarElapsed: 13320,
          weatherAmount: 0.3,
          wetness: 0.9,
        });
      }, state);
      await page.evaluate(() => __everwild.botanyReady());
      await page.setViewportSize({ width: 1200, height: 750 });
      await page.waitForFunction(
        () => document.querySelector("#game canvas").width >= 1200,
      );
      await page.evaluate(() =>
        __everwild.countyFrame("cross-0-2", 0.999, true),
      );
      await page.screenshot({ path: "artifacts/county/northern-junction.png" });
      console.log("Terminal captured");
    }
    report.passed = true;
    fs.writeFileSync(
      "artifacts/county/browser-compatibility.json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
