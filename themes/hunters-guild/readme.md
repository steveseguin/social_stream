# Hunter's Guild — chat theme

A fantasy-RPG "quest" style for the Social Stream Ninja dock: lime-green capsules with a
gold tribal frame, a gold card for super chats / donations, a gold plate for member badges,
Cinzel names, and slide-in / slide-out animations.

![Hunter's Guild preview](screenshot.png)

## Use

Add the `css` parameter to your dock (overlay) link:

```
https://socialstream.ninja/dock.html?session=YOUR_SESSION&scale=0.75&showtime=10000&fadeout&css=https://socialstream.ninja/themes/hunters-guild/hunters-guild.css
```

- `showtime=10000&fadeout` — each message stays 10 s and then plays the exit animation (optional).
- `scale=0.75` — size; tested in OBS 33, where the dock renders at 2× (raise it for bigger messages).
- Variant without the ornaments above and below each message:
  `css=https://socialstream.ninja/themes/hunters-guild/hunters-guild-no-crests.css`

OBS browser source: width 720, height 1000, leave "Custom CSS" empty.

## Requirements

Written for the **default dock layout**. Keep these OFF: large avatar, two lines, split mode,
compact mode, bubble / name bubble, horizontal ticker.

## What it styles

- Normal messages, first-time chatters, highlighted questions
- Members / subscribers (platform badge on a gold plate, "★ MIEMBRO" pill (Spanish label))
- Super chats / donations (gold card, amount on the right)
- Twitch, YouTube, Kick and other source icons
- Respects `prefers-reduced-motion` (fades instead of sliding)

Fonts: Cinzel, Cormorant Garamond and Alegreya Sans from Google Fonts. All ornaments are inline SVG, no external images.

---

**Español:** pega el enlace de arriba (con tu `session`) en una fuente de Navegador de OBS,
720 × 1000, con el campo "CSS personalizado" vacío. Deja desactivados los modos de avatar
grande, dos líneas, split, compacto, burbuja y horizontal.
