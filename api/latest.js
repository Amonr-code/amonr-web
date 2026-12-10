const FEED_URL =
  "https://www.youtube.com/feeds/videos.xml?playlist_id=UULFd2O1XPN8y6cFo-da6dFcPw";

function decodeXml(text = "") {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function parseVideos(xml, limit = 3) {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const videos = [];

  for (const entry of entries) {
    const id = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim();
    const published = entry
      .match(/<published>([^<]+)<\/published>/)?.[1]
      ?.trim();
    const linkMatch =
      entry.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/) ||
      entry.match(/<link[^>]+href="([^"]+)"[^>]+rel="alternate"/);
    const url = linkMatch?.[1] || (id ? `https://www.youtube.com/watch?v=${id}` : "");
    const thumbMatch = entry.match(/<media:thumbnail[^>]+url="([^"]+)"/);
    const thumbnail =
      thumbMatch?.[1] || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "");

    if (!id || !rawTitle || url.includes("/shorts/")) continue;

    videos.push({
      id,
      title: decodeXml(rawTitle),
      url,
      published,
      thumbnail,
    });

    if (videos.length >= limit) break;
  }

  return videos;
}

module.exports = async function handler(req, res) {
  try {
    const response = await fetch(FEED_URL, {
      headers: { "User-Agent": "amonr-web/1.0" },
    });

    if (!response.ok) {
      throw new Error(`YouTube RSS returned ${response.status}`);
    }

    const xml = await response.text();
    const videos = parseVideos(xml, 3);

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json({ videos });
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({
      error: "Failed to load latest videos",
      videos: [],
    });
  }
};