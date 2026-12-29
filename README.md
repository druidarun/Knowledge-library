# Knowledge Library

Long, sourced articles on how the world works, two a day, in themes of seven. The Android app in `apk/` downloads them from `content/` and keeps them on the phone, readable with no internet.

- `content/reads/` the articles, `content/themes.json` the plan, `content/index.json` the list that the app reads (written by `node tools/build.mjs`)
- `android/` the app: `www/data.js` what it keeps, `www/reader.js` the reading page, `www/app.js` the other screens, `www/ui.js` page colors and sheets, `www/core.js` an article's Markdown to HTML
- `GUIDE.md` how an article is written and added

The articles are written by Claude with web research. Check a fact at its source before you rely on it.
