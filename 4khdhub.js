const SITE = "https://4khdhub.lol";
const cheerio = require("cheerio-without-node-native");
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

function decodeLink(raw) {
  let step = Buffer.from(raw, "base64").toString("utf8");
  step = Buffer.from(step, "base64").toString("utf8");
  step = step.replace(/[a-zA-Z]/g, c => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26));
  const obj = JSON.parse(Buffer.from(step, "base64").toString("utf8"));
  return obj && obj.o ? Buffer.from(obj.o, "base64").toString("utf8") : null;
}

async function openHubCloud(link) {
  const clean = link.replace(/hubcloud\.[a-z]+/i, "hubcloud.ist");
  const page1 = await (await fetch(clean, { headers: { Referer: clean, "User-Agent": AGENT } })).text();
  const next = (page1.match(/var url\s*=\s*'(.*?)'/) || [])[1];
  if (!next) return [];
  const page2 = await (await fetch(next.replace(/hubcloud\.[a-z]+/i, "hubcloud.ist"), { headers: { Referer: clean, "User-Agent": AGENT } })).text();
  const $ = cheerio.load(page2);
  const found = [];
  $("a").each((_, a) => {
    const label = $(a).text().trim();
    const href = $(a).attr("href") || "";
    if (/PixelServer|Download File|ZipDisk|FSL|r2\.dev|workers\.dev/i.test(label + href)) {
      found.push({ server: label || "Direct", url: href });
    }
  });
  return found;
}

async function getStreams(id, type, s, e) {
  try {
    const metaUrl = "https://" + "api.tmdb.org/3/" + (type === "movie" ? "movie" : "tv") + "/" + id + "?api_key=1865f43a0549ca50d341dd9ab8b29f49";
    const meta = await (await fetch(metaUrl)).json();
    const query = meta.title || meta.name || "";
    if (!query) return [];

    const searchHtml = await (await fetch(`${SITE}/?s=${encodeURIComponent(query)}`, { headers: { "User-Agent": AGENT } })).text();
    const cardHref = cheerio.load(searchHtml)(".movie-card").first().attr("href");
    if (!cardHref) return [];

    const postHtml = await (await fetch(cardHref.startsWith("http") ? cardHref : SITE + cardHref, { headers: { "User-Agent": AGENT } })).text();
    const $ = cheerio.load(postHtml);
    const items = $(".episode-download-item, .download-item").toArray();
    const epTag = e ? `E${String(e).padStart(2, "0")}` : "";
    const list = epTag && items.some(x => $(x).text().includes(epTag)) ? items.filter(x => $(x).text().includes(epTag)) : items;

    const output = [];
    for (const box of list) {
      const name = $(box).find(".file-title, .episode-file-title").text().trim() || query;
      let rawHref = $(box).find("a").filter((_, a) => /hubcloud/i.test($(a).text() + $(a).attr("href"))).attr("href");
      if (!rawHref) continue;

      if (!rawHref.includes("hubcloud.")) {
        const redir = await (await fetch(rawHref, { headers: { "User-Agent": AGENT } })).text();
        const enc = (redir.match(/'o','(.*?)'/) || [])[1];
        if (enc) rawHref = decodeLink(enc) || rawHref;
      }

      const files = await openHubCloud(rawHref);
      for (const f of files) {
        output.push({
          name: `4KHDHub • ${f.server}`,
          title: `${name}\n[Hindi / Dual Audio]`,
          url: f.url,
          headers: { Referer: "https://hubcloud.ist", "User-Agent": AGENT }
        });
      }
    }
    return output;
  } catch (err) {
    return [];
  }
}

module.exports = { getStreams };
