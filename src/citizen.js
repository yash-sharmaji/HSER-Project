import { account, report, publicFeed, wireAccounts } from "./accounts.js";
import { download, toCSV } from "./data.js";
import { escapeHTML as e } from "./visuals.js";
export const regions = [
  ["dhanbad", "Dhanbad", "Coalfield", 78, 25],
  ["bokaro", "Bokaro", "Coalfield", 60, 39],
  ["hazaribagh", "Hazaribagh", "Coalfield", 26, 25],
  ["east", "East Singhbhum", "Mineral belt", 75, 77],
  ["west", "West Singhbhum", "Mineral belt", 32, 77],
];
export const hazards = [
  "Gas or smoke",
  "Ground movement",
  "Water ingress",
  "Mine fire / heating",
  "Unsafe access",
  "Dust or environmental concern",
  "Other",
];
export const notices = [
  [
    "dhanbad",
    0,
    "Review",
    "Gas monitoring scenario",
    "Synthetic elevation of a gas signal illustrates an escalation workflow.",
  ],
  [
    "bokaro",
    2,
    "Review",
    "Drainage monitoring scenario",
    "Illustrative water-level increase demonstrates local monitoring and communication.",
  ],
  [
    "hazaribagh",
    4,
    "Information",
    "Restricted access awareness",
    "Example notice about authorized access and restricted mining areas.",
  ],
  [
    "east",
    1,
    "Review",
    "Ground movement scenario",
    "Synthetic vibration anomaly demonstrates review of a ground movement signal.",
  ],
  [
    "west",
    5,
    "Information",
    "Community observations",
    "Example reporting workflow for environmental observations near mining areas.",
  ],
  [
    "dhanbad",
    3,
    "Information",
    "Thermal monitoring awareness",
    "Example of communicating thermal monitoring research to the public.",
  ],
];
const regionName = (id) => regions.find((r) => r[0] === id)?.[1] || "Other";
export function summaries() {
  return regions.map(([id, name]) => ({
    region: name,
    illustrative_notices: notices.filter((n) => n[0] === id).length,
    illustrative_review_notices: notices.filter(
      (n) => n[0] === id && n[2] === "Review",
    ).length,
    data_source: "synthetic example",
  }));
}
let activeRegion = "all",
  activeHazard = "all",
  lang = "en",
  last = null;
const panel = (title, sub, body) =>
  '<section class="panel"><div class="panel-head"><div><h2>' +
  title +
  "</h2>" +
  (sub ? "<p>" + sub + "</p>" : "") +
  "</div></div>" +
  body +
  "</section>";
const head = (title, desc) =>
  '<div class="page-head"><div><h1>' +
  title +
  "</h1><p>" +
  desc +
  "</p></div></div>";
const link = (route, label, style = "primary") =>
  '<a class="btn ' + style + '" href="#' + route + '">' + label + "</a>";
const crumb = (name) =>
  '<div class="breadcrumb"><a href="#home">Home</a> / <span>' +
  name +
  "</span></div>";
const opt = (v, l, a) =>
  '<option value="' +
  e(v) +
  '" ' +
  (v === a ? "selected" : "") +
  ">" +
  e(l) +
  "</option>";
const emergency = `<section id="contacts" class="panel contact"><h2>Emergency contacts &amp; website support</h2><p>Immediate danger · <a href="tel:112">Call 112</a></p><p>DGMS Dhanbad head office · <a href="tel:+913262221000">0326 222 1000</a> · <a href="mailto:dg@dgms.gov.in">dg@dgms.gov.in</a></p><small>General enquiries only by email. This website cannot dispatch help.</small><p>Website issues · <a href="mailto:ysharma8502@gmail.com">ysharma8502@gmail.com</a></p></section>`;
export function sensorNotice(region, signals) {
  const old = notices.find((n) => n[6] === region);
  if (!signals.length) {
    if (old) notices.splice(notices.indexOf(old), 1);
    return;
  }
  const [key, reading, unit] = signals[0];
  if (old?.[7] === key) return;
  if (old) notices.splice(notices.indexOf(old), 1);
  notices.unshift([
    region,
    { water: 2, vibration: 1, temperature: 3 }[key] ?? 0,
    "Review",
    "Simulated sensor alert",
    signals.map(([k, v, u]) => k + " · " + v + " " + u).join(" / "),
    new Date().toISOString(),
    region,
    key,
  ]);
}
function noticeList(items) {
  return items.length
    ? '<div class="citizen-notices">' +
        items
          .map((item) => {
            const [region, h, level, title, desc] = item;
            return (
              '<article class="citizen-notice"><div><small>' +
              regionName(region) +
              " · " +
              hazards[h] +
              '</small><span class="status ' +
              (level === "Review" ? "warning" : "success") +
              '"><i></i>' +
              level +
              "</span></div><h3>" +
              title +
              "</h3><p>" +
              desc +
              '</p><button class="btn link" data-notice="' +
              notices.indexOf(item) +
              '">View details →</button></article>'
            );
          })
          .join("") +
        "</div>"
    : '<p class="empty">No notices match these filters.</p>';
}
function regionView() {
  return (
    '<div class="region-layout"><div class="region-diagram"><strong>Jharkhand mining regions</strong><small>Regional schematic · not to scale</small><div class="map-schematic" role="group" aria-label="Conceptual region selector">' +
    regions
      .map(
        ([id, name, b, x, y]) =>
          '<button class="region-point ' +
          (activeRegion === id ? "region-selected" : "") +
          '" style="--x:' +
          x +
          "%;--y:" +
          y +
          '%" data-region="' +
          id +
          '" aria-pressed="' +
          (activeRegion === id) +
          '"><i></i><span>' +
          name +
          "</span></button>",
      )
      .join("") +
    '<div class="belt-line belt-coal"></div><div class="belt-line belt-mineral"></div></div></div><div class="region-summary"><h3>Regional notices</h3><p class="muted small">Counts of examples, not actual incidents in these districts.</p>' +
    regions
      .map(
        ([id, name, b]) =>
          '<button class="region-row" data-region="' +
          id +
          '"><span><strong>' +
          name +
          "</strong><small>" +
          b +
          "</small></span><b>" +
          notices.filter((n) => n[0] === id).length +
          "</b><span>→</span></button>",
      )
      .join("") +
    "</div></div>"
  );
}
function home() {
  return (
    '<div class="wrap portal citizen-portal"><section class="citizen-hero"><div><p class="eyebrow">For workers, residents and communities</p><h1>Mining safety starts<br>with awareness.</h1><p>Explore mining safety information, learn about common hazards and try a reporting workflow.</p><div class="actions">' +
    link("report", "Report a concern →") +
    link("regional", "Explore regional safety", "outline") +
    "</div>" +
    '<a class="text-link" href="#contacts">Emergency contacts ↓</a>' +
    '</div><aside class="citizen-hero-side"><h2>Public safety services</h2>' +
    [
      [
        "regional",
        "Regional safety overview",
        "Browse illustrative notices by district.",
      ],
      [
        "awareness",
        "Safety awareness",
        "English and Hindi educational material.",
      ],
      ["reports", "Public reports", "Explore demo data and summaries."],
    ]
      .map(
        ([route, name, desc]) =>
          '<a href="#' +
          route +
          '"><span><strong>' +
          name +
          "</strong><small>" +
          desc +
          "</small></span><b>→</b></a>",
      )
      .join("") +
    '</aside></section><section class="public-section"><div class="section-heading"><div><h2>Regional safety overview</h2><p>Choose a mining region to view example safety updates.</p></div><a class="text-link" href="#regional">All regions →</a></div>' +
    regionView() +
    '</section><section class="public-section"><div class="section-heading"><div><h2>Safety notices</h2><p>Example notices only; none represents a verified incident or live alert.</p></div><a class="text-link" href="#regional">View all notices →</a></div>' +
    noticeList(notices.slice(0, 3)) +
    '</section><section class="public-help"><div><h2>Community participation</h2><p>Mining hazards can affect workers, households, surrounding settlements and livelihoods. Early communication and safety awareness are central to this research.</p><a class="text-link" href="#awareness">Learn about safety →</a></div><div><h2>Research at MineShield</h2><p>Explore the proposed research objectives, sensor monitoring, evacuation, optimization and predictive analytics.</p><div class="actions compact">' +
    link("research", "Research objectives", "outline") +
    link("dashboard", "Research dashboard") +
    "</div></div></section>" +
    emergency +
    awareness() +
    "</div>"
  );
}
const filtered = () =>
  noticeList(
    notices.filter(
      (n) =>
        (activeRegion === "all" || n[0] === activeRegion) &&
        (activeHazard === "all" || hazards[n[1]] === activeHazard),
    ),
  );
function regional() {
  return (
    '<div class="wrap portal info-page">' +
    crumb("Regional safety") +
    head(
      "Regional mining safety",
      "Explore example notices across five Jharkhand mining regions. Not a live incident map.",
    ) +
    panel(
      "Browse regions",
      "Choose a region using the schematic or list.",
      regionView(),
    ) +
    panel(
      "Example safety notices",
      "Demonstration workflows, not current conditions.",
      '<div class="controlbar public-filters"><label class="field"><span>Region</span><select id="publicRegion">' +
        opt("all", "All regions", activeRegion) +
        regions.map((r) => opt(r[0], r[1], activeRegion)).join("") +
        '</select></label><label class="field"><span>Hazard category</span><select id="publicHazard">' +
        opt("all", "All categories", activeHazard) +
        hazards.map((t) => opt(t, t, activeHazard)).join("") +
        '</select></label></div><div id="publicNotices">' +
        filtered() +
        "</div>",
    ) +
    "</div>"
  );
}
const content = {
  en: [
    "Mining safety awareness",
    "General educational information. Follow authorized site-specific instructions and training.",
    "हिन्दी में पढ़ें",
    [
      [
        "Gas and air quality",
        "Some gases cannot be reliably identified by smell. Gas monitoring and ventilation are important. Follow safety personnel’s instructions.",
      ],
      [
        "Ground movement",
        "Roof, slope and ground movement hazards require monitoring and approved engineering controls. Raise concerns with authorized safety personnel.",
      ],
      [
        "Water and fire hazards",
        "Water ingress and combustion can affect operations. Follow site alarms and authorized emergency and evacuation procedures.",
      ],
      [
        "Community observations",
        "Share concerns through appropriate official channels. Do not approach restricted workings or unstable ground to collect evidence.",
      ],
      [
        "Safety participation",
        "Use recognized reporting channels and safety committees. Participate in authorized training and emergency drills.",
      ],
      [
        "Community wellbeing",
        "Mining hazards may affect surrounding settlements and livelihoods. Reliable information and accessible reporting support community wellbeing.",
      ],
    ],
  ],
  hi: [
    "खनन सुरक्षा जागरूकता",
    "सामान्य शैक्षिक जानकारी। खदान के अधिकृत सुरक्षा निर्देशों और प्रशिक्षण का पालन करें।",
    "Read in English",
    [
      [
        "गैस और वायु की गुणवत्ता",
        "कुछ गैसों की पहचान गंध से विश्वसनीय रूप से नहीं हो सकती। गैस निगरानी और वेंटिलेशन महत्वपूर्ण हैं। सुरक्षा कर्मियों के निर्देशों का पालन करें।",
      ],
      [
        "भूमि की हलचल",
        "छत, ढलान और जमीन की अस्थिरता के जोखिम के लिए निगरानी और अनुमोदित इंजीनियरिंग नियंत्रण आवश्यक हैं। अधिकृत सुरक्षा कर्मियों को सूचित करें।",
      ],
      [
        "पानी और आग के खतरे",
        "पानी का प्रवेश और आग संचालन को प्रभावित कर सकते हैं। सुरक्षा अलार्म और अधिकृत आपातकालीन निर्देशों का पालन करें।",
      ],
      [
        "समुदाय की जानकारी",
        "संबंधित आधिकारिक माध्यमों से अपनी चिंता साझा करें। जानकारी जुटाने के लिए प्रतिबंधित क्षेत्र या अस्थिर जमीन के पास न जाएँ।",
      ],
      [
        "सुरक्षा में भागीदारी",
        "मान्य रिपोर्टिंग माध्यमों और सुरक्षा समितियों का उपयोग करें। अधिकृत प्रशिक्षण और आपातकालीन अभ्यास में भाग लें।",
      ],
      [
        "समुदाय का कल्याण",
        "खनन के खतरे आजीविका और आसपास के इलाकों को प्रभावित कर सकते हैं। विश्वसनीय जानकारी और सुगम रिपोर्टिंग समुदाय के कल्याण में सहायक हैं।",
      ],
    ],
  ],
};
function awareness() {
  const [title, desc, toggle, cards] = content[lang];
  return (
    '<section id="awareness" lang="' +
    lang +
    '">' +
    "<h2>" +
    title +
    "</h2><p>" +
    desc +
    "</p>" +
    '<div class="language-bar"><button class="btn outline" id="toggleLanguage">' +
    toggle +
    '</button></div><div class="awareness-grid">' +
    cards
      .map(
        ([t, p]) =>
          '<article class="panel"><h2>' + t + "</h2><p>" + p + "</p></article>",
      )
      .join("") +
    "</div>" +
    "</section>"
  );
}
function reports() {
  return (
    '<div class="wrap portal info-page">' +
    crumb("Public reports") +
    head(
      "Public reports and summaries",
      "Aggregated demonstration data, not actual accident or worker records.",
    ) +
    publicFeed() +
    panel(
      "Illustrative notices by region",
      "Counts of seeded examples, not hazard frequency or safety rankings.",
      '<div class="public-bars">' +
        summaries()
          .map(
            (r) =>
              '<div class="public-bar-row"><strong>' +
              r.region +
              '</strong><div class="bar"><i style="width:' +
              (r.illustrative_notices / notices.length) * 100 +
              '%"></i></div><b>' +
              r.illustrative_notices +
              "</b></div>",
          )
          .join("") +
        '</div><button class="btn outline" id="exportPublic">Download summary CSV</button>',
    ) +
    panel(
      "Research outputs",
      "Learn about the proposed project.",
      '<div class="tool-grid"><a href="#research"><strong>Research objectives</strong><span>Methodology and scope →</span></a><a href="#architecture"><strong>System architecture</strong><span>Technology components →</span></a><a href="#awareness"><strong>Safety resources</strong><span>Community awareness →</span></a></div>',
    ) +
    "</div>"
  );
}
export const citizenPages = { home, regional, report, account, reports };
export function wireCitizen(page, render) {
  wireAccounts(render);
  document.getElementById("main").onclick = (event) => {
    const target = event.target
      .closest(".citizen-notice")
      ?.querySelector("[data-notice]");
    if (!target) return;
    const [region, h, level, title, desc, date] =
      notices[target.dataset.notice];
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", title);
    dialog.innerHTML = `<h2>${e(title)}</h2><p>${e(desc)}</p><dl class="facts"><dt>District and category</dt><dd>${regionName(region)} · ${hazards[h]}</dd><dt>Published by</dt><dd>${date ? "MineShield automated monitor" : "MineShield editorial demo"}</dd><dt>Source</dt><dd>${date ? "Simulated gateway · threshold breach" : "Regional training dataset"}</dd><dt>Published</dt><dd>${date ? new Date(date).toLocaleString("en-IN") : "Undated training notice"}</dd></dl><form method="dialog"><button class="btn primary">Close</button></form>`;
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  };
  document.querySelectorAll("[data-region]").forEach((b) =>
    b.addEventListener("click", () => {
      activeRegion = b.dataset.region;
      activeHazard = "all";
      if (page === "regional") render();
      else location.hash = "regional";
    }),
  );
  const by = (id) => document.getElementById(id);
  by("publicRegion")?.addEventListener("change", (ev) => {
    activeRegion = ev.target.value;
    render();
  });
  by("publicHazard")?.addEventListener("change", (ev) => {
    activeHazard = ev.target.value;
    by("publicNotices").innerHTML = filtered();
  });
  by("toggleLanguage")?.addEventListener("click", () => {
    lang = lang === "en" ? "hi" : "en";
    render();
  });
  by("exportPublic")?.addEventListener("click", () =>
    download("mineshield-public-example-summary.csv", toCSV(summaries())),
  );
}
