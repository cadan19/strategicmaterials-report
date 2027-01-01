import fs from "node:fs";
import path from "node:path";

const SITE_MODE = (process.env.SITE_MODE || "smr").toLowerCase(); // 'hub' | 'smr' | 'bmr'
const DIST_DIR = path.join(process.cwd(), "dist");

const SITE_CFG = {
  hub: {
    siteCode: "all",
    domain: "https://mineralsledger.org",
    brand: "Minerals Ledger",
    tagline: "Critical Minerals & Battery Materials Traceability Suite",
    title: "Minerals Ledger Hub — Critical Minerals & Battery Materials Traceability Suite",
    desc: "Independent institutional observatory coordinating strategicmaterials.report (upstream mining, refining, RMI/CRMA/OECD) and batterymaterials.report (downstream cell makers, recyclers, EV-OEMs, EU Battery Reg 2023/1542) with SHA-256 and RFC 3161 attestations.",
    accent: "#0f766e",
    accentDark: "#115e59",
    bg: "#f4f6f9",
    nav: [
      { label: "Suite Hub", href: "/" },
      { label: "Strategic Materials (SMR)", href: "https://strategicmaterials.report/" },
      { label: "Battery Materials (BMR)", href: "https://batterymaterials.report/" },
      { label: "Audit Brief", href: "#audit-brief" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "Verify Offline", href: "https://github.com/cadan19/minerals-verify" },
    ],
  },
  smr: {
    siteCode: "smr",
    domain: "https://strategicmaterials.report",
    brand: "Strategic Materials Report",
    tagline: "Upstream Critical Minerals Traceability Ledger",
    title: "Strategic Materials Report — Upstream Critical Minerals Traceability Ledger",
    desc: "Append-only SHA-256 and RFC 3161 timestamped traceability ledger tracking upstream lithium, cobalt, nickel, graphite, and rare earth producers plus RMI RMAP, EU CRMA (2024/1252), OECD DDG, USGS, and IEA disclosures.",
    accent: "#b45309",
    accentDark: "#92400e",
    bg: "#f4f6f9",
    nav: [
      { label: "Map & Upstream Ledger", href: "#map" },
      { label: "Minerals Hub", href: "https://mineralsledger.org/" },
      { label: "Battery Materials", href: "https://batterymaterials.report/" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "RSS Feed", href: "/feed.xml" },
      { label: "Verify Offline", href: "https://github.com/cadan19/minerals-verify" },
    ],
  },
  bmr: {
    siteCode: "bmr",
    domain: "https://batterymaterials.report",
    brand: "Battery Materials Report",
    tagline: "Downstream Battery & EV-OEM Traceability Ledger",
    title: "Battery Materials Report — Downstream Battery & EV-OEM Traceability Ledger",
    desc: "Append-only SHA-256 and RFC 3161 timestamped traceability ledger tracking cell manufacturers, battery recyclers, EV-OEMs, EU Battery Regulation 2023/1542, Battery Passport, and US IRA/FEOC disclosures.",
    accent: "#1d4ed8",
    accentDark: "#1e40af",
    bg: "#f4f6f9",
    nav: [
      { label: "Map & Downstream Ledger", href: "#map" },
      { label: "Minerals Hub", href: "https://mineralsledger.org/" },
      { label: "Strategic Materials", href: "https://strategicmaterials.report/" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "RSS Feed", href: "/feed.xml" },
      { label: "Verify Offline", href: "https://github.com/cadan19/minerals-verify" },
    ],
  },
};

const cfg = SITE_CFG[SITE_MODE] || SITE_CFG.hub;
const API_BASE = (process.env.MINERALS_PUBLIC_API_BASE || cfg.domain).replace(/\/+$/, "");
const BUILD_FALLBACK_ORIGIN = (process.env.MINERALS_BUILD_ORIGIN || "").replace(/\/+$/, "");

function escHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escXml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function slugify(s) {
  const clean = String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "source";
}

function sourcePathFor(row) {
  const entity = slugify(row.entity_name || "entity").slice(0, 40);
  const doc = slugify(row.canonical_key || row.scope || "disclosure").slice(0, 64);
  return `/v/${entity}/${doc}/`;
}

function badgePill(text, tone = "neutral") {
  const styles = {
    ok: "background:#DCFCE7;color:#166534;border:1px solid #BBF7D0;",
    warn: "background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;",
    danger: "background:#FEE2E2;color:#991B1B;border:1px solid #FECACA;",
    info: "background:#E0F2FE;color:#075985;border:1px solid #BAE6FD;",
    neutral: "background:#F1F5F9;color:#334155;border:1px solid #E2E8F0;",
  };
  return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;${styles[tone] || styles.neutral}">${escHtml(text)}</span>`;
}

function outcomeTone(o) {
  if (o === "verified") return "ok";
  if (o === "blocked_waf") return "warn";
  return "danger";
}

function isCrossDomainHref(href) {
  if (!/^https?:\/\//i.test(String(href || ""))) return false;
  try {
    return new URL(href).origin !== new URL(cfg.domain).origin;
  } catch {
    return false;
  }
}

function extAttrs(href) {
  return isCrossDomainHref(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
}

function extIcon(href) {
  return isCrossDomainHref(href) ? '<span class="ext-icon" aria-hidden="true">&#8599;</span>' : "";
}

function renderAnchor(href, labelHtml, extra = "") {
  const clsAttr = extra ? ` ${extra}` : "";
  return `<a href="${escHtml(href)}"${extAttrs(href)}${clsAttr}>${labelHtml}${extIcon(href)}</a>`;
}

const JURISDICTION_CENTROIDS = {
  US: [39.5, -98.3],
  CA: [56.1, -106.3],
  CN: [35.8, 104.1],
  DE: [51.2, 10.4],
  JP: [36.2, 138.3],
  GB: [54.0, -2.0],
  UK: [54.0, -2.0],
  KR: [36.5, 127.8],
  SE: [62.0, 15.0],
  EU: [50.85, 4.35],
  IN: [21.1, 78.9],
  FR: [46.6, 2.2],
  NO: [60.5, 8.5],
  NL: [52.1, 5.3],
  CH: [46.8, 8.2],
  ES: [40.4, -3.7],
  BE: [50.5, 4.5],
  HK: [22.3, 114.2],
  SK: [48.7, 19.7],
  FI: [61.9, 25.7],
  DK: [56.2, 9.5],
  SG: [1.35, 103.8],
  MY: [4.2, 101.9],
  AU: [-25.3, 133.8],
  ZA: [-29.0, 24.0],
  BR: [-14.2, -51.9],
  CL: [-24.5, -69.5],
  CD: [-4.0, 21.8],
  RU: [61.5, 105.3],
  ID: [-2.5, 118.0],
  AR: [-34.6, -64.0],
  RS: [44.0, 21.0],
  ZW: [-19.0, 29.2],
  GLOBAL: [24.0, 12.0],
};

function coordsForSource(row, idx) {
  const code = String(row.jurisdiction || "Global").trim().toUpperCase();
  const base = JURISDICTION_CENTROIDS[code] || JURISDICTION_CENTROIDS.GLOBAL;
  const angle = (idx * 2.399963) % (Math.PI * 2);
  const rad = 0.35 + ((idx % 8) * 0.28);
  return [
    Number((base[0] + Math.sin(angle) * rad).toFixed(3)),
    Number((base[1] + Math.cos(angle) * rad).toFixed(3)),
  ];
}

function sharedCss() {
  return `
:root{--navy:#0f172a;--navy-dark:#070d1a;--accent:${cfg.accent};--accent-dark:${cfg.accentDark};--bg:${cfg.bg};--card:#FFFFFF;--ink:#0f172a;--muted:#64748b;--border:#e2e8f0;}
*{box-sizing:border-box}
body{margin:0;overflow-x:hidden;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.58}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.topbar{background:var(--navy);color:#fff;border-bottom:1px solid rgba(255,255,255,.08)}
.wrap{max-width:1240px;margin:0 auto;padding:0 20px}
.nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:15px 0}
.brand{font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#fff;display:flex;align-items:center;gap:10px}
.brand-dot{width:10px;height:10px;border-radius:50%;background:var(--accent);display:inline-block}
.nav-links{display:flex;gap:18px;flex-wrap:wrap;font-size:14px}
.nav-links a{color:#cbd5e1;font-weight:500}.nav-links a:hover{color:#fff}
.ticker-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#10b981;flex-shrink:0}
.ticker-dot.warn{background:#f59e0b}.ticker-dot.danger{background:#ef4444}
.map-shell{border:1px solid #1e293b;border-radius:10px;overflow:hidden;background:#090e17;box-shadow:0 4px 18px rgba(9,14,23,.18)}
#ml-map,#ml-map.leaflet-container,.leaflet-container{background:#090e17}
#ml-map{height:400px;width:100%}
.leaflet-control-zoom{border:1px solid #1e293b !important;box-shadow:0 2px 8px rgba(0,0,0,.45) !important;border-radius:8px;overflow:hidden}
.leaflet-control-zoom a{background:#0d1520 !important;color:#e2e8f0 !important;border-bottom:1px solid #1e293b !important}
.leaflet-control-zoom a:hover{background:#162235 !important;color:#fff !important}
.leaflet-control-zoom a:last-child{border-bottom:none !important}
.leaflet-control-attribution{background:rgba(13,21,32,.88) !important;color:#94a3b8 !important;border-top:1px solid #1e293b;border-left:1px solid #1e293b;font-size:11px;padding:2px 6px !important}
.leaflet-control-attribution a{color:#cbd5e1 !important}
.leaflet-popup-content-wrapper,.leaflet-popup-tip{background:#0d1520 !important;color:#e2e8f0 !important;border:1px solid #1e293b;box-shadow:0 8px 24px rgba(0,0,0,.55)}
.leaflet-popup-content a{color:#38bdf8;font-weight:600}
.ml-osm-dark{filter:invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%)}
.ml-desk-ticker{display:flex;align-items:stretch;background:#070d16;border-top:1px solid #1e293b;overflow:hidden;position:relative;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;color:#cbd5e1}
.ml-desk-badge{position:relative;z-index:2;display:flex;align-items:center;gap:7px;padding:10px 14px;background:#0f192b;color:#2dd4bf;border-right:1px solid #334155;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;flex-shrink:0}
.ml-desk-dot{width:7px;height:7px;border-radius:50%;background:#2dd4bf;box-shadow:0 0 8px rgba(45,212,191,.75);animation:ml-pulse 2.2s ease-in-out infinite}
.ml-desk-viewport{flex:1;min-width:0;overflow:hidden;display:flex;align-items:center;padding:8px 0;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 28px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 28px),transparent 100%)}
.ml-desk-track{display:flex;width:max-content;will-change:transform;animation:ml-desk-scroll var(--ml-ticker-dur,100s) linear infinite}
.ml-desk-group{display:flex;align-items:center;gap:22px;padding-left:16px;padding-right:10px;white-space:nowrap;flex-shrink:0}
.ml-desk-ticker:hover .ml-desk-track,.ml-desk-ticker:focus-within .ml-desk-track{animation-play-state:paused}
.ml-desk-item{appearance:none;background:transparent;border:none;padding:3px 7px;border-radius:4px;font:inherit;color:#cbd5e1;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;transition:background .15s,color .15s}
.ml-desk-item:hover,.ml-desk-item:focus-visible{background:rgba(45,212,191,.14);color:#fff;outline:1px solid rgba(45,212,191,.45)}
.ml-desk-item strong{color:#f1f5f9}
.ml-desk-sep{color:#334155}
@keyframes ml-desk-scroll{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}
@keyframes ml-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){.ml-desk-track{animation:none !important}.ml-desk-viewport{overflow-x:auto;-webkit-mask-image:none;mask-image:none}.ml-desk-dot{animation:none}}
@media (max-width:640px){.wrap{padding:0 14px}#ml-map{height:300px}.card{padding:16px}.ml-desk-badge{padding:8px 10px;font-size:10px;letter-spacing:.05em}.ml-desk-ticker{font-size:11px}}
tr.row-highlight td{background:#ecfeff !important;box-shadow:inset 0 2px 0 #0d9488,inset 0 -2px 0 #0d9488;transition:background .3s ease}
.hero{background:linear-gradient(135deg,var(--navy) 0%,#1e293b 100%);color:#fff;padding:42px 0 36px}
.hero h1{margin:0 0 12px;font-size:clamp(26px,3.6vw,38px);line-height:1.18;letter-spacing:-0.02em}
.hero p{margin:0;max-width:860px;color:#cbd5e1;font-size:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-top:24px}
.kpi{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:14px 16px}
.kpi .label{font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8}
.kpi .val{font-size:24px;font-weight:800;margin-top:4px;color:#fff}
.kpi .sub{font-size:12px;color:#94a3b8;margin-top:2px}
main{padding:28px 0 56px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:22px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.outlet-card{border-top:4px solid #b45309;display:flex;flex-direction:column;justify-content:space-between}
.outlet-card.bmr{border-top-color:#1d4ed8}
.btn{display:inline-block;background:var(--accent);color:#fff;padding:9px 16px;border-radius:8px;font-size:14px;font-weight:600;border:none;cursor:pointer}
.btn:hover{background:var(--accent-dark);text-decoration:none}
.btn-outline{background:#fff;color:var(--accent);border:1px solid var(--accent)}
.btn-outline:hover{background:#f8fafc}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;align-items:center}
.controls input,.controls select{padding:9px 12px;border:1px solid var(--border);border-radius:8px;font-size:14px;background:#fff;color:var(--ink)}
.controls input{flex:1;min-width:220px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;padding:10px;border-bottom:2px solid var(--border);color:var(--muted);font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
td{padding:11px 10px;border-bottom:1px solid var(--border);vertical-align:top}
tr:hover td{background:#f8fafc}
tr.extra-row{display:none}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
.tag{display:inline-block;padding:1px 7px;margin:2px 3px 0 0;border-radius:4px;font-size:11px;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
.faq-item{border-top:1px solid var(--border);padding:14px 0}.faq-item:first-child{border-top:none;padding-top:0}
.faq-item h3{margin:0 0 6px;font-size:15.5px;color:var(--navy)}
.faq-item p{margin:0;color:#334155;font-size:14px}
.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:12px}
.form-grid input,textarea,.inquiry-select{width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:8px;font:inherit;font-size:14px;background:#fff;color:var(--ink)}
.field-label{display:block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#334155;margin:0 0 6px}
.business-notice{background:#f0fdfa;border:1px solid #99f6e4;border-left:4px solid #0f766e;border-radius:8px;padding:10px 12px;font-size:12.5px;color:#115e59;margin-bottom:12px;line-height:1.5}
.desk-callout{display:inline-flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid var(--border);border-radius:8px;padding:7px 12px;font-size:13px;color:#334155;margin-bottom:14px;flex-wrap:wrap}
.desk-callout a{font-weight:700}
.ext-icon{display:inline-block;margin-left:3px;font-size:.88em;opacity:.82}
pre{background:#0f172a;color:#e2e8f0;padding:14px;border-radius:8px;overflow-x:auto;font-size:12.5px;line-height:1.5}
.legal-box{background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:20px 22px;font-size:12.5px;color:#475569;line-height:1.62}
.legal-box h2{font-size:14.5px;color:var(--navy);margin:0 0 12px}
.legal-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px 22px}
.legal-item h3{font-size:12.5px;color:var(--navy);margin:0 0 4px;text-transform:uppercase;letter-spacing:.03em}
.legal-item p{margin:0;color:#475569;font-size:12.5px;line-height:1.58}
.footer{border-top:1px solid var(--border);padding:26px 0;color:var(--muted);font-size:13px;background:#fff}
.footer-flex{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
.hp{position:absolute;left:-9999px;opacity:0}
`;
}

function inquirySectionHtml() {
  const siteLabel = SITE_MODE === "bmr" ? "Battery Materials Report (BMR)" : (SITE_MODE === "smr" ? "Strategic Materials Report (SMR)" : "Minerals Ledger Hub");
  return `
    <section class="card" id="inquiry" aria-label="Client, auditor, M&amp;A and public source inquiry form">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Client, Auditor &amp; M&amp;A Desk &middot; ${escHtml(siteLabel)}</div>
      <h2 style="margin:0 0 8px;font-size:20px;">Inquiries, Data Room Access &amp; Source Suggestions</h2>
      <p style="margin:0 0 12px;color:var(--muted);font-size:14px;">Select an inquiry type below so institutional, NDA Data Room, and Notified Body requests are routed cleanly apart from anonymous public source suggestions.</p>
      <div class="desk-callout">
        <span>Direct client, auditor &amp; M&amp;A desk:</span>
        <a href="mailto:desk@mineralsledger.org">desk@mineralsledger.org</a>
      </div>
      <form id="mlFeedback">
        <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off"/>
        <div style="margin-bottom:12px;">
          <label class="field-label" for="inquiryType">Inquiry Type / Subject</label>
          <select id="inquiryType" name="inquiry_type" class="inquiry-select" required>
            <option value="institutional_data_access">1. Institutional / Enterprise Data Access (API &amp; Time-Series)</option>
            <option value="ma_data_room_nda">2. M&amp;A Data Room &amp; NDA Vault Inspection (minerals-vault)</option>
            <option value="auditor_verification">3. Auditor / Notified Body Verification Inquiry</option>
            <option value="suggest_source_url">4. Suggest Public Source URL (SMR / BMR)</option>
            <option value="technical_correction">5. Report Broken Link / Technical Correction</option>
          </select>
        </div>

        <div id="businessFields">
          <div class="business-notice">
            <strong>Zero-Tracking Privacy Notice:</strong> Business email and organization are used <em>solely</em> to process your NDA, verification, or Data Room access request, in full compliance with our zero-tracking GDPR / AVG policy.
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label" for="bizEmail">Business Email Address *</label>
              <input id="bizEmail" type="email" name="email" placeholder="name@organization.com" required/>
            </div>
            <div>
              <label class="field-label" for="bizOrg">Organization *</label>
              <input id="bizOrg" type="text" name="organization" placeholder="Company, law firm, or Notified Body" required/>
            </div>
            <div>
              <label class="field-label" for="bizName">Name (optional)</label>
              <input id="bizName" type="text" name="name" placeholder="Full name or role"/>
            </div>
          </div>
        </div>

        <div id="publicFields" style="display:none;">
          <div class="form-grid">
            <div>
              <label class="field-label" for="pubUrl">Source / Reference URL (optional)</label>
              <input id="pubUrl" type="url" name="ref_url" placeholder="https://..."/>
            </div>
            <div>
              <label class="field-label" for="pubEmail">Reply Email (optional &mdash; stays anonymous if blank)</label>
              <input id="pubEmail" type="email" name="optional_email" placeholder="Optional reply email"/>
            </div>
          </div>
        </div>

        <div style="margin-bottom:4px;">
          <label class="field-label" for="inqMsg">Details / Message *</label>
          <textarea id="inqMsg" name="message" rows="4" required placeholder="Describe your data access scope, NDA/Data Room inquiry, audit reference, or public source URL..."></textarea>
        </div>
        <div style="margin-top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <button type="submit" class="btn">Submit Securely</button>
          <span id="fbStatus" style="font-size:13.5px;color:var(--muted);" role="status" aria-live="polite"></span>
        </div>
      </form>
    </section>`;
}

function inquiryScriptHtml() {
  return `
  <script>
    (function(){
      var form = document.getElementById('mlFeedback');
      var sel = document.getElementById('inquiryType');
      var bizBox = document.getElementById('businessFields');
      var pubBox = document.getElementById('publicFields');
      var bizEmail = document.getElementById('bizEmail');
      var bizOrg = document.getElementById('bizOrg');
      var st = document.getElementById('fbStatus');
      if (!form || !sel) return;
      var BIZ_TYPES = { institutional_data_access: true, ma_data_room_nda: true, auditor_verification: true };
      function syncFields(){
        var isBiz = Boolean(BIZ_TYPES[sel.value]);
        if (bizBox) bizBox.style.display = isBiz ? '' : 'none';
        if (pubBox) pubBox.style.display = isBiz ? 'none' : '';
        if (bizEmail) bizEmail.required = isBiz;
        if (bizOrg) bizOrg.required = isBiz;
      }
      sel.addEventListener('change', syncFields);
      syncFields();

      form.addEventListener('submit', async function(e){
        e.preventDefault();
        if (st) { st.style.color = '#64748b'; st.textContent = 'Sending securely...'; }
        var fd = new FormData(form);
        var typeVal = String(fd.get('inquiry_type') || 'institutional_data_access');
        var typeLabel = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : typeVal;
        var isBiz = Boolean(BIZ_TYPES[typeVal]);
        var emailVal = String(isBiz ? (fd.get('email') || '') : (fd.get('optional_email') || '')).trim();
        var orgVal = String(isBiz ? (fd.get('organization') || '') : '').trim();
        var nameVal = String(isBiz ? (fd.get('name') || '') : '').trim();
        var refUrl = String(!isBiz ? (fd.get('ref_url') || '') : '').trim();
        var rawMsg = String(fd.get('message') || '').trim();
        var lines = [
          'Site: ' + window.location.hostname,
          'Inquiry Type: ' + typeLabel
        ];
        if (orgVal) lines.push('Organization: ' + orgVal);
        if (nameVal) lines.push('Name: ' + nameVal);
        if (emailVal) lines.push('Email: ' + emailVal);
        if (refUrl) lines.push('Reference URL: ' + refUrl);
        lines.push('', rawMsg);

        var payload = {
          category: typeVal,
          url: refUrl || window.location.href,
          email: emailVal,
          organization: orgVal,
          name: nameVal,
          message: lines.join('\\n'),
          website: String(fd.get('website') || '')
        };
        try {
          var res = await fetch('/api/v1/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          var j = await res.json().catch(function(){ return {}; });
          if (res.ok && j.ok !== false) {
            if (st) { st.style.color = '#166534'; st.textContent = 'Thank you — received securely by desk@mineralsledger.org.'; }
            form.reset();
            syncFields();
          } else {
            if (st) { st.style.color = '#991B1B'; st.textContent = j.error || 'Could not submit. Please email desk@mineralsledger.org.'; }
          }
        } catch (err) {
          if (st) { st.style.color = '#991B1B'; st.textContent = 'Network error. Please email desk@mineralsledger.org.'; }
        }
      });
    })();
  </script>`;
}

function legalDisclaimerHtml() {
  return `
    <section class="legal-box" id="legal" aria-label="Legal notice, copyright boundaries, regulatory scope, and privacy declaration">
      <h2>Legal Notice, Copyright Boundaries, Regulatory Scope &amp; GDPR / AVG Zero-Tracking Declaration</h2>
      <div class="legal-grid">
        <div class="legal-item">
          <h3>1. Digest-Only &amp; Copyright Boundary</h3>
          <p>Minerals Ledger Suite (<code>mineralsledger.org</code>, <code>strategicmaterials.report</code>, <code>batterymaterials.report</code>) publishes exclusively factual cryptographic metadata: normalized and raw SHA-256 digests (<code>norm_sha256</code> / <code>raw_sha256</code>), HTTP availability status codes (<code>verified</code>, <code>blocked_waf</code>, <code>http_error</code>), non-copyrighted structural signals (<code>outbound_domains</code>, <code>heading_hashes</code>, <code>clause_tags</code>), and external RFC 3161 trusted timestamps. No copyrighted corporate policy text, sustainability reports, or third-party prose are republished.</p>
        </div>
        <div class="legal-item">
          <h3>2. NDA-Only Private Vault (<code>minerals-vault</code>) &amp; M&amp;A Data Scope</h3>
          <p>Public <code>/api/v1/evidence.json</code> endpoints return strictly the <em>most recent attestation + RFC 3161 DER proof</em> (<code>public_scope: latest_attestation_only</code>). Multi-year append-only hash-chain histories and raw source archives stored inside the private <code>minerals-vault</code> bucket (protected by PostgreSQL <code>RESTRICTIVE</code> Row-Level Security blocking all public and anonymous access) remain strictly confidential and reserved for institutional and M&amp;A licensing under NDA.</p>
        </div>
        <div class="legal-item">
          <h3>3. No Legal Advice or Statutory Certification</h3>
          <p>All content is provided for informational and observatory purposes only and does <em>not</em> constitute legal, compliance, ESG, or investment advice. Digests and clause tags do <em>not</em> replace statutory conformity assessments, Notified Body verifications, or accredited third-party audits under the <strong>EU Battery Regulation (EU) 2023/1542</strong>, the <strong>EU Critical Raw Materials Act (EU) 2024/1252 (CRMA)</strong>, <strong>RMI RMAP</strong> smelter/refiner assurance, <strong>IRMA</strong> mine-site audits, <strong>OECD Due Diligence Guidance</strong>, or <strong>US IRA / FEOC</strong> compliance certifications.</p>
        </div>
        <div class="legal-item">
          <h3>4. Zero-Tracking Privacy &amp; GDPR / AVG Compliance</h3>
          <p>Interactive maps on outlet pages load static <strong>Esri World Dark Gray</strong> basemap tiles (<code>server.arcgisonline.com</code>) with an automatic <strong>OpenStreetMap</strong> (<code>tile.openstreetmap.org</code>) fallback purely for static geographic display &mdash; with <strong>zero cookies</strong>, <strong>zero third-party analytics or advertising trackers</strong>, <strong>zero visitor IP storage</strong>, and zero cross-site profiling. Optional inquiry or NDA submissions are processed strictly to handle the request. Commercial, auditor, M&amp;A &amp; GDPR / AVG contact: <a href="mailto:desk@mineralsledger.org">desk@mineralsledger.org</a>.</p>
        </div>
      </div>
    </section>`;
}

function renderShell({ title, description, canonicalPath, jsonLd, extraHead = "", tickerHtml = "", bodyHtml }) {
  const canonicalUrl = `${cfg.domain}${canonicalPath}`;
  const navHtml = cfg.nav.map((n) => renderAnchor(n.href, escHtml(n.label))).join("");
  const suiteLinks = [
    renderAnchor(SITE_MODE === "hub" ? "/" : "https://mineralsledger.org/", "mineralsledger.org"),
    renderAnchor(SITE_MODE === "smr" ? "/" : "https://strategicmaterials.report/", "strategicmaterials.report"),
    renderAnchor(SITE_MODE === "bmr" ? "/" : "https://batterymaterials.report/", "batterymaterials.report"),
  ].join(" &middot; ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}"/>
  <link rel="canonical" href="${escHtml(canonicalUrl)}"/>
  <meta property="og:type" content="website"/>
  <meta property="og:title" content="${escHtml(title)}"/>
  <meta property="og:description" content="${escHtml(description)}"/>
  <meta property="og:url" content="${escHtml(canonicalUrl)}"/>
  <link rel="alternate" type="application/rss+xml" title="${escHtml(cfg.brand)} Traceability RSS" href="${escHtml(cfg.domain)}/feed.xml"/>
  ${extraHead}
  <style>${sharedCss()}</style>
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body>
  <header class="topbar">
    <div class="wrap nav">
      <a class="brand" href="/"><span class="brand-dot"></span>${escHtml(cfg.brand)}</a>
      <nav class="nav-links">${navHtml}</nav>
    </div>
  </header>
  ${tickerHtml}
  ${bodyHtml}
  <footer class="footer">
    <div class="wrap footer-flex">
      <div>&copy; 2026 Minerals Ledger Suite (${suiteLinks}) &middot; Contact: <a href="mailto:desk@mineralsledger.org">desk@mineralsledger.org</a>.</div>
      <div>
        <a href="/llms.txt">llms.txt</a> &middot;
        <a href="/openapi.json">OpenAPI</a> &middot;
        <a href="/feed.xml">RSS</a> &middot;
        <a href="/sitemap.xml">Sitemap</a> &middot;
        ${renderAnchor("https://github.com/cadan19/minerals-verify", "Verify Offline")}
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function renderSourcePage(r) {
  const pagePath = sourcePathFor(r);
  const site = r.site_code || cfg.siteCode;
  const evUrl = `${API_BASE}/api/v1/evidence.json?site=${encodeURIComponent(site)}&key=${encodeURIComponent(r.canonical_key)}`;
  const badgeUrl = `${API_BASE}/api/v1/badge.svg?site=${encodeURIComponent(site)}&key=${encodeURIComponent(r.canonical_key)}`;
  const title = `${r.entity_name} — ${r.scope} | ${cfg.brand}`;
  const desc = `Cryptographically attested traceability disclosure for ${r.entity_name} (${r.scope}, ${r.commodity_group}, ${r.supply_chain_stage}). Outcome: ${r.fetch_outcome}, RFC 3161 verified SHA-256 digest.`;
  const clauses = Array.isArray(r.clause_tags) ? r.clause_tags : [];
  const fws = Array.isArray(r.regulatory_frameworks) ? r.regulatory_frameworks : [];
  const outDoms = Array.isArray(r.outbound_domains) ? r.outbound_domains : [];
  const hhCount = Array.isArray(r.heading_hashes) ? r.heading_hashes.length : 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    license: "https://creativecommons.org/licenses/by/4.0/",
    name: `${r.entity_name} — ${r.scope} Traceability Attestation`,
    description: desc,
    url: `${cfg.domain}${pagePath}`,
    identifier: r.canonical_key,
    dateModified: r.observed_utc,
    creator: { "@type": "Organization", name: "Minerals Ledger Suite", url: "https://mineralsledger.org" },
    distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: evUrl }],
    keywords: [...fws, ...clauses, r.commodity_group, r.supply_chain_stage].filter(Boolean),
  };

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <div style="font-size:13px;color:#94a3b8;margin-bottom:8px;"><a href="/" style="color:#cbd5e1;">&larr; Back to ${escHtml(cfg.brand)}</a> &middot; ${escHtml(r.supply_chain_stage)} &middot; <span class="mono">${escHtml(r.canonical_key)}</span></div>
      <h1>${escHtml(r.entity_name)} &mdash; ${escHtml(r.scope)}</h1>
      <p>Commodity: <strong>${escHtml(r.commodity_group)}</strong> &middot; Jurisdiction: <strong>${escHtml(r.jurisdiction)}</strong> &middot; Status: <strong>${escHtml(r.fetch_outcome)}</strong> (HTTP ${escHtml(r.http_status)})</p>
      <div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
        <img src="${escHtml(badgeUrl)}" alt="${escHtml(r.entity_name)} RFC 3161 Badge" height="24"/>
        <a href="${escHtml(evUrl)}" class="btn">Download Latest JSON Proof</a>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="grid-2">
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Disclosure Metadata &amp; Structural Signals</h2>
        <table><tbody>
          <tr><th>Canonical Key</th><td class="mono">${escHtml(r.canonical_key)}</td></tr>
          <tr><th>Source URL</th><td style="word-break:break-all;"><a href="${escHtml(r.source_url)}" target="_blank" rel="noopener noreferrer">${escHtml(r.source_url)}</a></td></tr>
          <tr><th>Commodity / Stage</th><td>${escHtml(r.commodity_group)} &middot; ${escHtml(r.supply_chain_stage)}</td></tr>
          <tr><th>Fetch Outcome</th><td>${badgePill(r.fetch_outcome, outcomeTone(r.fetch_outcome))} (HTTP ${escHtml(r.http_status)})</td></tr>
          <tr><th>Frameworks</th><td>${fws.length ? fws.map((f) => `<span class="tag">${escHtml(f)}</span>`).join("") : "—"}</td></tr>
          <tr><th>Detected Clause Tags</th><td>${clauses.length ? clauses.map((c) => `<span class="tag">${escHtml(c)}</span>`).join("") : "—"}</td></tr>
          <tr><th>Section Heading Hashes</th><td>${hhCount} normalized H1–H4 hashes</td></tr>
          <tr><th>Outbound Domains</th><td>${outDoms.length ? escHtml(outDoms.slice(0, 12).join(", ")) + (outDoms.length > 12 ? ` (+${outDoms.length - 12} more)` : "") : "—"}</td></tr>
        </tbody></table>
      </div>
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Cryptographic Proof &amp; RFC 3161 Attestation</h2>
        <table><tbody>
          <tr><th>Snapshot Ref</th><td class="mono">${escHtml(r.snapshot_ref)}</td></tr>
          <tr><th>Observed (UTC)</th><td class="mono">${escHtml(r.observed_utc)}</td></tr>
          <tr><th>Normalized SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(r.norm_sha256 || r.sha256 || "n/a (non-200)")}</td></tr>
          <tr><th>Raw Artifact SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(r.raw_sha256 || "n/a")}</td></tr>
          <tr><th>Chain Row Hash</th><td class="mono" style="word-break:break-all;">${escHtml(r.row_hash)}</td></tr>
          <tr><th>Previous Hash</th><td class="mono" style="word-break:break-all;">${escHtml(r.prev_hash)}</td></tr>
          <tr><th>RFC 3161 TSA</th><td>${badgePill(r.tsa_verified ? `VERIFIED (${r.tsa_provider || "freetsa"})` : "PENDING", r.tsa_verified ? "ok" : "warn")}</td></tr>
          <tr><th>Private Evidence Vault</th><td>${r.has_vault_copy ? "Archived in NDA-only minerals-vault" : "Hash-only / non-200"}</td></tr>
        </tbody></table>
      </div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Offline Verification &amp; Embeddable Badge</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:0;">Public Evidence Packs return <code>latest_attestation_only</code>. Verify offline via MIT-licensed ${renderAnchor("https://github.com/cadan19/minerals-verify", "cadan19/minerals-verify")}:</p>
      <pre>${escHtml(`python3 minerals_verify.py --url "${evUrl}"`)}</pre>
      <pre>${escHtml(`[![${cfg.brand} Verified](${badgeUrl})](${cfg.domain}${pagePath})`)}</pre>
    </div>
    ${legalDisclaimerHtml()}
  </main>`;

  return renderShell({ title, description: desc, canonicalPath: pagePath, jsonLd, bodyHtml });
}

function renderHubHomePage(latest) {
  const rows = Array.isArray(latest.rows) ? latest.rows : [];
  const smrRows = rows.filter((r) => r.site_code === "smr");
  const bmrRows = rows.filter((r) => r.site_code === "bmr");
  const verified = rows.filter((r) => r.fetch_outcome === "verified").length;
  const tsaCount = rows.filter((r) => r.tsa_verified).length;
  const vaultCount = rows.filter((r) => r.has_vault_copy).length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: cfg.title,
    description: cfg.desc,
    url: `${cfg.domain}/`,
    publisher: { "@type": "Organization", name: "Minerals Ledger Suite", url: "https://mineralsledger.org", email: "desk@mineralsledger.org" },
  };

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <div style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#5eead4;font-weight:700;margin-bottom:8px;">Global Traceability Observatory &middot; Digest-Only Evidence</div>
      <h1>${escHtml(cfg.tagline)}</h1>
      <p>${escHtml(cfg.desc)}</p>
      <div class="kpis">
        <div class="kpi"><div class="label">Active Sources</div><div class="val">${rows.length}</div><div class="sub">${smrRows.length} Upstream SMR &middot; ${bmrRows.length} Downstream BMR</div></div>
        <div class="kpi"><div class="label">HTTP 200 Verified</div><div class="val">${verified}</div><div class="sub">${rows.length ? ((verified / rows.length) * 100).toFixed(1) : "0.0"}% live capture rate</div></div>
        <div class="kpi"><div class="label">RFC 3161 Timestamps</div><div class="val">${tsaCount} / ${rows.length}</div><div class="sub">FreeTSA / DigiCert DER proofs</div></div>
        <div class="kpi"><div class="label">NDA Private Vault</div><div class="val">${vaultCount}</div><div class="sub">RESTRICTIVE RLS &middot; Digest-only public</div></div>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="grid-2" style="margin-bottom:24px;">
      <div class="card outlet-card">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#b45309;margin-bottom:6px;">Upstream &middot; Mining, Refining &amp; Standards</div>
          <h2 style="margin:0 0 10px;font-size:22px;">Strategic Materials Report</h2>
          <p style="color:#334155;font-size:14.5px;margin:0 0 14px;">Monitors responsible sourcing disclosures, smelter audits, and regulatory registers across lithium, cobalt, nickel, graphite, and rare earth producers plus RMI RMAP, EU CRMA (2024/1252), OECD DDG, USGS, and IEA.</p>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px;"><strong>${smrRows.length} active upstream sources</strong> &middot; Live ticker, 5-stage HTML canonicalization &amp; RFC 3161 dossiers</p>
        </div>
        <div>${renderAnchor("https://strategicmaterials.report/", "Open strategicmaterials.report &rarr;", 'class="btn" style="background:#b45309;"')}</div>
      </div>
      <div class="card outlet-card bmr">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#1d4ed8;margin-bottom:6px;">Downstream &middot; Cells, Recyclers &amp; EV-OEMs</div>
          <h2 style="margin:0 0 10px;font-size:22px;">Battery Materials Report</h2>
          <p style="color:#334155;font-size:14.5px;margin:0 0 14px;">Monitors battery cell makers, recycling disclosures, and EV-OEM supply-chain statements mapped to EU Battery Regulation (EU) 2023/1542, Digital Battery Passport, and US IRA/FEOC due diligence rules.</p>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px;"><strong>${bmrRows.length} active downstream sources</strong> &middot; Live ticker, clause-tag shifts &amp; RFC 3161 dossiers</p>
        </div>
        <div>${renderAnchor("https://batterymaterials.report/", "Open batterymaterials.report &rarr;", 'class="btn" style="background:#1d4ed8;"')}</div>
      </div>
    </div>

    <div class="card" id="audit-brief">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Regulatory &amp; Supply-Chain Due Diligence</div>
      <h2 style="margin:0 0 14px;font-size:21px;">Institutional Audit Brief (EU CRMA &middot; Battery Reg 2023/1542 &middot; RMI &middot; OECD &middot; FEOC)</h2>
      <div class="faq-item">
        <h3>1. Why separate <code>norm_sha256</code> from <code>raw_sha256</code> with 5-stage HTML canonicalization?</h3>
        <p>Corporate ESG pages routinely rotate cookie banners, tracking tokens, and CMS scripts without changing substantive disclosures. Our 5-stage pipeline strips volatile chrome, normalizes semantic headings/tables, and extracts factual <code>outbound_domains</code>, <code>heading_hashes</code>, and <code>clause_tags</code> (e.g. <code>eu_crma</code>, <code>eu_battery_reg_2023_1542</code>, <code>rmi_rmap</code>, <code>feoc_ira</code>) before hashing.</p>
      </div>
      <div class="faq-item">
        <h3>2. How are WAF-blocked sources (HTTP 403/429) handled?</h3>
        <p>We never bypass CAPTCHAs or anti-bot walls. Genuine blocks are recorded transparently inside the hash chain as <code>blocked_waf</code> so compliance auditors can distinguish verified disclosures from inaccessible corporate pages.</p>
      </div>
      <div class="faq-item">
        <h3>3. How can DPOs and auditors verify proofs independently?</h3>
        <p>Every row is anchored daily at <code>07:05 UTC</code> into a public RFC-6962 SHA-256 Merkle log at ${renderAnchor("https://github.com/cadan19/minerals-verify", "cadan19/minerals-verify")}. Verify any latest-only Evidence Pack offline with <code>python3 minerals_verify.py --url ...</code>.</p>
      </div>
    </div>

    <div class="card">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Technical Integrity</div>
      <h2 style="margin:0 0 12px;font-size:20px;">Suite Architecture &amp; Digest-Only M&amp;A Boundaries</h2>
      <div class="grid-2">
        <div>
          <ul style="margin:0;padding-left:18px;font-size:14px;color:#334155;">
            <li><strong>Daily 25-URL batch dispatcher:</strong> <code>06:16 UTC</code> memory-isolated runs with 1–4s jitter across ${rows.length} sources.</li>
            <li><strong>Combined Free-tier storage guard:</strong> <code>06:55 UTC</code> self-heal monitors database &amp; vault usage with automatic Gzip (&gt;700 MB) and hash-only brake (&gt;900 MB).</li>
            <li><strong>Latest-only public Evidence Packs:</strong> Full multi-year time series &amp; <code>minerals-vault</code> stay reserved for institutional/M&amp;A licensing.</li>
          </ul>
        </div>
        <div>
          <pre style="margin:0;">curl -s "https://mineralsledger.org/api/v1/latest.json?site=all"
python3 minerals_verify.py \\
  --url "https://strategicmaterials.report/api/v1/evidence.json?site=smr&amp;key=rmi_rmap_facilities"</pre>
        </div>
      </div>
    </div>

    ${inquirySectionHtml()}

    ${legalDisclaimerHtml()}
  </main>
  ${inquiryScriptHtml()}`;

  return renderShell({ title: cfg.title, description: cfg.desc, canonicalPath: "/", jsonLd, bodyHtml });
}

function renderOutletHomePage(latest) {
  const rows = Array.isArray(latest.rows) ? latest.rows : [];
  const verified = rows.filter((r) => r.fetch_outcome === "verified").length;
  const blocked = rows.filter((r) => r.fetch_outcome === "blocked_waf").length;
  const tsaCount = rows.filter((r) => r.tsa_verified).length;
  const commodities = [...new Set(rows.map((r) => r.commodity_group).filter(Boolean))].sort();
  const jurisdictions = [...new Set(rows.map((r) => r.jurisdiction).filter(Boolean))].sort();
  const INITIAL_ROWS = 25;

  const mapPoints = rows.map((r, idx) => {
    const [lat, lng] = coordsForSource(r, idx);
    return {
      lat,
      lng,
      name: r.entity_name || "Entity",
      scope: r.scope || "Disclosure",
      commodity: r.commodity_group || "Critical Minerals",
      jurisdiction: r.jurisdiction || "Global",
      outcome: r.fetch_outcome || "verified",
      tsa: Boolean(r.tsa_verified),
      href: sourcePathFor(r),
    };
  });

  const extraHead = `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin=""/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    license: "https://creativecommons.org/licenses/by/4.0/",
    name: cfg.title,
    description: cfg.desc,
    url: `${cfg.domain}/`,
    dateModified: latest.generated_utc,
    creator: { "@type": "Organization", name: "Minerals Ledger Suite", url: "https://mineralsledger.org" },
    distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}` }],
  };

  const tickerButtons = rows.filter((r) => r.fetch_outcome === "verified").slice(0, 36).map((r) => {
    const h = String(r.norm_sha256 || r.sha256 || "").slice(0, 10);
    return `<button type="button" class="ml-desk-item" data-key="${escHtml(r.canonical_key)}" title="Jump to ${escHtml(r.entity_name)} in ledger"><span class="ticker-dot" aria-hidden="true"></span><strong>${escHtml(r.entity_name)}</strong><span>(${escHtml(r.commodity_group || r.jurisdiction || "")})</span><span class="ml-desk-sep">&middot;</span><span>${escHtml(r.scope)}</span><span class="ml-desk-sep">&middot;</span><span>#${escHtml(h)}</span><span class="ml-desk-sep">&middot;</span><span>${r.tsa_verified ? "RFC3161" : "Queued"}</span></button>`;
  }).join("");

  const rowsHtml = rows.map((r, idx) => {
    const extraCls = idx >= INITIAL_ROWS ? " class=\"extra-row\"" : "";
    const evUrl = `${API_BASE}/api/v1/evidence.json?site=${encodeURIComponent(cfg.siteCode)}&key=${encodeURIComponent(r.canonical_key)}`;
    const clauses = Array.isArray(r.clause_tags) ? r.clause_tags.slice(0, 4) : [];
    return `<tr${extraCls} id="row-${escHtml(slugify(r.canonical_key))}" data-key="${escHtml(r.canonical_key)}" data-commodity="${escHtml(r.commodity_group || "")}" data-jurisdiction="${escHtml(r.jurisdiction || "")}" data-outcome="${escHtml(r.fetch_outcome || "")}">
      <td><a href="${escHtml(sourcePathFor(r))}" style="font-weight:600;">${escHtml(r.entity_name)}</a><div style="font-size:12px;color:var(--muted);">${escHtml(r.scope)} &middot; <span class="mono">${escHtml(r.canonical_key)}</span></div></td>
      <td>${escHtml(r.commodity_group || "—")}<div style="font-size:11.5px;color:var(--muted);">${escHtml(r.jurisdiction || "")}</div></td>
      <td>${clauses.map((c) => `<span class="tag">${escHtml(c)}</span>`).join("") || "—"}</td>
      <td>${badgePill(r.fetch_outcome, outcomeTone(r.fetch_outcome))}<div style="font-size:11.5px;color:var(--muted);margin-top:2px;">HTTP ${escHtml(r.http_status)}</div></td>
      <td class="mono" style="white-space:nowrap;">
        <a href="${escHtml(evUrl)}">Latest Proof</a>
        <div style="color:var(--muted);margin-top:2px;">#${escHtml(String(r.row_hash || "").slice(0, 10))} &middot; ${r.tsa_verified ? "RFC3161" : "Queued"}</div>
      </td>
    </tr>`;
  }).join("\n");

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <h1>${escHtml(cfg.tagline)}</h1>
      <p>${escHtml(cfg.desc)}</p>
      <div class="kpis">
        <div class="kpi"><div class="label">Active Sources</div><div class="val">${rows.length}</div><div class="sub">${cfg.siteCode.toUpperCase()} traceability registry</div></div>
        <div class="kpi"><div class="label">HTTP 200 Verified</div><div class="val">${verified}</div><div class="sub">${blocked} transparent blocked_waf</div></div>
        <div class="kpi"><div class="label">RFC 3161 Timestamps</div><div class="val">${tsaCount} / ${rows.length}</div><div class="sub">FreeTSA / DigiCert DER proofs</div></div>
        <div class="kpi"><div class="label">Capture Rate</div><div class="val">${rows.length ? ((verified / rows.length) * 100).toFixed(1) : "0.0"}%</div><div class="sub">5-stage HTML canonicalization</div></div>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="card" id="map">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;font-size:19px;">Global ${cfg.siteCode === "bmr" ? "Downstream Battery &amp; EV-OEM" : "Upstream Critical Minerals"} Footprint (${rows.length} Sources &middot; ${jurisdictions.length} Jurisdictions)</h2>
        <div style="font-size:12.5px;color:#334155;font-weight:500;"><span style="color:#10b981;">&#9679;</span> Verified HTTP 200 &nbsp; <span style="color:#f59e0b;">&#9679;</span> Transparent blocked_waf &nbsp; <span style="color:#ef4444;">&#9679;</span> HTTP / Network Error</div>
      </div>
      <div class="map-shell">
        <div id="ml-map" role="region" aria-label="Interactive global traceability map"></div>
        <div class="ml-desk-ticker" role="region" aria-label="Live Desk Attestations Ticker">
          <span class="ml-desk-badge"><span class="ml-desk-dot" aria-hidden="true"></span><span>LIVE DESK</span></span>
          <div class="ml-desk-viewport">
            <div class="ml-desk-track" id="mlDeskTrack">
              <div class="ml-desk-group">${tickerButtons}</div>
              <div class="ml-desk-group" aria-hidden="true">${tickerButtons}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card" id="ledger">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:20px;">${cfg.siteCode === "bmr" ? "Downstream" : "Upstream"} Traceability Ledger (<span id="shownCount">${Math.min(INITIAL_ROWS, rows.length)}</span> of ${rows.length} shown)</h2>
        <div style="font-size:13px;color:var(--muted);">Updated UTC: <span class="mono">${escHtml(String(latest.generated_utc || new Date().toISOString()).slice(0, 19))}Z</span> &middot; <a href="${escHtml(API_BASE)}/api/v1/latest.json?site=${escHtml(cfg.siteCode)}">Raw JSON API</a></div>
      </div>
      <div class="controls">
        <input id="q" type="search" placeholder="Filter by entity, scope, clause tag, or canonical_key..."/>
        <select id="c"><option value="">All Commodities (${commodities.length})</option>${commodities.map((x) => `<option value="${escHtml(x)}">${escHtml(x)}</option>`).join("")}</select>
        <select id="j"><option value="">All Jurisdictions (${jurisdictions.length})</option>${jurisdictions.map((x) => `<option value="${escHtml(x)}">${escHtml(x)}</option>`).join("")}</select>
        <select id="o"><option value="">All Outcomes</option><option value="verified">verified</option><option value="blocked_waf">blocked_waf</option><option value="http_error">http_error</option><option value="network_error">network_error</option></select>
      </div>
      <div class="table-wrap">
        <table id="ledgerTable">
          <thead>
            <tr>
              <th>Entity &amp; Disclosure</th>
              <th>Commodity</th>
              <th>Clause Signals</th>
              <th>Outcome</th>
              <th>Evidence Proof</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
      ${rows.length > INITIAL_ROWS ? `<div style="text-align:center;margin-top:16px;"><button id="toggleAllBtn" type="button" class="btn btn-outline">Show all ${rows.length} sources</button></div>` : ""}
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Offline Verification &amp; M&amp;A Data Scope</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:0;">Public <code>/api/v1/evidence.json</code> serves <code>latest_attestation_only</code>. Full multi-year histories &amp; raw <code>minerals-vault</code> archives require institutional/M&amp;A licensing. Daily RFC-6962 Merkle root anchored at <code>07:05 UTC</code> in ${renderAnchor("https://github.com/cadan19/minerals-verify", "cadan19/minerals-verify")}.</p>
      <pre>curl -s "${escHtml(API_BASE)}/api/v1/latest.json?site=${escHtml(cfg.siteCode)}"
python3 minerals_verify.py --url "${escHtml(API_BASE)}/api/v1/evidence.json?site=${escHtml(cfg.siteCode)}&amp;key=${escHtml(rows[0]?.canonical_key || "rmi_rmap_facilities")}"</pre>
    </div>

    ${inquirySectionHtml()}

    ${legalDisclaimerHtml()}
  </main>
  ${inquiryScriptHtml()}
  <script>
    window.__ML_POINTS__ = ${JSON.stringify(mapPoints).replaceAll("</", "<\\/")};
    (function(){
      var INITIAL = ${INITIAL_ROWS};
      var expanded = false;
      var q = document.getElementById('q'), c = document.getElementById('c'), j = document.getElementById('j'), o = document.getElementById('o');
      var btn = document.getElementById('toggleAllBtn'), cnt = document.getElementById('shownCount');
      var trs = Array.from(document.querySelectorAll('#ledgerTable tbody tr'));
      function esc(s){
        return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
      }
      function apply(){
        var qv = (q.value || '').toLowerCase(), cv = c.value, jv = j ? j.value : '', ov = o.value;
        var filtering = Boolean(qv || cv || jv || ov);
        var shown = 0;
        trs.forEach(function(tr, idx){
          var match = (!cv || tr.dataset.commodity === cv) && (!jv || tr.dataset.jurisdiction === jv) && (!ov || tr.dataset.outcome === ov) && (!qv || tr.textContent.toLowerCase().includes(qv));
          var show = match && (filtering || expanded || idx < INITIAL);
          tr.style.display = show ? 'table-row' : 'none';
          if (show) shown++;
        });
        if (cnt) cnt.textContent = String(shown);
        if (btn) {
          btn.style.display = filtering ? 'none' : 'inline-block';
          btn.textContent = expanded ? 'Show top 25' : 'Show all ${rows.length} sources';
        }
      }
      if (btn) btn.addEventListener('click', function(){ expanded = !expanded; apply(); });
      q.addEventListener('input', apply); c.addEventListener('change', apply); if (j) j.addEventListener('change', apply); o.addEventListener('change', apply);
      apply();

      var track = document.getElementById('mlDeskTrack');
      var highlightTimer = null;
      function updateTickerSpeed(){
        if (!track) return;
        var firstGroup = track.querySelector('.ml-desk-group');
        var w = firstGroup ? firstGroup.getBoundingClientRect().width : 0;
        var dur = Math.max(80, Math.min(140, Math.round((w || 3600) / 40)));
        track.style.setProperty('--ml-ticker-dur', dur + 's');
      }
      updateTickerSpeed();
      window.addEventListener('resize', updateTickerSpeed);
      if (track) {
        track.addEventListener('click', function(ev){
          var item = ev.target.closest('.ml-desk-item');
          if (!item) return;
          var key = item.getAttribute('data-key');
          var idx = trs.findIndex(function(tr){ return tr.dataset.key === key; });
          if (idx < 0) return;
          var targetRow = trs[idx];
          if (q.value || c.value || (j && j.value) || o.value) {
            q.value = ''; c.value = ''; if (j) j.value = ''; o.value = '';
          }
          if (idx >= INITIAL) expanded = true;
          apply();
          targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          trs.forEach(function(tr){ tr.classList.remove('row-highlight'); });
          targetRow.classList.add('row-highlight');
          if (highlightTimer) clearTimeout(highlightTimer);
          highlightTimer = setTimeout(function(){ targetRow.classList.remove('row-highlight'); }, 4000);
        });
      }

      if (window.L && document.getElementById('ml-map')) {
        var map = L.map('ml-map', { scrollWheelZoom: false }).setView([25, 12], 2);
        var primaryTiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          attribution: '&copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &middot; &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
        }).addTo(map);
        var refLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          opacity: 0.72,
          zIndex: 2
        }).addTo(map);
        var tileErrors = 0;
        var fallbackApplied = false;
        primaryTiles.on('tileerror', function(){
          tileErrors++;
          if (!fallbackApplied && tileErrors >= 2) {
            fallbackApplied = true;
            map.removeLayer(primaryTiles);
            map.removeLayer(refLabels);
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              className: 'ml-osm-dark',
              attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            }).addTo(map);
          }
        });
        (window.__ML_POINTS__ || []).forEach(function(p){
          var fill = '#ef4444', stroke = '#fee2e2';
          if (p.outcome === 'verified') { fill = '#10b981'; stroke = '#d1fae5'; }
          else if (p.outcome === 'blocked_waf') { fill = '#f59e0b'; stroke = '#fef3c7'; }
          L.circleMarker([p.lat, p.lng], { radius: 6, color: stroke, weight: 1.5, fillColor: fill, fillOpacity: 0.92 })
            .addTo(map)
            .bindPopup(
              '<strong>' + esc(p.name) + '</strong><br/>' +
              esc(p.jurisdiction) + ' &middot; ' + esc(p.commodity) + '<br/>' +
              esc(p.scope) + '<br/>' +
              'Status: ' + esc(p.outcome) + ' &middot; ' + (p.tsa ? 'RFC 3161 verified' : 'Pending') + '<br/>' +
              '<a href="' + esc(p.href) + '">Open Evidence Dossier &rarr;</a>'
            );
        });
      }
    })();
  </script>`;

  return renderShell({ title: cfg.title, description: cfg.desc, canonicalPath: "/", jsonLd, extraHead, bodyHtml });
}

function buildLlmsTxt(latest, full = false) {
  const rows = Array.isArray(latest.rows) ? latest.rows : [];
  const header = [
    `# ${cfg.brand} (${cfg.domain})`,
    ``,
    `> ${cfg.desc}`,
    ``,
    `## Cryptographic Methodology & M&A Boundaries`,
    `- **Append-only hash chain:** PostgreSQL engine-enforced \`BEFORE UPDATE OR DELETE OR TRUNCATE\` immutability on \`minerals.snapshot_attestations\`.`,
    `- **5-Stage HTML Canonicalization:** Extracts \`norm_sha256\`, \`outbound_domains\`, \`heading_hashes\`, and factual \`clause_tags\` without republishing copyrighted text.`,
    `- **Public Scope (\`latest_attestation_only\`):** Public \`/api/v1/evidence.json\` exposes only the newest attestation + RFC 3161 proof. Full multi-year histories & NDA \`minerals-vault\` archives are reserved for institutional/M&A licensing.`,
    `- **Daily Merkle Transparency Log:** https://github.com/cadan19/minerals-verify (\`07:05 UTC\` daily RFC-6962 SHA-256 root).`,
    ``,
    `## Public Machine-Readable Endpoints`,
    `- Latest Attestations JSON: ${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}`,
    `- Latest Evidence Pack JSON: ${API_BASE}/api/v1/evidence.json?site=${cfg.siteCode}&key=<canonical_key>`,
    `- Live SVG Badge: ${API_BASE}/api/v1/badge.svg?site=${cfg.siteCode}&key=<canonical_key>`,
    `- Merkle Feed JSON: ${API_BASE}/api/v1/merkle-feed.json`,
    `- OpenAPI 3.1 Spec: ${cfg.domain}/openapi.json`,
    `- RSS Feed: ${cfg.domain}/feed.xml`,
    `- Sitemap: ${cfg.domain}/sitemap.xml`,
    ``,
    `## Coverage Summary`,
    `- Active Sources: ${rows.length}`,
    ``,
  ];
  const originFor = (r) => SITE_MODE === "hub" ? (r.site_code === "bmr" ? "https://batterymaterials.report" : "https://strategicmaterials.report") : cfg.domain;
  if (!full) {
    header.push(`## Sample Sources (Top 20 — see /llms-full.txt for all ${rows.length})`);
    for (const r of rows.slice(0, 20)) {
      header.push(`- [${r.entity_name} — ${r.scope}](${originFor(r)}${sourcePathFor(r)}) — key=\`${r.canonical_key}\`, outcome=\`${r.fetch_outcome}\`, commodity=\`${r.commodity_group}\``);
    }
    return header.join("\n") + "\n";
  }
  header.push(`## Complete Active Source Registry (${rows.length} Sources)`);
  for (const r of rows) {
    header.push(`- **${r.entity_name}** (${r.scope}) | key=\`${r.canonical_key}\` | site=\`${r.site_code}\` | outcome=\`${r.fetch_outcome}\` | commodity=\`${r.commodity_group}\` | norm_sha256=\`${r.norm_sha256 || r.sha256 || ""}\` | row_hash=\`${r.row_hash}\` | page=${originFor(r)}${sourcePathFor(r)}`);
  }
  return header.join("\n") + "\n";
}

function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: `${cfg.brand} Public Cryptographic Evidence API`,
      version: "1.0.0",
      description: `${cfg.desc} Public /api/v1/evidence.json returns latest_attestation_only.`,
    },
    servers: [{ url: API_BASE, description: "Cloudflare Edge Proxy" }],
    paths: {
      "/api/v1/latest.json": { get: { summary: "Latest traceability disclosures & SHA-256 digests", parameters: [{ name: "site", in: "query", schema: { type: "string", enum: ["all", "smr", "bmr"] } }], responses: { "200": { description: "JSON payload" } } } },
      "/api/v1/evidence.json": { get: { summary: "Latest attestation JSON Evidence Pack (public_scope: latest_attestation_only)", parameters: [{ name: "site", in: "query", schema: { type: "string" } }, { name: "key", in: "query", required: true, schema: { type: "string" } }], responses: { "200": { description: "Latest-only JSON Evidence Pack" } } } },
      "/api/v1/badge.svg": { get: { summary: "SVG verification badge", parameters: [{ name: "site", in: "query", schema: { type: "string" } }, { name: "key", in: "query", required: true, schema: { type: "string" } }], responses: { "200": { description: "image/svg+xml" } } } },
      "/api/v1/merkle-feed.json": { get: { summary: "Public row_hash leaves for RFC-6962 Merkle root verification", responses: { "200": { description: "JSON Merkle leaf feed" } } } },
    },
  };
}

function buildRss(latest) {
  const rows = (Array.isArray(latest.rows) ? latest.rows : []).filter((r) => r.fetch_outcome === "verified").slice(0, 50);
  const originFor = (r) => SITE_MODE === "hub" ? (r.site_code === "bmr" ? "https://batterymaterials.report" : "https://strategicmaterials.report") : cfg.domain;
  const items = rows.map((r) => {
    const pubDate = r.observed_utc ? new Date(r.observed_utc).toUTCString() : new Date().toUTCString();
    return `    <item>
      <title>${escXml(`${r.entity_name} — ${r.scope} (${r.commodity_group})`)}</title>
      <link>${escXml(`${originFor(r)}${sourcePathFor(r)}`)}</link>
      <guid isPermaLink="false">${escXml(`${r.canonical_key}-${r.row_hash}`)}</guid>
      <pubDate>${escXml(pubDate)}</pubDate>
      <description>${escXml(`Commodity: ${r.commodity_group} | norm_sha256: ${r.norm_sha256 || r.sha256} | RFC 3161: ${r.tsa_verified ? "verified" : "pending"}`)}</description>
    </item>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${escXml(cfg.title)}</title>\n    <link>${escXml(cfg.domain)}/</link>\n    <description>${escXml(cfg.desc)}</description>\n    <language>en</language>\n    <lastBuildDate>${escXml(new Date().toUTCString())}</lastBuildDate>\n    <atom:link href="${escXml(cfg.domain)}/feed.xml" rel="self" type="application/rss+xml"/>\n${items}\n  </channel>\n</rss>\n`;
}

function buildSitemap(urls) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = urls.map((u) => `  <url><loc>${escXml(u.loc)}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

async function fetchLatestJson(siteCode) {
  const candidates = [`${API_BASE}/api/v1/latest.json?site=${siteCode}`];
  if (BUILD_FALLBACK_ORIGIN && BUILD_FALLBACK_ORIGIN !== API_BASE) {
    candidates.push(`${BUILD_FALLBACK_ORIGIN}/api/v1/latest.json?site=${siteCode}`);
  }
  let lastErr = null;
  for (const url of candidates) {
    try {
      console.log(`Fetching Minerals attestations from ${url} ...`);
      const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "minerals-pages-builder/1.0" } });
      if (res.ok && (res.headers.get("content-type") || "").toLowerCase().includes("json")) return await res.json();
      lastErr = new Error(`HTTP ${res.status} from ${url}`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Failed to fetch Minerals attestations");
}

async function main() {
  const latest = await fetchLatestJson(cfg.siteCode);
  const rows = Array.isArray(latest.rows) ? latest.rows : [];
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const sitemapUrls = [{ loc: `${cfg.domain}/`, priority: "1.0" }];
  if (SITE_MODE === "hub") {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderHubHomePage(latest), "utf8");
  } else {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderOutletHomePage(latest), "utf8");
    for (const r of rows) {
      const rel = sourcePathFor(r);
      const outDir = path.join(DIST_DIR, rel.replace(/^\/+/, ""));
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, "index.html"), renderSourcePage(r), "utf8");
      sitemapUrls.push({ loc: `${cfg.domain}${rel}`, priority: "0.8" });
    }
  }

  fs.writeFileSync(path.join(DIST_DIR, "llms.txt"), buildLlmsTxt(latest, false), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "llms-full.txt"), buildLlmsTxt(latest, true), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "openapi.json"), JSON.stringify(buildOpenApi(), null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "feed.xml"), buildRss(latest), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "sitemap.xml"), buildSitemap(sitemapUrls), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${cfg.domain}/sitemap.xml\n`, "utf8");
  fs.writeFileSync(
    path.join(DIST_DIR, "_headers"),
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https://server.arcgisonline.com https://*.basemaps.cartocdn.com https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://mineralsledger.org https://strategicmaterials.report https://batterymaterials.report; connect-src 'self' https://mineralsledger.org https://strategicmaterials.report https://batterymaterials.report; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "",
    ].join("\n"),
    "utf8"
  );
  console.log(`Built ${cfg.brand} (${SITE_MODE}): ${sitemapUrls.length} sitemap URLs -> ${DIST_DIR}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
