const BASE_URL = "https://4khdhub.lol";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Referer": BASE_URL + "/"
};

async function getStreams(tmdbId, mediaType, seasonNum, episodeNum) {
  try {
    const type = (mediaType === "tv" || mediaType === "series") ? "series" : "movie";
    const metaUrl = "https://" + "v3-cinemeta.strem.io/meta/" + type + "/tmdb:" + tmdbId + ".json";
    const metaRes = await fetch(metaUrl);
    const metaData = await metaRes.json();
    const title = metaData?.meta?.name;
    if (!title) return [];

    const searchQuery = title.replace(/[:\-–]/g, " ").replace(/\s+/g, " ").trim();
    const searchUrl = `${BASE_URL}/?s=${encodeURIComponent(searchQuery)}`;
    const searchRes = await fetch(searchUrl, { headers: HEADERS });
    const searchHtml = await searchRes.text();

    const urlRegex = new RegExp(`href="(${BASE_URL}/[^"]+)"`, "gi");
    let postUrl = null;
    let m;
    while ((m = urlRegex.exec(searchHtml)) !== null) {
      const candidate = m[1];
      if (!candidate.includes("/category/") && !candidate.includes("/tag/") && !candidate.includes("?s=") && candidate !== BASE_URL + "/") {
        postUrl = candidate;
        break;
      }
    }
    if (!postUrl) return [];

    const postRes = await fetch(postUrl, { headers: HEADERS });
    const postHtml = await postRes.text();
    const streams = [];

    const epTag = type === "series"
      ? `S${String(seasonNum).padStart(2, "0")}E${String(episodeNum).padStart(2, "0")}`
      : "";

    const blocks = postHtml.split(/<h[2-4][^>]*>|<p[^>]*>/i);
    for (const block of blocks) {
      if (epTag && !new RegExp(epTag, "i").test(block)) continue;

      const hubMatch = block.match(/href="(https?:\/\/[^"]*hubcloud[^"]*)"/i);
      if (hubMatch) {
        const cleanTitle = block.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
        const directUrl = await resolveHubCloud(hubMatch[1]);
        if (directUrl) {
          streams.push({
            name: "4KHDHub (LOL)",
            title: `${cleanTitle || title}\n[Hindi / Dual Audio]`,
            url: directUrl,
            quality: /2160p|4k/i.test(cleanTitle) ? "4K" : "1080p",
            headers: HEADERS
          });
        }
      }
    }

    return streams;
  } catch (err) {
    return [];
  }
}

async function resolveHubCloud(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    const html = await res.text();
    const directMatch = html.match(/href="(https?:\/\/[^"]+\.(?:mkv|mp4)[^"]*)"/i);
    if (directMatch) return directMatch[1];

    const gamerMatch = html.match(/href="(https?:\/\/gamerxyt\.[^"]+)"/i);
    if (gamerMatch) {
      const res2 = await fetch(gamerMatch[1], { headers: HEADERS });
      const html2 = await res2.text();
      const finalMatch = html2.match(/href="(https?:\/\/[^"]+\.(?:mkv|mp4)[^"]*)"/i);
      if (finalMatch) return finalMatch[1];
    }
    return null;
  } catch (e) {
    return null;
  }
}

if (typeof module !== "undefined") {
  module.exports = { getStreams };
}
