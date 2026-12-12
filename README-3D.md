# Mit & Disha · 3D invitation (`site-3d/`)

A second, separate version of the invitation, built around one physical object you hold on your phone. The original site in `site/` is untouched; you can host either one, or both.

1. **The envelope.** A sindoor-red envelope addressed to the guest (from their personal link), with a kalash stamp and a Fudeda postmark. Tap it: it flips over, the gold wax seal cracks with a burst of gold and marigold petals, the flap lifts to show a bandhani liner, and the card slides out.
2. **The card.** A laser-cut, layered shadow-box card. Once it is out, its layers pop apart: lace frame, toran, banana leaves, chori mandap with its sacred fire, and the sun and mandala behind. It tilts with the phone's gyroscope (or a finger, or the mouse), so the layers move against each other and the gold foil catches the light. Tap it to turn it over for the formal invitation.
3. **Below the card.** A split-flap clock counting down to the muhurat, a 3D deck of the six functions you can swipe away in any direction (left, right, up or down). It stops at the sixth, which stays put so a swipe on it scrolls the page on, and the arrows and day buttons go back and forth, each with Add to calendar and Map, venue cards that stand up as you scroll, the optional WhatsApp RSVP reply card, and a wax-seal footer.

Same approach as `site/`: plain HTML, CSS and JavaScript, no build step, no third-party requests (fonts are self-hosted). All the 3D is CSS transforms, so it stays light on budget Android phones and the English and Gujarati text stays crisp. A loader fetches every picture and font first, so nothing pops in late on a slow connection.

Guests are kept in a small database on the server. Each guest gets a short random code, so their link looks like `invitation.aiverse.ovh/k7m2qx` and the name can't be edited in the address. You add guests on the password-protected guest list at `/admin/`.

```
deploy.sh                    publishes everything below (see "Live at" at the end)
site-3d/                     the website
├── index.html               the invitation (all text and function times)
├── admin/index.html         the guest list (password protected)
├── robots.txt               asks search engines to stay away
└── assets/
    ├── js/config.js         ← your settings (WhatsApp number, map links, music…)
    ├── js/main.js           behaviour (loader, envelope, tilt, flip clock, deck, calendar, RSVP)
    ├── js/admin.js          the guest list page
    ├── css/style.css        look and feel, and all the 3D
    ├── css/admin.css        the guest list's look
    ├── fonts/               Cormorant Garamond, Jost, Noto Serif Gujarati (SIL OFL)
    └── img/                 card layers, liner, stamp, venue maps, icons, og.jpg (link preview)
api/                         the guest list's server side (Python 3, nothing to install)
├── app.py                   the API and its SQLite database
├── Caddyfile                web server config on the server
├── invitation-api.service   keeps app.py running on the server
└── invitation-passwd        changes the guest list password
```

## Try it

Run the API in test mode; it also serves the site, the way the real server does:

```sh
python3 api/app.py passwd --db /tmp/test-guests.db            # pick a test password
python3 api/app.py serve --dev --static site-3d --port 8000 --db /tmp/test-guests.db
```

| Address | What you get |
|---|---|
| `http://localhost:8000/` | The loader, the sealed envelope, then the card |
| `http://localhost:8000/admin/` | The guest list: sign in, add names, copy or WhatsApp each link |
| `http://localhost:8000/k7m2qx` | A guest's link: envelope addressed to them, card says "Dear …" |
| `http://localhost:8000/?skip` | Straight to the open card (handy while editing) |

Use a test database like `/tmp/test-guests.db`, not the real guest list (that one lives on the server).

The tilt only works over HTTPS on a real phone (browsers block the motion sensor on plain HTTP). On Android it starts by itself. On iPhone, iOS asks permission first, so the motion prompt appears as the guest taps to open the envelope; if it can't be asked then (the page was already open, say), a small "Tap to tilt with your phone" button appears under the card instead. Without the sensor the card sways gently and follows a finger dragged sideways across it.

## Editing

Times, wording and venues work exactly as in `site/` (see `README.md`):

- **Function times:** each `<li class="ev" …>` in `index.html` has `data-start`, `data-mins` and the visible `<time>`. Calendar buttons and "Next up / Happening now / Done" labels follow `data-start`.
- **Muhurat:** `muhurat` in `assets/js/config.js` drives the flip clock. The "10:39 AM" text appears in the countdown heading, on the back of the card and on the ceremony card.
- **Names and dates on the card** are HTML text in the `card__front` and `card__back` blocks of `index.html`. The envelope's text is in `env__front`.
- **Venues, WhatsApp, music, hashtag (`#DIT`):** `assets/js/config.js`. The "Map" chip on each function card uses that venue's `map` link.

The card artwork (`assets/img/card-*.svg`, `liner.svg`, `stamp.svg`, `venue-*.svg`, `favicon.svg`) was drawn for this site. The `card-frame.svg` and `card-foil.svg` files are masks: white areas become ivory paper and gold foil respectively.

## Guest links and the guest list

Open **https://invitation.aiverse.ovh/admin/** (the old `links.html` address goes there too) and sign in with the password.

- **Add guests:** type one name per line, the way it should appear on the envelope (up to 40 letters), and tap Add. Each name gets a six-character code and its own link.
- **Send:** each guest has a WhatsApp button (WhatsApp opens with your message and their link, and you pick the contact), Share on phones, and Copy link. The message is editable under "Message sent with each link". `{name}` and `{link}` are filled in. It's saved on that phone or computer.
- **Opened or not:** each guest shows "Not opened yet" or "Opened · 2 h ago". Your own visits while signed in don't count.
- **Edit** fixes a name; the link stays the same. **Delete** (tap twice) removes a guest, and their link then opens the invitation without a name.
- Links that don't match a guest, and the plain address, show "Our dearest friend" / "Dear friend".

Signing in lasts 30 days on that device. Five wrong passwords from one connection block it for 15 minutes. There is no overall lockout, so nobody else can lock you out by guessing.

**Change the password** (signs everyone out): `ssh-my`, then run `invitation-passwd` and type the new one twice.

## Before you send it

The same open items as the original site, and the settings are separate, so set them in `site-3d/assets/js/config.js` too:

1. **Wedding Ceremony venue** is shown as Jepur (not on the printed card).
2. **Map pins:** Fudeda (the Mandiriyu venue and the Jaan Prasthan) uses your pin `maps.app.goo.gl/6GB9ZoeFGe7J2nD58`, which Google labels "Sport's ground". Jepur is still a village-level search; paste its exact Share link into `map` and `dir`.
3. **WhatsApp RSVP** stays hidden until `whatsapp` has a number.
4. **Link preview:** done. `index.html` and `siteUrl` point at `https://invitation.aiverse.ovh/`.

## Live at https://invitation.aiverse.ovh/

It runs on the server behind the `ssh-my` alias (192.227.173.22, Debian 13), with Cloudflare in front of the domain.

- **Caddy** serves `/var/www/invitation` (config `/etc/caddy/Caddyfile`, a copy of `api/Caddyfile`). It renews the HTTPS certificate by itself, opens guest links (`/k7m2qx`) as the invitation and passes `/api/` to the guest list API.
- **The guest list API** is `api/app.py`, installed in `/opt/invitation-api` and run by systemd as `invitation-api` under its own `invitation` user. It listens only on the server itself (127.0.0.1:8091).
- **The guest list** is one SQLite file, `/var/lib/invitation/guests.db`. To keep a copy: `scp -i ~/.ssh/dedirock root@192.227.173.22:/var/lib/invitation/guests.db .`
- Logs: `journalctl -u invitation-api` on the server.

To publish a change, run this from the project folder:

```sh
./deploy.sh          # the website (site-3d/)
./deploy.sh --api    # also api/app.py, the service and the Caddy config
```

Nothing needs restarting for the website. Cloudflare keeps scripts and styles in visitors' browsers for 4 hours, so `deploy.sh` first stamps each CSS and JS link in the pages with a fingerprint of the file (`?v=…`). A changed file gets a new link, and nobody gets yesterday's script with today's page. Changed pictures (`assets/img/`) can take up to 4 hours to reach people who already visited. Only `site-3d/` and `api/` are sent; the printed-card PDF never leaves this computer.

## How it behaves

- **Reduced motion / sparkle button.** If the phone asks for reduced motion, or the sparkle button (top right) is off, the envelope opens straight to the card, and the sway, gold dust, tilt and flip-clock animation are switched off.
- **Open it again.** The footer has "Open the envelope again", which reseals it for another go.
- **The loader.** Until every picture, font and the guest's name have arrived, a gold ring fills around the wax seal ("An invitation for Rahul Patel"). Then the envelope settles in. On a slow phone it waits up to 20 seconds and then carries on anyway.
- **Without JavaScript** there is no loader and the envelope is skipped; the card, schedule and venues are all readable.
- Tested in Chrome at 320, 390 and 1280 px wide: no sideways scrolling, no console errors, and the deck, calendar, reseal, reduced-motion and no-JavaScript paths all work. The loader was tested on a throttled connection (nothing loads after it lifts), and the guest list (sign in, add, edit, delete, open counts) was tested end to end on the live site. Safari on a real iPhone still needs a check (headless Chrome can't emulate it or the gyroscope).
