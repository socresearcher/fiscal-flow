# Fiscal Flow

Interactive flow diagrams of economic output, public finances and social protection in the 27 EU member states, Norway, Iceland and Switzerland. Series start in 1995 (social protection in 1990) where the offices publish them.

The app shows where public money comes from and what it is used for, and what changes to it would mean.
The diagrams and tables rest on official statistics only: every figure is a published value or a sum or difference of
published values, and gaps are shown as gaps. The planning and scenario views add separate, clearly marked
calculations: official forecasts, assumptions from named studies, and your own assumptions.

## What it shows

| Area | Content |
|---|---|
| Economy | GDP by industry and by type of income; taxes and social contributions by paying and receiving sector (ESA 2010) |
| Government | Revenue and expenditure of general government by type and by function (ESA 2010, COFOG) |
| Social protection | Receipts, schemes and benefits (ESSPROS; Sozialbudget for Germany) |
| Chain | From industries through GDP, income and levies to government revenue and expenditure, each link labelled with its type; 30 countries |
| Map | World comparison of countries on a map or globe, with trade links of one or all countries: GDP, social protection, government finances and more |
| Comparison | Countries side by side with the EU-27 and the OECD average: budget, taxes and contributions, expenditure by function and type, social protection; long series since 1960, 1965 and 1980 |
| Planning | Indicators for 30 countries and the EU: public finances, distribution, population and pensions, economy and labour, prices and purchasing power, climate and energy; price shock scenario from the energy bill to the public budget; follow-on costs of ageing, environmental damage and unemployment with scenarios for recession and AI; European Commission forecast; static effect of tax and spending changes on the balance and on the debt ratio to 2050; country ranking |
| Climate | Greenhouse gases of 30 countries next to population, GDP and energy: IPAT decomposition, emissions by activity, domestic source and country of origin, own pathway to 2050, official climate targets |
| Scenarios | Austria and Germany: policy levers (taxes, CO₂ price, wealth tax, pensions, harmful subsidies, spending) and their static effect on the 2024 budget; environmental taxes and emissions; published estimates of the cost of not acting |

The three areas use different definitions. They are therefore shown as separate diagrams, and the **Bridges** view
explains step by step how their totals relate to each other.

## Use

Online: <https://fiscal-flow.hobersdorfer.workers.dev>

Offline: open `app/index.html` in a browser. No installation, no server, no internet connection needed.

- Click an item for its meaning, values, calculation and sources.
- Use the circle next to an item to expand or collapse it.
- Pick a country, compare two years, or values in billion euros (nominal or at 2025 prices), % of the total and % of GDP.
- Copy a short link to the current view, such as `/en/economy?country=de`, or switch to a table.
- Save diagrams as SVG or PNG and their values as CSV.
- The interface is available in English and German, with a light and a dark theme.

## Structure

```
app/                 the complete app: static files, no libraries, no build step
daten/               build script, explanations, translations and cross-checks of the data package
daten/quellen/       source files of the statistical offices
tools/               checks of the texts, the flow model, the chain and the planning calculations
wrangler.jsonc       optional: hosting on Cloudflare Workers Static Assets
```

File names, code comments and the source language of the texts are German.

`app/` can be served by any static web server. The security headers are in `app/_headers` and the
short addresses in `app/_redirects` (both Cloudflare format). Without these rules, for example in a subfolder, the app
keeps its address after `#`.

## Limits

- The available years and the depth of the breakdown differ by country and year; `daten/abdeckung.csv` lists every gap with its reason.
- Austria and Germany record social protection with different methods; the app names the differences where they matter.
- Values for recent years are partly provisional or estimated and can be revised by the offices.
- The planning and scenario views are static (no behavioural or economic feedback). They are rough calculations, not forecasts.
- This is an independent project, not an official publication and not financial or policy advice.

## Licence

Code: [MIT](LICENSE). Data: terms of Eurostat, the European Commission (AMECO, Weekly Oil Bulletin), the OECD, Statistik Austria, Destatis and BMAS, see [DATA.md](DATA.md).
Other notices: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

---

**Deutsch:** Fiscal Flow zeigt Wirtschaftsleistung, Staatsfinanzen und Sozialschutz in 30 europäischen Staaten als
interaktive Flussdiagramme und als Planungsansicht mit Prognosen, Maßnahmen und Kennzahlen. Zum Starten `app/index.html` öffnen; die Sprache lässt sich oben rechts umstellen.
