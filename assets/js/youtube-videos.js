(() => {
  "use strict";

  const grid = document.getElementById("youtube-video-grid");
  const status = document.getElementById("youtube-video-status");
  if (!grid) return;

  const channelUrl = "https://youtube.com/@radioykw";
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  function createVideoCard(video, index) {
    const card = make("article", "video-card");
    const link = make("a", "video-thumb video-thumb-live");
    link.href = video.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `Ver ${video.title} en YouTube (se abre en una pestaña nueva)`);

    const image = make("img", "video-thumbnail-image");
    image.src = `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/hqdefault.jpg`;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.onerror = () => {
      image.remove();
      link.classList.add("video-thumb-fallback");
    };

    const label = make("span", "thumb-label", "RADIO YOKAI WORLD");
    const play = make("span", "play-button", "▶");
    play.setAttribute("aria-hidden", "true");
    const number = make("span", "thumb-number", String(index + 1).padStart(2, "0"));
    number.setAttribute("aria-hidden", "true");

    link.append(image, label, play, number);

    const info = make("div", "video-info");
    const category = make("p", "video-category", "VÍDEO RECIENTE");
    const title = make("h3", "", video.title);
    const watch = make("a", "text-link");
    watch.href = video.url;
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    watch.append(document.createTextNode("Ver en YouTube "));
    const arrow = make("span", "", "↗");
    arrow.setAttribute("aria-hidden", "true");
    watch.append(arrow);

    info.append(category, title, watch);
    card.append(link, info);
    return card;
  }

  async function loadVideos() {
    grid.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`assets/data/videos.json?refresh=${Date.now()}`, {
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`No se pudo leer la lista de vídeos (${response.status}).`);

      const data = await response.json();
      const videos = Array.isArray(data.videos) ? data.videos.slice(0, 6) : [];
      grid.replaceChildren();

      if (videos.length === 0) {
        grid.append(make("p", "video-loading", "Todavía no hay vídeos públicos disponibles."));
      } else {
        videos.forEach((video, index) => {
          if (!video || !/^[A-Za-z0-9_-]{11}$/.test(video.id || "") ||
              typeof video.title !== "string" || !video.title.trim()) return;
          const url = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
          grid.append(createVideoCard({ id: video.id, title: video.title, url }, index));
        });
        if (grid.children.length === 0) {
          grid.append(make("p", "video-loading", "No se han encontrado vídeos válidos."));
        }
      }

      if (status) {
        const updated = data.updatedAt ? new Date(data.updatedAt) : null;
        status.textContent = updated && !Number.isNaN(updated.getTime())
          ? `Vídeos actualizados automáticamente · ${updated.toLocaleString("es-ES")}`
          : "Los vídeos se actualizan automáticamente desde YouTube.";
      }
    } catch (error) {
      grid.replaceChildren();
      const message = make("p", "video-loading",
        "No hemos podido cargar los vídeos ahora mismo. Puedes visitar el canal directamente.");
      grid.append(message);
      if (status) {
        status.replaceChildren();
        const channel = make("a", "text-link", "Abrir Radio Yokai World en YouTube ↗");
        channel.href = channelUrl;
        channel.target = "_blank";
        channel.rel = "noopener noreferrer";
        status.append(channel);
      }
      console.error("Radio Yokai World:", error);
    } finally {
      grid.setAttribute("aria-busy", "false");
    }
  }

  loadVideos();
})();
