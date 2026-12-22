# Data: sources, licences, rebuild

The MIT licence covers the program code and the project's own texts. **The data are not covered by it**; they remain
subject to the terms of the offices below. The offices are not involved in this project and do not endorse it.

## Sources

| Office | Data | Licence and attribution | Raw files in this repository |
|---|---|---|---|
| Eurostat | `gov_10a_main`, `gov_10a_taxag`, `gov_10a_exp`, `nama_10_gdp`, `nama_10_a10`, `nasa_10_nf_tr`; retrieved 13 and 18 December 2026 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [reuse policy](https://ec.europa.eu/eurostat/web/main/help/copyright-notice). Source: Eurostat | yes: API responses (JSON-stat) for AT and DE, selected items |
| Statistik Austria | Government expenditure by function, structure of revenue and expenditure, main tax categories; ESSPROS tables on social protection; retrieved 13 December 2026 | Reproduction and distribution allowed with the source named and changes indicated. Source: STATISTIK AUSTRIA | yes, edited: see below |
| Statistisches Bundesamt (Destatis) | GENESIS table [81000-0413](https://www-genesis.destatis.de/datenbank/online/statistic/81000/table/81000-0413); retrieved 13 December 2026 | [Data licence Germany – attribution – version 2.0](https://www.govdata.de/dl-de/by-2-0). Data source: Statistisches Bundesamt (Destatis), Genesis-Online; own calculations and presentation | yes: transcription of the table view, values unchanged |
| Bundesministerium für Arbeit und Soziales (BMAS) | [Sozialbudget 2025](https://www.govdata.de/suche/daten/sozialbudget-2025), tables I-1, I-2, III-1 to III-5, retrieved 13 and 19 December 2026; [Sozialbudget 2024](https://www.govdata.de/suche/daten/sozialbudget-2024), tables III-1 to III-5 for 2023, retrieved 19 December 2026 | [Data licence Germany – attribution – version 2.0](https://www.govdata.de/dl-de/by-2-0). Data source: Bundesministerium für Arbeit und Soziales; own calculations and presentation | yes: CSV files, unchanged |

Title, link, data status and notes for every table are shown in the app under “Sources”.

## Scenario view

`daten/szenarien.py` builds `app/daten/szenarien.js`. It reads two Eurostat responses (`env_ac_tax`, `env_air_gge`,
CC BY 4.0, in `daten/quellen/Original/Szenarien/`). All other values are single figures quoted from publications of
the Austrian and German Finance Ministries, the Austrian Fiscal Council, the German Emissions Trading Authority,
the German Environment Agency, the German Economics Ministry, the Federal Statistical Office, German Pension
Insurance, DIW Berlin, IMK, EcoAustria, the Wegener Center and the Bertelsmann Stiftung. The app names and links the source next to the values. The publications themselves are not part of this
repository and remain the property of their authors.

## Changes to the source files

- **Statistik Austria, `daten/quellen/Zwischen/`**: tables converted from ODS to XLSX; author names and local file paths
  removed from the document properties. Values unchanged.
- **Statistik Austria, `daten/quellen/Ergebnisse/`**: extracts from the 30 scheme sheets of the ESSPROS tables, rearranged
  as CSV. In the original sheet for scheme 09, the 2024 column is labelled “2023”; this label was corrected.
- **All sources**: the app shows a selection, with sums and differences calculated from the original values.
  Differences are labelled as such. English item names are translations.

## Rebuild the data package

Requires Python 3.11 or later and `openpyxl`.

Run `python daten/bauen.py` and, for the scenario view, `python daten/szenarien.py`. The source files are in `daten/quellen/`; another folder can be given with
`--quellen <folder>`.

The build writes `app/daten/` and `daten/pruefprotokoll.csv`. It stops if a cross-check deviates or if a text has no
English version. Version 1.3.1: 596 cross-checks, 0 deviations.

## Known gaps

- Austria, social protection: receipts for 2025 were not published at the time of retrieval.
- Germany, social protection 2023: the cross tables come from the Sozialbudget 2024 (as of May 2025). Its totals are 0.3%
  (benefits) and 0.4% (financing) below the 2023 totals in the Sozialbudget 2025. Both versions are never mixed in one
  diagram, and the app shows a note.
- Provisional and estimated values are marked in the app. They can change with later revisions.
