# FitnessCounter

A nutrition and fitness tracker for Android. Scan food into a pantry, build your own meals from measured
ingredients, and log a whole meal in one tap.

**Install:** open the [latest release](../../../releases/tag/latest) on your phone, download the APK and open it.
Android 8 or newer.

**Updates:** the app checks this repo when you open it, downloads a new build on Wi-Fi, and installs it after you
leave the app. Tap Install on the first update and
allow it once; Android 11 and older ask every time. Turn this off in Settings.

## What it does

- **Today**, in three tabs: *Diary* (calorie ring, macros, meals), *Nutrients* (fiber, sodium, vitamins, minerals, and which foods they came from) and *Activity* (water, exercise, weight, note).
- **Food**, in four tabs: *Pantry* (scanned foods and general staples), *Meals* (your own, from measured ingredients), *Ideas* (24 workout and weight loss meals) and *Groceries*.
- **Staples**: oats, eggs, rice and 54 more start with USDA values. Pick or scan your own product for one and every meal that uses it follows.
- **Fast logging**: one-tap add, your usual foods for each meal, copy from any day, quick calories.
- **Progress**: streak, calorie chart, top foods, smoothed weight trend, body measurements, and an estimate of what you really burn.
- **Goals**: set your own or work them out, with extra calories on training days. 1,200 calories is the lowest goal.
- Light and dark themes, four colors, reminders, backup and CSV export. Works offline, no account.

## Development

Preact and Vite inside [Capacitor](https://capacitorjs.com). Needs Node 24, JDK 21 and the Android SDK.

    npm ci
    npm run foods      # build public/foods.json
    npm run dev        # run in a browser (no camera scanner)
    npm test
    npm run sync && (cd android && ./gradlew :app:assembleRelease)

`.github/workflows/android.yml` builds a signed APK on every push to `main` and refreshes the `latest` release.
Push a `v*` tag for a versioned release.

**Signing:** builds use `android/signing/ci.jks`, which is public like the rest of this repo. It only keeps updates
installable over each other; it does not prove who built an APK. To use a private key, set the `KEYSTORE_BASE64`,
`SIGNING_STORE_PASSWORD`, `SIGNING_KEY_ALIAS` and `SIGNING_KEY_PASSWORD` secrets. Changing the key means
uninstalling the app once, so save a backup in Settings first.

## Data credits

Packaged foods: [Open Food Facts](https://world.openfoodfacts.org), Open Database License.
Basic foods: USDA SR Legacy, via the TempoLife dataset ([tempolife.app](https://tempolife.app)), CC BY 4.0.
