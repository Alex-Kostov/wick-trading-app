# Wick

**[Try it live](https://wick-trading-app-demo-wt1g.vercel.app)** in your browser, on a computer or a phone.

A practice stock trading app for Android, iOS and the web, built with React Native. You start with
$25,000 of pretend money, watch live candlestick charts, and place market and limit orders. The
companies are invented and the prices are generated on the device. There is no server and no real money.

![Markets, a stock, the order ticket and the portfolio](docs/screens.png)

## Try it

```bash
npm install
npm run web       # in a browser
npm run android   # on a phone or emulator
```

On a computer the app sits in a phone-sized frame. On a phone browser it fills the screen.

Add one of these to the address to see the less common states:

| Address | Shows |
| --- | --- |
| `/markets?scenario=loading` | Placeholders while prices load |
| `/markets?scenario=offline` | Prices frozen, ordering switched off |
| `/portfolio?scenario=empty` | A new account, kept apart from the demo one |

## How it works

```
app/          screens and navigation (Expo Router)
src/domain/   money, orders and account rules, with no React in them
src/market/   generated price history and the engine that moves prices
src/chart/    chart geometry, Skia drawing and the crosshair
src/state/    Zustand stores and the app's one timer
src/ui/       shared components
src/theme/    colors, fonts and text scaling
```

- **Orders are the only stored truth.** Cash, positions, average cost and profit are worked out from the
  order list every time, so they cannot drift apart. All money is in whole cents.
- **One timer runs the market.** It ticks every 900 ms and stops in the background and while offline.
  Waiting limit orders are checked on the same tick.
- **Charts do little work per tick.** Finished candles are drawn as a few shared Skia paths. A tick
  rebuilds only the last candle unless the price leaves the visible range.
- **The crosshair runs on the UI thread.** Dragging sideways selects a candle, while dragging up or down
  still scrolls the page.
- **It works at any size.** Screens are laid out down to 360 x 640 and for text up to 130%, with screen
  reader labels, 44 pt touch targets and support for reduced motion.

## Checks

```bash
npm run check     # types, lint and tests
```

## Deploy the web version

`vercel.json` has everything Vercel needs: import the repository, or run `npx vercel` in this folder.

## Build an Android download

```bash
npx eas-cli@latest build --platform android --profile apk
```

This needs a free Expo account. The result is a link to an APK that installs on any Android phone.

### Check the frame rate on a phone

1. Install the APK. Development builds are slower and do not count.
2. Open NVLT, then drag the crosshair back and forth while prices tick.
3. With the phone connected by USB, run `adb shell dumpsys gfxinfo com.wickdemo.app`. "Janky frames"
   should be close to 0%, and the 95th percentile frame time under 16 ms.

## Credits

Red Hat Text and Red Hat Mono are used under the SIL Open Font License (`assets/fonts/LICENSE.txt`).
