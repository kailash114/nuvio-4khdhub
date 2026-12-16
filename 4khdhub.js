const BASE_URL = "https://4khdhub.lol";

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    const metaType = mediaType === 'series' ? 'series' : 'movie';
    const metaUrl = "https://strem.io" + metaType + "/tmdb:" + tmdbId + ".json";
    const metaRes = await fetch(metaUrl);
    const metaData = await metaRes.json();
    const title = metaData?.meta?.name;
    if (!title) return [];

    const searchUrl = `${BASE_URL}/?s=${encodeURIComponent(title)}`;
    const searchHtml = await (await fetch(searchUrl)).text();
    
    const cleanTitle = title.split(':')[0].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const postMatch = searchHtml.match(new RegExp(`href="(${BASE_URL}/[^"]+)"[^>]*>[^<]*${cleanTitle}`, 'i'));
    if (!postMatch) return [];

    const postHtml = await (await fetch(postMatch[1])).text();
    const streams = [];

    const epTag = mediaType === 'series' ? `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}` : '';
    const linkRegex = new RegExp(`(${epTag}[^<]+)<\\/[^>]+>[\\s\\S]*?href="(https:\\/\\/hubcloud\\.[^"]+)"`, 'gi');

    let match;
    while ((match = linkRegex.exec(postHtml)) !== null) {
      const fileName = match[1].trim();
      const directUrl = await resolveHubCloud(match[2]);
      if (directUrl) {
        streams.push({
          name: "4KHDHub",
          title: `${fileName}\n[Hindi + English Dual Audio]`,
          url: directUrl,
          quality: fileName.includes("2160p") ? "4K" : "1080p"
        });
      }
    }
    return streams;
  } catch (e) {
    return [];
  }
}

async function resolveHubCloud(url) {
  try {
    const html = await (await fetch(url)).text();
    const dlMatch = html.match(/href="(https?:\/\/[^"]+\.(?:mkv|mp4)[^"]*)"/i);
    return dlMatch ? dlMatch[1] : null;
  } catch {
    return null;
  }
}

module.exports = { getStreams };
