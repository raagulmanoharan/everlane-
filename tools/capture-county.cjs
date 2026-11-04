const {
  chromium,
} = require("/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const fs = require("node:fs");
(async () => {
  const dir = "artifacts/county",
    reportName = process.env.SHOT
      ? "review-" + JSON.parse(process.env.SHOT).name + ".json"
      : "review.json";
  fs.mkdirSync(dir, { recursive: true });
  const report = {
    errors: [],
    captures: [],
    source: "Actual game renderer, no generated scenery",
    hardwareFpsMeasured: false,
  };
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
      viewport: { width: 640, height: 400 },
    });
    page.setDefaultTimeout(900000);
    page.on("pageerror", (e) => {
      report.errors.push(e.message);
      console.log("ERROR", e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error" && /THREE|WebGL|shader/.test(m.text()))
        report.errors.push(m.text());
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
      (process.env.GAME_URL || "http://127.0.0.1:5173") + "/?qa=1",
    );
    await page.waitForFunction(
      () =>
        window.__everwild?.relocateCounty ||
        document.body.dataset.uiState === "error",
    );
    if (!(await page.evaluate(() => !!window.__everwild?.relocateCounty)))
      throw Error("Game startup failed before the capture API became ready");
    await page.waitForSelector("#loading", { state: "detached" });
    console.log("Game ready");
    await page.evaluate(() => __everwild.botanyReady());
    report.county = await page.evaluate(() => __everwild.county());
    const shots = process.env.CAPTURE_PLAN
      ? JSON.parse(fs.readFileSync(process.env.CAPTURE_PLAN))
      : process.env.SHOT
        ? [JSON.parse(process.env.SHOT)]
        : [
            {
              id: "cross-1-3",
              station: 0.5,
              overview: true,
              name: "interchange",
            },
            { id: "ramp-1-1-1", station: 0.45, name: "slip-road" },
            { id: "belt--8-3", station: 0.3, name: "regional-highway" },
            {
              id: "cross-0-2",
              station: 0.999,
              overview: true,
              name: "northern-junction",
            },
          ];
    await page.addStyleTag({
      content: "#app > :not(#game){visibility:hidden !important}",
    });
    for (const shot of shots) {
      await page.setViewportSize({ width: 640, height: 400 });
      const state = await page.evaluate(({ id, station, overview }) => {
        __everwild.climate({
          elapsed: 0,
          solarElapsed: 13320,
          weatherAmount: 0.3,
          wetness: 0.9,
        });
        return __everwild.relocateCounty(id, station, overview);
      }, shot);
      console.log("Prepared", shot.name);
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
      await page.waitForFunction(() => {
        const c = document.querySelector("#game canvas");
        return c.width >= 1200 && c.height >= 750;
      });
      await page.evaluate(
        ({ id, station, overview }) =>
          __everwild.countyFrame(id, station, overview),
        shot,
      );
      await page.screenshot({ path: `${dir}/${shot.name}.png` });
      report.captures.push({ shot, state });
      fs.writeFileSync(`${dir}/${reportName}`, JSON.stringify(report, null, 2));
      console.log("Captured", shot.name);
    }
    const map = await page.evaluate(() => {
      const root = document.querySelector(".county-map");
      root.open = true;
      root.dispatchEvent(new Event("toggle"));
      return root.querySelector("canvas").toDataURL("image/png").split(",")[1];
    });
    fs.writeFileSync(`${dir}/district-map.png`, Buffer.from(map, "base64"));
  } finally {
    fs.writeFileSync(`${dir}/${reportName}`, JSON.stringify(report, null, 2));
    await browser.close();
  }
  if (report.errors.length) throw Error(report.errors.join("\n"));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
