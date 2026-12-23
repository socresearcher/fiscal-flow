# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

How the numbers are used here: major for changes that break saved links or remove functions or data, minor for new functions,
views or data, patch for corrections only. Versions 2.1.0 to 2.5.0 were numbered afterwards on 23 December 2026: they had
been published without an entry of their own and carried running file numbers from 2.0.1 to 2.0.25, which were not versions.

## [2.8.1] - 2026-12-23

### Fixed

- Windows between 1001 and 1100 pixels wide, such as a tablet held sideways: the flow diagram uses the full width again instead of leaving an empty column for the details, which open as a sheet from below there. The sheet keeps its limited height, and the selected item scrolls into view above it.

## [2.8.0] - 2026-12-23

### Added

- New view “Comparison” (`view=compare`): your country next to up to three others, the EU-27 and the OECD average, for the budget, single taxes and contributions, expenditure by function (with groups) and by type, and social protection. Units: % of GDP, € per person, € per person adjusted for purchasing power, € billion. The two OECD topics include 13 more countries such as the United States, the United Kingdom and Japan. With a ranking of all countries, the course over time, the reference year in every row, and export. “Compare countries” in the details of an item leads there.
- Longer series: taxes and contributions by type since 1965 and social spending since 1980 (OECD), growth, inflation and unemployment since 1960 and government debt since 1970 (European Commission, AMECO), in the views Comparison and Over time. They use other definitions than the ESA series from 1995 and are therefore shown separately. Missing years stay empty.
- Back button for the previous view, and “Restart” with the option to get the previous state back. “Restore factory state” in the help also resets design, language and window layout, and links to every earlier version.
- Full screen in every view, and handles at the edge to reopen collapsed sidebars, also for the country details on the map.
- Chain (2023–2025) and bridges (every year since 1995) for all 30 countries; before, both covered only Austria and Germany for 2023–2025. Every bridge is calculated per country and year; where the source has no values or its tables do not fit together, the year stays empty and the reason is given. Norway has no sector accounts at Eurostat, so three of the five bridges are missing there. The social protection comparison starts later in some countries.
- Climate pathway: official targets with links to the legal texts. Statutory targets of Germany, Denmark and the Netherlands are marked in the chart; the effort sharing target of each EU member state, the EU targets and the laws of Spain, Ireland and Norway are listed as text, because their scope or base year does not match the series in the chart.
- The map and the globe can be saved as SVG or PNG with legend and sources, the values of all countries as CSV.

### Changed

- Every view opens with the most recent available year and with Austria. If newer data exist than those in a saved state, the app says so and offers them.
- Hidden items keep their place in the legend and the item list and are shown again with the eye next to them.
- “Reset” sets back only the current view; undo, redo, reset, full screen and restart stand in the same place in all views.
- Menus: every field has its label above it, all fields and buttons of a row are aligned, in all views.
- Climate pathway: levers in the order P, A, T, on one line, target years in a row of their own.
- Over time: the breakdown per year shows all available years and is named the same in all cases.
- Bridges show differences between two Eurostat tables as a row of their own instead of adjusting them.
- Chain and bridges open with the most recent year for which most parts are published.
- Smartphone: the country comparison under the map appears as cards and no longer scrolls sideways.
- Chain: the type of a link is shown with the same line sample as in the legend.

### Fixed

- On large screens the ribbon, sidebars and status bar stay in place again while the content scrolls; this had been lost when the menus were rebuilt.
- Tablet: all views fit into the navigation bar.

## [2.7.0] - 2026-12-23

### Added

- Amounts in the flow diagram and over time can be shown in real terms, at 2025 prices: adjusted with the GDP deflator or with consumer prices (HICP). In the address: `unit=real-gdp` or `unit=real-cpi`.
- Planning, new topic “Prices and purchasing power” for 30 countries and the EU: inflation (HICP, national CPI, GDP deflator) with the Commission forecast to 2028, prices of energy, electricity, gas, motor fuels, food, rents and services, energy prices in cents per kilowatt-hour, weekly fuel prices, long-term interest rates, and nominal next to real values of GDP, wages, social benefits, revenue and expenditure.
- Price shock scenario: follows higher energy prices or interest rates through consumer prices, wages, businesses and households by income to the public budget. Each step is labelled as official data, model calculation or own assumption. The result can be shown in the flow diagram and carried into the debt path.
- Climate view for all 30 countries (before: Austria and Germany). Data of a country are loaded when it is selected. Gaps in the source are named: Switzerland ends in 2023 and Iceland in 2024 for emissions by activity, Iceland has no published footprint, Sweden 2022 lacks part of the energy sources.
- Export as SVG, PNG and CSV also in the planning, climate and time views, with title, legend and sources in the image.
- Preview image and description when a link to the app is shared.

### Changed

- The country can be changed in every view, on every device, in the same place, and is kept when the view changes. On the map, selecting one of the 30 countries changes it everywhere.
- Emissions by domestic source show the difference to the official total as a row of its own instead of leaving it out.
- Labels in the flow diagram use two lines where there is room, so fewer names are cut off on narrow screens.
- Smartphone: tables in the planning, climate and sources views appear as cards, country details on the map as a sheet at the bottom. Medium windows need one row less for the controls.
- The comparison country in planning links is also accepted in lower case (`with=fr`).

### Fixed

- Simulating an item in the flow diagram stopped the rest of the page from updating: the list of changes stayed empty and the SVG and PNG export was disabled. A new check (`tools/check-names.js`) finds this kind of error before publication.

### Removed

- Unused markup and styles of the former toolbar.

## [2.6.0] - 2026-12-23

### Added

- Planning, new topic “Follow-on costs”: official projection of ageing costs to 2070 with sensitivities, damage from greenhouse gases and air pollutants, and the cost of unemployment (benefits, lost taxes, lost value added) with scenarios for a weak economy, recession and AI. Ageing and unemployment can be carried into the debt path.

### Changed

- Debt path: “Include ageing” now uses the Commission's 2024 Ageing Report instead of an own calculation where it covers the country.

## [2.5.0] - 2026-12-23

### Added

- Long series for all 30 countries: economy and government from 1995, social protection from 1990 where published (2,572 dataset-years). Each year is built and checked on its own; `daten/abdeckung.csv` lists 398 gaps with their reasons. Nothing is interpolated.
- Planning view for 30 countries and the EU: public finances with the European Commission forecast, distribution, population and pensions, economy and labour, climate and energy, and a country ranking with CSV export. Tax and spending changes show their static effect on the balance, on VAT burden by income quintile and on the debt ratio to 2050.
- Year selector with previous and next buttons, period selection in the time view, mini chart and full table of all years in the details.
- `python daten/aktualisieren.py [--laden]` fetches, builds and checks the whole data set. `tools/check-planung.js` recomputes the debt path.

### Changed

- Data of a country are loaded when it is selected, so the first load is smaller.
- Time view: stacked columns over the chosen period, newest year first, sum row highlighted and its change coloured like the others; the data status card uses the format of the other cards.
- Uniform table heads, sum rows and column formats in all views; years never break across lines.
- Climate view uses the population projection EUROPOP2025 instead of EUROPOP2023.

### Fixed

- Column headings of the diagram no longer run into each other on narrow phones.
- Share of GDP in a comparison year uses the GDP of that year.

## [2.4.1] - 2026-12-23

### Changed

- Changes are coloured by their effect on the budget balance (green improves, red worsens), not by sign; areas without a fiscal reading stay neutral.

### Fixed

- Phones: no horizontal page overflow in the time view; indicator tiles with label and value together, value table as one card per item, item names above the change bars, charts redrawn on rotation.

## [2.4.0] - 2026-12-23

### Changed

- One ribbon for all window sizes: the views are the tabs, and below them sit named groups (selection, period, content, display, window, export) in a fixed order. The former Home, Display and Data tabs are gone. Zoom, expand/collapse and full screen stay reachable at every width; on phones the same groups form the menu sheet. Indicator cards are evenly sized.

## [2.3.0] - 2026-12-23

### Changed

- Reworked phone layout: one header row, a line showing country, area and year, navigation at the bottom, the item list below the diagram, and a diagram that starts collapsed so that it fits the screen.

## [2.2.0] - 2026-12-22

### Added

- Export of the flow view as CSV, SVG and PNG
- Item list beside the diagram, resizable details panel and status bar on large screens.
- The item list is a tree with expand, collapse and depth buttons; the ribbon wraps on narrow tablets and can be collapsed (Ctrl+F1).
- From 701 px width: a flat ribbon with the tabs Home, Display and Data; on large screens the window height is fixed and
  only the work area scrolls
- Command bar at the bottom on phones, including export.
- The search also finds countries, views and commands; map, chain and climate selectors are in their own ribbon tab.
- Two-tone icons

### Changed

- The app opens with the flow diagram instead of the globe

## [2.1.0] - 2026-12-22

### Added

- World map: tariff rates (applied weighted and simple mean, most-favoured-nation) and import duties, central government
  revenue, expense and debt for up to 160 countries (World Bank), the government debt ratio for 27 countries (Eurostat)
  and life expectancy; the country card shows the applied tariff next to the trade partners

### Changed

- One toolbar above diagram and details: the buttons keep their order and place when full screen is switched on or off
- The legend button is available outside full screen too

## [2.0.0] - 2026-12-22

### Added

- Government finances, economic output and social protection for all 27 EU member states, Norway, Iceland and
  Switzerland from Eurostat, with cross-checks and notes on differences between datasets
- Map: all trade links at once (all, 500 or 100 largest), with highlighting by country

### Changed

- One country menu replaces the switch Austria / Germany / both; the side-by-side comparison is gone
- The newest year with complete data is preselected for each country and breakdown; years without data are disabled


## [1.9.2] - 2026-12-22

### Added

- Goods trade by partner from the IMF (International Trade in Goods by partner country) for countries Eurostat does not
  cover or covers only partly: trade card and flows for 204 instead of 31 countries, with source, scope, currency and
  year; `daten/handel_abdeckung.csv` lists the coverage per country
- Home screen and install icons (Apple touch icon, 192 and 512 px, maskable) and a web app manifest

### Changed

- One border style for all countries; hover, comparison and selection are drawn in a layer above all countries, so
  neighbours no longer cover half of a highlighted border. Small states get a ring at their location
- Missing trade values read “not reported” instead of appearing as zero; small amounts are shown in millions

### Fixed

- Adding to the home screen showed a letter instead of the logo
- A country opened by link did not turn to the front of the globe; high trade arcs were cut off; partner names could overlap

## [1.9.1] - 2026-12-22

### Changed

- One height for all controls (32 px, the size of the header switches); view tabs are a slim bar of their own that
  stays at the top in every view and size, while header, selections and totals scroll away
- Full screen: view tabs, one toolbar row and one legend row; country, area, year and settings open with “Selection”
  on top of the diagram
- Trade connections on the globe redesigned: raised paths, moving light points in the direction of the balance, width
  and opacity by volume, labels for the three largest partners
- Selections that have no effect in a view are hidden instead of greyed out; filter rows follow their content width

### Fixed

- Header buttons could cover the logo and name in narrow windows

## [1.9.0] - 2026-12-22

### Added

- Globe: rotates by itself (manual turning at any time), detail card for the selected country with economic, social,
  public-finance and environmental indicators, and trade flows to the ten largest partners with volumes and customs
  duties (Eurostat `bop_c6_a` and `gov_10a_taxag`, reporting countries only)
- New indicators: greenhouse gases, CO₂ per capita, renewable energy share, export and import ratio (World Bank)

### Changed

- The start page opens the globe with Austria selected; links to other views work as before
- Flow diagrams: the canvas is open in all directions; zooming scales only the diagram, dragging the background moves
  the view, positions and flows can be placed anywhere
- Full screen keeps the navigation bar, so views, country, area and settings stay available

### Fixed

- The area available for dragging became smaller when zooming out
- Climate sliders overflowed in very narrow windows

## [1.8.0] - 2026-12-22

### Added

- New view “Climate”: greenhouse gases by economic activity, domestic source and country of origin, IPAT identity with
  decomposition, and own pathways to 2050 (Eurostat data, rebuilt with `python daten/umwelt.py --laden`)
- The official totals show the simulated value and the difference next to each official figure, updated while a lever
  is moved
- Changed items and flows are marked in the diagram, either in their category colours or coloured green or red by
  their effect on the balance

### Fixed

- Full screen: doubled space between the two toolbar rows; missing icon of the combine button on phones

## [1.7.0] - 2026-12-22

### Added

- Full chain (view "Chain"): industries (NACE, up to A*64) → value added, GDP and generation of income → income by
  institutional sector → levies paid → government revenue → government expenditure (by function or by type), with social
  protection for comparison. Selecting an item shows its parts, totals and links in both directions; every link states
  its type (accounting identity, recorded payment, assigned by definition, indirect, not available)
- Data: Eurostat `nama_10_a64` and further items of `nasa_10_nf_tr`; `daten/kette.py` and `tools/check-kette.js`
  recompute every link that carries an amount
- Scenario levers next to the flow diagram; the percentage levers change the affected items
- Legend entries highlight their flows and follow the selection in the diagram; a click on the background clears both
- Single or marked items and flows can be dragged (mouse, touch, Shift + arrow keys), up to the edge of the diagram;
  a flow is touched and held first
- Clicking a flow opens the same detail and simulation view as clicking its item

### Changed

- The diagram uses the full window width and narrows or widens with the details, also in the country comparison and
  in full screen
- The diagram tools, including zoom, and the official totals stay at the top while scrolling
- Theme switch and language button follow the design of the author's other tools
- World map: rotatable globe by default; the flat map now uses the Natural Earth projection
- Percentage levers show the official base value in euros and the resulting amount

### Fixed

- The chain view stayed at "Loading data" on a first visit
- Focus ring around the diagram after a click on its background (the SVG had become focusable)
- Focus frame around the content area after a key press

## [1.6.0] - 2026-12-22

### Added

- World comparison (view "Map"): countries on a world map or globe, coloured by one of 19 indicators (GDP, GDP per
  capita, also in purchasing power parities and standards, population, social protection and government expenditure
  and revenue, health, education, unemployment, Gini), reference year or latest per country, up to four countries side
  by side with unit, year, status and source, and a ranking
- Data from Eurostat and World Bank, borders from Natural Earth; built and cross-checked by `daten/welt.py`, loaded
  only when the view is opened

## [1.5.1] - 2026-12-22

### Fixed

- Combined view: expanding the levies showed D.21, D.51, D.59 and D.613 at twice their value and dropped the node
  "Taxes". Government revenue now has the same structure and values as in the government view; what sectors pay is a
  column of its own in front of it, and what others than government receive is a separate item. Single views and data
  were not affected
- Combined view: columns are no longer squeezed; the diagram scrolls sideways instead

### Added

- Expenditure by type (ESA 2010) says what it shows and offers a button back to expenditure by function
- `tools/check-model.js` verifies every node value against the source rows, in every expansion, and that the combined
  view matches the government view

## [1.5.0] - 2026-12-22

### Added

- Combine areas: economy, government and social protection can be shown together, in any combination (one country)
- Economy and government form one continuous flow diagram: paying sectors, levy, government and other recipients,
  expenditure
- Seams: each part states what is documented at its interface. Government and social protection have no published link,
  so no band is drawn; comparison values are listed without calculation
- Jump buttons between the parts, one common scale, shared simulation between the combined and the government view

## [1.4.1] - 2026-12-22

### Fixed

- Pinch zoom in the flow diagram: the browser no longer takes over the gesture, the point under the fingers stays
  put and nothing is redrawn until the fingers lift
- Trackpad pinch and Ctrl + wheel zoom smoothly instead of jumping
- Dragging with the mouse works everywhere in the diagram, also vertically

### Changed

- Zoom controls sit at the lower right of the diagram; "Reset" only appears when there is something to reset
- Tablets: comparison year, unit and colouring are behind the settings button; buttons keep their labels in full screen

## [1.4.0] - 2026-12-22

### Added

- Flow diagram: every item except the balance can be raised or lowered in its details (per cent or amount). The
  diagram, the totals and the balance are recalculated at once; official data stay untouched. Changes are kept for
  the browser session, in all views and areas. They are not part of shared links, undo or the time series view
- `tools/check-model.js` checks every expand button and the simulation

### Fixed

- Expand buttons without effect: sub-items of the social protection functions (all expenditure functions on the
  right-hand side) did not appear; neither did German income benefits under an open parent level

## [1.3.1] - 2026-12-22

### Changed

- Scenarios, Germany: individual measures with a published amount (inheritance and property tax, joint income
  splitting, solidarity surcharge, environmentally harmful subsidies, mothers' pension) replace the single slider
  for harmful subsidies. Links that used that slider ignore it

## [1.3.0] - 2026-12-22

### Added

- Scenarios: policy levers for Austria and Germany and their effect on revenue, expenditure and balance of 2024,
  with a shareable link
- Environmental taxes, CO₂ prices and greenhouse gas emissions
- Published estimates of the cost of not acting on climate change

### Changed

- Compact controls on phones, so that the diagram starts much higher up

## [1.2.0] - 2026-12-19

### Added

- Country and area can be switched in full screen
- The card shown when pointing at an item includes its symbol

### Fixed

- Full screen uses the whole width; details open on the right below the toolbar instead of narrowing it

## [1.1.0] - 2026-12-19

### Added

- Germany, social protection 2023: receipts and benefits by scheme and all cross tables, from the Sozialbudget 2024
  (as of May 2025). The app states this older data status wherever it applies
- Germany, social protection 2024: type of benefit by function
- Symbols for the items in diagrams, legends, search and details
- Links to the source code, the issue tracker and the author page
- Source files of the BMAS (data licence dl-de/by-2-0); the data package can be rebuilt from the repository alone

### Changed

- Short addresses such as `/en/economy` or `/de/staat`; only settings that differ from the default are added. Older links still work
- Attribution in the app completed with links to the datasets and the licence

## [1.0.0] - 2026-12-19

First public version.

- Flow diagrams for economic output, general government and social protection in Austria and Germany, 2023–2025
- Expand, collapse, hide, merge, search and focus items; undo and redo; links to the current view
- Country comparison, comparison year, values in billion euros, % of total or % of GDP
- Over time, Bridges (how the three areas fit together), Sources with all cross-checks
- Details with explanations, glossary
- English and German, light and dark theme, keyboard operation, small screens
