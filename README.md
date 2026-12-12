# Mit & Disha · wedding invitation website

A mobile-first digital invitation for friends. It opens with a "tap to open" gate in midnight blue and gold, then a hero, a live countdown to the Wedding Ceremony, the six functions with times and add-to-calendar buttons, venue maps, and an optional WhatsApp RSVP.

Look and feel: midnight navy, ivory and champagne gold; large italic serif names; ivory "sheets" that slide over each other as you scroll; a glass top bar that appears when you scroll back up; a thin gold progress line; and a wider two-column layout on laptops.

Plain HTML, CSS and JavaScript. No build step, no backend, no external requests (fonts are self-hosted), so you can drop the `site/` folder on any web server.

```
kankotari/
├── site/                     ← upload this folder (and nothing else)
│   ├── index.html            the invitation (all text and function times)
│   ├── links.html            helper: make a personal link per friend
│   ├── robots.txt            asks search engines to stay away
│   └── assets/
│       ├── js/config.js      ← your settings (WhatsApp number, photo, map links, music…)
│       ├── js/main.js        behaviour (gate, countdown, top bar, calendar, RSVP, petals)
│       ├── css/style.css     look and feel (colours are the variables at the top)
│       ├── fonts/            Cormorant Garamond, Jost, Noto Serif Gujarati (SIL OFL)
│       └── img/              ornaments, icons, and og.jpg (the WhatsApp link preview)
└── Meet & Disha kankotri Design 17-10-2026 (1).pdf   ← stays here; it is not part of the site
```

## Try it on your computer

The page loads scripts and fonts from files next to it, so open it through a tiny web server rather than double-clicking:

```sh
cd site
python3 -m http.server 8000
```

Then visit:

| Address | What you get |
|---|---|
| `http://localhost:8000/` | The opening gate, then the card |
| `http://localhost:8000/?to=Rahul%20Patel` | Same, greeting "Dear Rahul Patel" |
| `http://localhost:8000/?skip` | Skips the gate (handy while editing) |
| `http://localhost:8000/links.html` | The personal-link maker |

## The schedule

All times are Indian Standard Time and come from your printed card. The Gujarati names are kept as a small second line under each English title.

| Day | Function | Time | Where |
|---|---|---|---|
| Sat 14 Nov 2026 | Mameru (રૂડું મામેરું) | 2:00 PM | Mandiriyu, Fudeda |
| Sat 14 Nov 2026 | Dinner (સ્વરુચિ ભોજન) | 6:30 PM onwards | Mandiriyu, Fudeda |
| Sat 14 Nov 2026 | Ras-Garba (રાસ-ગરબા) | 8:00 PM | Mandiriyu, Fudeda |
| Sun 15 Nov 2026 | Jaan Prasthan (જાન પ્રસ્થાન) | 7:30 AM | Fudeda → Jepur |
| Sun 15 Nov 2026 | Wedding Ceremony (હસ્તમેળાપ), the muhurat | 10:39 AM | Jepur |
| Sun 15 Nov 2026 | Reception & Dinner (રિસેપ્શન / સ્વરુચિ ભોજન) | 6:30 PM | Mandiriyu, Fudeda |

**To change a time**, edit that function's `<li class="ev" …>` in `index.html` in three places:

1. `data-start="2026-11-14T14:00:00+05:30"` (the real start; keep the `+05:30`)
2. `<time datetime="2026-11-14T14:00+05:30">2:00 <small>PM</small></time>` (the machine-readable value and the visible text)
3. `data-mins="120"` (how long it lasts, used for "happening now" and the calendar end time)

Calendar buttons, "Next up / Happening now / Done" labels and the `.ics` file all follow `data-start`. If the Wedding Ceremony moves, also change `muhurat` in `assets/js/config.js` and the "10:39 AM" in the line under the countdown heading.

## Before you send it

1. **Wedding Ceremony venue.** The card doesn't say where the ceremony is, so it is shown as **Jepur** because the baraat travels there. Check that this is right.
2. **Map pins.** The map buttons are village-level Google Maps searches. Open Google Maps, find the exact temple or hall, tap Share → Copy link, and paste it into `map` and `dir` in `config.js`.
3. **WhatsApp RSVP.** Put the number that should get replies in `config.js` (`whatsapp: '919876543210'`, country code first, digits only). Until you do, the RSVP section, its floating button and the RSVP link in the top bar stay hidden. The number is visible to anyone who views the page source, so use one you're happy to share with your friends.
4. **Link preview.** In `index.html` replace `YOUR-DOMAIN.com` with your real address, and set `siteUrl` in `config.js`:
   ```sh
   sed -i 's#YOUR-DOMAIN.com#invite.example.com#g' site/index.html
   ```
   WhatsApp caches previews per link. If you change `og.jpg` later (any 1200 × 630 image works), add something like `&v=2` to the link to get a fresh preview.
5. **Wording.** Names, "Together with their families", the function descriptions, the Gujarati labels and the `#MitWedsDisha` hashtag are all plain text in `index.html` / `config.js`. Edit or delete freely. "Ranasipur" in the Mameru description comes from your card, and the card has no lunch, so Day 1 says "Dinner" and Day 2 says "Reception & Dinner".
6. **Photo (optional).** Drop a portrait JPG (about 900 × 1200 px, under 300 KB) into `site/assets/img/` and set `heroPhoto: 'assets/img/us.jpg'` in `config.js`. It appears inside the arch on the first screen, with your names along the bottom; photos with a calm lower third work best. If the file can't be found the page quietly keeps the names-only look.
7. **Music (optional).** Put an `.mp3` in `site/assets/audio/` and set `music: 'assets/audio/yourfile.mp3'`. It shows a small play button (top right) and never starts by itself.

## Personal links for each friend

Open `links.html` (from your server, or locally as above). Enter the site address, then one friend per line, optionally with a WhatsApp number:

```
Rahul Patel, 98765 43210
Asha
Dr. Shah & family
```

You get a link for each (`…/?to=Rahul%20Patel`), with Copy and one-tap WhatsApp buttons and an editable message. Everything is saved only in your browser. You can delete `links.html` from the server afterwards if you like; it has no secrets and no server side.

## Putting it online

Upload the contents of `site/` to any static host, or serve them yourself. Use HTTPS so WhatsApp shows the preview card. For example with Caddy:

```
invite.example.com {
    root * /var/www/invite
    file_server
}
```

or Nginx: `root /var/www/invite; index index.html;` inside a normal `server { … }` block.

The pages are marked `noindex` and `robots.txt` disallows crawling, so search engines should leave them alone. Anyone with the link can still open it, so share it only with the people you intend.

## Changing the look

The colours are variables at the top of `assets/css/style.css`: `--ink-*` (the navy), `--ivory` and `--paper` (the light sections), `--gold-*` (the gold), `--rose` and `--saffron` (small accents). Change them there and nearly everything follows. Two exceptions: `--foil` is the shimmering gold gradient used on the names and the main buttons (it has its own gold values), and the gate drawing in `index.html` carries its own colours. Headings use Cormorant Garamond and everything else uses Jost.

## How it behaves

- **Phones first.** On a laptop the same page opens out into a wider layout: the hero sits beside the arch, and the schedule and venues run in two columns.
- **Opening gate.** Tapping the seal opens the doors, scatters a few petals, and then a circle of light opens from the doorway onto the card. A short vibration plays on phones that support it.
- **Top bar.** After the first screen, scrolling back up reveals a slim bar with links to the countdown, schedule, venue and RSVP. A thin gold line shows how far down you are.
- **Phone chrome.** The browser's address-bar colour follows the section on screen (navy over the hero, ivory over the light sections) on phones that support it.
- **Countdown.** The numbers count up to the right values the first time the section scrolls into view.
- **Respects accessibility settings.** If the phone asks for reduced motion, the gate simply fades, and petals, floating stars and the spinning mandala are switched off. Anyone can also pause the effects with the sparkle button (top right); it remembers the choice. The gate can be opened with the keyboard.
- **Still readable if JavaScript is blocked.** You lose the gate, countdown and buttons, but the schedule and venues are all there.
- **Time-aware.** From 36 hours before the first function, the next one is marked "Next up"; while it runs it says "Happening now", and afterwards "Done". When the muhurat arrives (10:39 AM on 15 November) the countdown turns into a thank-you.
- **Add to calendar.** Each function opens a Google Calendar link or downloads an `.ics` file (Apple/Outlook) with a one-hour reminder. "Save the dates" downloads all six at once.

## Credits

Fonts: Cormorant Garamond, Jost and Noto Serif Gujarati (SIL Open Font License). All artwork (gate, mandala, jali, garland, icons, monogram) was drawn for this site.
