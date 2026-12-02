# Home

A desktop wallpaper for [Plash](https://sindresorhus.com/plash): the time, London weather and an overview of
my projects (OrderTrack and TennisTVBot), on one bold, colourful screen.

**Live at https://zebra0723.github.io/Home/**

## Use it with Plash

1. Click the Plash icon in the menu bar and choose **Add Website**.
2. Paste `https://zebra0723.github.io/Home/` and save.

The page keeps itself up to date (the clock every minute, the weather every 30 minutes), so Plash does not need a
reload interval. The colours change through the day with London's sunrise and sunset.

## Settings

Add any of these to the end of the URL, for example `https://zebra0723.github.io/Home/?clock=12&bottom=40`.

| Setting | What it does | Default |
| --- | --- | --- |
| `clock=12` | 12-hour clock | 24-hour |
| `units=f` | Fahrenheit | Celsius |
| `lat=…&lon=…&place=…` | Weather for somewhere else | London |
| `top=` `right=` `bottom=` `left=` | Space in pixels kept clear for the menu bar, desktop icons and Dock | `64` `200` `112` `64` |

If the Dock is hidden, try `bottom=48`. With no desktop icons, try `right=64`.

## How it is built

Plain HTML, CSS and JavaScript, with no build step and no dependencies:

- `index.html`: the layout and the project overviews
- `assets/style.css`: the look, including the time-of-day colours (`body[data-period]`)
- `assets/app.js`: clock, date and weather. Weather comes from [Open-Meteo](https://open-meteo.com), which needs no key.

GitHub Pages serves the repository as it is (`.nojekyll` turns off Jekyll).

To preview locally, serve the folder, for example with `npx serve .` or `python3 -m http.server`, and open the
address it prints.

## Next

- Phase 2: live OrderTrack numbers (revenue this month, open orders, due this week, low stock), read from the
  OrderTrack app on the same Mac so they never go online.
