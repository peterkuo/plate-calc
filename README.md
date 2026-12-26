# Barbell Plate Calc

A fast, ad-free barbell plate calculator for phones, tablets, and desktop browsers. Enter a target weight to instantly see the plates needed per side in **kg** or **lb**, with a proportional barbell sleeve diagram, live unit conversion, a loadable warm-up ramp, a reverse plate calculator, and customizable gym inventory with JSON backup.

- Planned live URL: `https://peterkuo.github.io/plate-calc/` *(local verified Beta; pending GitHub Pages publication)*
- Source repository: `plate-calc` *(independent repo on branch `main`)*
- Version: `v001 · Beta`

## Features

- **Instant per-side plate math**: Uses exact integer milli-unit arithmetic (`1/1000`) with greedy-plus-bounded-DP fallback so custom or limited gym plate inventories still find the exact match (or report the nearest loadable weight and delta).
- **Proportional SVG barbell diagram**: Color-coded plates inspired by IPF/IWF competition calibration colors, plus optional competition collar lock display.
- **Live dual-unit conversion**: Shows both `kg` and `lb` totals simultaneously; switching units converts smoothly with one-tap Undo.
- **Loadable warm-up ramp**: Generates realistic progression sets rounded to your smallest enabled plate pair increment — tap any row to preview it on the bar.
- **Reverse calculator**: Tap plates on the sleeve to total up what is already loaded on a bar and send it straight back to the main calculator.
- **Custom inventory & JSON backup**: Toggle sizes, adjust available pairs, add custom plate sizes, and export/import a local JSON backup.
- **18 languages & RTL support**: Follows your browser’s primary language (English fallback) or manual selection inside Help (`?`), including Arabic RTL layout.
- **Privacy-first & offline-ready**: Zero backend, zero login, zero ads, zero runtime CDN dependencies. All preferences stay in your browser’s `localStorage`.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/plate-calc/` with a fixed title and a random cache buster. URL parameters, hash setups, user inputs, and actions are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release when opened or reloaded. An installed home-screen app keeps a separate copy and only updates when you tap **? → Check for updates and install**. Both modes work offline using their last complete copy.

To keep a fixed version permanently, press `Ctrl+S` / `⌘S` or open **? → Download offline HTML**. The downloaded single file never updates itself even when online.

- **iPhone / iPad (Safari)**: Share → Add to Home Screen → Add.
- **Android (Chrome)**: ⋮ menu → Install or Add to Home screen.

## Version history

Open **?** and expand **Version history** while online to open or download older published releases separately. Each archived file stays fixed with isolated preferences.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs tests/engine.test.mjs
node tools/preview.mjs
```

Before releasing changes, fill/check all 18 localized names in `tools/directory-names.json`, run the tests, and verify both desktop (`1280×800`) and mobile (`390×844`) layouts.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
