# Marché du Canigou : diorama voxel 3D

## Contrôles
| Action | Commande |
|---|---|
| Visite guidée | Défiler la page, ou utiliser les pastilles à droite |
| Mode libre | « Mode libre » : glisser pour tourner, molette, pincement ou ＋/－ pour zoomer |
| Quitter | « Visite guidée » ou Échap |
| Fiches | Cliquer une pastille ou un élément 3D, ou « Points d'intérêt » |
| Ambiance | « Ambiance » : Crépuscule, Nuit féérique, Jour d'hiver, neige de 0 à 100 %, progression |

## Où modifier
| Contenu | Emplacement |
|---|---|
| Horaires, adresse, contact, chiffres, produits, sources, données manquantes | `src/data/event.ts` |
| Images officielles et liens presse | `OFFICIAL_IMAGES` et `EXTERNAL_MEDIA` dans le même fichier |
| Fiches cliquables | `POIS` (ne pas changer les `id`) |
| Mise en page et phrases des chapitres (y compris la synthèse) | `src/components/Chapters.tsx` |
| Trajectoire de caméra et couleurs d'ambiance | `KEYS` et `PRESETS` dans `src/three/engine.ts` |
| Décor et enseignes 3D (dont l'horaire écrit sur l'arche) | `src/three/world.ts` |

Si l'horaire change, modifier `event.ts` (`hours`, `openHour`, `closeHour`, `weekday`), puis chercher
`8H` et `8h` dans `world.ts` et `Chapters.tsx`. Ensuite : `npm run build` produit `dist/index.html`,
un fichier unique et autonome (les images officielles et les liens nécessitent Internet).
