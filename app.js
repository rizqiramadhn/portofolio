/*
 * WEB PORTO - Frontend
 * Supports:
 * - Indonesian / English
 * - Google Drive image URLs
 * - Google Sheets + Apps Script JSONP
 * - Light / Dark theme
 */

// PENTING:
// Pertahankan URL Apps Script /exec milikmu yang sekarang.
// Jangan menggantinya dengan placeholder jika sudah terisi.
const API_URL = "https://script.google.com/macros/s/AKfycbzMPFwacGYKm2A-rty6d3onnV1A3idmDl4A3qlKTaF_iUzLesbdjxkh9aUT54B8IPY5/exec";

// Naikkan versi key agar cache frontend versi lama tidak digunakan.
const CLIENT_CACHE_KEY = "da_portfolio_payload_v2";
const CLIENT_CACHE_MS = 60 * 1000;

const state = {
  lang: localStorage.getItem("portfolio_lang") || "id",
  theme: localStorage.getItem("portfolio_theme") || "light",
  payload: null
};

const $ = (id) => document.getElementById(id);
const isEn = () => state.lang === "en";


// ==========================================
// DEFAULT TRANSLATIONS
// ==========================================

const translations = {
  id: {
    heroEyebrow: "",
    heroSummary: "Mengubah data menjadi insight yang bermakna.",
    heroNote: "Mengubah data menjadi keputusan",

    aboutEyebrow: "KENALI SAYA",
    aboutTitle: "Tentang Saya",

    skillsEyebrow: "KEAHLIAN",
    skillsTitle: "Tools & Keahlian",

    projectsEyebrow: "KARYA PILIHAN",
    projectsTitle: "Proyek",
    projectsIntro: "Beberapa studi kasus untuk mengubah data menjadi insight yang dapat ditindaklanjuti.",

    experienceEyebrow: "PERJALANAN",
    experienceTitle: "Pengalaman",

    educationEyebrow: "LATAR BELAKANG",
    educationTitle: "Pendidikan",

    certsEyebrow: "PENGEMBANGAN DIRI",
    certsTitle: "Sertifikasi",

    contactEyebrow: "MARI TERHUBUNG",

    backToTop: "Kembali ke atas ↑",
    loading: "Memuat portfolio…",

    heroGreeting: "Halo, saya",
    heroPrimary: "Lihat Proyek",
    heroSecondary: "Hubungi Saya",

    contactTitle: "Punya proyek menarik?",
    contactText: "Mari diskusikan bagaimana data dapat membantu bisnis Anda.",
    contactEmail: "Kirim Email",

    viewProject: "Lihat proyek",
    viewCredential: "Lihat kredensial",
    present: "Sekarang"
  },

  en: {
    heroEyebrow: "",
    heroSummary: "Turning data into meaningful insights.",
    heroNote: "Turning data into decisions",

    aboutEyebrow: "ABOUT ME",
    aboutTitle: "About Me",

    skillsEyebrow: "EXPERTISE",
    skillsTitle: "Tools & Skills",

    projectsEyebrow: "SELECTED WORK",
    projectsTitle: "Projects",
    projectsIntro: "A selection of case studies turning data into actionable insights.",

    experienceEyebrow: "MY JOURNEY",
    experienceTitle: "Experience",

    educationEyebrow: "BACKGROUND",
    educationTitle: "Education",

    certsEyebrow: "PROFESSIONAL DEVELOPMENT",
    certsTitle: "Certifications",

    contactEyebrow: "LET'S CONNECT",

    backToTop: "Back to top ↑",
    loading: "Loading portfolio…",

    heroGreeting: "Hello, I'm",
    heroPrimary: "View Projects",
    heroSecondary: "Contact Me",

    contactTitle: "Have an interesting project?",
    contactText: "Let's discuss how data can help your business.",
    contactEmail: "Send an Email",

    viewProject: "View project",
    viewCredential: "View credential",
    present: "Present"
  }
};


// ==========================================
// TEXT HELPERS
// ==========================================

function defaultText(key) {
  return translations[state.lang]?.[key] ??
    translations.id[key] ??
    "";
}

function text(obj, base, fallback = "") {
  if (!obj) return fallback;

  const hasValue = value =>
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "";

  // Contoh: profession_id / profession_en, tagline_id / tagline_en.
  const localized = obj[`${base}_${state.lang}`];

  if (hasValue(localized)) {
    return String(localized).trim();
  }

  // Kolom dasar tetap didukung untuk kompatibilitas data lama.
  if (state.lang === "id" && hasValue(obj[base])) {
    return String(obj[base]).trim();
  }

  // Bahasa Inggris tidak mengambil teks Indonesia secara otomatis.
  if (state.lang === "en") {
    return fallback;
  }

  return hasValue(obj[base]) ? String(obj[base]).trim() : fallback;
}

const pick = (obj, base, fallback = "") =>
  text(obj, base, fallback);

// Baca field bilingual Hero secara eksplisit dan toleran terhadap
// variasi kapitalisasi/spasi pada nama header dari Google Sheets.
function pickHeroLocalized(hero, field, fallback = "") {
  if (!hero || typeof hero !== "object") return fallback;

  const wanted = `${field}_${state.lang}`.toLowerCase();
  const key = Object.keys(hero).find(
    name => String(name).trim().toLowerCase() === wanted
  );
  const value = key ? hero[key] : "";

  if (value !== undefined && value !== null && String(value).trim() !== "") {
    return String(value).trim();
  }

  // Kompatibilitas dengan kolom lama.
  const legacyKey = Object.keys(hero).find(
    name => String(name).trim().toLowerCase() === field.toLowerCase()
  );
  const legacyValue = legacyKey ? hero[legacyKey] : "";
  if (state.lang === "id" && legacyValue !== undefined && legacyValue !== null && String(legacyValue).trim() !== "") {
    return String(legacyValue).trim();
  }

  return fallback;
}

const safeUrl = (url) =>
  /^https?:\/\//i.test(String(url || "")) ||
  /^mailto:/i.test(String(url || ""))
    ? url
    : "#";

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
// GOOGLE DRIVE IMAGE URL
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


// ==========================================
// THEME
// ==========================================

function setTheme(theme) {
  state.theme = theme;

  document.documentElement.dataset.theme = theme;

  if ($("themeIcon")) {
    $("themeIcon").textContent =
      theme === "dark" ? "☀" : "☾";
  }

  localStorage.setItem("portfolio_theme", theme);
}


// ==========================================
// LANGUAGE
// ==========================================

function setLanguage(lang) {
  state.lang = lang;

  document.documentElement.lang = lang;

  if ($("langToggle")) {
    $("langToggle").textContent =
      lang === "id" ? "EN" : "ID";
  }

  localStorage.setItem("portfolio_lang", lang);

  if (state.payload) {
    renderPortfolio();
  }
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

  // Pastikan indikator loading selalu memiliki akhir yang jelas.
  $("loadingState").hidden = false;
  $("errorState").hidden = true;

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
    console.warn("Cache tidak dapat dibaca:", error);
  }

  if (!API_URL.startsWith("https://script.google.com/")) {
    $("loadingState").hidden = true;

    if (!hasCachedData) {
      $("errorState").hidden = false;
    }

    console.error("API_URL belum dikonfigurasi.");
    return;
  }

  try {
    // Ambil data terbaru dari Apps Script.
    const payload = await jsonp(`${API_URL}${API_URL.includes("?") ? "&" : "?"}refresh=1`);

    if (!payload || !payload.success || !payload.data) {
      throw new Error("API returned an invalid response");
    }

    state.payload = payload;

    try {
      sessionStorage.setItem(
        CLIENT_CACHE_KEY,
        JSON.stringify({
          savedAt: Date.now(),
          payload
        })
      );
    } catch (cacheError) {
      console.warn("Cache browser tidak dapat disimpan:", cacheError);
    }

    renderPortfolio();

    $("loadingState").hidden = true;
    $("errorState").hidden = true;

  } catch (error) {
    if (!hasCachedData) {
      $("errorState").textContent =
        "Data belum dapat dimuat. " +
        (error && error.message ? error.message : "Periksa koneksi dan URL Apps Script.");
      $("errorState").hidden = false;
    } else {
      console.warn("Data terbaru gagal dimuat; menampilkan cache:", error);
    }

    console.error("Gagal mengambil data:", error);
  } finally {
    // Tidak membiarkan tulisan Memuat portfolio… tampil selamanya.
    $("loadingState").hidden = true;
  }
}


// ==========================================
// UI TEXT FROM GOOGLE SHEETS
// ==========================================

function getUiTexts() {
  const rows = list("UI_Text");

  const result = {};

  rows.forEach(item => {
    if (!item.key) return;

    const key = String(item.key).trim();

    const fallback = defaultText(key);

    result[key] = text(
      item,
      "text",
      fallback
    );
  });

  return result;
}

function renderStaticTranslations() {
  const ui = getUiTexts();

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;

    const translated =
      ui[key] !== undefined && ui[key] !== ""
        ? ui[key]
        : defaultText(key);

    if (translated) {
      el.textContent = translated;
    }
  });
}


// ==========================================
// RENDER PORTFOLIO
// ==========================================

function renderPortfolio() {
  const d = state.payload.data || {};

  const hero = (d.Hero || [])[0] || {};
  const about = (d.About || [])[0] || {};
  const contact = (d.Contact || [])[0] || {};

  // Terjemahkan semua teks statis.
  renderStaticTranslations();

  $("siteBrand").textContent =
    setting("site_name", "Data Analyst") + ".";

  $("heroEyebrow").textContent =
    pick(hero, "eyebrow", defaultText("heroEyebrow"));

  $("heroGreeting").textContent =
    pick(hero, "greeting", defaultText("heroGreeting"));

  $("heroName").innerHTML =
    `${escapeHtml(pick(hero, "name", "Rizqi"))}<span>.</span>`;

  // PROFESSION: langsung baca profession_id / profession_en.
  $("heroRole").textContent = pickHeroLocalized(
    hero,
    "profession",
    pick(hero, "role", "Data Analyst")
  );

  // TAGLINE UTAMA: tagline_id / tagline_en ditampilkan pada teks
  // deskripsi utama Hero (contoh: "Mengubah data menjadi insight yang bermakna.").
  // Jangan membaca field summary lama karena sumber kontennya sekarang adalah
  // kolom tagline_id dan tagline_en di sheet Hero.
  $("heroSummary").textContent = pickHeroLocalized(
    hero,
    "tagline",
    pick(hero, "summary", defaultText("heroSummary"))
  );

  // Catatan mengambang tetap memakai terjemahan UI default tersendiri;
  // tidak menggunakan kolom tagline agar teks tagline tidak tertukar/duplikat.
  $("heroNote").textContent = defaultText("heroNote");

  // Hero image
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
    pick(hero, "primary_cta", defaultText("heroPrimary")),
    hero.primary_link || "#projects"
  );

  setLink(
    $("heroSecondary"),
    pick(hero, "secondary_cta", defaultText("heroSecondary")),
    hero.secondary_link || "#contact"
  );

  $("heroSocials").innerHTML = socialLinks(hero);

  // About
  $("aboutText").textContent =
    pick(about, "description", pick(about, "content", ""));

  $("aboutFacts").innerHTML = [
    about.location,
    about.email,
    about.focus
  ]
    .filter(Boolean)
    .map(v =>
      `<span class="fact-pill">${escapeHtml(v)}</span>`
    )
    .join("");

  $("aboutStatValue").textContent =
    about.stat_value || "01";

  $("aboutStatLabel").textContent =
    pick(about, "stat_label", "Curiosity-led");

  $("aboutQuote").textContent =
    pick(about, "quote", "");

  // Other sections
  renderSkills(list("Skills"));
  renderProjects(list("Projects"));
  renderExperience(list("Experience"));

  const educationItems = list("Education");
  const certificationItems = list("Certifications");

  renderStack("educationList", educationItems, "education");
  renderStack("certsList", certificationItems, "cert");

  // Sembunyikan kolom beserta judulnya jika tidak ada baris aktif.
  $("educationColumn").hidden = educationItems.length === 0;
  $("certificationColumn").hidden = certificationItems.length === 0;
  $("education").hidden =
    educationItems.length === 0 && certificationItems.length === 0;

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

  const visibleLinks = links.filter(x =>
    !(x.id.replace(/^#/, "") === "education" && $("education").hidden)
  );

  $("mainNav").innerHTML = visibleLinks.map(x =>
    `<a href="#${escapeHtml(String(x.id).replace(/^#/, ""))}">${escapeHtml(x.label)}</a>`
  ).join("");
}


// ==========================================
// SKILLS
// ==========================================

function renderSkills(items) {
  $("skillsGrid").innerHTML = items.map(item => {
    const icon = imageUrl(item.icon);

    const iconContent = icon
      ? `<img src="${escapeHtml(icon)}" alt="" loading="lazy">`
      : escapeHtml((item.icon || item.skill_name || item.name || "S").slice(0, 2));

    // Mengikuti nama kolom pada sheet Skills:
    // category_id / category_en, description_id / description_en.
    // skill_name tidak memiliki kolom terjemahan, sehingga tetap sama di ID dan EN.
    const skillName = isEn()
      ? (item.skill_name_en || item.skill_name || item.name || "Skill")
      : (item.skill_name || item.name || "Skill");

    const category = isEn()
      ? (item.category_en || item.category_id || "")
      : (item.category_id || item.category || "");

    const description = isEn()
      ? (item.description_en || item.description_id || "")
      : (item.description_id || item.description || "");

    return `
      <article class="skill-card">
        <div class="skill-icon">
          ${iconContent}
        </div>

        <h3>${escapeHtml(skillName)}</h3>
        <p class="skill-category">${escapeHtml(category)}</p>
        ${description ? `<p class="skill-description">${escapeHtml(description)}</p>` : ""}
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
        ? `<a href="${escapeHtml(safeUrl(item.project_url))}" target="_blank" rel="noopener">${defaultText("viewProject")} ↗</a>`
        : "",

      item.github_url
        ? `<a href="${escapeHtml(safeUrl(item.github_url))}" target="_blank" rel="noopener">GitHub ↗</a>`
        : ""
    ].join("");

    const cardUrl = safeUrl(item.project_url || item.github_url || "");
    const cardLink = cardUrl !== "#"
      ? `<a class="project-card-hitarea" href="${escapeHtml(cardUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(defaultText("viewProject") + ": " + pick(item, "title", "Project"))}"></a>`
      : "";

    return `
      <article class="project-card">

        ${cardLink}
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
        ${escapeHtml(item.end_date || defaultText("present"))}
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
      ? `<p><a href="${escapeHtml(safeUrl(item.credential_url))}" target="_blank" rel="noopener">${defaultText("viewCredential")} ↗</a></p>`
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
    pick(item, "title", defaultText("contactTitle"));

  $("contactText").textContent =
    pick(item, "description", defaultText("contactText"));

  const email = item.email || setting("email", "");

  setLink(
    $("contactEmail"),
    defaultText("contactEmail"),
    email ? "mailto:" + email : "#"
  );

  const links = [
    ["LinkedIn", item.linkedin_url],
    ["GitHub", item.github_url],
    ["WhatsApp", item.whatsapp_url]
  ];

  $("contactLinks").innerHTML = links
    .filter(x => x[1])
    .map(([name, url]) =>
      `<a href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noopener">${name} ↗</a>`
    )
    .join("");
}


// ==========================================
// EVENT LISTENERS
// ==========================================

$("langToggle").addEventListener("click", () => {
  setLanguage(isEn() ? "id" : "en");
});

$("themeToggle").addEventListener("click", () => {
  setTheme(state.theme === "dark" ? "light" : "dark");
});

$("menuToggle").addEventListener("click", () => {
  $("mainNav").classList.toggle("open");
});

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
