import { useState, type ReactNode } from "react";
import {
  CONTACT, EVENT, EXHIBITORS_INFO, EXTERNAL_MEDIA, HIGHLIGHTS, KEY_FIGURES, KEY_FIGURES_NOTE,
  MISSING_DATA, OFFICIAL_IMAGES, PRODUCTS, SOURCES, VERIFIED_ON, type MediaItem,
} from "../data/event";

/** Prochain mercredi de marché (calculé côté visiteur). */
function nextMarket(now = new Date()) {
  const d = new Date(now);
  const today = d.getDay() === EVENT.weekday && d.getHours() < EVENT.closeHour;
  if (!today) d.setDate(d.getDate() + (((EVENT.weekday - d.getDay() + 7) % 7) || 7));
  const label = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return { label, today };
}

const Ext = ({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className={className}>
    {children}
  </a>
);

const Eyebrow = ({ n, children }: { n: string; children: ReactNode }) => (
  <p className="eyebrow">
    <span>{n}</span>
    {children}
  </p>
);

function Poster({ item }: { item: MediaItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="min-w-0">
      <Ext href={item.link} className="block overflow-hidden rounded-xl bg-white/5">
        {failed ? (
          <span className="flex h-40 items-center justify-center p-3 text-center text-sm underline">
            Image indisponible — voir sur le site de la Mairie ↗
          </span>
        ) : (
          <img
            src={item.src}
            alt={item.alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-44 w-full object-cover object-center transition duration-500 hover:scale-105"
          />
        )}
      </Ext>
      <figcaption className="mt-1.5 text-[11px] leading-snug text-slate-300">{item.credit}</figcaption>
    </figure>
  );
}

export function Hero({ onStart, onExplore }: { onStart: () => void; onExplore: () => void }) {
  const next = nextMarket();
  return (
    <div className="hero pointer-events-auto max-w-xl">
      <p className="mb-3 inline-block rounded-md bg-teal-500 px-3 py-1 text-xs font-extrabold tracking-[0.18em] text-slate-950 uppercase">
        {EVENT.city} · Pyrénées-Orientales
      </p>
      <h1 className="display text-[clamp(2.9rem,8.5vw,6.2rem)] leading-[0.88] font-black text-white uppercase">
        Marché
        <span className="block">
          <small className="mr-2 align-middle text-[0.3em] text-teal-300">du</small>Canigou
        </span>
      </h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-slate-100 sm:text-lg">{EVENT.tagline}</p>
      <dl className="glass mt-5 grid grid-cols-2 gap-x-5 gap-y-3 p-4 text-sm">
        <div>
          <dt className="label">Quand</dt>
          <dd className="font-bold">{EVENT.frequency}<br />{EVENT.hours}</dd>
        </div>
        <div>
          <dt className="label">Où</dt>
          <dd className="font-bold">{EVENT.venue}<br />{EVENT.city}</dd>
        </div>
        <div className="col-span-2 border-t border-white/10 pt-3">
          <dt className="label">{next.today ? "Aujourd'hui, jour de marché" : "Prochain mercredi"}</dt>
          <dd className="font-extrabold text-amber-200 first-letter:uppercase">{next.label}</dd>
          <dd className="text-[11px] text-slate-300">
            Calculé d'après la fréquence annoncée ; maintien les jours de fête non précisé.
          </dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button className="btn btn-primary" onClick={onStart}>Faire la visite ↓</button>
        <button className="btn" onClick={onExplore}>Explorer en 3D</button>
      </div>
    </div>
  );
}

export function Exhibitors() {
  return (
    <article className="glass panel">
      <Eyebrow n="01">Les étals & exposants</Eyebrow>
      <h2>Un marché de producteurs, artisans et commerçants</h2>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {KEY_FIGURES.map((f) => (
          <div key={f.label} className="rounded-xl bg-white/8 p-2.5">
            <strong className="display block text-2xl text-amber-200">{f.value}</strong>
            <span className="block text-[11px] leading-tight text-slate-200">{f.label}</span>
          </div>
        ))}
      </div>
      <p className="note">{KEY_FIGURES_NOTE}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {PRODUCTS.map((p) => (
          <li key={p} className="rounded-full border border-teal-300/30 bg-teal-400/10 px-2.5 py-1 text-xs font-semibold text-teal-100">
            {p}
          </li>
        ))}
      </ul>
      <h3>Devenir exposant</h3>
      <ul className="space-y-1 text-sm text-slate-200">
        {EXHIBITORS_INFO.map((t) => <li key={t}>— {t}</li>)}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className="btn btn-primary" href={CONTACT.phoneHref}>☎ {CONTACT.phone}</a>
        <Ext href={CONTACT.website} className="btn">st-esteve.com ↗</Ext>
      </div>
    </article>
  );
}

export function Animations() {
  return (
    <article className="glass panel">
      <Eyebrow n="02">Animations & ambiance</Eyebrow>
      <h2>Au cœur de la vie de quartier</h2>
      <ol className="mt-4 space-y-4 border-l border-amber-200/30 pl-4">
        {HIGHLIGHTS.map((h) => (
          <li key={h.title} className="relative">
            <span className="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_10px_#ffcf73]" />
            <p className="label">{h.date}</p>
            <p className="font-extrabold">{h.title}</p>
            <p className="text-sm text-slate-200">{h.text}</p>
          </li>
        ))}
      </ol>
      <p className="note mt-4 border-t border-white/10 pt-3">
        Aucune animation récurrente n'est annoncée pour les mercredis. Neige, chalets et illuminations sont une
        mise en scène hivernale : le vrai marché se tient sous des tentes et dans le centre commercial.
      </p>
    </article>
  );
}

export function Practical() {
  return (
    <article className="glass panel">
      <Eyebrow n="03">Infos pratiques & médias</Eyebrow>
      <h2>Venir au marché</h2>
      <dl className="mt-3 divide-y divide-white/10 text-sm">
        {[
          ["Horaires", `${EVENT.frequency}, ${EVENT.hours}`],
          ["Depuis le", EVENT.firstEdition],
          ["Adresse", `${EVENT.venue}, ${EVENT.address}`],
          ["Accès", EVENT.price],
          ["Parking", EVENT.parking],
          ["Contact", `${CONTACT.label} · ${CONTACT.phone}`],
        ].map(([k, v]) => (
          <div key={k} className="grid grid-cols-[82px_1fr] gap-2 py-2">
            <dt className="label pt-0.5">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <Ext href={EVENT.mapsUrl} className="btn btn-primary">Itinéraire ↗</Ext>
        <Ext href={SOURCES[0].url} className="btn">Annonce officielle ↗</Ext>
      </div>
      <h3>Visuels officiels</h3>
      <div className="grid grid-cols-2 gap-2.5">
        {OFFICIAL_IMAGES.map((m) => <Poster key={m.src} item={m} />)}
      </div>
      <h3>Photos & articles (liens externes)</h3>
      <ul className="space-y-1.5 text-sm">
        {EXTERNAL_MEDIA.map((m) => (
          <li key={m.url}>
            <Ext href={m.url} className="link">{m.label} ↗</Ext>
            <span className="text-slate-400"> — {m.credit}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function Sources({ onTop }: { onTop: () => void }) {
  return (
    <article className="glass panel">
      <Eyebrow n="04">Synthèse & sources</Eyebrow>
      <h2>Ce qui est vérifié</h2>
      <p className="note">Recherche arrêtée au {VERIFIED_ON}.</p>
      <ul className="mt-2 space-y-1 text-sm">
        <li>✓ Marché de plein air hebdomadaire, mercredi {EVENT.hours}.</li>
        <li>✓ Inauguré le {EVENT.inauguration.toLowerCase()} ; aucune édition antérieure.</li>
        <li>✓ {EVENT.address}.</li>
        <li>⚠ Ce n'est pas le Marché de Noël de Saint-Estève (5–6 décembre 2026, espace Saint-Mamet).</li>
        <li>⚠ Emplacements : 25 (Mairie) / « une trentaine » (ICI) / 32 retenus (L'Indépendant).</li>
      </ul>
      <h3>Données manquantes</h3>
      <ul className="space-y-1 text-sm text-slate-200">
        {MISSING_DATA.map((t) => <li key={t}>— {t}</li>)}
      </ul>
      <h3>Sources</h3>
      <ol className="space-y-2.5 text-sm">
        {SOURCES.map((s) => (
          <li key={s.url}>
            <Ext href={s.url} className="link">{s.title} ↗</Ext>
            <p className="text-xs text-slate-400">{s.note}</p>
          </li>
        ))}
      </ol>
      <button className="btn mt-4" onClick={onTop}>↑ Revenir au début</button>
    </article>
  );
}
