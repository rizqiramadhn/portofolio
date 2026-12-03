/*
 * Portfolio frontend
 * 1) Deploy Apps Script as Web App.
 * 2) Paste its /exec URL into API_URL below.
 * The endpoint returns JSONP: callback({...});
 */
const API_URL = "https://script.google.com/macros/s/AKfycby4uf6XkmwYUBVx7fXLyg9fFnaksaGYF4-OdElVZ3k73Tnh8vhmcUAKPtwiwOdW_xV0/exec";
const CLIENT_CACHE_KEY = "da_portfolio_payload_v1";
const CLIENT_CACHE_MS = 5 * 60 * 1000;

const state = {
  lang: localStorage.getItem("portfolio_lang") || "id",
  theme: localStorage.getItem("portfolio_theme") || "light",
  payload: null
};

const $ = (id) => document.getElementById(id);
const isEn = () => state.lang === "en";

const text = (obj, base, fallback = "") => {
  if (!obj) return fallback;
  const localized = obj[`${base}_${state.lang}`];
  return localized !== undefined && localized !== ""
    ? localized
    : (obj[base] ?? fallback);
};

const pick = (obj, base, fallback = "") => text(obj, base, fallback);

const safeUrl = (url) =>
  /^https?:\/\//i.test(String(url || "")) ||
  /^mailto:/i.test(String(url || ""))
    ? url
    : "#";

// ==========================================
// GOOGLE DRIVE IMAGE URL CONVERTER
// ==========================================

function imageUrl(url) {
  const value = String(url || "").trim();
  if (!value) return "";

  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();

    const isGoogleDrive =
      host === "drive.google.com" ||
      host === "docs.google.com";

    if (isGoogleDrive) {
      let fileId = parsed.searchParams.get("id") || "";

      const pathMatch =
        parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
        parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);

      if (!fileId && pathMatch) {
        fileId = pathMatch[1];
      }

      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1600`;
      }
    }

    return /^https?:$/i.test(parsed.protocol) ? value : "";

  } catch (_) {
    return "";
  }
}

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

const active = (item) =>
  item && (
    item.is_active === true ||
    String(item.is_active).toUpperCase() === "TRUE" ||
    item.is_active === "" ||
    item.is_active === undefined
  );

const list = (key) =>
  (state.payload?.data?.[key] || [])
    .filter(active)
    .sort((a, b) =>
      (Number(a.sort_order) || 0) -
      (Number(b.sort_order) || 0)
    );

const setting = (key, fallback = "") =>
  state.payload?.data?.Settings?.[key] ?? fallback;


// ==========================================
// THEME
// ==========================================

function setTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  $("themeIcon").textContent = theme === "dark" ? "☀" : "☾";
  localStorage.setItem("portfolio_theme", theme);
}


// ==========================================
// LANGUAGE
// ==========================================

function setLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  $("langToggle").textContent = lang === "id" ? "EN" : "ID";
  localStorage.setItem("portfolio_lang", lang);

  if (state.payload) renderPortfolio();
}


// ==========================================
// JSONP
// ==========================================

function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callbackName =
      "portfolioCallback_" + Math.random().toString(36).slice(2);

    const script = document.createElement("script");

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Request timeout"));
    }, 12000);

    function cleanup() {
      clearTimeout(timer);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = (data) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Could not load API"));
    };

    script.src =
      `${url}${url.includes("?") ? "&" : "?"}` +
      `callback=${callbackName}&_=${Date.now()}`;

    document.body.appendChild(script);
  });
}


// ==========================================
// LOAD DATA
// ==========================================

async function loadData() {
  let hasCachedData = false;

  // Tampilkan cache terlebih dahulu.
  try {
    const cached = JSON.parse(
      sessionStorage.getItem(CLIENT_CACHE_KEY) || "null"
    );

    if (cached && cached.payload && cached.payload.success) {
      state.payload = cached.payload;
      hasCachedData = true;

      renderPortfolio();
      $("loadingState").hidden = true;
    }

  } catch (error) {
    console.warn("Cache portfolio tidak dapat dibaca:", error);
  }

  if (!API_URL.startsWith("https://script.google.com/")) {
    $("loadingState").hidden = true;

    if (!hasCachedData) {
      $("errorState").hidden = false;
    }

    console.error(
      "API_URL belum diisi dengan URL Web App Google Apps Script."
    );

    return;
  }

  try {
    // Selalu meminta data terbaru.
    const payload = await jsonp(API_URL);

    if (!payload || !payload.success || !payload.data) {
      throw new Error("API returned an invalid response");
    }

    state.payload = payload;

    sessionStorage.setItem(
      CLIENT_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        payload
      })
    );

    renderPortfolio();

    $("loadingState").hidden = true;
    $("errorState").hidden = true;

  } catch (error) {
    $("loadingState").hidden = true;

    if (!hasCachedData) {
      $("errorState").hidden = false;
    }

    console.error(
      "Gagal mengambil data portfolio terbaru:",
      error
    );
  }
}


// ==========================================
// RENDER PORTFOLIO
// ==========================================

function renderPortfolio() {
  const d = state.payload.data || {};

  const hero = (d.Hero || [])[0] || {};
  const about = (d.About || [])[0] || {};
  const contact = (d.Contact || [])[0] || {};

  const ui = Object.fromEntries(
    (d.UI_Text || []).map(x => [
      x.key,
      text(x, "text", x.text_id || x.text_en || "")
    ])
  );

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (ui[key]) el.textContent = ui[key];
  });

  $("siteBrand").textContent =
    setting("site_name", "Data Analyst") + ".";

  $("heroEyebrow").textContent =
    pick(hero, "eyebrow", "DATA ANALYST PORTFOLIO");

  $("heroGreeting").textContent =
    pick(hero, "greeting", isEn() ? "Hello, I'm" : "Halo, saya");

  $("heroName").innerHTML =
    `${escapeHtml(pick(hero, "name", "John Doe"))}<span>.</span>`;

  $("heroRole").textContent =
    pick(hero, "role", "Data Analyst");

  $("heroSummary").textContent =
    pick(hero, "summary", "Turning data into meaningful insights.");

  $("heroNote").textContent =
    pick(hero, "tagline", "Turning data into decisions");

  // FOTO PROFIL HERO
  const profileImage = imageUrl(
    hero.image_url || setting("profile_image_url", "")
  );

  if (profileImage) {
    $("heroImage").src = profileImage;

    $("heroImage").alt =
      pick(hero, "name", "Profile") + " portrait";

    $("heroImage").onerror = () => {
      console.error("Foto profil gagal dimuat:", profileImage);
    };

  } else {
    $("heroImage").removeAttribute("src");
  }

  setLink(
    $("heroPrimary"),
    pick(
      hero,
      "primary_cta",
      isEn() ? "View Projects" : "Lihat Proyek"
    ),
    hero.primary_link || "#projects"
  );

  setLink(
    $("heroSecondary"),
    pick(
      hero,
      "secondary_cta",
      isEn() ? "Contact Me" : "Hubungi Saya"
    ),
    hero.secondary_link || "#contact"
  );

  $("heroSocials").innerHTML = socialLinks(hero);

  $("aboutText").textContent =
    pick(about, "description", pick(about, "content", ""));

  $("aboutFacts").innerHTML = [
    about.location,
    about.email,
    about.focus
  ].filter(Boolean).map(v =>
    `<span class="fact-pill">${escapeHtml(v)}</span>`
  ).join("");

  $("aboutStatValue").textContent =
    about.stat_value || "01";

  $("aboutStatLabel").textContent =
    pick(about, "stat_label", "Curiosity-led");

  $("aboutQuote").textContent =
    pick(about, "quote", "");

  renderSkills(list("Skills"));
  renderProjects(list("Projects"));
  renderExperience(list("Experience"));

  renderStack(
    "educationList",
    list("Education"),
    "education"
  );

  renderStack(
    "certsList",
    list("Certifications"),
    "cert"
  );

  renderNav(list("Navigation"));
  renderContact(contact);

  $("footerText").textContent =
    `© ${new Date().getFullYear()} ${setting("site_name", "Data Analyst Portfolio")}`;
}


// ==========================================
// LINKS
// ==========================================

function setLink(el, label, url) {
  el.textContent = label;
  el.href = safeUrl(url);

  if (/^https?:/.test(url || "")) {
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  }
}

function socialLinks(obj) {
  const entries = [
    ["LinkedIn", obj.linkedin_url],
    ["GitHub", obj.github_url],
    ["Email", obj.email ? "mailto:" + obj.email : ""]
  ];

  return entries
    .filter(x => x[1])
    .map(([name, url]) =>
      `<a href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`
    )
    .join("");
}


// ==========================================
// NAVIGATION
// ==========================================

function renderNav(items) {
  const fallback = [
    ["about", "About"],
    ["skills", "Skills"],
    ["projects", "Projects"],
    ["experience", "Experience"],
    ["education", "Education"],
    ["contact", "Contact"]
  ];

  const links = items.length
    ? items.map(item => ({
        id: item.target_id || item.anchor || "",
        label: pick(
          item,
          "label",
          item.label_id || item.label_en || ""
        )
      }))
    : fallback.map(x => ({
        id: x[0],
        label: x[1]
      }));

  $("mainNav").innerHTML = links.map(x =>
    `<a href="#${escapeHtml(String(x.id).replace(/^#/, ""))}">${escapeHtml(x.label)}</a>`
  ).join("");
}


// ==========================================
// SKILLS
// ==========================================

function renderSkills(items) {
  $("skillsGrid").innerHTML = items.map(item => {
    const iconUrl = imageUrl(item.icon);

    const iconContent = iconUrl
      ? `<img src="${escapeHtml(iconUrl)}" alt="" loading="lazy">`
      : escapeHtml((item.icon || item.name || "S").slice(0, 2));

    return `
      <article class="skill-card">
        <div class="skill-icon">
          ${iconContent}
        </div>

        <h3>${escapeHtml(pick(item, "name", "Skill"))}</h3>

        <p>${escapeHtml(pick(item, "category", ""))}</p>
      </article>
    `;
  }).join("");
}


// ==========================================
// PROJECTS
// ==========================================

function renderProjects(items) {
  $("projectsGrid").innerHTML = items.map(item => {
    const projectImageUrl = imageUrl(item.image_url);

    const image = projectImageUrl
      ? `
        <div class="project-image">
          <img
            src="${escapeHtml(projectImageUrl)}"
            alt="${escapeHtml(pick(item, "title", "Project"))}"
            loading="lazy"
          >
        </div>
      `
      : `<div class="project-image"></div>`;

    const tags = String(item.tools || item.tags || "")
      .split(/[,;|]/)
      .map(x => x.trim())
      .filter(Boolean);

    const links = [
      item.project_url
        ? `<a href="${escapeHtml(safeUrl(item.project_url))}" target="_blank" rel="noopener"> ${isEn() ? "View project" : "Lihat proyek"} ↗</a>`
        : "",

      item.github_url
        ? `<a href="${escapeHtml(safeUrl(item.github_url))}" target="_blank" rel="noopener">GitHub ↗</a>`
        : ""
    ].join("");

    return `
      <article class="project-card">

        ${image}

        <div class="project-body">

          <div class="project-meta">
            <span>${escapeHtml(pick(item, "category", "Case study"))}</span>
            <span>${escapeHtml(item.year || "")}</span>
          </div>

          <h3>${escapeHtml(pick(item, "title", "Project title"))}</h3>

          <p>
            ${escapeHtml(
              pick(item, "short_description", pick(item, "description", ""))
            )}
          </p>

          <div class="project-tags">
            ${tags.map(t => `<span>${escapeHtml(t)}</span>`).join("")}
          </div>

          <div class="project-links">
            ${links}
          </div>

        </div>
      </article>
    `;
  }).join("");
}


// ==========================================
// EXPERIENCE
// ==========================================

function renderExperience(items) {
  $("experienceList").innerHTML = items.map(item => `
    <article class="timeline-card">

      <div class="timeline-date">
        ${escapeHtml(item.start_date || "")} –
        ${escapeHtml(item.end_date || (isEn() ? "Present" : "Sekarang"))}
      </div>

      <div>
        <h3>${escapeHtml(pick(item, "position", "Position"))}</h3>

        <h4>
          ${escapeHtml(pick(item, "company", "Company"))}
          ${item.location ? " · " + escapeHtml(item.location) : ""}
        </h4>

        <p>${escapeHtml(pick(item, "description", ""))}</p>
      </div>

    </article>
  `).join("");
}


// ==========================================
// EDUCATION & CERTIFICATIONS
// ==========================================

function renderStack(id, items, type) {
  $(id).innerHTML = items.map(item => {
    const title = type === "education"
      ? pick(item, "institution", "Institution")
      : pick(item, "name", "Certification");

    const subtitle = type === "education"
      ? pick(item, "degree", "")
      : pick(item, "issuer", "");

    const date = item.year || item.date || item.start_date || "";
    const detail = pick(item, "description", "");

    const link = item.credential_url
      ? `<p><a href="${escapeHtml(safeUrl(item.credential_url))}" target="_blank" rel="noopener">${isEn() ? "View credential" : "Lihat kredensial"} ↗</a></p>`
      : "";

    return `
      <article class="stack-card">

        <div class="subline">${escapeHtml(date)}</div>

        <h3>${escapeHtml(title)}</h3>

        <p>${escapeHtml(subtitle)}</p>

        ${detail ? `<p>${escapeHtml(detail)}</p>` : ""}

        ${link}

      </article>
    `;
  }).join("");
}


// ==========================================
// CONTACT
// ==========================================

function renderContact(item) {
  $("contactTitle").textContent =
    pick(
      item,
      "title",
      isEn() ? "Have an interesting project?" : "Punya proyek menarik?"
    );

  $("contactText").textContent =
    pick(
      item,
      "description",
      isEn() ? "Let's talk about data." : "Mari diskusikan data."
    );

  const email = item.email || setting("email", "");

  setLink(
    $("contactEmail"),
    isEn() ? "Send an Email" : "Kirim Email",
    email ? "mailto:" + email : "#"
  );

  const links = [
    ["LinkedIn", item.linkedin_url],
    ["GitHub", item.github_url],
    ["WhatsApp", item.whatsapp_url]
  ];

  $("contactLinks").innerHTML = links
    .filter(x => x[1])
    .map(([n, u]) =>
      `<a href="${escapeHtml(safeUrl(u))}" target="_blank" rel="noopener">${n} ↗</a>`
    )
    .join("");
}


// ==========================================
// EVENT LISTENERS
// ==========================================

$("langToggle").addEventListener("click", () =>
  setLanguage(isEn() ? "id" : "en")
);

$("themeToggle").addEventListener("click", () =>
  setTheme(state.theme === "dark" ? "light" : "dark")
);

$("menuToggle").addEventListener("click", () =>
  $("mainNav").classList.toggle("open")
);

$("mainNav").addEventListener("click", e => {
  if (e.target.closest("a")) {
    $("mainNav").classList.remove("open");
  }
});


// ==========================================
// INITIALIZE
// ==========================================

setTheme(state.theme);
setLanguage(state.lang);
loadData();
