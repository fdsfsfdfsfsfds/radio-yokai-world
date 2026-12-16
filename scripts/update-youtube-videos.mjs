import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const channelUrl = process.env.YOUTUBE_CHANNEL_URL || "https://www.youtube.com/@radioykw";
const outputPath = "assets/data/videos.json";
const headers = {
  "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "accept-language": "en-US,en;q=0.9,es;q=0.8"
};

async function getText(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`HTTP ${response.status} al consultar ${url}`);
  return response.text();
}

function findChannelId(page) {
  const patterns = [
    /"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/g,
    /"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/g,
    /itemprop=["']channelId["'][^>]*content=["'](UC[A-Za-z0-9_-]{22})["']/gi,
    /href=["']\/channel\/(UC[A-Za-z0-9_-]{22})/gi
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(page);
    if (match?.[1]) return match[1];
  }
  return null;
}

function xmlText(entry, tagName) {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = entry.match(new RegExp(`<${escapedTag}[^>]*>([\\s\\S]*?)</${escapedTag}>`, "i"));
  if (!match) return "";
  return match[1]
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}

async function main() {
  console.log(`Resolviendo el canal: ${channelUrl}`);
  const channelPage = await getText(channelUrl);
  const channelId = findChannelId(channelPage);
  if (!channelId) {
    throw new Error("No se ha podido localizar el identificador UC del canal de YouTube. No se modificará videos.json.");
  }

  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
  console.log(`Leyendo RSS: ${feedUrl}`);
  const feed = await getText(feedUrl);
  const entries = [...feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(match => match[1]);
  const videos = entries.map(entry => {
    const id = xmlText(entry, "yt:videoId");
    const title = xmlText(entry, "title");
    const publishedAt = xmlText(entry, "published");
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !title) return null;
    return {
      id,
      title,
      url: `https://www.youtube.com/watch?v=${id}`,
      publishedAt
    };
  }).filter(Boolean).slice(0, 6);

  if (videos.length === 0) {
    throw new Error("El feed RSS no contiene vídeos públicos. Se conserva la lista anterior.");
  }

  let previous = null;
  try {
    previous = JSON.parse(await readFile(outputPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const sameVideos = previous &&
    previous.channelId === channelId &&
    JSON.stringify((previous.videos || []).map(({ id, title, publishedAt }) => ({ id, title, publishedAt }))) ===
    JSON.stringify(videos.map(({ id, title, publishedAt }) => ({ id, title, publishedAt })));

  if (sameVideos) {
    console.log("No hay vídeos nuevos ni cambios. No se crea ningún commit.");
    return;
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify({
    channelId,
    channelUrl,
    updatedAt: new Date().toISOString(),
    videos
  }, null, 2) + "\n", "utf8");

  console.log(`Se han guardado ${videos.length} vídeos recientes:`);
  for (const video of videos) console.log(`- ${video.title} (${video.id})`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
