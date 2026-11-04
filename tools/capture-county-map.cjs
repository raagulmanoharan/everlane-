// Renders the actual map component and atlas without starting the 3D renderer.
const {
  chromium,
} = require("/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.goto(
      (process.env.GAME_URL || "http://127.0.0.1:5173") +
        "/review/scenic-routes.html",
    );
    const result = await page.evaluate(async () => {
      const { loadCountyAtlas } = await import("/src/county-atlas.js"),
        { createCountyMap } = await import("/src/county-map.js"),
        county = await loadCountyAtlas();
      document.body.innerHTML = "";
      const NativePath = window.Path2D;
      let pathCount = 0;
      window.Path2D = class extends NativePath {
        constructor(...args) {
          super(...args);
          pathCount++;
        }
      };
      const start = performance.now();
      const map = createCountyMap({
        world: {
          county,
          roadCenter: (z) => county.trunkAt(z).x,
          authored: () => ({ plan: () => null }),
        },
        host: document.body,
        position: { x: county.trunkAt(180).x, z: 180 },
        discovered: () => [],
      });
      const closedSetupMs = performance.now() - start;
      map.draw();
      if (pathCount !== 0)
        throw Error("Closed map prepared road geometry during startup");
      const root = document.querySelector(".county-map");
      root.open = true;
      const opened = performance.now();
      root.dispatchEvent(new Event("toggle"));
      const firstOpenMs = performance.now() - opened,
        firstPaths = pathCount;
      if (firstPaths !== county.manifest.roads.length + 2)
        throw Error("Map omitted geography");
      const canvas = root.querySelector("canvas"),
        before = canvas.toDataURL();
      root.querySelector('[data-map="in"]').click();
      if (canvas.toDataURL() === before)
        throw Error("Map zoom did not change the view");
      root.querySelector('[data-map="home"]').click();
      if (canvas.toDataURL() !== before)
        throw Error("Whole county did not restore the map");
      root.querySelector('[data-map="car"]').click();
      if (canvas.toDataURL() === before)
        throw Error("Map did not find the car");
      root.querySelector('[data-map="home"]').click();
      if (pathCount !== firstPaths)
        throw Error("Map rebuilt paths while navigating");
      const png = canvas.toDataURL("image/png").split(",")[1];
      root.open = false;
      map.draw();
      if (pathCount !== firstPaths) throw Error("Closed map rebuilt geometry");
      map.dispose();
      window.Path2D = NativePath;
      return {
        png,
        closedSetupMs,
        firstOpenMs,
        paths: firstPaths,
        closedPaths: 0,
      };
    });
    fs.mkdirSync("artifacts/county", { recursive: true });
    fs.writeFileSync(
      "artifacts/county/district-map.png",
      Buffer.from(result.png, "base64"),
    );
    delete result.png;
    fs.writeFileSync(
      "artifacts/county/map-performance.json",
      JSON.stringify(result, null, 2),
    );
    console.log(result);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
