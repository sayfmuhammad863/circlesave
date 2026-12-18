// Real screen recording of CircleSave demo (index.html): clicks the real
// simulated pay button for all 4 members, settles round 1 (pot to Ana),
// then pays round 2 and settles (pot to Budi) showing rotation.
// Honest: payments simulated locally outside Pi Browser; no real Pi moves.
import { chromium } from "/home/hatch/workspace/learning/fullstack-expert/self-test/toko-kecil/node_modules/playwright/index.mjs";
import path from "node:path";
import http from "node:http";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const outDir = path.join(here, "live-rec");
fs.mkdirSync(outDir, { recursive: true });

const server = http.createServer((req, res) => {
  const f = path.join(root, req.url === "/" ? "index.html" : req.url.split("?")[0]);
  fs.readFile(f, (e, data) => {
    if (e) { res.writeHead(404); return res.end(); }
    const ct = f.endsWith(".mjs") || f.endsWith(".js") ? "text/javascript" : "text/html";
    res.writeHead(200, { "content-type": ct });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outDir, size: { width: 1280, height: 720 } },
});
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForTimeout(1200);

await page.evaluate(() => {
  const c = document.createElement("div");
  c.id = "cursor";
  c.style.cssText =
    "position:fixed;left:0;top:0;width:22px;height:22px;border-radius:50%;" +
    "background:rgba(255,213,79,.9);border:3px solid #111;z-index:9999;" +
    "pointer-events:none;transform:translate(-50%,-50%)";
  document.body.appendChild(c);
  addEventListener("mousemove", (e) => {
    c.style.left = e.clientX + "px";
    c.style.top = e.clientY + "px";
  });
  window.__hl = (el) => {
    document.querySelectorAll(".__hl").forEach((n) => { n.style.outline = ""; n.classList.remove("__hl"); });
    if (el) {
      el.style.outline = "4px solid #ffd54f";
      el.style.outlineOffset = "4px";
      el.classList.add("__hl");
    }
  };
});

async function moveTo(sel, ms = 500) {
  const box = await page.locator(sel).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 });
  await page.waitForTimeout(ms);
}
async function hl(sel) {
  await page.evaluate((s) => window.__hl(document.querySelector(s)), sel);
}

await hl("#members");
await page.waitForTimeout(1400);

for (let round = 0; round < 2; round++) {
  for (let i = 0; i < 4; i++) {
    await moveTo("#pay", 450);
    await hl("#pay");
    await page.click("#pay");
    await page.waitForTimeout(1100);
    console.log("log:", await page.locator("#log").innerText());
  }
  await moveTo("#settle", 600);
  await hl("#settle");
  await page.click("#settle");
  await page.waitForTimeout(1600);
  await hl("#log");
  await page.waitForTimeout(1800);
  console.log("settled:", await page.locator("#log").innerText());
}

await ctx.close();
await browser.close();
server.close();
console.log("recorded to", outDir);
