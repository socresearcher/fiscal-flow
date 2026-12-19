# Contributing

Small, focused contributions are welcome. Please open an issue first for anything larger than a small fix.

## Rules for data

- **No estimates and no splitting.** Every value is a published original value or a sum or difference of such values.
- Files in `app/daten/`, `daten/pruefprotokoll.csv` and `daten/quelldateien.csv` are generated. Change
  `daten/*.py` and run `python daten/bauen.py` (see [DATA.md](DATA.md)). The build stops if a cross-check fails.
- Do not raise a tolerance to hide a deviation.
- Keep the item IDs: shared links and the country comparison depend on them.

## Rules for code

- Classic scripts in the namespace `window.FF`, no libraries, no build step. The app must run by opening `app/index.html`.
- No inline scripts or styles, no `eval`, no `innerHTML` with data. Colours only through CSS variables.
- German is the source language of the texts. Add the English version in `app/js/sprache.js` (interface) or
  `daten/englisch*.py` (data).
- After a change to scripts, styles or data, raise the `?v=` marker in `app/index.html`.

## Before a pull request

```
node tools/check-texts.js
```

Open the app and look at the changed part on a wide and a narrow window, in both themes and both languages.

By contributing you agree that your contribution is licensed under the project's MIT licence.
Never include secrets or personal data in issues, commits or pull requests.
