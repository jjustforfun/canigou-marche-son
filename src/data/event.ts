/**
 * ============================================================================
 *  CONTENU ÉDITORIAL — modifiez ce fichier pour mettre le site à jour.
 *  Textes, horaires, contacts, médias, sources et fiches cliquables (POI).
 *  Dernière vérification documentaire : 29 décembre 2026.
 * ============================================================================
 */

export const VERIFIED_ON = "29 décembre 2026";

export const EVENT = {
  name: "Marché du Canigou",
  city: "Saint-Estève",
  tagline: "Le nouveau rendez-vous hebdomadaire de plein air du quartier du Canigou.",
  frequency: "Tous les mercredis matin",
  hours: "8h – 13h",
  openHour: 8,
  closeHour: 13,
  /** 0 = dimanche … 3 = mercredi */
  weekday: 3,
  firstEdition: "Mercredi 18 novembre 2026",
  inauguration: "Mercredi 18 novembre 2026 à 11h",
  venue: "Centre commercial Le Canigou",
  address: "Boulevard du Canigou, 66240 Saint-Estève",
  price: "Accès libre (marché de plein air)",
  parking: "Nombreuses places de stationnement",
  mapsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=42.7169637%2C2.8400937",
};

export const CONTACT = {
  label: "Mairie de Saint-Estève",
  address: "5 rue de la République, 66240 Saint-Estève",
  phone: "04 68 38 23 00",
  phoneHref: "tel:+33468382300",
  website: "https://www.st-esteve.com",
};

/** Chiffres mis en avant dans le chapitre « Exposants ». */
export const KEY_FIGURES = [
  { value: "32", label: "commerçants retenus au lancement¹" },
  { value: "50/50", label: "alimentaire / non-alimentaire¹" },
  { value: "25", label: "emplacements annoncés par la Mairie²" },
];

export const KEY_FIGURES_NOTE =
  "¹ L'Indépendant, 11/11/2026. ² Mairie, 03/11/2026. Les chiffres diffèrent selon les sources (ICI évoque « une trentaine »).";

export const PRODUCTS = [
  "Fruits & légumes",
  "Fromage",
  "Charcuterie",
  "Olives",
  "Miel",
  "Œufs",
  "Paëlla",
  "Choucroute",
  "Bijoux",
  "Vêtements",
  "Lingerie homme",
  "Accessoires",
];

export const EXHIBITORS_INFO = [
  "Revendeurs, producteurs, artisans et commerçants.",
  "Stands principalement dehors, quelques-uns à l'intérieur du centre.",
  "Aucun formulaire d'inscription propre à ce marché n'a été trouvé en ligne : contactez la Mairie.",
];

export const HIGHLIGHTS = [
  {
    date: "Chaque mercredi · 8h–13h",
    title: "Le marché hebdomadaire",
    text: "Courses de proximité et rencontres de quartier. La première édition (18/11) a connu une belle affluence (L'Indépendant).",
  },
  {
    date: "18 nov. 2026 · passé",
    title: "Inauguration",
    text: "À 11h, avec les élus et un buffet préparé par les commerçants du centre.",
  },
  {
    date: "28 nov. 2026 · passé",
    title: "Noël du centre commercial",
    text: "Événement distinct du marché : décoration du grand sapin, lettre au Père Noël et collecte de jouets.",
  },
];

export interface MediaItem {
  src: string;
  alt: string;
  credit: string;
  link: string;
}

/** Visuels officiels affichés directement (liens testés le 29/12/2026). */
export const OFFICIAL_IMAGES: MediaItem[] = [
  {
    src: "https://www.st-esteve.com/wp-content/uploads/2026/11/Inauguration-Marche-du-Canigou-798x1024.jpg",
    alt: "Affiche officielle : Marché du Canigou, tous les mercredis de 8h à 13h",
    credit: "Affiche officielle © Ville de Saint-Estève",
    link: "https://www.st-esteve.com/actualites/inscriptions-marche-de-noel-2026-2/",
  },
  {
    src: "https://www.st-esteve.com/wp-content/uploads/2026/10/mache-du-canigou.jpg",
    alt: "Visuel officiel du Marché du Canigou",
    credit: "Visuel officiel © Ville de Saint-Estève",
    link: "https://www.st-esteve.com/evenement/inauguration-du-marche-du-canigou/",
  },
];

/** Photos de presse : liens seulement (droits réservés). */
export const EXTERNAL_MEDIA = [
  {
    label: "Photo du centre commercial (avant ouverture)",
    credit: "L'Indépendant",
    url: "https://www.lindependant.fr/2026/11/11/saint-esteve-le-nouveau-marche-du-canigou-inaugure-mercredi-prochain-13647256.php",
  },
  {
    label: "Photo de l'inauguration",
    credit: "L'Indépendant",
    url: "https://www.lindependant.fr/2026/11/21/belle-affluence-pour-la-premiere-edition-du-marche-du-canigou-a-saint-esteve-13663593.php",
  },
  {
    label: "Article et visuels des producteurs",
    credit: "ICI Roussillon / Radio France",
    url: "https://www.ici.fr/occitanie/pyrenees-orientales-66/saint-esteve/saint-esteve-propose-un-tout-nouveau-marche-de-proximite-le-mercredi-1723894",
  },
];

export const SOURCES = [
  {
    title: "Mairie — actualité « Nouveau Marché du Canigou » (03/11/2026)",
    url: "https://www.st-esteve.com/actualites/inscriptions-marche-de-noel-2026-2/",
    note: "Source officielle. Malgré son adresse web, la page ne parle pas du marché de Noël.",
  },
  {
    title: "Mairie — fiche « Inauguration du Marché du Canigou »",
    url: "https://www.st-esteve.com/evenement/inauguration-du-marche-du-canigou/",
    note: "Adresse, horaire de l'inauguration, gratuité.",
  },
  {
    title: "Le Petit Agenda — Marché du Canigou",
    url: "https://www.lepetitagenda.com/evenements/le-petit-agenda/marche-du-canigou-6b16e8d5d1c4242045c637c2/",
    note: "Date listée : 30/12/2026, gratuit, coordonnées GPS.",
  },
  {
    title: "Facebook — événement « Marché du Canigou »",
    url: "https://www.facebook.com/events/centre-commercial-le-canigou-%C3%A0-saint-est%C3%A8ve/march%C3%A9-du-canigou/4760740034156796/",
    note: "⚠ Inaccessible (page vide) : aucune information reprise.",
  },
  {
    title: "ICI Roussillon (13/11/2026)",
    url: "https://www.ici.fr/occitanie/pyrenees-orientales-66/saint-esteve/saint-esteve-propose-un-tout-nouveau-marche-de-proximite-le-mercredi-1723894",
    note: "Produits, parking ; fiche datée « du 18/11/2026 au 27/06/2027 ».",
  },
  {
    title: "L'Indépendant (11/11/2026)",
    url: "https://www.lindependant.fr/2026/11/11/saint-esteve-le-nouveau-marche-du-canigou-inaugure-mercredi-prochain-13647256.php",
    note: "32 commerçants retenus, déléguée au marché : Estelle Wanono.",
  },
  {
    title: "L'Indépendant (21/11/2026)",
    url: "https://www.lindependant.fr/2026/11/21/belle-affluence-pour-la-premiere-edition-du-marche-du-canigou-a-saint-esteve-13663593.php",
    note: "Bilan de la première édition.",
  },
  {
    title: "L'Indépendant (05/10/2026)",
    url: "https://www.lindependant.fr/2026/10/05/saint-esteve-lancien-lidl-va-devenir-une-maison-des-associations-avec-un-laboratoire-danalyses-13583579.php",
    note: "Vote du conseil municipal du 30/09, 25 emplacements.",
  },
  {
    title: "Mairie — Noël du centre commercial (28/11/2026)",
    url: "https://www.st-esteve.com/evenement/le-noel-du-centre-commercial-canigou-3/",
    note: "Événement distinct : sapin, boîte aux lettres, collecte.",
  },
];

export const MISSING_DATA = [
  "Aucun programme d'animations récurrentes annoncé pour les mercredis.",
  "Pas de liste nominative des exposants ni de plan des stands.",
  "Pas de tarif d'emplacement ni de procédure d'inscription publiée.",
  "Maintien pendant les fêtes et jours fériés non précisé.",
  "Nombre de places de parking et desserte en bus non indiqués.",
  "Aucune vidéo de l'événement trouvée ; page Facebook illisible.",
];

/** Fiches contextuelles des éléments cliquables de la scène 3D. */
export interface Poi {
  id: string;
  icon: string;
  title: string;
  text: string;
  status: "confirmé" | "évocation";
  facts?: string[];
}

export const POIS: Poi[] = [
  {
    id: "arche",
    icon: "✦",
    title: "Entrée du marché",
    status: "évocation",
    text: "L'arche est une création pour ce diorama. Les informations affichées sont, elles, officielles.",
    facts: ["Chaque mercredi, 8h–13h", "Centre commercial Le Canigou"],
  },
  {
    id: "fromages",
    icon: "🧀",
    title: "Étals gourmands",
    status: "confirmé",
    text: "Fromage, charcuterie, olives, miel et œufs font partie des produits cités par ICI Roussillon.",
    facts: ["La forme de chalet en bois est une licence artistique"],
  },
  {
    id: "primeur",
    icon: "🥕",
    title: "Fruits & légumes",
    status: "confirmé",
    text: "Environ la moitié des commerçants retenus propose de l'alimentaire.",
    facts: ["Source : L'Indépendant, 11/11/2026"],
  },
  {
    id: "textile",
    icon: "🧣",
    title: "Textiles & accessoires",
    status: "confirmé",
    text: "Vêtements, lingerie pour homme, bijoux et accessoires complètent l'offre.",
    facts: ["Les tentes blanches festonnées reprennent l'affiche officielle"],
  },
  {
    id: "paella",
    icon: "🥘",
    title: "Cuisine à emporter",
    status: "confirmé",
    text: "La paëlla et la choucroute sont citées parmi les stands du marché.",
  },
  {
    id: "sapin",
    icon: "🎄",
    title: "Le grand sapin",
    status: "confirmé",
    text: "Un grand sapin du centre commercial a été décoré par les enfants lors du Noël du 28/11/2026 (événement passé, distinct du marché).",
    facts: ["Son emplacement et sa forme ici sont imaginés"],
  },
  {
    id: "lettres",
    icon: "✉️",
    title: "Boîte aux lettres du Père Noël",
    status: "confirmé",
    text: "Mise à disposition au centre commercial à partir du 28/11/2026, à l'occasion de son Noël.",
  },
  {
    id: "centre",
    icon: "🏬",
    title: "Centre commercial Le Canigou",
    status: "confirmé",
    text: "Toiture sur colonnes, fanions et façades grises sont stylisés d'après la photo publiée par L'Indépendant. Des stands s'installent aussi à l'intérieur.",
    facts: ["Boulevard du Canigou, 66240 Saint-Estève"],
  },
  {
    id: "parking",
    icon: "🅿️",
    title: "Stationnement",
    status: "confirmé",
    text: "Le lieu est annoncé facile d'accès avec de nombreuses places de stationnement.",
  },
  {
    id: "clocher",
    icon: "🔔",
    title: "Le clocher",
    status: "évocation",
    text: "Clin d'œil au clocher à campanile visible sur l'affiche officielle. Sa position n'est pas géographique.",
  },
];
