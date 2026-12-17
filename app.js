
const STORAGE_KEY = "ourtube.v1.videos";
const FAVORITES_KEY = "ourtube.v1.favorites";

const grid = document.getElementById("video-grid");
const emptyState = document.getElementById("empty-state");
const addDialog = document.getElementById("add-dialog");
const playerDialog = document.getElementById("player-dialog");
const player = document.getElementById("video-player");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");

let videos = loadJSON(STORAGE_KEY, []);
let favorites = loadJSON(FAVORITES_KEY, []);
let currentView = "home";
let currentCategory = "All";

const temporaryUrls = new Map();

function loadJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function videoSource(video) {
  return temporaryUrls.get(video.id) || video.url || "";
}

function visibleVideos() {
  const query = searchInput.value.trim().toLowerCase();

  let result = videos.filter(video => {
    const matchesSearch =
      `${video.title} ${video.category}`.toLowerCase().includes(query);

    const matchesCategory =
      currentCategory === "All" ||
      video.category === currentCategory;

    const matchesView =
      currentView !== "favorites" ||
      favorites.includes(video.id);

    return matchesSearch && matchesCategory && matchesView;
  });

  const pageTitles = {
    home: "Find something to watch.",
    library: "Your video library.",
    favorites: "Your favorites."
  };

  document.getElementById("page-title").textContent =
    pageTitles[currentView];

  return result.sort((a, b) => {
    if (sortSelect.value === "title") {
      return a.title.localeCompare(b.title);
    }
    return b.addedAt - a.addedAt;
  });
}

function render() {
  const items = visibleVideos();

  grid.innerHTML = items.map(video => {
    const isFavorite = favorites.includes(video.id);

    return `
      <article class="video-card">
        <button class="thumbnail"
          data-play="${safeText(video.id)}"
          aria-label="Play ${safeText(video.title)}">

          <span class="play">▶</span>
          <span class="category-tag">
            ${safeText(video.category)}
          </span>
        </button>

        <div class="card-row">
          <div class="card-info">
            <h3>${safeText(video.title)}</h3>
            <p>${video.local
              ? "Local file · This session"
              : "Added to your library"}</p>
          </div>

          <div class="card-actions">
            <button class="icon-button ${isFavorite ? "fav" : ""}"
              data-favorite="${safeText(video.id)}"
              aria-label="Toggle favorite">
              ${isFavorite ? "♥" : "♡"}
            </button>

            <button class="icon-button"
              data-delete="${safeText(video.id)}"
              aria-label="Remove video">
              ⋯
            </button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  emptyState.hidden = items.length > 0;

  if (items.length === 0) {
    const hasVideos = videos.length > 0;

    document.getElementById("empty-title").textContent =
      currentView === "favorites"
        ? "No favorites yet."
        : hasVideos
          ? "No videos found."
          : "Your library is ready.";

    document.getElementById("empty-copy").textContent =
      currentView === "favorites"
        ? "Tap the heart on a video to save it here."
        : hasVideos
          ? "Try another search or category."
          : "Add your own video file or a direct video link.";
  }
}

function setActiveNav() {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === currentView
    );
  });
}

function openAddDialog() {
  document.getElementById("form-error").textContent = "";
  document.getElementById("add-form").reset();
  addDialog.showModal();
}

function addVideo(event) {
  event.preventDefault();

  const title =
    document.getElementById("video-title").value.trim();

  const category =
    document.getElementById("video-category").value;

  const file =
    document.getElementById("video-file").files[0];

  const url =
    document.getElementById("video-url").value.trim();

  const error =
    document.getElementById("form-error");

  error.textContent = "";

  if (!title) {
    error.textContent = "Please enter a video title.";
    return;
  }

  if (file && url) {
    error.textContent = "Choose a file OR a URL.";
    return;
  }

  if (!file && !url) {
    error.textContent = "Please choose a video source.";
    return;
  }

  if (url) {
    let parsedUrl;

    try {
      parsedUrl = new URL(url);
    } catch {
      error.textContent = "Please enter a valid URL.";
      return;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      error.textContent = "Only HTTP and HTTPS links are supported.";
      return;
    }

    if (!/\.(mp4|webm|ogg)$/i.test(parsedUrl.pathname)) {
      error.textContent =
        "Use a direct MP4, WebM, or Ogg video URL.";
      return;
    }
  }

  const id = crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now());

  const video = {
    id,
    title,
    category,
    url: url || "",
    local: Boolean(file),
    addedAt: Date.now()
  };

  if (file) {
    temporaryUrls.set(id, URL.createObjectURL(file));
  }

  videos.unshift(video);

  save();
  addDialog.close();

  currentView = "library";
  setActiveNav();
  render();
}

function playVideo(id) {
  const video = videos.find(item => item.id === id);

  if (!video) return;

  const source = videoSource(video);

  if (!source) {
    alert("Please add a playable video source.");
    return;
  }

  document.getElementById("player-title").textContent =
    video.title;

  player.src = source;
  player.load();

  playerDialog.showModal();

  player.play().catch(() => {});
}

// ADD VIDEO BUTTONS

document.getElementById("add-open")
  .addEventListener("click", openAddDialog);

document.getElementById("empty-add")
  .addEventListener("click", openAddDialog);

document.getElementById("add-close")
  .addEventListener("click", () => addDialog.close());

document.getElementById("cancel-add")
  .addEventListener("click", () => addDialog.close());

document.getElementById("add-form")
  .addEventListener("submit", addVideo);

// PLAYER

document.getElementById("player-close")
  .addEventListener("click", () => {
    player.pause();
    player.removeAttribute("src");
    player.load();
    playerDialog.close();
  });

// SEARCH

document.getElementById("search-form")
  .addEventListener("submit", event => {
    event.preventDefault();
    render();
  });

searchInput.addEventListener("input", render);

sortSelect.addEventListener("change", render);

// NAVIGATION

document.querySelectorAll(".nav-item")
  .forEach(button => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      setActiveNav();
      render();
    });
  });

// CATEGORIES

document.getElementById("category-list")
  .addEventListener("click", event => {
    const button = event.target.closest("[data-category]");

    if (!button) return;

    currentCategory = button.dataset.category;

    document.querySelectorAll(".chip")
      .forEach(chip => {
        chip.classList.toggle("selected", chip === button);
      });

    render();
  });

// VIDEO CARD ACTIONS

grid.addEventListener("click", event => {
  const playButton = event.target.closest("[data-play]");
  const favoriteButton = event.target.closest("[data-favorite]");
  const deleteButton = event.target.closest("[data-delete]");

  if (playButton) {
    playVideo(playButton.dataset.play);
  }

  if (favoriteButton) {
    const id = favoriteButton.dataset.favorite;

    favorites = favorites.includes(id)
      ? favorites.filter(item => item !== id)
      : [...favorites, id];

    save();
    render();
  }

  if (deleteButton) {
    const id = deleteButton.dataset.delete;

    const video = videos.find(item => item.id === id);

    if (video && confirm(`Remove "${video.title}"?`)) {
      const objectUrl = temporaryUrls.get(id);

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }

      temporaryUrls.delete(id);

      videos = videos.filter(item => item.id !== id);
      favorites = favorites.filter(item => item !== id);

      save();
      render();
    }
  }
});

// OFFLINE APP SHELL

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Service worker:", error));
  });
}

render();
