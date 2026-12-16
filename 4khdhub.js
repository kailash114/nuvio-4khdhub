const BASE_URL = "https://4khdhub.lol";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Referer": BASE_URL + "/"
};

async function getStreams(tmdbId, mediaType, seasonNum, episodeNum) {
  const streams = [];
  try {
    const type = (mediaType === "tv" || mediaType === "series") ? "series" : "movie";
    const metaUrl = "https://" + "v3-cinemeta.strem.io/meta/" + type + "/tmdb:" + tmdbId + ".json";
    const metaRes = await fetch(metaUrl);
    const metaData = await metaRes.json();
    const title = metaData?.meta?.name;
    if (!title) return [];

    // 1. 4khdhub.lol पर सर्च करें
    const searchQuery = title.replace(/[:\-–]/g, " ").replace(/\s+/g, " ").trim();
    const searchUrl = `${BASE_URL}/?s=${encodeURIComponent(searchQuery)}`;
    const searchRes = await fetch(searchUrl, { headers: HEADERS });
    const searchHtml = await searchRes.text();

    // 2. सर्च रिज़ल्ट से सभी पोस्ट लिंक निकालें
    const hrefRegex = /href="(https?:\/\/4khdhub\.lol\/[^"#?]+)"/gi;
    let postUrl = null;
    let m;
    while ((m = hrefRegex.exec(searchHtml)) !== null) {
      const link = m[1];
      if (
        link !== BASE_URL + "/" &&
        !link.includes("/category/") &&
        !link.includes("/tag/") &&
        !link.includes("/page/") &&
        !link.includes("/wp-")
      ) {
        postUrl = link;
        break;
      }
    }

    if (!postUrl) return [];

    // 3. पोस्ट पेज खोलें और सभी बाहरी स्ट्रीम/डाउनलोड लिंक निकालें
    const postRes = await fetch(postUrl, { headers: HEADERS });
    const postHtml = await postRes.text();

    const epTag = type === "series"
      ? `S${String(seasonNum).padStart(2, "0")}E${String(episodeNum).padStart(2, "0")}`
      : "";

    // सभी <a href="..."> टैग चेक करें
    const anchorRegex = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let aMatch;
    while ((aMatch = anchorRegex.exec(postHtml)) !== null) {
      const href = aMatch[1];
      const btnText = aMatch[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

      // केवल वीडियो होस्ट या रीडायरेक्ट लिंक चुनें (4khdhub के अपने पेज छोड़कर)
      if (
        !href.includes("4khdhub.lol") &&
        !href.includes("t.me") &&
        !href.includes("facebook.com") &&
        !href.includes("twitter.com") &&
        !href.includes("imdb.com") &&
        /hubcloud|hubdrive|gdflix|gdtot|filepress|howblogs|vcloud|fastdl|drive/i.test(href + " " + btnText)
      ) {
        // यदि सीरीज़ है तो आसपास के टेक्स्ट में एपिसोड टैग चेक करें
        const contextStart = Math.max(0, aMatch.index - 400);
        const contextText = postHtml.slice(contextStart, aMatch.index + 100);
        if (epTag && !new RegExp(epTag, "i").test(contextText)) continue;

        const directUrl = await resolveLink(href);
        if (directUrl) {
          streams.push({
            name: "4KHDHub (LOL)",
            title: `${btnText || "4KHDHub Stream"} (${epTag || "Full"})\n[Hindi / Dual Audio]`,
            url: directUrl,
            quality: /2160p|4k/i.test(contextText) ? "4K" : "1080p",
            headers: HEADERS
          });
        }
      }
    }
  } catch (e) {
    // एरर होने पर खाली लिस्ट
  }
  return streams;
}

async function resolveLink(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    const html = await res.text();

    // सीधा .mkv या .mp4 लिंक ढूंढें
    const directVideo = html.match(/href="(https?:\/\/[^"]+\.(?:mkv|mp4|m3u8)[^"]*)"/i);
    if (directVideo) return directVideo[1];

    // HubCloud / GamerXYT रीडायरेक्ट फॉलो करें
    const nextHop = html.match(/href="(https?:\/\/(?:hubcloud|gamerxyt|fsl|pixeldrain)[^"]+)"/i);
    if (nextHop) {
      const res2 = await fetch(nextHop[1], { headers: HEADERS });
      const html2 = await res2.text();
      const finalVideo = html2.match(/href="(https?:\/\/[^"]+\.(?:mkv|mp4)[^"]*)"/i);
      if (finalVideo) return finalVideo[1];
    }
    return null;
  } catch {
    return null;
  }
}

if (typeof module !== "undefined") {
  module.exports = { getStreams };
}
