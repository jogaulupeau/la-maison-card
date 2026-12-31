/* La maison : carte Home Assistant qui montre la maison en coupe (pièces, lumières, chauffage, caméras, jardin).
   Aucune dépendance, aucune requête hors de Home Assistant. Tout se règle dans le YAML de la carte :
   voir le README du dépôt. Licence MIT ; polices Caveat et Bricolage Grotesque sous licence SIL OFL 1.1. */
const VERSION = "1.14.0";
// Dossier d'où la carte est chargée (HACS ou /config/www) : la police est cherchée à côté.
const ICI = new URL(".", import.meta.url).href;
const DEFAUT = {
  exterieur: null,
  soleil: "sun.sun",
  meteo: null,
  etage: [],
  rdc: [],
  cameras: [],
  lampes: [],
  porte: null,
  garage: null,
  dessiner_portes: false,
  ligne_ouvertures: true,
  style_rdc: "compact",
  colonnes: 4,
  guirlandes: [],
  escalier: [],
  alarme: null,
  repas: null,
  ardoise: "auto",
  police_ardoise: ICI + "caveat.woff2",
  police_chiffres: ICI + "bricolage.woff2",
  tout_eteindre: "all",
  alertes: true,
  decorations: "auto",
  disposition: "auto",
  zoom_max: 2.5,
};

/* Vérifie le YAML et le met sous la forme utilisée par la carte. Une erreur s'affiche en rouge à la place de la carte. */
function normaliser(cfg) {
  if (cfg !== undefined && cfg !== null && typeof cfg !== "object") throw new Error("La configuration de la carte est illisible.");
  const c = { ...DEFAUT, ...(cfg || {}) };
  const entite = (v, ou) => {
    if (v === undefined || v === null || v === "") return undefined;
    if (typeof v !== "string" || !/^[a-z_]+\.[a-z0-9_]+$/.test(v)) throw new Error(`${ou} : « ${v} » n'est pas un identifiant d'entité (exemple : light.salon).`);
    return v;
  };
  const liste = (cle) => {
    const v = c[cle];
    if (v === undefined || v === null || v === false) return [];
    if (!Array.isArray(v)) throw new Error(`« ${cle} » doit être une liste : chaque élément commence par un tiret.`);
    return v.map((x, i) => {
      if (!x || typeof x !== "object" || x.nom === undefined || x.nom === "") throw new Error(`${cle}, élément ${i + 1} : il manque « nom ».`);
      return x;
    });
  };
  const choix = (cle, valeurs) => {
    if (!valeurs.includes(c[cle])) throw new Error(`« ${cle} » vaut « ${c[cle]} » ; valeurs possibles : ${valeurs.join(", ")}.`);
    return c[cle];
  };
  const piece = (niveau) => (p, i) => {
    const nom = String(p.nom), ou = `${niveau}, ${nom}`;
    const medias = c.medias?.[nom] ?? p.medias;
    if (medias !== undefined && !Array.isArray(medias)) throw new Error(`${ou} : « medias » doit être une liste.`);
    return {
      cle: niveau[0] + i, nom,
      initiale: String(p.initiale ?? nom[0]),
      icone: p.icone ? String(p.icone) : p.photo ? undefined : iconeAuto(nom),
      largeur: (() => {
        if (p.largeur === undefined || p.largeur === null) return 1;
        const n = Number(p.largeur);
        if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error(`${ou} : « largeur » doit être un nombre entier de 1 à 8.`);
        return n;
      })(),
      photo: p.photo ? String(p.photo) : undefined,
      clim: entite(p.thermostat, ou),
      lumiere: entite(p.lumiere, ou),
      prise: entite(p.prise, ou),
      localisation: entite(p.localisation, ou),
      ouverture: entite(p.ouverture, ou),
      four: entite(p.four, ou),
      lave_linge: entite(p.lave_linge, ou),
      page: c.pages?.[nom] ?? (p.page ? String(p.page) : undefined),
      zones: [].concat(p.zones ?? nom).map(String),
      medias: medias?.map((m) => entite(m, ou)),
    };
  };
  const eteindre = c.tout_eteindre;
  if (eteindre !== false && eteindre !== "all") [].concat(eteindre).forEach((e) => entite(e, "tout_eteindre"));
  const zoom = Number(c.zoom_max);
  if (!(zoom >= 1)) throw new Error("« zoom_max » doit être un nombre supérieur ou égal à 1.");
  return {
    exterieur: entite(c.exterieur, "exterieur"),
    soleil: entite(c.soleil, "soleil"),
    meteo: entite(c.meteo, "meteo"),
    porte: entite(c.porte, "porte"),
    garage: entite(c.garage, "garage"),
    dessiner_portes: c.dessiner_portes === true,
    ligne_ouvertures: c.ligne_ouvertures !== false,
    style_rdc: choix("style_rdc", ["compact", "grand"]),
    colonnes: (() => {
      const n = Number(c.colonnes);
      if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error("« colonnes » doit être un nombre entier de 1 à 8.");
      return n;
    })(),
    guirlandes: [].concat(c.guirlandes ?? []).filter((x) => x !== null && x !== false).map((e) => entite(e, "guirlandes")),
    escalier: [].concat(c.escalier ?? []).filter((x) => x !== null && x !== false && x !== "").map((x) => {
      const o = typeof x === "object" ? x : { lumiere: x };
      const lumiere = entite(o.lumiere, "escalier");
      if (!lumiere) throw new Error("escalier : il manque « lumiere ».");
      return { nom: String(o.nom ?? "Escalier"), lumiere };
    }),
    alarme: (() => {
      const e = entite(c.alarme === false ? null : c.alarme, "alarme");
      if (e && !e.startsWith("alarm_control_panel.")) throw new Error(`alarme : « ${e} » doit commencer par alarm_control_panel.`);
      return e;
    })(),
    repas: entite(c.repas === false ? null : c.repas, "repas"),
    police_ardoise: c.police_ardoise ? String(c.police_ardoise) : null,
    police_chiffres: c.police_chiffres ? String(c.police_chiffres) : null,
    ardoise: choix("ardoise", ["auto", "haut", "bas", "panneau"]),
    etage: liste("etage").map(piece("etage")),
    rdc: liste("rdc").map(piece("rdc")),
    cameras: liste("cameras").map((x) => ({ nom: String(x.nom), camera: entite(x.camera, `cameras, ${x.nom}`), detecteur: entite(x.detecteur, `cameras, ${x.nom}`) }))
      .map((x) => { if (!x.camera) throw new Error(`cameras, ${x.nom} : il manque « camera ».`); return x; }),
    lampes: liste("lampes").map((x) => ({ nom: String(x.nom), lumiere: entite(x.lumiere, `lampes, ${x.nom}`) }))
      .map((x) => { if (!x.lumiere) throw new Error(`lampes, ${x.nom} : il manque « lumiere ».`); return x; }),
    tout_eteindre: eteindre,
    alertes: c.alertes !== false,
    decorations: c.decorations === true ? "on" : c.decorations === false ? "off" : choix("decorations", ["auto", "on", "off"]),
    disposition: choix("disposition", ["auto", "portrait", "paysage"]),
    zoom_max: zoom,
  };
}

// État météo de Home Assistant → effets dans le ciel
const EFFETS = {
  "partlycloudy": ["nuages-legers"],
  "cloudy": ["nuages", "couvert"],
  "fog": ["brouillard", "couvert"],
  "rainy": ["nuages", "couvert", "pluie"],
  "pouring": ["nuages", "couvert", "pluie", "averse"],
  "lightning": ["nuages", "couvert", "orage"],
  "lightning-rainy": ["nuages", "couvert", "pluie", "orage"],
  "snowy": ["nuages", "couvert", "neige-tombe"],
  "snowy-rainy": ["nuages", "couvert", "pluie", "neige-tombe"],
  "hail": ["nuages", "couvert", "pluie", "averse"],
  "windy": ["nuages-legers", "vent"],
  "windy-variant": ["nuages", "vent"],
};
const TOUS_EFFETS = [...new Set(Object.values(EFFETS).flat())];
// Icône proposée d'après le nom de la pièce, quand ni « icone » ni « photo » ne sont indiqués.
const ICONES_PIECES = [
  [/salle (à|a) manger/i, "mdi:silverware-variant"],
  [/salle de bain|sdb|douche/i, "mdi:shower"],
  [/cuisine/i, "mdi:silverware-fork-knife"],
  [/salon|s(é|e)jour/i, "mdi:sofa"],
  [/bureau/i, "mdi:desk"],
  [/entr(é|e)e|hall/i, "mdi:door"],
  [/garage/i, "mdi:garage"],
  [/buanderie|lingerie/i, "mdi:washing-machine"],
  [/cellier|cave/i, "mdi:fridge-outline"],
  [/wc|toilettes/i, "mdi:toilet"],
  [/v(é|e)randa/i, "mdi:flower-outline"],
  [/couloir|palier|escalier/i, "mdi:stairs"],
  [/grenier|combles/i, "mdi:home-roof"],
  [/jeux|salle de jeu/i, "mdi:toy-brick-outline"],
  [/chambre|parents|amis/i, "mdi:bed-king-outline"],
];
const iconeAuto = (nom) => ICONES_PIECES.find(([re]) => re.test(nom))?.[1];

const MODES = { eco: "Éco", comfort: "Confort", boost: "Boost", frost: "Hors-gel", safety: "Sécurité", none: "Manuel" };
// Modes d'une alarme : bit de « supported_features », suffixe du service alarm_arm_…, libellé.
const MODES_ALARME = [[2, "away", "Absence", "mdi:shield-lock"], [1, "home", "Présence", "mdi:shield-home"], [4, "night", "Nuit", "mdi:shield-moon"],
  [32, "vacation", "Vacances", "mdi:shield-airplane"], [16, "custom_bypass", "Personnalisé", "mdi:shield-star"]];
// États d'un four ou d'un lave-linge en marche : capteur oui/non, ou capteur d'état selon l'intégration (SmartThings, LocalThings, Home Connect…).
const EN_MARCHE = ["on", "active", "run", "running", "preheat", "preheating", "cooking", "heating", "baking", "wash", "washing", "rinse", "rinsing", "spin", "spinning"];
const AMPOULES = ["#ff5a5a", "#ffd166", "#5ad18a", "#6ab8ff"];
const ETOILES = [[66, 6], [76, 4], [88, 10], [96, 3], [3, 88], [12, 102], [22, 84], [29, 98], [6, 120], [71, 100], [90, 88], [95, 106], [98, 124]];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const deg = (v) => (v === undefined || v === null || v === "" || isNaN(v) ? "–" : Number(v).toFixed(1).replace(".", ",") + "°");

/* Guirlande suspendue entre deux points du toit, avec une ampoule au creux de chaque boucle. */
function guirlande(x1, y1, x2, y2, n, decalage) {
  let fil = `M${x1} ${y1}`, ampoules = "";
  for (let i = 0; i < n; i++) {
    const ax = x1 + ((x2 - x1) * i) / n, ay = y1 + ((y2 - y1) * i) / n;
    const bx = x1 + ((x2 - x1) * (i + 1)) / n, by = y1 + ((y2 - y1) * (i + 1)) / n;
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    fil += ` Q${mx.toFixed(1)} ${(my + 10).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
    const c = AMPOULES[(i + decalage) % AMPOULES.length];
    const retard = (((i + decalage) * 0.61) % 2.4).toFixed(2);
    ampoules += `<g class="ampoule" style="animation-delay:-${retard}s">
      <circle cx="${mx.toFixed(1)}" cy="${(my + 6.5).toFixed(1)}" r="6" fill="${c}" opacity="0.3"/>
      <circle cx="${mx.toFixed(1)}" cy="${(my + 6.5).toFixed(1)}" r="2.8" fill="${c}"/></g>`;
  }
  return `<path d="${fil}" fill="none" stroke="#173322" stroke-width="1.2"/>${ampoules}`;
}

/* Fenêtre ronde du toit, allumée par les lumières de l'escalier et du palier. En décembre, la couronne l'entoure. */
const oeilDeBoeuf = (noel) => `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
  <circle class="oeil-halo" cx="24" cy="24" r="23"/>
  <circle class="oeil-vitre" cx="24" cy="24" r="14"/>
  <path class="oeil-marches" d="M15.5 30.5h4.25v-4.25h4.25v-4.25h4.25v-4.25h4.25" fill="none" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
  ${noel ? `<circle cx="24" cy="24" r="15.5" fill="none" stroke="#2f6b3a" stroke-width="5"/>
  <circle cx="13" cy="14" r="1.7" fill="#ff5a5a"/><circle cx="35.5" cy="15" r="1.7" fill="#ff5a5a"/><circle cx="9" cy="28" r="1.7" fill="#ff5a5a"/><circle cx="38.5" cy="29" r="1.7" fill="#ff5a5a"/>
  <path d="M24 39.5l-6 4v-6.5zM24 39.5l6 4v-6.5z" fill="#d93a3a"/>` : `<circle cx="24" cy="24" r="14" fill="none" stroke="#f0d9c8" stroke-width="3"/>`}</svg>`;

/* Couche de neige qui suit les deux pans du toit, avec un bord inférieur ondulé. */
function neige() {
  const bas = [];
  for (let i = 0; i <= 30; i++) {
    const x = 366 - (366 * i) / 30;
    const yToit = x <= 183 ? 66 - (62 * x) / 183 : 4 + (62 * (x - 183)) / 183;
    bas.push(`${x.toFixed(1)} ${(yToit + (i % 2 ? 7 : 4)).toFixed(1)}`);
  }
  return `<g class="neige"><path d="M0 66L183 4L366 66L${bas.join("L")}Z" fill="#f4f7ff"/>
    <rect x="278" y="3" width="30" height="5" rx="2.5" fill="#f4f7ff"/></g>`;
}

const LAMPADAIRE = `<svg width="22" height="44" viewBox="0 0 22 44" aria-hidden="true">
  <circle class="halo" cx="11" cy="9" r="11" fill="#ffd27a" opacity="0.35"/>
  <rect x="10" y="14" width="2" height="28" fill="#0f231c"/><rect x="6" y="41" width="10" height="3" rx="1" fill="#0f231c"/>
  <path d="M5 4h12l-2 10H7z" fill="#0f231c"/><path class="lanterne" d="M7 5h8l-1.5 8h-5z"/></svg>`;

const CSS = `
:host{display:block}
.page.large{max-width:none;width:860px}
.large .contenu{display:grid;grid-template-columns:430px 1fr}
.large .ciel{grid-column:1 / -1}
.large .toit-zone{grid-column:1}
.large .murs{grid-column:1;grid-row:3;display:flex;flex-direction:column}
.large .niveau{flex:1;grid-auto-rows:1fr}
.large .jardin{grid-column:2;grid-row:3;margin-right:12px;border-radius:14px 14px 0 0;padding:12px}
.large .cameras.trois{grid-template-columns:2fr 1fr;grid-template-rows:auto auto}
.large .cameras.trois .cam:first-child{grid-row:span 2;aspect-ratio:auto}
.large .alertes{order:2}
.large .lampes{order:3;margin-top:auto}
.sol{display:none}
.large .sol{display:block;grid-column:1 / -1;grid-row:4;height:14px;background:#1f3d33}
.page{position:relative;max-width:430px;margin:0 auto;color:#eaf0ff;line-height:1.25;padding-top:12px;overflow:hidden;overflow:clip;background:#17264a}
.fond{position:absolute;inset:0;transition:opacity 2s ease}
.fond.nuit{background:#17264a}
.fond.aube{background:linear-gradient(#2b3a72 0,#8e5a7a 90px,#e08a5c 150px,#e08a5c 100%);opacity:0}
.fond.jour{background:linear-gradient(#3a6db0 0,#6e9dd3 150px,#8db4e0 100%);opacity:0}
.page.p-aube .fond.aube,.page.p-jour .fond.jour{opacity:1}
.toit-zone{position:relative}
.astre{position:absolute;top:2px;left:calc(12px + 3%);width:22px;height:22px;border-radius:11px;transition:opacity 2s,background-color 2s,box-shadow 2s;opacity:0}
.page.p-jour .soleil{opacity:1;background:#ffe27a;box-shadow:0 0 18px 6px rgba(255,226,122,.45)}
.page.p-aube .soleil{opacity:1;background:#ffb36b;box-shadow:0 0 16px 6px rgba(255,150,80,.45);top:18px}
.page.p-nuit .lune{opacity:1;box-shadow:7px -5px 0 0 #f3ecd2}
.etoile{position:absolute;width:2px;height:2px;border-radius:1px;background:#fff;opacity:0;transition:opacity 2s}
.page.p-nuit .etoile{opacity:.8;animation:scintille 4s ease-in-out infinite}
.contenu{position:relative}
.voile{position:absolute;inset:0;background:#5b6478;opacity:0;transition:opacity 2s}
.m-couvert .voile{opacity:.45}
.m-brouillard .voile{opacity:.6;background:#9aa3b5}
.page.m-couvert .etoile,.page.m-couvert .astre{opacity:0!important}
.meteo{position:absolute;inset:0;pointer-events:none}
.nuage{position:absolute;left:0;width:120px;height:44px;opacity:0;transition:opacity 2s;animation:derive 130s linear infinite}
.nuage path{fill:#e6ecf8}
.p-nuit .nuage path{fill:#56658c}
.p-aube .nuage path{fill:#e7b8a6}
.m-nuages-legers .nuage.n1,.m-nuages-legers .nuage.n3,.m-nuages .nuage{opacity:.9}
.m-vent .nuage{animation-duration:36s}
.goutte{position:absolute;top:-30px;width:2px;height:16px;background:rgba(205,222,255,.7);opacity:0;animation:pluie .8s linear infinite}
.m-pluie .goutte{opacity:1}
.m-averse .goutte{animation-duration:.5s;background:rgba(215,230,255,.75)}
.flocon{position:absolute;top:-10px;width:4px;height:4px;border-radius:2px;background:#fff;opacity:0;animation:flocon 7s linear infinite}
.m-neige-tombe .flocon{opacity:.9}
.eclair{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.m-orage .eclair{animation:eclair 7s infinite}
@keyframes derive{from{transform:translateX(-130px)}to{transform:translateX(900px)}}
@keyframes pluie{from{transform:translate(0,0) rotate(12deg)}to{transform:translate(-40px,800px) rotate(12deg)}}
@keyframes flocon{0%{transform:translate(0,0)}50%{transform:translate(14px,400px)}100%{transform:translate(-4px,800px)}}
@keyframes eclair{0%,88%,92%,100%{opacity:0}89%{opacity:.55}90.5%{opacity:.15}91%{opacity:.45}}
button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ciel{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 12px}
.temp-ext{font-size:26px;font-weight:700;text-shadow:0 1px 3px rgba(10,20,50,.35)}
.resume{font-size:13px;color:#e3ebff;text-shadow:0 1px 3px rgba(10,20,50,.45)}
.off{min-height:44px;padding:0 14px;border-radius:22px;border:1px solid #c3cff0;background:#17264a;font-size:13px;white-space:nowrap;transition:background-color .3s,transform .12s}
.off.confirmer{background:#c3cff0;color:#17264a}
.commandes{display:flex;flex-direction:column;gap:8px;flex:none}
.large .commandes{flex-direction:row-reverse}
.alarme{font-variant-numeric:tabular-nums}
.alarme.active{background:#c3cff0;color:#17264a;font-weight:600}
.alarme.sortie{border-color:#ffd27a;color:#ffd27a}
.alarme.attention{background:#ff9d45;border-color:#ff9d45;color:#2b1a00;font-weight:600}
.alarme.declenchee{background:#c62f2f;border-color:#ffb3b3;color:#fff;font-weight:600;animation:sirene 1s ease-in-out infinite}
.alarme:disabled{opacity:.7;border-style:dashed}
@keyframes sirene{50%{background:#8f1d1d}}
.toit{display:block;width:calc(100% - 24px);height:66px;margin:6px 12px 0;overflow:visible}
.toit-btn{display:block;width:calc(100% - 24px);margin:6px 12px 0;padding:0;border:0;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent}
.toit-btn .toit{width:100%;margin:0}
button:focus-visible{outline:2px solid #ffd27a;outline-offset:2px}
.toit-btn:focus-visible{outline:2px solid #ffd27a;outline-offset:2px;border-radius:4px}
.oeil{position:absolute;left:50%;top:20px;width:48px;height:48px;margin-left:-24px;padding:0;border-radius:24px;background:transparent;touch-action:manipulation;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;transition:transform .12s}
.oeil svg{display:block}
.oeil:active{transform:scale(.93)}
.oeil-halo{fill:#ffd27a;opacity:0;transition:opacity .7s}
.oeil-vitre{fill:#17264a;transition:fill .7s}
.oeil-marches{stroke:#6f82b8;transition:stroke .7s}
.oeil.on .oeil-halo{opacity:calc(.1 + var(--halo,.6) * .35)}
.oeil.on .oeil-vitre{fill:var(--fond,#ffd27a)}
.oeil.on .oeil-marches{stroke:#2b1c02}
.oeil.on.sombre .oeil-marches{stroke:#ffe9bd}
.toit .ampoule circle{transition:fill .5s,opacity .5s}
.toit.guirlande-off .ampoule{animation:none;opacity:1}
.toit.guirlande-off .ampoule circle:first-child{opacity:0}
.toit.guirlande-off .ampoule circle:last-child{fill:#5d6478}
.neige{display:none}
.gel .neige{display:inline}
.murs{margin:0 12px;background:#e8dfd2;padding:6px;display:flex;flex-direction:column;gap:6px}
.niveau{display:grid;gap:6px}
.niveau.grande{grid-template-columns:repeat(2,minmax(0,1fr))}
.compacte .bas-c{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px 3px;min-height:36px;max-width:100%}
.avatar ha-icon{--mdc-icon-size:20px}
.piece{border-radius:6px;background:#2b3a66;color:#eaf0ff;box-sizing:border-box;transition:background-color .7s ease,color .7s ease,box-shadow .7s ease}
.piece.allumee.sombre{color:#fff}
.piece.sombre .rond.on{background:#ffd27a;color:#2b1c02}
.piece.allumee{background:var(--fond,#ffd27a);color:#1a1000;box-shadow:inset 0 0 22px rgba(255,150,40,var(--halo,.55))}
.compacte .piece{min-height:160px;padding:8px 2px;gap:6px;display:flex;flex-direction:column;align-items:center;justify-content:space-between}
.grande .piece,.compacte .piece.horiz{min-height:108px;padding:8px;display:flex;align-items:center;justify-content:space-between;gap:4px}
.lien,.thermo{background:transparent;padding:0 4px;min-height:44px;display:flex;flex-direction:column}
.infos{display:flex;flex-direction:column}
.compacte .infos{align-items:center;align-self:stretch}
.compacte .lien,.compacte .thermo{align-self:stretch;align-items:center}
.compacte .thermo{justify-content:flex-start}
.grande .infos,.compacte .horiz .infos{flex:1;align-self:stretch;justify-content:center;min-width:0}
.grande .lien,.compacte .horiz .lien{align-items:flex-start;justify-content:flex-end;padding-bottom:2px;min-height:32px}
.grande .thermo,.compacte .horiz .thermo{align-items:flex-start;justify-content:flex-start}
.avatar{flex:none;width:34px;height:34px;border-radius:17px;overflow:hidden;background:#c9d2ea;color:#17264a;display:flex;align-items:center;justify-content:center;font-weight:700;margin-bottom:6px}
.avatar img{width:100%;height:100%;object-fit:cover}
div.lien{cursor:default}
.nom{font-size:12px;font-weight:600}
.val{display:flex;align-items:center;font-size:28px;font-weight:700;white-space:nowrap}
.compacte .val{font-size:19px}
.val ha-icon{display:inline-flex;--mdc-icon-size:16px;color:#ff7a2f;transform-origin:50% 90%;animation:flamme 1.1s ease-in-out infinite alternate}
.boutons{display:flex;flex-direction:column;gap:6px}
.rond{flex:none;width:36px;height:36px;border-radius:18px;padding:0;--mdc-icon-size:20px;background:#43548a;color:#eaf0ff;display:flex;align-items:center;justify-content:center;transition:background-color .4s,color .4s,transform .12s}
.rond.on{background:#2b1c02;color:#ffd27a}
.rond.prise.on{background:#ff9f45;color:#2b1c02}
.rond:active,.off:active,.cam:active,.lampe:active{transform:scale(.93)}
.socle{position:relative;height:46px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-items:end}
.socle.seule{grid-template-columns:1fr}
.socle > div{display:flex;justify-content:center;align-items:flex-end;height:100%}
.garage{padding:0;border:0;cursor:pointer;position:relative;width:min(118px,80%);height:40px;overflow:hidden;background:#1b1f2b;border-radius:3px 3px 0 0;box-shadow:0 0 0 3px #6b5a48}
.garage .tablier{position:absolute;left:0;right:0;top:0;height:100%;background:repeating-linear-gradient(#d6cdbf 0 6px,#b5ab9c 6px 7px);transition:height 1.4s ease}
.garage.ouvert .tablier{height:22%}
.garage.ouvert{box-shadow:0 0 0 3px #6b5a48,0 0 16px 3px rgba(255,159,69,.55)}
.ouvert-tag{display:flex;align-items:center;gap:4px;margin:2px 4px 0;font-size:11px;font-weight:700;color:#ffb35c}
.ouvert-tag[hidden]{display:none}
.piece.allumee .ouvert-tag{color:#8a3d00}
.compacte .ouvert-tag{justify-content:center}
.ouverts{font-size:13px;font-weight:600;color:#ffc27a;text-shadow:0 1px 3px rgba(10,20,50,.45)}
.ouverts:empty{display:none}
.porte{position:relative;width:30px;height:42px;background:#ffd27a;border-radius:3px 3px 0 0;box-shadow:0 0 0 3px #6b5a48;perspective:90px}
.porte .battant{position:absolute;inset:0;background:#7a4a30;border-radius:3px 3px 0 0;transform-origin:0 50%;transition:transform 1s ease}
.porte .battant::after{content:"";position:absolute;right:5px;top:22px;width:4px;height:4px;border-radius:2px;background:#e8c46a}
.porte.ouverte .battant{transform:rotateY(-62deg)}
.porte.ouverte{box-shadow:0 0 0 3px #6b5a48,0 0 22px 6px rgba(255,190,90,.6)}
.jardin{background:#1f3d33;padding:8px 12px 12px;display:flex;flex-direction:column;gap:10px}
.lampes{display:flex;justify-content:space-between}
.lampe{background:transparent;min-height:48px;padding:0 6px;display:flex;align-items:flex-end;gap:6px;font-size:12px;color:#cfe3d8}
.lampe .lanterne{fill:#3b5a4f;transition:fill .6s}
.lampe .halo{opacity:0;transition:opacity .6s}
.lampe.on .lanterne{fill:#ffd27a}
.lampe.on .halo{opacity:.35}
.cameras{display:grid;gap:8px}
.cameras.trois{grid-template-columns:repeat(3,minmax(0,1fr))}
.cam{position:relative;padding:0;background:#0f231c;border-radius:10px;overflow:hidden;aspect-ratio:4/3;transition:transform .12s}
.cam img{width:100%;height:100%;object-fit:cover;display:block}
.cam.alerte{box-shadow:0 0 0 3px #ffcf6b;animation:pulse 1.4s ease-in-out infinite}
.vide{padding:24px 16px;color:#2b1c02;font-size:14px;line-height:1.4;text-align:center}
.ou{display:flex;align-items:center;justify-content:center;gap:4px;max-width:100%;min-height:28px;margin-top:-2px;padding:0 4px;border:0;background:transparent;font-size:11px;font-weight:600;line-height:1.2}
.ou[hidden]{display:none}
.ou .point{flex:none;width:8px;height:8px;border-radius:4px;background:currentColor;opacity:.5}
.ou.maison .point{background:#3fbf6f;opacity:1;box-shadow:0 0 0 2px rgba(63,191,111,.3)}
.ou .lieu{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.grande .ou,.compacte .horiz .ou{justify-content:flex-start;margin:0;padding:0 4px}
.avatar{transition:opacity .4s,filter .4s}
.piece.absent .avatar{opacity:.55;filter:grayscale(1)}
.ardoise{display:block;width:100%;box-sizing:border-box;text-align:left;padding:7px 12px 8px;border:4px solid #8a5a32;border-radius:6px;background:#26332d;color:#f1efe6;box-shadow:inset 0 0 14px rgba(0,0,0,.55),0 2px 0 #5e3c20;transition:transform .12s}
.ardoise[hidden]{display:none}
.ardoise{font-family:"La Maison Ardoise","Segoe Print","Bradley Hand",cursive;transform:rotate(-.6deg)}
.ardoise:active{transform:rotate(-.6deg) scale(.98)}
.ardoise .quand{display:block;font-size:17px;line-height:1.1;color:#c8cdbf}
.ardoise .plat{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:24px;font-weight:700;line-height:1.1;text-shadow:0 0 1px rgba(255,255,255,.45),0 0 6px rgba(255,255,255,.12)}
.large .ardoise{order:-1}
.ardoise.bas{order:1}
.jardin .alertes{order:2}
.feuille.craie .f-fermer{background:#3b4a42;color:#f1efe6;font-family:inherit;font-size:18px}
.lampes{align-items:flex-end;gap:8px}
.panneau{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;background:transparent;padding:0;font-family:"La Maison Ardoise","Segoe Print","Bradley Hand",cursive;transition:transform .12s}
.panneau[hidden]{display:none}
.panneau:active{transform:scale(.96)}
.panneau .tableau{max-width:100%;box-sizing:border-box;padding:3px 10px 4px;border:3px solid #8a5a32;border-radius:5px;background:#26332d;color:#f1efe6;box-shadow:inset 0 0 10px rgba(0,0,0,.55);transform:rotate(-1.5deg);text-align:center}
.panneau .quand{display:block;font-size:13px;line-height:1;color:#c8cdbf}
.panneau .plat{display:block;font-size:19px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 1px rgba(255,255,255,.45)}
.panneau .pied{width:6px;height:14px;background:#6b4526}
.feuille.craie{background:#26332d;border-top:6px solid #8a5a32;font-family:"La Maison Ardoise","Segoe Print","Bradley Hand",cursive;color:#f1efe6}
.feuille.craie .f-haut{font-size:20px;color:#c8cdbf}
.f-plat{font-size:30px;font-weight:700;line-height:1.15;text-shadow:0 0 1px rgba(255,255,255,.45),0 0 8px rgba(255,255,255,.12)}
.f-recette{align-self:flex-start;min-height:44px;padding:0 18px;border-radius:22px;background:#f1efe6;color:#26332d;font-family:inherit;font-size:20px;font-weight:700}
.f-recette[hidden]{display:none}
.alertes{font-size:13px;line-height:18px;color:#ffd58a;text-align:center}
.fumee{display:none}
.chauffe .fumee{display:inline}
.fumee circle{opacity:0;transform-box:fill-box;transform-origin:center;animation:fumee 4.5s ease-out infinite}
.fumee circle:nth-child(2){animation-delay:1.5s}
.fumee circle:nth-child(3){animation-delay:3s}
.ampoule{animation:scintille 2.4s ease-in-out infinite}
@keyframes flamme{0%{transform:scale(1,1)}50%{transform:scale(.88,1.12)}100%{transform:scale(1.06,.92);opacity:.85}}
@keyframes fumee{0%{opacity:0;transform:translate(0,0) scale(.6)}15%{opacity:.45}100%{opacity:0;transform:translate(9px,-28px) scale(1.9)}}
@keyframes scintille{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes pulse{0%,100%{box-shadow:0 0 0 3px #ffcf6b}50%{box-shadow:0 0 0 3px #ffcf6b,0 0 14px 4px rgba(255,207,107,.7)}}
.piece{position:relative;user-select:none;-webkit-user-select:none}
.rond{-webkit-touch-callout:none;touch-action:manipulation}
.mode{display:inline-block;margin-top:2px;padding:1px 7px;border-radius:9px;border:1px solid currentColor;font-size:11px;font-weight:600;line-height:15px;opacity:.85}
.mode.securite{background:#ff9f45;border-color:#ff9f45;color:#2b1c02;opacity:1}
.mode:empty{display:none}
.piece::before{content:"";position:absolute;inset:0;border-radius:2px;pointer-events:none;background:radial-gradient(ellipse 90% 62% at 50% 100%,#cfe2ff 0%,rgba(120,170,255,.7) 28%,rgba(80,120,255,0) 74%);mix-blend-mode:screen;opacity:0;transition:opacity .8s}
.tele-icone{position:absolute;top:6px;left:6px;width:18px;height:15px;pointer-events:none;display:none;color:inherit;opacity:.85}
.piece.tele .tele-icone{display:block}
.tele-icone .ecran{fill:#a9cbff}
/* Four : la porte vitrée rougeoie en bas de la fenêtre, la chaleur monte et la lueur respire. */
.four-lueur{inset:0;border-radius:2px;overflow:hidden;pointer-events:none;opacity:0;transition:opacity 1.2s}
.piece.four .four-lueur{opacity:1}
.four-lueur::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 85% 58% at 50% 100%,rgba(255,196,92,.95) 0%,rgba(255,122,38,.72) 30%,rgba(226,58,16,.28) 56%,rgba(226,58,16,0) 76%);transform-origin:50% 100%;opacity:.7}
.piece.allumee .four-lueur::before{background:radial-gradient(ellipse 85% 58% at 50% 100%,rgba(240,72,10,.8) 0%,rgba(244,96,20,.5) 34%,rgba(244,96,20,0) 76%)}
.piece.four .four-lueur::before{animation:four-braise 3.6s ease-in-out infinite}
.four-lueur i{position:absolute;bottom:4px;width:5px;height:5px;border-radius:3px;background:#ffd08a;opacity:0}
.piece.allumee .four-lueur i{background:#c93a00}
.piece.four .four-lueur i{animation:four-etincelle 4.2s ease-out infinite}
.four-lueur i:nth-child(1){left:24%}
.piece.four .four-lueur i:nth-child(2){left:52%;width:4px;height:4px;animation-delay:1.5s;animation-duration:3.7s}
.piece.four .four-lueur i:nth-child(3){left:74%;width:3px;height:3px;animation-delay:2.7s;animation-duration:4.8s}
.four-icone{top:0;left:6px;width:18px;height:23px;pointer-events:none;display:none;color:inherit;opacity:.9}
.piece.four .four-icone{display:block}
.piece.four.tele .four-icone{top:19px}
.four-icone .vitre{fill:#ff8a2b}
.piece.four .four-icone .vitre{animation:four-vitre 3.6s ease-in-out infinite}
.four-icone .vapeur{opacity:0}
.piece.four .four-icone .vapeur{animation:four-vapeur 2.4s ease-in-out infinite}
.piece.four .four-icone .vapeur:nth-of-type(2){animation-delay:1.2s}
/* Lave-linge : l'eau clapote en bas de la fenêtre, des bulles montent et le tambour tourne dans le coin. */
.linge-eau{inset:0;border-radius:2px;overflow:hidden;pointer-events:none;opacity:0;transition:opacity 1.2s}
.piece.linge .linge-eau{opacity:1}
.linge-eau b{position:absolute;left:-60px;right:-60px;bottom:-6px;height:36%;opacity:.6}
.linge-eau b::before,.linge-eau b::after{content:"";position:absolute;left:0;right:0}
.linge-eau b::before{top:0;height:8px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='8'%3E%3Cpath d='M0 4Q15 -3 30 4T60 4V8H0Z' fill='%235fc4ee'/%3E%3C/svg%3E") 0 0/60px 8px repeat-x}
.linge-eau b::after{top:7.5px;bottom:0;background:linear-gradient(#5fc4ee,#2f7fd0)}
.linge-eau b:first-child{height:42%;opacity:.35}
.piece.linge .linge-eau b{animation:linge-vague 2.6s linear infinite,linge-houle 5.2s ease-in-out infinite}
.piece.linge .linge-eau b:first-child{animation:linge-vague 4.1s linear infinite reverse,linge-houle 6.4s ease-in-out infinite}
.linge-eau i{position:absolute;bottom:6px;left:18%;width:8px;height:8px;border-radius:50%;box-sizing:border-box;border:1.2px solid rgba(255,255,255,.95);background:radial-gradient(circle at 32% 30%,#fff 0 16%,rgba(200,236,255,.4) 18%);opacity:0}
.piece.allumee .linge-eau i{border-color:#2f7fd0}
.piece.linge .linge-eau i{animation:linge-bulle 4.4s ease-in infinite}
.piece.linge .linge-eau i:nth-of-type(2){left:46%;width:5px;height:5px;animation-delay:1.1s;animation-duration:3.6s}
.piece.linge .linge-eau i:nth-of-type(3){left:78%;width:10px;height:10px;animation-delay:2s;animation-duration:5.2s}
.piece.linge .linge-eau i:nth-of-type(4){left:64%;width:4px;height:4px;animation-delay:3s;animation-duration:3.9s}
.linge-icone{top:6px;left:6px;width:18px;height:19px;pointer-events:none;display:none;color:inherit;opacity:.9}
.piece.linge .linge-icone{display:block}
.piece.linge.tele .linge-icone,.piece.linge.four .linge-icone{top:26px}
.piece.linge.tele.four .linge-icone{top:44px}
.linge-icone .hublot{fill:#7fd0f5}
.linge-icone .tambour{transform-origin:9px 11.6px}
.piece.linge .linge-icone .tambour{animation:linge-tambour 5s ease-in-out infinite}
.piece > *{position:relative}
.piece > .notes,.piece > .tele-icone,.piece > .four-icone,.piece > .four-lueur,.piece > .linge-icone,.piece > .linge-eau{position:absolute}
.piece.tele::before{animation:tele-plan 11s steps(1) infinite,tele-scintille 1.3s steps(1) infinite}
.piece.allumee.tele::before{animation:tele-plan 11s steps(1) infinite,tele-scintille-doux 1.3s steps(1) infinite}
.piece.tele .tele-icone .ecran{animation:tele-plan 11s steps(1) infinite,tele-scintille 1.3s steps(1) infinite}
.notes{position:absolute;top:6px;right:54px;width:30px;height:60px;pointer-events:none;display:none}
.compacte .notes{top:2px;right:2px;width:22px;height:40px}
.compacte .horiz .notes{right:54px}
.compacte .piece.horiz{flex-direction:row;align-items:center;padding:8px}
.compacte .horiz .infos{align-items:stretch}
.compacte .horiz .lien,.compacte .horiz .thermo{align-self:auto}
.compacte .horiz .val{font-size:28px}
.compacte .horiz .ouvert-tag{justify-content:flex-start}
.compacte .horiz .avatar{display:none}
.compacte .horiz .bas-c{flex-direction:column;gap:6px}
.piece.musique .notes{display:block}
.note{position:absolute;bottom:0;left:6px;opacity:0;animation:note 3s ease-out infinite}
.note:nth-child(2){left:16px;animation-delay:1s}
.note:nth-child(3){left:2px;animation-delay:2s}
.feuille{position:absolute;left:0;right:0;bottom:0;z-index:5;background:#0f1a35;border-radius:20px 20px 0 0;padding:16px 16px 24px;display:flex;flex-direction:column;gap:14px;box-shadow:0 -10px 30px rgba(0,0,0,.5);animation:monte .25s ease-out}
.feuille[hidden]{display:none}
.feuille.f-alarme{top:0;bottom:auto;border-radius:0 0 20px 20px;padding:12px 16px 20px;box-shadow:0 10px 30px rgba(0,0,0,.5);animation-name:descend}
.large .feuille.f-alarme{left:auto;width:350px;border-radius:0 0 0 20px}
@keyframes descend{from{transform:translateY(-30%);opacity:0}}
.f-alarme:focus{outline:none}
.a-msg{font-size:14px;line-height:1.4;color:#ffb86b}
.a-msg:empty{display:none}
.a-corps{display:flex;flex-direction:column;gap:12px}
.a-code{box-sizing:border-box;width:100%;height:48px;border:1px solid #5b6fa3;border-radius:12px;background:#17264a;color:#fff;font-family:inherit;font-size:22px;font-weight:600;text-align:center;letter-spacing:.3em}
.a-code::placeholder{font-size:15px;font-weight:400;letter-spacing:0;color:#aebbe0}
.a-touches{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.a-touches button{min-height:48px;border-radius:12px;background:#26375f;font-size:20px;font-weight:600}
.a-touches button.mot{font-size:14px}
.a-touches button:active,.a-actions button:active{transform:scale(.96)}
.a-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.a-actions button:last-child:nth-child(odd){grid-column:1 / -1}
.a-actions button{min-height:52px;padding:0 14px;border-radius:26px;background:#c3cff0;color:#17264a;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;--mdc-icon-size:20px}
.a-actions button:disabled{opacity:.45}
.a-force{min-height:44px;background:transparent;border:1px solid #ff9d45;border-radius:22px;color:#ffb86b;font-size:14px}
.a-force[hidden]{display:none}
.f-haut{display:flex;justify-content:space-between;align-items:center;font-size:17px;font-weight:600}
.f-fermer{min-height:44px;padding:0 16px;border-radius:22px;background:#26375f}
.f-ligne{display:flex;align-items:center;gap:14px}
.f-ligne input{flex:1;height:44px;accent-color:#ffd27a}
.f-val{min-width:56px;text-align:right;font-size:22px;font-weight:700}
@keyframes tele-plan{0%{filter:none}17%{filter:hue-rotate(-28deg) brightness(1.15)}31%{filter:hue-rotate(160deg) saturate(.85)}44%{filter:brightness(.8)}57%{filter:hue-rotate(-65deg) saturate(.45) brightness(1.3)}71%{filter:hue-rotate(35deg)}86%{filter:hue-rotate(190deg) saturate(1.1) brightness(.9)}}
@keyframes tele-scintille{0%{opacity:.66}17%{opacity:.8}29%{opacity:.6}46%{opacity:.74}63%{opacity:.56}81%{opacity:.78}}
@keyframes tele-scintille-doux{0%{opacity:.5}17%{opacity:.62}29%{opacity:.46}46%{opacity:.58}63%{opacity:.44}81%{opacity:.6}}
@keyframes four-braise{0%,100%{opacity:.62;transform:scaleY(.94)}35%{opacity:.86;transform:scaleY(1.05)}55%{opacity:.76;transform:scaleY(1)}75%{opacity:.95;transform:scaleY(1.08)}}
@keyframes four-etincelle{0%{opacity:0;transform:translate(0,0)}15%{opacity:.9}55%{transform:translate(5px,-36px)}100%{opacity:0;transform:translate(-3px,-74px) scale(.4)}}
@keyframes four-vitre{0%,100%{fill:#f0641a}35%{fill:#ff9a3a}55%{fill:#ff8128}75%{fill:#ffb050}}
@keyframes four-vapeur{0%{opacity:0;transform:translateY(2px)}45%{opacity:.9}100%{opacity:0;transform:translateY(-2px)}}
@keyframes linge-vague{from{translate:0}to{translate:60px}}
@keyframes linge-houle{0%,100%{transform:translateY(2px)}50%{transform:translateY(-3px)}}
@keyframes linge-bulle{0%{opacity:0;transform:translate(0,0) scale(.6)}15%{opacity:.95}50%{transform:translate(5px,-45px)}85%{opacity:.8}100%{opacity:0;transform:translate(-3px,-96px) scale(1.15)}}
@keyframes linge-tambour{0%{transform:rotate(0)}45%{transform:rotate(720deg)}50%{transform:rotate(720deg)}95%,100%{transform:rotate(0)}}
@keyframes note{0%{opacity:0;transform:translate(0,0) rotate(-8deg)}20%{opacity:.9}100%{opacity:0;transform:translate(8px,-44px) rotate(10deg)}}
@keyframes monte{from{transform:translateY(100%)}to{transform:none}}
@media (prefers-reduced-motion:reduce){.piece.tele::before{opacity:.6}.piece.allumee.tele::before{opacity:.5}.piece.musique .note{opacity:.8}}
/* Façade et vraies fenêtres : cadre, appui, vitre qui reflète le ciel, pièce allumée qui rayonne */
.murs{position:relative;background:linear-gradient(#ece3d5,#e2d6c4);padding:10px 10px 18px}
.murs::after{content:"";position:absolute;left:0;right:0;bottom:0;height:10px;background:#a8977f}
.niveau{gap:16px 10px}
.niveau.etage{padding-bottom:10px}
.piece{border-radius:2px;background:linear-gradient(155deg,rgba(255,255,255,.09) 0 28%,rgba(255,255,255,0) 28% 100%),linear-gradient(#24335e,#1b2747);box-shadow:0 0 0 3px #f7f2ea,0 0 0 4px #c8b9a3;margin-bottom:6px}
.piece::after{content:"";position:absolute;left:-7px;right:-7px;bottom:-10px;height:5px;border-radius:1px;background:#f7f2ea;box-shadow:0 1px 0 #c8b9a3,0 3px 4px rgba(60,40,20,.18);pointer-events:none}
.page.p-jour .piece{background:linear-gradient(155deg,rgba(255,255,255,.22) 0 28%,rgba(255,255,255,0) 28% 100%),linear-gradient(#4c73a3,#3f6391)}
.page.p-aube .piece{background:linear-gradient(155deg,rgba(255,210,190,.16) 0 28%,rgba(255,255,255,0) 28% 100%),linear-gradient(#3b4677,#2f3a66)}
.piece.allumee,.page .piece.allumee{background:radial-gradient(ellipse 120% 70% at 50% 0%,rgba(255,250,230,.45),rgba(255,250,230,0) 70%),var(--fond,#ffd27a);box-shadow:0 0 0 3px #f7f2ea,0 0 0 4px #c8b9a3,inset 0 0 22px rgba(255,150,40,var(--halo,.55)),0 0 24px rgba(255,190,90,calc(var(--halo,.55) * .6))}
.val,.temp-ext{font-family:"La Maison Chiffres",Roboto,system-ui,sans-serif;letter-spacing:-.01em}
.jardin{position:relative}
.jardin::before{content:"";position:absolute;left:0;right:0;top:-11px;height:12px;background:radial-gradient(circle at 9px 13px,#1f3d33 9px,rgba(31,61,51,0) 10px) 0 0/18px 12px repeat-x;pointer-events:none}
.large .jardin::before{display:none}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.chauffe .fumee{display:none}}
`;

class LaMaisonCard extends HTMLElement {
  setConfig(config) {
    this._c = normaliser(config);
    this._parPiece = {};
    if (this.shadowRoot) {
      this._construire();
      if (this._hass) this._render();
      requestAnimationFrame(() => this._ajuster());
    }
  }
  getCardSize() { return 13; }
  static getStubConfig() {
    return {
      exterieur: "sensor.temperature_exterieure",
      rdc: [{ nom: "Salon", thermostat: "climate.salon", lumiere: "light.salon" }, { nom: "Cuisine", lumiere: "light.cuisine" }],
      etage: [{ nom: "Chambre", thermostat: "climate.chambre", lumiere: "light.chambre" }],
    };
  }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) this._init();
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._cameras(true), 10000);
    this._surRedim = () => this._ajuster();
    window.addEventListener("resize", this._surRedim);
    this._obs = new ResizeObserver(() => { if (this.clientWidth !== this._largeur) this._ajuster(); });
    this._obs.observe(this);
    requestAnimationFrame(() => this._ajuster());
  }
  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._tic);
    window.removeEventListener("resize", this._surRedim);
    this._obs?.disconnect();
  }

  /* Sur grand écran, agrandit la maison entière pour remplir la hauteur visible, sans dépasser la largeur.
     Sur téléphone, rien ne change. */
  _ajuster() {
    const page = this.shadowRoot?.getElementById("page");
    if (!page || !this.isConnected) return;
    const w = (this._largeur = this.clientWidth);
    const haut = this.getBoundingClientRect().top + window.scrollY;
    const dispo = window.innerHeight - Math.max(haut, 0) - 8;
    const max = this._c.zoom_max;
    const choix = this._c.disposition;
    page.style.zoom = 1;
    const mesure = (large, largeurNaturelle) => {
      page.classList.toggle("large", large);
      this._placerRepas();
      return Math.min(max, w / largeurNaturelle, dispo / page.offsetHeight);
    };
    const zPortrait = choix === "paysage" ? 0 : mesure(false, 430);
    const zPaysage = choix === "portrait" || w < 860 ? 0 : mesure(true, 860);
    const large = zPaysage >= 1 && zPaysage > zPortrait;
    page.classList.toggle("large", large);
    this._placerRepas();
    const z = large ? zPaysage : zPortrait;
    page.style.zoom = z > 1.05 ? z.toFixed(3) : 1;
  }

  _decorations() {
    const d = this._c.decorations;
    return d === "on" || (d === "auto" && new Date().getMonth() === 11);
  }

  _piece(p, compacte, colonnes = 1) {
    const nom = esc(p.nom);
    const rond = (id, icone, libelle, classe = "") =>
      `<button class="rond ${classe}" data-toggle="${id}" aria-label="${libelle}"><ha-icon icon="${icone}"></ha-icon></button>`;
    const lumiere = p.lumiere ? rond(p.lumiere, "mdi:lightbulb", `Lumière ${nom}`) : "";
    const prise = p.prise ? rond(p.prise, "mdi:power-plug", `Prise ${nom}`, "prise") : "";
    const avatar = compacte ? `<span class="avatar">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : p.icone ? `<ha-icon icon="${esc(p.icone)}"></ha-icon>` : esc(p.initiale)}</span>` : "";
    const lien = p.page
      ? `<button class="lien" data-page="${esc(p.page)}" aria-label="Ouvrir la page ${nom}">${avatar}<span class="nom">${nom}</span></button>`
      : `<div class="lien">${avatar}<span class="nom">${nom}</span></div>`;
    const thermo = p.clim
      ? `<button class="thermo" data-info="${p.clim}" aria-label="Thermostat ${nom}"><span class="val"></span><span class="mode"></span></button>` : "";
    const teleIcone = `<svg class="tele-icone" viewBox="0 0 18 15" aria-hidden="true"><rect x="1" y="1" width="16" height="10.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect class="ecran" x="2.6" y="2.6" width="12.8" height="7.3" rx=".6"/><path d="M5.5 14h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    const four = p.four ? `<div class="four-lueur" aria-hidden="true"><i></i><i></i><i></i></div><svg class="four-icone" viewBox="0 0 18 23" aria-hidden="true"><path class="vapeur" d="M6.5 6c-1.6-1.6 1.4-2.6 0-4.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="vapeur" d="M11.5 6c-1.6-1.6 1.4-2.6 0-4.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><rect x="1" y="8" width="16" height="14" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 10.8h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><rect class="vitre" x="3.6" y="13" width="10.8" height="6.4" rx=".8"/></svg>` : "";
    const linge = p.lave_linge ? `<div class="linge-eau" aria-hidden="true"><b></b><b></b><i></i><i></i><i></i><i></i></div><svg class="linge-icone" viewBox="0 0 18 19" aria-hidden="true"><rect x="1" y="1" width="16" height="17" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 4h4M13.4 4h.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><g class="tambour"><circle class="hublot" cx="9" cy="11.6" r="4.4"/><path d="M9 11.6V7.6M9 11.6l3.5 2M9 11.6l-3.5 2" stroke="#1d4f86" stroke-width="1.3" stroke-linecap="round"/></g><circle cx="9" cy="11.6" r="4.4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>` : "";
    const notes = `<div class="notes"><svg class="note" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><path d="M4 2l7-2v10.5a2.5 2.5 0 1 1-1.5-2.3V3.2L5.5 4.3v8.2A2.5 2.5 0 1 1 4 10.2z" fill="currentColor"/></svg><svg class="note" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><path d="M4 2l7-2v10.5a2.5 2.5 0 1 1-1.5-2.3V3.2L5.5 4.3v8.2A2.5 2.5 0 1 1 4 10.2z" fill="currentColor"/></svg><svg class="note" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><path d="M4 2l7-2v10.5a2.5 2.5 0 1 1-1.5-2.3V3.2L5.5 4.3v8.2A2.5 2.5 0 1 1 4 10.2z" fill="currentColor"/></svg></div>`;
    const ouvert = p.ouverture
      ? `<span class="ouvert-tag" hidden><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 3h10v18H5zM15 3l5 2v14l-5 2zM12 11h1.5v2H12z"/></svg>Ouverte</span>` : "";
    const ou = p.localisation
      ? `<button class="ou" data-info="${p.localisation}" hidden><span class="point"></span><span class="lieu"></span></button>` : "";
    const span = compacte ? Math.min(p.largeur, colonnes) : 1;
    return `<div class="piece${span > 1 ? " horiz" : ""}" data-piece="${p.cle}"${span > 1 ? ` style="grid-column:span ${span}"` : ""}>${four}${linge}${teleIcone}${notes}<div class="infos">${lien}${ou}${ouvert}${thermo}</div>
      ${compacte ? `<div class="bas-c">${lumiere}${prise}</div>` : `<div class="boutons">${lumiere}${prise}</div>`}</div>`;
  }

  _init() {
    const root = this.attachShadow({ mode: "open" });
    root.addEventListener("click", (ev) => this._click(ev));
    // Appui long sur une ampoule : curseur d'intensité.
    const fin = () => clearTimeout(this._long);
    root.addEventListener("pointerdown", (ev) => {
      const b = ev.target.closest('.rond[data-toggle^="light."], #oeil');
      if (!b || (b.id === "oeil" && !this._variables().length)) return;
      fin();
      this._long = setTimeout(() => { this._appuiLong = true; this._ouvrirCurseur(b); }, 500);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => root.addEventListener(t, fin, true));
    root.addEventListener("contextmenu", (ev) => { if (ev.target.closest(".rond, #oeil")) ev.preventDefault(); });
    root.addEventListener("input", (ev) => {
      if (ev.target.id !== "f-curseur") return;
      root.getElementById("f-val").textContent = ev.target.value + " %";
      const maintenant = Date.now();
      if (maintenant - (this._dernierEnvoi ?? 0) > 300) { this._dernierEnvoi = maintenant; this._envoyerIntensite(); }
    });
    root.addEventListener("input", (ev) => { if (ev.target.id === "a-code") this._majAlarme(); });
    root.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") root.querySelectorAll(".feuille:not([hidden])").forEach((f) => this._fermer(f));
      // Entrée valide le code quand il n'y a qu'une action possible.
      if (ev.key === "Enter" && ev.target.id === "a-code") {
        const actions = root.querySelectorAll(".a-actions button:not(:disabled)");
        if (actions.length === 1) actions[0].click();
      }
    });
    root.addEventListener("change", (ev) => { if (ev.target.id === "f-curseur") this._envoyerIntensite(); });
    this._construire();
  }

  _construire() {
    const c = this._c, noel = this._decorations();
    // Les polices sont déclarées dans la page : une police déclarée dans la carte elle-même ne serait pas chargée.
    for (const [famille, url] of [["La Maison Ardoise", c.police_ardoise], ["La Maison Chiffres", c.police_chiffres]]) {
      if (!url || document.querySelector(`style[data-la-maison-police="${window.CSS.escape(url)}"]`)) continue;
      const st = document.createElement("style");
      st.dataset.laMaisonPolice = url;
      st.textContent = `@font-face{font-family:"${famille}";src:url("${url.replace(/["\\]/g, "")}") format("woff2");font-weight:700;font-display:swap}`;
      document.head.appendChild(st);
    }
    const couronne = c.escalier.length ? "" : noel
      ? `<circle cx="183" cy="43" r="11" fill="#17264a" stroke="#2f6b3a" stroke-width="5"/>
         <circle cx="176" cy="36" r="1.6" fill="#ff5a5a"/><circle cx="191" cy="38" r="1.6" fill="#ff5a5a"/><circle cx="179" cy="51" r="1.6" fill="#ff5a5a"/>
         <path d="M183 53l-6 4v-6zM183 53l6 4v-6z" fill="#d93a3a"/>`
      : `<circle cx="183" cy="43" r="11" fill="#17264a" stroke="#f0d9c8" stroke-width="3"/>`;
    const deco = noel ? guirlande(8, 63.3, 176, 6.4, 7, 0) + guirlande(190, 6.4, 358, 63.3, 7, 2) : "";
    const etoiles = ETOILES.map(([x, y], i) =>
      `<span class="etoile" style="left:${x}%;top:${y}px;animation-delay:-${(i * 0.7) % 4}s"></span>`).join("");
    const NUAGE = `<svg viewBox="0 0 120 44" width="100%" height="100%" aria-hidden="true"><path d="M18 42a16 16 0 0 1 2-31 22 22 0 0 1 40-6 18 18 0 0 1 30 10 14 14 0 0 1 12 27z"/></svg>`;
    const nuages = [[18, 1, 0], [44, 2, 27], [70, 3, 52], [100, 4, 13]].map(([y, n, d]) =>
      `<div class="nuage n${n}" style="top:${y}px;animation-delay:-${d}s;transform:translateX(${(d * 7) % 400}px)">${NUAGE}</div>`).join("");
    const gouttes = Array.from({ length: 26 }, (_, i) =>
      `<span class="goutte" style="left:${(i * 4.1 + 3) % 104}%;animation-delay:-${((i * 0.37) % 0.8).toFixed(2)}s"></span>`).join("");
    const flocons = Array.from({ length: 22 }, (_, i) =>
      `<span class="flocon" style="left:${(i * 4.7 + 2) % 100}%;animation-delay:-${((i * 1.31) % 7).toFixed(2)}s"></span>`).join("");
    const portail = c.garage && c.dessiner_portes ? `<div><button class="garage" id="garage" data-info="${c.garage}" aria-label="Garage"><span class="tablier"></span></button></div>` : "";
    const entree = c.porte && c.dessiner_portes ? `<div><div class="porte" id="porte" role="img" aria-label="Porte d'entrée"><div class="battant"></div></div></div>` : "";
    const porte = portail || entree ? `<div class="socle${portail && entree ? "" : " seule"}">${portail}${entree}</div>` : "";
    const nCam = c.cameras.length;
    const cameras = nCam ? `<div class="cameras${nCam === 3 ? " trois" : ""}"${nCam === 3 ? "" : ` style="grid-template-columns:repeat(${Math.min(nCam, 3)},minmax(0,1fr))"`}>${c.cameras.map((x) =>
      `<button class="cam" data-info="${x.camera}" data-cam-btn="${x.camera}" aria-label="Caméra ${esc(x.nom)}"><img data-cam="${x.camera}" alt="${esc(x.nom)}"></button>`).join("")}</div>` : "";
    const lampe = (x) => `<button class="lampe" data-toggle="${x.lumiere}" aria-label="Lumière ${esc(x.nom)}">${LAMPADAIRE}<span>${esc(x.nom)}</span></button>`;
    const panneau = c.repas ? `<button class="panneau" id="panneau" hidden><span class="tableau"><span class="quand">Ce soir</span><span class="plat" id="plat-court"></span></span><span class="pied"></span></button>` : "";
    const moitie = Math.ceil(c.lampes.length / 2);
    const lampes = c.lampes.length || panneau ? `<div class="lampes">${c.lampes.slice(0, moitie).map(lampe).join("")}${panneau}${c.lampes.slice(moitie).map(lampe).join("")}</div>` : "";
    const niveau = (liste, compacte, nom) => {
      if (!liste.length) return "";
      if (!compacte) return `<div class="niveau grande ${nom}">${liste.map((p) => this._piece(p, false)).join("")}</div>`;
      // Avec des largeurs choisies, la grille garde « colonnes » colonnes ; sinon rangées égales
      // (5 pièces sur 4 colonnes donnent 3 + 2 plutôt que 4 + 1).
      const n = liste.some((p) => p.largeur > 1) ? c.colonnes : Math.ceil(liste.length / Math.ceil(liste.length / c.colonnes));
      return `<div class="niveau compacte ${nom}" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${liste.map((p) => this._piece(p, true, n)).join("")}</div>`;
    };
    const etage = niveau(c.etage, true, "etage");
    const vide = !c.etage.length && !c.rdc.length
      ? `<div class="vide">Ajoute tes pièces dans le YAML de la carte, sous <b>etage</b> et <b>rdc</b>. Exemple complet dans la documentation.</div>` : "";
    const rdc = niveau(c.rdc, c.style_rdc === "compact", "rdc");
    const root = this.shadowRoot;
    this._curseurPour = null;
    root.innerHTML = `<style>${CSS}</style><div class="page p-nuit" id="page">
      <div class="fond nuit"></div><div class="fond aube"></div><div class="fond jour"></div>
      ${etoiles}
      <div class="voile"></div><div class="meteo">${nuages}${gouttes}${flocons}</div><div class="eclair"></div>
      <div class="contenu">
      <div class="ciel"><div><div class="temp-ext" id="ext"></div><div class="resume" id="resume"></div><div class="ouverts" id="ouverts"></div></div>
        ${c.tout_eteindre === false && !c.alarme ? "" : `<div class="commandes">${c.tout_eteindre === false ? "" : `<button class="off" data-off id="off">Tout éteindre</button>`}
          ${c.alarme ? `<button class="off alarme" id="alarme"></button>` : ""}</div>`}</div>
      <div class="toit-zone"><span class="astre soleil"></span><span class="astre lune"></span>
      ${noel && c.guirlandes.length ? `<button class="toit-btn" id="guirlandes" aria-label="Guirlandes">` : ""}
      <svg class="toit" id="toit" viewBox="0 0 366 66" preserveAspectRatio="none" aria-hidden="true">
        <g class="fumee" fill="#c9d2ea"><circle cx="293" cy="2" r="4"/><circle cx="293" cy="2" r="4"/><circle cx="293" cy="2" r="4"/></g>
        <rect x="280" y="6" width="26" height="46" fill="#8d4f40"/><path d="M0 66L183 4L366 66Z" fill="#b2604a"/>
        ${neige()}${couronne}${deco}</svg>${noel && c.guirlandes.length ? "</button>" : ""}
        ${c.escalier.length ? `<button class="oeil" id="oeil">${oeilDeBoeuf(noel)}</button>` : ""}</div>
      <div class="murs">${vide}${etage}${rdc}${porte}</div>
      <div class="jardin">${c.repas ? `<button class="ardoise" id="ardoise" hidden><span class="quand">Ce soir</span><span class="plat" id="plat"></span></button>` : ""}${lampes}${cameras}
        ${c.alertes ? `<div class="alertes" id="alertes"></div>` : ""}
      </div><div class="sol"></div></div>
      ${c.alarme ? `<div class="feuille f-alarme" id="feuille-alarme" hidden tabindex="-1" role="dialog" aria-labelledby="a-titre">
        <div class="f-haut"><span id="a-titre"></span><button class="f-fermer" data-fermer>Fermer</button></div>
        <div class="a-msg" id="a-msg" role="status"></div>
        <div class="a-corps" id="a-corps"></div>
      </div>` : ""}
      <div class="feuille craie" id="feuille-repas" hidden role="dialog" aria-label="Repas de ce soir">
        <div class="f-haut"><span>Ce soir</span><button class="f-fermer" data-fermer>Fermer</button></div>
        <div class="f-plat" id="f-plat"></div>
        <button class="f-recette" id="f-recette" hidden>Voir la recette</button>
      </div>
      <div class="feuille" id="feuille" hidden role="dialog" aria-labelledby="f-titre">
        <div class="f-haut"><span id="f-titre"></span><button class="f-fermer" data-fermer>Fermer</button></div>
        <div class="f-ligne"><input type="range" id="f-curseur" min="1" max="100" aria-label="Intensité"><span class="f-val" id="f-val"></span></div>
      </div></div>`;
  }

  _fermer(f) {
    f.hidden = true;
    if (f.id !== "feuille-alarme") return;
    const code = this.shadowRoot.getElementById("a-code");
    if (code) code.value = "";
    this._messageAlarme = "";
    this._forcer = null;
    this.shadowRoot.getElementById("alarme").focus({ preventScroll: true });
  }

  /* Noms des capteurs qui ont bloqué l'activation ou déclenché l'alarme (attribut fourni par Alarmo). */
  _capteursAlarme(a) {
    return Object.entries(a.open_sensors ?? {}).map(([id, etat]) =>
      (this._etat(id)?.attributes.friendly_name ?? id) + (etat === "unavailable" ? " (indisponible)" : "")).join(", ");
  }

  _majAlarme() {
    const r = this.shadowRoot, b = r.getElementById("alarme");
    if (!b) return;
    const s = this._etat(this._c.alarme), a = s?.attributes ?? {}, etat = s?.state ?? "unavailable";
    const armee = etat.startsWith("armed_"), decompte = etat === "arming" || etat === "pending";

    // La porte est restée ouverte pendant le délai de sortie : l'alarme est revenue à l'arrêt sans que personne ne le voie.
    if (this._etatAlarme === "arming" && etat === "disarmed" && a.open_sensors) this._echecAlarme = true;
    if (etat !== "disarmed") this._echecAlarme = false;
    this._etatAlarme = etat;

    // Réponse à la dernière commande. Alarmo ne renvoie pas d'erreur pour un code refusé : l'état reste simplement le même.
    const t = this._attente;
    if (t) {
      const reussi = t.mode ? etat !== "disarmed" : etat === "disarmed";
      const bloque = t.mode && a.open_sensors && JSON.stringify(a.open_sensors) !== t.capteurs;
      if (reussi) { this._attente = null; this._fermer(r.getElementById("feuille-alarme")); }
      else if (bloque || t.erreur || Date.now() - t.debut > 2500) {
        this._attente = null;
        const champ = r.getElementById("a-code");
        if (t.mode && a.open_sensors) {
          this._messageAlarme = `Activation bloquée par : ${this._capteursAlarme(a)}.`;
          this._forcer = this._hass.services?.alarmo?.arm ? t.mode : null;
        } else {
          this._messageAlarme = t.code ? "Code refusé." : "L'alarme n'a pas répondu à la commande. Vérifie son état dans Home Assistant.";
          if (champ) { champ.value = ""; champ.focus({ preventScroll: true }); }
        }
      }
    }

    // Le compte à rebours et l'attente d'une réponse demandent un passage par seconde, le reste du temps rien ne tourne.
    clearTimeout(this._tic);
    if ((decompte || this._attente) && this.isConnected) this._tic = setTimeout(() => this._majAlarme(), 1000);
    const reste = decompte && a.delay ? Math.max(0, Math.min(a.delay, Math.ceil(a.delay - (Date.now() - new Date(s.last_changed)) / 1000))) : NaN;
    const secondes = isNaN(reste) ? "" : ` : ${reste} s`;
    const [texte, classe] = armee ? ["Alarme activée", "active"]
      : etat === "arming" ? ["Activation" + secondes, "sortie"]
      : etat === "pending" ? ["Désactiver" + secondes, "attention"]
      : etat === "triggered" ? ["Alarme déclenchée", "declenchee"]
      : etat === "disarming" ? ["Désactivation", ""]
      : etat !== "disarmed" ? ["Alarme indisponible", ""]
      : this._echecAlarme ? ["Alarme non activée", "attention"] : ["Activer l'alarme", ""];
    this._maj(b, texte);
    ["active", "sortie", "attention", "declenchee"].forEach((x) => b.classList.toggle(x, x === classe));
    b.disabled = ["unavailable", "unknown"].includes(etat);

    const f = r.getElementById("feuille-alarme");
    if (f.hidden) return;
    if (b.disabled) { this._fermer(f); return; }
    const arret = etat === "disarmed";
    const mode = MODES_ALARME.find(([, m]) => etat === "armed_" + m)?.[2];
    this._maj(r.getElementById("a-titre"), arret ? "Activer l'alarme" : armee ? `Alarme activée${mode ? `, mode ${mode.toLowerCase()}` : ""}` : texte);
    this._maj(r.getElementById("a-msg"), esc(this._messageAlarme || (etat === "triggered" && a.open_sensors ? `Déclenchée par : ${this._capteursAlarme(a)}.` : "")));
    const faut = !!a.code_format && (!arret || a.code_arm_required !== false);
    const chiffres = a.code_format === "number";
    const modes = MODES_ALARME.filter(([bit]) => (a.supported_features ?? 0) & bit);
    const touches = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Effacer", "0"].map((x) =>
      `<button data-touche="${x}"${x === "Effacer" ? ' class="mot"' : ""}>${x}</button>`).join("");
    this._maj(r.getElementById("a-corps"), `${faut ? `<input class="a-code" id="a-code" type="password" autocomplete="off" aria-label="Code de l'alarme" placeholder="Code"${chiffres ? ' inputmode="none"' : ""}>` : ""}
      ${faut && chiffres ? `<div class="a-touches">${touches}</div>` : ""}
      <div class="a-actions">${arret ? modes.map(([, m, nom, icone]) =>
        `<button data-armer="${m}"><ha-icon icon="${icone}"></ha-icon>${modes.length > 1 ? nom : "Activer"}</button>`).join("") : `<button data-desarmer>Désactiver</button>`}</div>
      ${arret ? `<button class="a-force" data-forcer hidden>Activer sans ces capteurs</button>` : ""}`);
    // Masqué plutôt qu'ajouté après coup : reconstruire la feuille effacerait le code déjà saisi.
    const forcer = f.querySelector(".a-force");
    if (forcer) forcer.hidden = !this._forcer;
    const pret = !this._attente && (!faut || !!r.getElementById("a-code").value);
    f.querySelectorAll(".a-actions button, .a-force").forEach((x) => { x.disabled = !pret; });
  }

  _ouvrirAlarme() {
    const r = this.shadowRoot, f = r.getElementById("feuille-alarme");
    const a = this._etat(this._c.alarme)?.attributes ?? {};
    this._messageAlarme = this._echecAlarme ? `Activation bloquée par : ${this._capteursAlarme(a)}.` : "";
    this._echecAlarme = false;
    this._forcer = null;
    f.hidden = false;
    this._majAlarme();
    (r.getElementById("a-code") ?? f.querySelector(".a-actions button"))?.focus({ preventScroll: true });
  }

  /* mode : away, home, night… pour activer ; null pour désactiver. */
  _commanderAlarme(mode, forcer = false) {
    const id = this._c.alarme, code = this.shadowRoot.getElementById("a-code")?.value;
    const donnees = { entity_id: id, ...(code ? { code } : {}) };
    const attente = this._attente = { mode, code: !!code, debut: Date.now(), capteurs: JSON.stringify(this._etat(id)?.attributes.open_sensors) };
    this._messageAlarme = "";
    this._forcer = null;
    const [domaine, service] = forcer ? ["alarmo", "arm"] : ["alarm_control_panel", mode ? "alarm_arm_" + mode : "alarm_disarm"];
    if (forcer) Object.assign(donnees, { mode: mode === "custom_bypass" ? "custom" : mode, force: true });
    Promise.resolve().then(() => this._hass.callService(domaine, service, donnees))
      .catch(() => { attente.erreur = true; this._majAlarme(); });
    navigator.vibrate?.(15);
    // Les boutons se désactivent pendant l'envoi : la feuille garde le focus, donc Échap et la tabulation.
    this.shadowRoot.getElementById("feuille-alarme").focus({ preventScroll: true });
    this._majAlarme();
  }

  _ouvrirCurseur(b) {
    const r = this.shadowRoot, ids = b.id === "oeil" ? this._variables() : [b.dataset.toggle];
    const id = ids.find((e) => this._allume(e));
    const pct = id ? Math.max(1, Math.round(this._intensite(id) * 100)) : 50;
    this._curseurPour = ids.length > 1 ? ids : ids[0];
    r.getElementById("f-titre").textContent = b.id === "oeil" ? "Lumière escalier" : b.getAttribute("aria-label");
    r.getElementById("f-curseur").value = pct;
    r.getElementById("f-val").textContent = pct + " %";
    r.getElementById("feuille").hidden = false;
    navigator.vibrate?.(15);
  }

  /* auto : grande ardoise sur grand écran, panneau compact sur téléphone. */
  _placerRepas() {
    const r = this.shadowRoot, ardoise = r?.getElementById("ardoise"), panneau = r?.getElementById("panneau");
    if (!ardoise) return;
    const large = r.getElementById("page").classList.contains("large");
    const mode = this._c.ardoise === "auto" ? (large ? "haut" : "panneau") : this._c.ardoise;
    ardoise.hidden = !this._repas || mode === "panneau";
    ardoise.classList.toggle("bas", mode === "bas");
    panneau.hidden = !this._repas || mode !== "panneau";
  }

  _ouvrirRecette() {
    const lien = this._repas?.lien;
    if (/^https?:\/\//.test(lien)) window.open(lien, "_blank", "noopener");
    else if (lien?.startsWith("/")) {
      history.pushState(null, "", lien);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    } else this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: this._c.repas }, bubbles: true, composed: true }));
  }

  _envoyerIntensite() {
    const v = Number(this.shadowRoot.getElementById("f-curseur").value);
    this._hass.callService("light", "turn_on", { entity_id: this._curseurPour, brightness_pct: v });
  }

  /* Lecteurs multimédias de la pièce : ceux du YAML, sinon ceux rangés dans la même pièce de Home Assistant. */
  _medias(p) {
    if (p.medias) return p.medias;
    const h = this._hass;
    if (!h.entities || !h.areas) return [];
    if (this._cacheRegistre !== h.entities) { this._cacheRegistre = h.entities; this._parPiece = {}; }
    if (!this._parPiece[p.cle]) {
      const zones = Object.values(h.areas).filter((a) => p.zones.some((z) => z.toLowerCase() === String(a.name).toLowerCase())).map((a) => a.area_id);
      this._parPiece[p.cle] = Object.values(h.entities)
        .filter((e) => e.entity_id.startsWith("media_player.") && zones.includes(e.area_id ?? h.devices?.[e.device_id]?.area_id))
        .map((e) => e.entity_id);
    }
    return this._parPiece[p.cle];
  }

  _activite(p) {
    const lecteurs = this._medias(p).map((id) => this._etat(id)).filter(Boolean);
    const ecran = (s) => ["tv", "receiver"].includes(s.attributes.device_class);
    const tele = lecteurs.some((s) => ecran(s) && !["off", "standby", "unavailable", "unknown"].includes(s.state));
    const musique = lecteurs.some((s) => !ecran(s) && s.state === "playing"
      && !/^tv( audio)?$/i.test(s.attributes.media_title ?? "") && (!tele || s.attributes.media_content_type === "music"));
    return { tele, musique };
  }

  _etat(id) { return this._hass.states[id]; }
  _allume(id) { return !!id && this._etat(id)?.state === "on"; }
  /* Intensité de 0 à 1 ; une lumière sans variateur compte comme pleine puissance. */
  _intensite(id) {
    const b = this._etat(id)?.attributes?.brightness;
    return b === undefined || b === null ? 1 : Math.max(0, Math.min(1, b / 255));
  }

  /* Lumières de l'escalier dont l'intensité se règle (un relais ne sait qu'allumer et éteindre). */
  _variables() {
    return this._c.escalier.map((x) => x.lumiere).filter((id) => id.startsWith("light.")
      && (this._etat(id)?.attributes?.supported_color_modes ?? []).some((m) => !["onoff", "unknown"].includes(m)));
  }

  /* Couleur d'une lumière selon son intensité : de la braise sombre (très faible) au jaune vif (pleine puissance). */
  _eclairer(el, intensite) {
    const t = Math.pow(intensite, 0.8);
    const c = [[70, 44, 22], [255, 210, 122]].reduce((a, b) => a.map((v, k) => Math.round(v + (b[k] - v) * t)));
    el.style.setProperty("--fond", `rgb(${c.join(",")})`);
    el.style.setProperty("--halo", (0.04 + 0.56 * t).toFixed(2));
    // Texte clair sur fond sombre, foncé sur fond clair : on bascule là où les deux se lisent aussi bien.
    const lum = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    el.classList.toggle("sombre", 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2] < 0.19);
  }

  _maj(el, html) { if (el._v !== html) { el._v = html; el.innerHTML = html; } }

  _phase() {
    const s = this._etat(this._c.soleil);
    if (!s) return "nuit";
    const h = Number(s.attributes.elevation);
    if (isNaN(h)) return s.state === "above_horizon" ? "jour" : "nuit";
    return h > 6 ? "jour" : h > -6 ? "aube" : "nuit";
  }

  _alertes() {
    const out = [];
    for (const s of Object.values(this._hass.states)) {
      const a = s.attributes, n = a.friendly_name ?? s.entity_id;
      if (s.entity_id.startsWith("sensor.")) {
        if (a.device_class === "battery" && parseFloat(s.state) <= 10) {
          const nom = String(n).replace(/\s+(batterie|battery( level)?|niveau de batterie)$/i, "");
          out.push(Math.round(s.state) <= 0 ? `Pile vide : ${nom}` : `Pile à ${Math.round(s.state)} % : ${nom}`);
        }
        if (a.device_class === "temperature" && s.state === "unavailable") out.push(`${n} indisponible`);
      }
      if (s.entity_id.startsWith("climate.") && a.preset_mode === "safety") out.push(`${n} en mode sécurité`);
    }
    return out.length ? out.map(esc).join("<br>") : "Rien à surveiller";
  }

  /* Mise à jour sur place : rien n'est redessiné, donc les transitions et animations restent fluides. */
  _render() {
    const r = this.shadowRoot, c = this._c, pieces = [...c.etage, ...c.rdc];
    const page = r.getElementById("page"), phase = this._phase();
    ["nuit", "aube", "jour"].forEach((p) => page.classList.toggle("p-" + p, p === phase));
    const effets = EFFETS[this._etat(c.meteo)?.state] ?? [];
    TOUS_EFFETS.forEach((e) => page.classList.toggle("m-" + e, effets.includes(e)));

    const ext = this._etat(c.exterieur)?.state;
    this._maj(r.getElementById("ext"), `${deg(ext)} dehors`);
    const allumees = [...pieces, ...c.escalier].filter((p) => this._allume(p.lumiere)).map((p) => {
      const i = this._intensite(p.lumiere);
      return esc(i < 0.99 ? `${p.nom} ${Math.max(1, Math.round(i * 100))} %` : p.nom);
    });
    this._maj(r.getElementById("resume"), allumees.length ? "Allumé : " + allumees.join(", ") : "Pièces éteintes");
    const off = r.getElementById("off");
    if (off) {
      this._maj(off, this._confirmer ? "Confirmer ?" : "Tout éteindre");
      off.classList.toggle("confirmer", !!this._confirmer);
    }

    let chauffe = false;
    const ouverts = [];
    for (const p of pieces) {
      const el = r.querySelector(`[data-piece="${p.cle}"]`);
      const a = this._etat(p.clim)?.attributes ?? {};
      const flamme = a.hvac_action === "heating";
      chauffe ||= flamme;
      const allume = this._allume(p.lumiere);
      el.classList.toggle("allumee", allume);
      const { tele, musique } = this._activite(p);
      el.classList.toggle("tele", tele);
      const enMarche = (id) => EN_MARCHE.includes(String(this._etat(id)?.state).toLowerCase());
      const four = enMarche(p.four);
      el.classList.toggle("four", four);
      const linge = enMarche(p.lave_linge);
      el.classList.toggle("linge", linge);
      el.classList.toggle("musique", musique);
      const tag = el.querySelector(".ouvert-tag");
      if (tag) {
        const o = this._allume(p.ouverture);
        tag.hidden = !o;
        if (o) ouverts.push(p.nom);
      }
      const ou = el.querySelector(".ou");
      if (ou) {
        const t = this._etat(p.localisation), etat = t?.state;
        const connu = etat && !["unknown", "unavailable"].includes(etat);
        const maison = etat === "home";
        const lieu = !connu ? "" : maison ? (el.closest(".compacte") && !el.classList.contains("horiz") ? "Maison" : "À la maison") : etat === "not_home"
          ? String(t.attributes.place ?? t.attributes.saved_place ?? t.attributes.location_name ?? "Absent") : etat;
        ou.hidden = !connu;
        ou.classList.toggle("maison", maison);
        this._maj(ou.querySelector(".lieu"), esc(lieu));
        ou.setAttribute("aria-label", `${p.nom} : ${lieu}, voir sur la carte`);
        el.classList.toggle("absent", connu && !maison);
      }
      const m = el.querySelector(".mode");
      if (m) {
        this._maj(m, this._etat(p.clim)?.state === "off" ? "Arrêt" : (MODES[a.preset_mode] ?? ""));
        m.classList.toggle("securite", a.preset_mode === "safety");
      }
      if (p.page) el.querySelector(".lien").setAttribute("aria-label", `Ouvrir la page ${p.nom}${four ? ", four en marche" : ""}${linge ? ", lave-linge en marche" : ""}${tele ? ", télé allumée" : ""}${musique ? ", musique en cours" : ""}`);
      if (allume) {
        this._eclairer(el, this._intensite(p.lumiere));
      } else el.classList.remove("sombre");
      const val = el.querySelector(".val");
      if (val) this._maj(val, deg(a.current_temperature) + (flamme ? '<ha-icon icon="mdi:fire" aria-label="Chauffe"></ha-icon>' : ""));
    }
    r.querySelectorAll("[data-toggle]").forEach((b) => {
      const on = this._allume(b.dataset.toggle);
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    });
    const toit = r.getElementById("toit");
    const bouton = r.getElementById("guirlandes");
    if (bouton) {
      const allumees = c.guirlandes.some((e) => this._allume(e));
      toit.classList.toggle("guirlande-off", !allumees);
      bouton.setAttribute("aria-pressed", allumees);
      bouton.setAttribute("aria-label", `Guirlandes ${allumees ? "allumées" : "éteintes"}, appuyer pour les ${allumees ? "éteindre" : "allumer"}`);
    }
    const oeil = r.getElementById("oeil");
    if (oeil) {
      const ids = c.escalier.map((x) => x.lumiere).filter((e) => this._allume(e));
      oeil.classList.toggle("on", ids.length > 0);
      if (ids.length) this._eclairer(oeil, Math.max(...ids.map((e) => this._intensite(e))));
      oeil.setAttribute("aria-pressed", ids.length > 0);
      oeil.setAttribute("aria-label", `Lumière escalier ${ids.length ? "allumée" : "éteinte"}, appuyer pour ${ids.length ? "éteindre" : "allumer"}`);
    }
    toit.classList.toggle("chauffe", chauffe);
    toit.classList.toggle("gel", ext !== undefined && !isNaN(parseFloat(ext)) && parseFloat(ext) <= 0);

    for (const x of c.cameras) {
      const b = r.querySelector(`[data-cam-btn="${x.camera}"]`), mvt = this._allume(x.detecteur);
      b.classList.toggle("alerte", mvt);
      b.setAttribute("aria-label", `Caméra ${x.nom}${mvt ? ", mouvement détecté" : ""}`);
    }
    const garageOuvert = this._allume(c.garage), porteOuverte = this._allume(c.porte);
    if (garageOuvert) ouverts.unshift("Garage");
    if (porteOuverte) ouverts.unshift("Porte d'entrée");
    const garage = r.getElementById("garage");
    if (garage) {
      garage.classList.toggle("ouvert", garageOuvert);
      garage.setAttribute("aria-label", `Garage ${garageOuvert ? "ouvert" : "fermé"}`);
    }
    const porte = r.getElementById("porte");
    if (porte) {
      porte.classList.toggle("ouverte", porteOuverte);
      porte.setAttribute("aria-label", `Porte d'entrée ${porteOuverte ? "ouverte" : "fermée"}`);
    }
    this._majAlarme();
    this._maj(r.getElementById("ouverts"), c.ligne_ouvertures && ouverts.length ? "Ouvert : " + esc(ouverts.join(", ")) : "");
    const ardoise = r.getElementById("ardoise"), panneau = r.getElementById("panneau");
    if (ardoise) {
      const s = this._etat(c.repas), plat = String(s?.state ?? "").trim();
      const vide = !plat || ["unknown", "unavailable", "none", "rien", "(rien)", "-"].includes(plat.toLowerCase());
      const lien = vide ? "" : s.attributes.url ?? s.attributes.lien ?? s.attributes.link;
      this._repas = vide ? null : { plat, lien: typeof lien === "string" ? lien : "" };
      this._placerRepas();
      if (!vide) {
        this._maj(r.getElementById("plat"), esc(plat));
        this._maj(r.getElementById("plat-court"), esc(plat));
        const aria = `Repas de ce soir : ${plat}`;
        ardoise.setAttribute("aria-label", aria + (this._repas.lien ? ", ouvrir la recette" : ""));
        panneau.setAttribute("aria-label", aria + ", afficher en grand");
      }
    }
    const alertes = r.getElementById("alertes");
    if (alertes) this._maj(alertes, this._alertes());
    this._cameras(false);
  }

  _cameras(rafraichir) {
    if (!this._hass || !this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("img[data-cam]").forEach((img) => {
      const url = this._etat(img.dataset.cam)?.attributes.entity_picture;
      if (!url || (!rafraichir && img.dataset.base === url)) return;
      img.dataset.base = url;
      // Une image qui ne charge pas (caméra hors ligne) est masquée plutôt qu'affichée cassée.
      img.onload = () => { img.style.visibility = "visible"; };
      img.onerror = () => { img.style.visibility = "hidden"; };
      img.src = this._hass.hassUrl(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now());
    });
  }

  _click(ev) {
    const b = ev.target.closest("button");
    if (!b) return;
    if (this._appuiLong) { this._appuiLong = false; return; }
    if (b.id === "guirlandes") {
      const liste = this._c.guirlandes, allumees = liste.some((e) => this._allume(e));
      this._hass.callService("homeassistant", allumees ? "turn_off" : "turn_on", { entity_id: liste });
      navigator.vibrate?.(15);
      return;
    }
    if (b.id === "oeil") {
      const ids = this._c.escalier.map((x) => x.lumiere), allumee = ids.some((e) => this._allume(e));
      this._hass.callService("homeassistant", allumee ? "turn_off" : "turn_on", { entity_id: ids });
      return;
    }
    if (b.id === "ardoise" || b.id === "f-recette") { this._ouvrirRecette(); return; }
    if (b.id === "panneau") {
      const f = this.shadowRoot.getElementById("feuille-repas");
      this.shadowRoot.getElementById("f-plat").textContent = this._repas?.plat ?? "";
      this.shadowRoot.getElementById("f-recette").hidden = !this._repas?.lien;
      f.hidden = false;
      return;
    }
    if (b.hasAttribute("data-fermer")) { this._fermer(b.closest(".feuille")); return; }
    if (b.id === "alarme") { this._ouvrirAlarme(); return; }
    if (b.dataset.touche) {
      const champ = this.shadowRoot.getElementById("a-code");
      champ.value = b.dataset.touche === "Effacer" ? "" : champ.value + b.dataset.touche;
      this._majAlarme();
      return;
    }
    if (b.dataset.armer) { this._commanderAlarme(b.dataset.armer); return; }
    if (b.hasAttribute("data-desarmer")) { this._commanderAlarme(null); return; }
    if (b.hasAttribute("data-forcer")) { this._commanderAlarme(this._forcer, true); return; }
    if (b.dataset.toggle) {
      this._hass.callService("homeassistant", "toggle", { entity_id: b.dataset.toggle });
    } else if (b.dataset.page) {
      history.pushState(null, "", b.dataset.page);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    } else if (b.dataset.info) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: b.dataset.info }, bubbles: true, composed: true }));
    } else if (b.hasAttribute("data-off")) {
      clearTimeout(this._delai);
      if (this._confirmer) {
        this._confirmer = false;
        this._hass.callService("light", "turn_off", { entity_id: this._c.tout_eteindre });
      } else {
        this._confirmer = true;
        this._delai = setTimeout(() => { this._confirmer = false; this._render(); }, 4000);
      }
      this._render();
    }
  }
}

if (!customElements.get("la-maison-card")) customElements.define("la-maison-card", LaMaisonCard);
window.customCards = window.customCards || [];
console.info(`%c LA-MAISON-CARD %c ${VERSION} `, "background:#17264a;color:#ffd27a;font-weight:700", "background:#ffd27a;color:#17264a");
if (!window.customCards.some((x) => x.type === "la-maison-card")) {
  window.customCards.push({ type: "la-maison-card", name: "La maison", description: "La maison en coupe : pièces, lumières, chauffage, caméras et jardin." });
}

/* ───────── Carte de consommation des chauffages ─────────
   Lit les statistiques longue durée de Home Assistant (les mêmes que le tableau Énergie) et y ajoute l'heure en cours. */
const DEFAUT_CONSO = { titre: "Chauffage", prix: null, prix_creux: null, heures_creuses: null, pieces: null, jours: 7 };
// Capteurs recalculés par Home Assistant : les compter en plus des modules doublerait la consommation.
const RECALCULES = ["template", "group", "utility_meter", "integration", "min_max", "statistics", "derivative", "filter", "powercalc", "versatile_thermostat"];
const HEURE = 3600000;

function normaliserConso(cfg) {
  const c = { ...DEFAUT_CONSO, ...(cfg || {}) };
  const nombre = (cle) => {
    if (c[cle] === null || c[cle] === undefined || c[cle] === "") return null;
    const n = Number(String(c[cle]).replace(",", "."));
    if (!(n >= 0)) throw new Error(`« ${cle} » doit être un nombre, par exemple 0.20.`);
    return n;
  };
  const prix = nombre("prix"), prix_creux = nombre("prix_creux");
  const plages = [].concat(c.heures_creuses ?? []).flatMap((x) => String(x).split(",")).map((x) => {
    const m = /^\s*(\d{1,2})[:h](\d{2})?\s*-\s*(\d{1,2})[:h](\d{2})?\s*$/.exec(x);
    const a = m && m[1] * 60 + Number(m[2] ?? 0), b = m && m[3] * 60 + Number(m[4] ?? 0);
    if (!m || a > 1440 || b > 1440) throw new Error(`heures_creuses : « ${x} » doit s'écrire "22:30-06:30", entre guillemets.`);
    return [a, b];
  });
  if ((prix_creux !== null) !== (plages.length > 0)) throw new Error("« prix_creux » et « heures_creuses » vont ensemble : il en manque un.");
  if (prix_creux !== null && prix === null) throw new Error("Avec « prix_creux », indique aussi « prix » (heures pleines).");
  const jours = Number(c.jours);
  if (!Number.isInteger(jours) || jours < 2 || jours > 14) throw new Error("« jours » doit être un nombre entier de 2 à 14.");
  let pieces = null;
  if (c.pieces !== null && c.pieces !== undefined) {
    if (!Array.isArray(c.pieces)) throw new Error("« pieces » doit être une liste : chaque élément commence par un tiret.");
    pieces = c.pieces.map((p, i) => {
      if (!p?.nom) throw new Error(`pieces, élément ${i + 1} : il manque « nom ».`);
      const lire = (cle) => [].concat(p[cle] ?? []).map((e) => {
        if (!/^sensor\.[a-z0-9_]+$/.test(e)) throw new Error(`pieces, ${p.nom} : « ${e} » n'est pas un capteur (exemple : sensor.salon_consommation).`);
        return e;
      });
      const energie = lire("energie");
      if (!energie.length) throw new Error(`pieces, ${p.nom} : il manque « energie ».`);
      const coefficient = Number(p.coefficient ?? 1);
      if (!(coefficient > 0)) throw new Error(`pieces, ${p.nom} : « coefficient » doit être un nombre supérieur à 0.`);
      return { nom: String(p.nom), energie, puissance: lire("puissance"), coefficient, estime: p.estime === true };
    });
  }
  return { titre: c.titre === false ? "" : String(c.titre ?? ""), prix, prix_creux, plages, pieces, jours };
}

/* Part (0 à 1) de l'heure commençant à « date » située en heures creuses. */
function partCreuse(date, plages) {
  const d = date.getHours() * 60 + date.getMinutes(), f = d + 60;
  let m = 0;
  for (const [a, b] of plages) {
    for (const [x, y] of a < b ? [[a, b]] : [[a, 1440], [0, b]]) {
      for (const j of [0, 1440]) m += Math.max(0, Math.min(f, y + j) - Math.max(d, x + j));
    }
  }
  return Math.min(1, m / 60);
}

const cleJour = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const CSS_CONSO = `
:host{display:block}
ha-card{padding:16px;color:var(--primary-text-color);--conso:#dd7426;box-sizing:border-box;height:100%}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:2px solid var(--conso);outline-offset:2px;border-radius:6px}
.haut{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.titre{font-size:16px;font-weight:500}
.direct{font-size:13px;color:var(--secondary-text-color);white-space:nowrap;display:flex;align-items:center;gap:6px}
.direct i{width:8px;height:8px;border-radius:4px;background:var(--conso)}
.total{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 14px;margin-top:10px}
.kwh{font-size:36px;font-weight:600;line-height:1.1}
.kwh small{font-size:18px;font-weight:500;margin-left:4px}
.euros{font-size:22px;font-weight:500}
.quand{font-size:13px;color:var(--secondary-text-color);margin-top:2px}
.jours{display:flex;gap:6px;margin:16px 0 4px}
.jour{flex:1;min-width:0;display:flex;flex-direction:column;align-items:stretch;text-align:center;font-size:12px}
.zone{height:84px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border-bottom:1px solid var(--divider-color)}
.zone b{font-weight:400;color:var(--secondary-text-color);margin-bottom:3px}
.zone span{display:block;width:100%;max-width:24px;border-radius:4px 4px 0 0;background:var(--conso);opacity:.42;transition:opacity .2s,height .4s}
.jour:hover .zone span{opacity:.7}
.jour[aria-pressed=true] .zone span{opacity:1}
.jour em{font-style:normal;color:var(--secondary-text-color);padding-top:5px}
.jour[aria-pressed=true] em,.jour[aria-pressed=true] b{color:var(--primary-text-color);font-weight:600}
.pieces{margin-top:12px}
.piece{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;width:100%;padding:7px 0;font-size:14px}
.nom{display:flex;align-items:center;gap:6px;min-width:0}
.nom span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nom small{font-size:12px;color:var(--secondary-text-color)}
.nom ha-icon{--mdc-icon-size:16px;color:var(--conso);flex:none}
.val{font-variant-numeric:tabular-nums;white-space:nowrap}
.val small{font-size:13px;color:var(--secondary-text-color);margin-left:8px}
.piste{grid-column:1/-1;height:6px;border-radius:3px;background:var(--divider-color);overflow:hidden}
.piste span{display:block;height:100%;border-radius:3px;background:var(--conso);transition:width .4s}
.note{font-size:13px;line-height:1.45;color:var(--secondary-text-color);margin-top:10px}
@media (prefers-reduced-motion:reduce){.zone span,.piste span{transition:none}}
`;

class LaMaisonConsoCard extends HTMLElement {
  setConfig(config) {
    this._c = normaliserConso(config);
    this._stats = this._erreur = this._vu = this._cache = null;
    this._jour = 0;
    if (this._hass && this.isConnected) { this._charger(); this._render(); }
  }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(hass) {
    const premier = !this._hass;
    this._hass = hass;
    if (premier && this.isConnected) this._charger();
    this._render();
  }
  connectedCallback() {
    this._timer = setInterval(() => this._charger(), 300000);
    if (this._hass) { this._charger(); this._render(); }
  }
  disconnectedCallback() { clearInterval(this._timer); }

  /* Pièces et capteurs : la liste du YAML, sinon les modules de chauffage trouvés dans Home Assistant, rangés par pièce. */
  _pieces() {
    const h = this._hass;
    if (this._cache?.e === h.entities && this._cache.d === h.devices && this._cache.a === h.areas && this._cache.n === Object.keys(h.states).length) return this._cache.r;
    const r = this._c.pieces ? this._c.pieces.map((p) => ({ ...p, puissance: p.puissance.length ? p.puissance : this._puissances(p.energie) })) : this._trouver();
    this._cache = { e: h.entities, d: h.devices, a: h.areas, n: Object.keys(h.states).length, r };
    return r;
  }

  /* Capteurs de puissance posés sur les mêmes appareils que ces compteurs. */
  _puissances(energie) {
    const { entities = {}, states } = this._hass;
    const appareils = new Set(energie.filter((id) => !RECALCULES.includes(entities[id]?.platform)).map((id) => entities[id]?.device_id).filter(Boolean));
    return Object.keys(entities).filter((id) => id.startsWith("sensor.") && appareils.has(entities[id].device_id)
      && states[id]?.attributes.device_class === "power" && !RECALCULES.includes(entities[id].platform));
  }

  _trouver() {
    const h = this._hass;
    const parPiece = new Map();
    for (const [id, ent] of Object.entries(h.entities ?? {})) {
      const st = h.states[id];
      if (!st || !id.startsWith("sensor.") || RECALCULES.includes(ent.platform)) continue;
      const genre = st.attributes.device_class;
      if (genre !== "energy" && genre !== "power") continue;
      const app = h.devices?.[ent.device_id];
      if (!/SIN-4-FP/i.test(`${app?.model ?? ""} ${app?.model_id ?? ""}`) && !/fil_pilote|pilote_|radiateur/.test(id)) continue;
      const zone = h.areas?.[ent.area_id ?? app?.area_id];
      const nom = zone?.name ?? app?.name_by_user ?? app?.name ?? st.attributes.friendly_name ?? id;
      if (!parPiece.has(nom)) parPiece.set(nom, { nom, energie: [], puissance: [], coefficient: 1, estime: false });
      parPiece.get(nom)[genre === "energy" ? "energie" : "puissance"].push(id);
    }
    return [...parPiece.values()].filter((p) => p.energie.length);
  }

  _kwh(id) {
    const st = this._hass.states[id], v = parseFloat(st?.state);
    if (isNaN(v)) return null;
    return v * ({ Wh: 0.001, kWh: 1, MWh: 1000 }[st.attributes.unit_of_measurement] ?? 1);
  }

  async _charger() {
    const ids = this._pieces().flatMap((p) => p.energie);
    if (!ids.length) return;
    const jeton = (this._jeton = {});
    const debut = new Date();
    debut.setHours(0, 0, 0, 0);
    debut.setDate(debut.getDate() - this._c.jours + 1);
    try {
      const [stats, tarif] = await Promise.all([
        this._hass.callWS({ type: "recorder/statistics_during_period", start_time: debut.toISOString(), statistic_ids: ids, period: "hour", types: ["change", "state"], units: { energy: "kWh" } }),
        this._c.prix !== null || this._tarif ? this._tarif : this._hass.callWS({ type: "energy/get_prefs" }).then((p) => {
          const reseau = (p.energy_sources ?? []).filter((s) => s.type === "grid").flatMap((s) => s.flow_from ?? [s]);
          // Plusieurs index (heures pleines et creuses) : impossible de savoir lequel appliquer au chauffage.
          return reseau.length === 1 ? reseau[0] : null;
        }).catch(() => null),
      ]);
      if (jeton !== this._jeton) return;
      this._stats = stats;
      this._tarif = tarif;
      this._erreur = null;
    } catch (e) {
      if (jeton !== this._jeton) return;
      this._erreur = e?.message ?? String(e);
    }
    this._vu = null;
    this._render();
  }

  _prix() {
    if (this._c.prix !== null) return this._c.prix;
    const t = this._tarif;
    const p = t?.entity_energy_price ? parseFloat(this._hass.states[t.entity_energy_price]?.state) : t?.number_energy_price;
    return typeof p === "number" && p > 0 ? p : null;
  }

  /* Consommation et coût de chaque pièce, jour par jour (0 = aujourd'hui, 1 = hier…). */
  _calculer(pieces) {
    const rang = new Map(), n = this._c.jours, prix = this._prix();
    for (let i = 0; i < n; i++) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); rang.set(cleJour(d), i); }
    const tarif = (date) => {
      if (this._c.prix_creux === null) return prix ?? 0;
      const part = partCreuse(date, this._c.plages);
      return part * this._c.prix_creux + (1 - part) * prix;
    };
    const maintenant = new Date();
    maintenant.setMinutes(0, 0, 0);
    return pieces.map((p) => {
      const kwh = Array(n).fill(0), euros = Array(n).fill(0);
      const ajouter = (v, date) => {
        const i = rang.get(cleJour(date));
        if (i === undefined || !Number.isFinite(v)) return;
        v *= p.coefficient;
        kwh[i] += v; euros[i] += v * tarif(date);
      };
      for (const id of p.energie) {
        const lignes = this._stats?.[id] ?? [];
        for (const l of lignes) ajouter(l.change, new Date(l.start));
        // Depuis la dernière heure enregistrée : écart entre le compteur et la dernière statistique.
        const fin = lignes[lignes.length - 1]?.state, direct = this._kwh(id);
        // Certains modules reculent de 0,001 kWh : comme Home Assistant, seule une chute de plus de 10 % est une remise à zéro.
        if (typeof fin === "number" && direct !== null) ajouter(direct < fin * 0.9 ? direct : direct - fin, maintenant);
      }
      for (let i = 0; i < n; i++) { kwh[i] = Math.max(0, kwh[i]); euros[i] = Math.max(0, euros[i]); }
      const watts = p.puissance.reduce((s, id) => {
        const st = this._hass.states[id], v = parseFloat(st?.state);
        return s + (isNaN(v) ? 0 : v * (st.attributes.unit_of_measurement === "kW" ? 1000 : 1));
      }, 0);
      return { ...p, kwh, euros, watts, muet: p.energie.filter((id) => this._kwh(id) === null).length };
    });
  }

  _render() {
    if (!this._hass || !this._c) return;
    const h = this._hass;
    const pieces = this._pieces();
    // Rien n'est redessiné tant que les capteurs affichés n'ont pas bougé.
    const vu = pieces.flatMap((p) => [p.nom, ...p.energie, ...p.puissance].map((id) => h.states[id]?.state ?? id)).join("|") + `|${this._jour}|${new Date().getHours()}|${!!this._stats}|${this._erreur}|${this._prix()}`;
    if (vu === this._vu) return;
    this._vu = vu;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${CSS_CONSO}</style><ha-card></ha-card>`;
      this.shadowRoot.addEventListener("click", (ev) => {
        const b = ev.target.closest("button");
        if (b?.dataset.jour) { this._jour = Number(b.dataset.jour); this._render(); this.shadowRoot.querySelector(`[data-jour="${this._jour}"]`)?.focus({ preventScroll: true }); }
        if (b?.dataset.info) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: b.dataset.info }, bubbles: true, composed: true }));
      });
    }
    const carte = this.shadowRoot.querySelector("ha-card");
    const langue = h.locale?.language ?? "fr";
    const nb = (v, d = 1) => v.toLocaleString(langue, { minimumFractionDigits: d, maximumFractionDigits: d });
    const argent = (v) => v.toLocaleString(langue, { style: "currency", currency: h.config?.currency ?? "EUR" });
    const titre = `<span class="titre">${esc(this._c.titre)}</span>`;
    const message = (t) => { carte.innerHTML = `<div class="haut">${titre}</div><div class="note">${t}</div>`; };
    if (!pieces.length) return message("Aucun module de chauffage trouvé. Indique tes capteurs avec « pieces » dans le YAML de la carte.");
    if (this._erreur && !this._stats) return message(`Impossible de lire les statistiques : ${esc(this._erreur)}`);
    if (!this._stats) return message("Chargement…");

    const lignes = this._calculer(pieces), j = this._jour, prix = this._prix() !== null;
    const totaux = Array.from({ length: this._c.jours }, (_, i) => lignes.reduce((s, p) => s + p.kwh[i], 0));
    const euros = lignes.reduce((s, p) => s + p.euros[j], 0);
    const watts = lignes.reduce((s, p) => s + p.watts, 0);
    const jour = (i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d; };
    const long = (i) => (i === 0 ? "Aujourd'hui" : i === 1 ? "Hier" : jour(i).toLocaleDateString(langue, { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (x) => x.toUpperCase()));
    const court = (i) => (i === 0 ? "Auj." : jour(i).toLocaleDateString(langue, { weekday: "short" }).replace(".", ""));
    const max = Math.max(...totaux, 0.1);
    const tri = [...lignes].sort((a, b) => b.kwh[j] - a.kwh[j] || a.nom.localeCompare(b.nom, langue));
    const maxPiece = Math.max(tri[0].kwh[j], 0.01);
    const muets = lignes.filter((p) => p.muet);

    carte.innerHTML = `
      <div class="haut">${titre}${lignes.some((p) => p.puissance.length) ? `<span class="direct">${watts >= 5 ? "<i></i>" : ""}${watts >= 5 ? `${nb(watts, 0)} W en ce moment` : "Rien ne chauffe"}</span>` : ""}</div>
      <div class="total"><span class="kwh">${nb(totaux[j])}<small>kWh</small></span>${prix ? `<span class="euros">${argent(euros)}</span>` : ""}</div>
      <div class="quand">${long(j)}</div>
      <div class="jours">${totaux.map((v, i) => `<button class="jour" data-jour="${i}" aria-pressed="${i === j}" aria-label="${esc(long(i))} : ${nb(v)} kWh">
        <div class="zone"><b>${nb(v, v >= 100 || this._c.jours > 7 ? 0 : 1)}</b><span style="height:${((v / max) * 62).toFixed(1)}px"></span></div><em>${esc(court(i))}</em></button>`).reverse().join("")}</div>
      <div class="pieces">${tri.map((p) => `<button class="piece" data-info="${p.energie[0]}">
        <span class="nom"><span>${esc(p.nom)}</span>${p.estime ? "<small>estimé</small>" : ""}${p.watts >= 5 ? `<ha-icon icon="mdi:fire" title="Chauffe en ce moment"></ha-icon>` : ""}</span>
        <span class="val">${nb(p.kwh[j])} kWh${prix ? `<small>${argent(p.euros[j])}</small>` : ""}</span>
        <span class="piste"><span style="width:${((p.kwh[j] / maxPiece) * 100).toFixed(1)}%"></span></span></button>`).join("")}</div>
      ${muets.length ? `<div class="note">Pas de mesure en ce moment : ${muets.map((p) => esc(p.nom) + (p.energie.length > 1 ? ` (${p.muet} sur ${p.energie.length})` : "")).join(", ")}.</div>` : ""}`;
  }
}

if (!customElements.get("la-maison-conso-card")) customElements.define("la-maison-conso-card", LaMaisonConsoCard);
if (!window.customCards.some((x) => x.type === "la-maison-conso-card")) {
  window.customCards.push({ type: "la-maison-conso-card", name: "La maison : consommation des chauffages", description: "Consommation du jour en kWh et en euros, par pièce, et 7 derniers jours." });
}
