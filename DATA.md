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

## Long series (years before 2023)

`python daten/eu27.py --laden` fetches the Eurostat extracts from 1990 on; `daten/bau_lang.py` builds every older year
separately with the same rules as the core years 2023–2025 (retrieved 23 December 2026). A year is only included if its
parts add up to the published totals. Otherwise it stays a gap; `daten/abdeckung.csv` lists all included years and all
gaps with the reason. Last build: 2,572 dataset-years, 398 gaps, 44,992 checks of older years, 0 deviations.

- Economy and government start in 1995 in nearly all countries. Austria: government data from 1996, because the
  national figures for 1995 differ from Eurostat by about EUR 4 billion. Social protection starts in 1990 in many
  countries, later in others (for example Bulgaria 2005, Croatia 2008, Cyprus, Poland and Romania 2000, Germany 1992).
- The depth of a breakdown changes over time. Where a sub-item is missing or negative in a year, only the parent item
  is shown. If the parts of a year do not fit the chosen breakdown, the app switches to a coarser one and says so.
- National statistical offices other than those of Austria and Germany are included through the data they transmit to
  Eurostat, not through their own publications.

## Planning view

| Office | Data | Licence and attribution |
|---|---|---|
| European Commission, Directorate-General for Economic and Financial Affairs | [AMECO](https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en), autumn 2026 forecast (file of 27 November 2026): debt, balance, primary and structural balance, revenue, expenditure, interest, implicit interest rate, GDP, deflators, consumer prices, compensation per employee, social benefits; 1995–2028 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: AMECO, European Commission |
| Eurostat | `gov_10a_taxag`, `gov_10dd_edpt1`, `nama_10_gdp`, `nama_10_pc`, `nama_10_lp_ulc`, `rd_e_gerdtot`, `tipsbp20`, `prc_hicp_aind`, `prc_hicp_ainr`, `irt_lt_mcby_a`, `lfsi_emp_a`, `une_rt_a`, `earn_nt_taxwedge`, `ilc_di01`, `ilc_di11`, `ilc_di12`, `ilc_di12b`, `ilc_di12c`, `ilc_li02`, `ilc_li03`, `ilc_li10`, `ilc_peps01n`, `icw_tax_03`, `icw_tax_06`, `icw_res_02`, `spr_exp_pens`, `demo_pjanind`, `demo_find`, `demo_mlexpec`, `proj_25ndbi`, `sdg_13_10`, `nrg_ind_ren`, `nrg_ind_ei`, `nrg_ind_id`, `env_ac_tax`; retrieved 23 December 2026 | CC BY 4.0. Source: Eurostat |

`python daten/indikatoren.py` builds `app/daten/indikatoren.js` (`--laden` fetches the files again; from AMECO only the
lines used are kept, verbatim). 8,174 checks, 0 deviations; `daten/indikatoren_pruefung.csv` lists 24 differences between
sources that are shown, not adjusted (mainly the EU debt ratio, which AMECO does not adjust for loans between governments).

What is official and what is calculated:

- Published values: solid lines. Commission forecast to 2028: dashed lines. Eurostat population projection
  EUROPOP2025, baseline: labelled as projection.
- Debt ratio after 2028: d(t) = d(t−1) × (1 + i) / (1 + g) − primary balance. The starting values are those of the
  forecast for 2028; interest, growth and primary balance can be changed. This is a calculation, not a forecast.
- Measures: percentage change of a published amount, permanent from 2027, without behavioural change and without
  feedback on growth or interest. General public services (COFOG 01) as a whole cannot be selected because they contain interest.
- Ageing in the debt path: change in public expenditure on pensions, health, long-term care and education since 2028
  according to the Commission's 2024 Ageing Report. Iceland and Switzerland are not covered there; for them (debt path: only
  Iceland) pension expenditure is multiplied by the change in the old-age dependency ratio.
- Distributional effect: only for VAT, from the median burden per income quintile (Eurostat statistics under development,
  2020) and full pass-through. For other measures the app states that comparable data are missing.
- Missing: Switzerland has no AMECO debt forecast, so there is no projection. Structural balance and current account are
  missing for Norway, Iceland and Switzerland; tax burden by quintile for IS, NO, CH (VAT) and IS, NO, CH (direct taxes).

## Prices, real values and price shock

| Office | Data | Licence and attribution |
|---|---|---|
| European Commission | AMECO, autumn 2026 forecast: GDP deflator in national currency and in euros, harmonised and national consumer price index, compensation per employee, social benefits | CC BY 4.0. Source: AMECO, European Commission |
| European Commission, Directorate-General for Energy | [Weekly Oil Bulletin](https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en), price history: Euro-super 95 and diesel with and without taxes, weekly; only these columns are kept | CC BY 4.0 ([legal notice](https://commission.europa.eu/legal-notice_en)). Source: Weekly Oil Bulletin, European Commission |
| Eurostat | `prc_hicp_minr`, `prc_hicp_iw`, `prc_hicp_ainr`, `nrg_pc_202` to `nrg_pc_205`, `hbs_str_t223`, `naio_10_cp16`, `nama_10_gdp`, `gov_10a_taxag`, `gov_10dd_rmd`, `gov_10dd_edpt1`; retrieved 23 December 2026 | CC BY 4.0. Source: Eurostat |

`python daten/preise.py` builds `app/daten/preise.js`: 1,277 checks, 0 deviations; `daten/preise_pruefung.csv` lists 17 notes.
`tools/check-planung.js` recomputes the real values and the scenario independently. The consumer prices of the national offices
(such as Statistics Austria) are used as reported to Eurostat and in AMECO, not from their own publications.

**Real values.** Amount × index of 2025 / index of the year. Shares of the total or of GDP do not change.

- GDP deflator: how much economic output stands behind an amount. Consumer prices (HICP): what households could buy with it.
- All amounts in the app are in euros. For countries with their own currency both indices therefore also contain the change of
  the exchange rate. Growth in real terms is then close to growth in national currency at constant prices.
- Without an index for a year there is no real value; the year stays empty.
- Real GDP growth from the app's values matches the official rate within 0.3 points in 868 of 891 country-years. The other 23
  (BG, HR, LV, NO, IS, CH) differ by up to 3.3 points, probably because the national accounts and AMECO have different data vintages. They
  are printed by `tools/check-planung.js` and not adjusted.

**Price shock.** A static calculation with unchanged quantities; the formulas are at the top of `app/js/preise.js`.

- Official: weights of energy in the HICP, energy purchases by industry (use tables), energy share of consumption by income quintile
  (household budget survey 2020), revenue and expenditure of the latest complete year, debt maturing within a year.
- Own assumptions, all adjustable: price change, pass-through by businesses, wage and benefit adjustment, interest rates, real output.
  Real output is set separately and not derived from the price increase. The app quotes an ECB simulation as orientation.
- Model calculation: consumer prices, business costs, taxes, contributions, public expenditure and nominal GDP. Energy taxes are levied per quantity
  and therefore do not rise with the price. The extra cost of energy counts as a payment abroad.
- The preset “as in 2022” uses the highest annual price increase of household energy in that country and motor fuels of the same year.
- Not included: lower consumption, price caps and relief packages, bracket creep, extra profits of domestic energy producers.
- Missing: use tables for IE, LT, LU, MT, IS, CH (business costs and the government's own energy bill are left out, so inflation is a lower
  bound); household budgets for IT, IS, CH; debt maturity for HU, LU, NO, IS, CH; fuel prices for NO, IS, CH.
- Some industries are confidential in the use tables. A table is used only if at least 95% of energy purchases are published by industry.

## Follow-on costs (part of the planning view)

| Office | Data | Licence and attribution |
|---|---|---|
| European Commission and Ageing Working Group | [2024 Ageing Report](https://economy-finance.ec.europa.eu/publications/2024-ageing-report-economic-and-budgetary-projections-eu-member-states-2022-2070_en), statistical annex: expenditure on pensions, health, long-term care and education, eight sensitivity scenarios, employment, economic old-age dependency; 2022–2070 | CC BY 4.0 |
| European Environment Agency / ETC HE | [Costs of industrial air pollution, technical note](https://www.eea.europa.eu/en/analysis/publications/the-costs-to-health-and-the-environment-from-industrial-air-pollution-in-europe-2024-update), table A1.1: damage per tonne and country (emissions of 2019, prices of 2021) | CC BY |
| Umweltbundesamt (German Environment Agency) | [Handbuch Umweltkosten, Methodenkonvention 4.0](https://www.umweltbundesamt.de/publikationen/handbuch-umweltkosten): climate damage per tonne of CO₂ at 1% and 0% time preference, prices of 2025 | single values quoted with source |
| European Commission | Mourre, Poissonnier, Lausegger (2019), [Discussion Paper 98](https://economy-finance.ec.europa.eu/publications/semi-elasticities-underlying-cyclically-adjusted-budget-balance-update-and-further-analysis_en), table IV.3: semi-elasticities | single values quoted with source |
| International Labour Organization | Gmyrek et al. (2025), [Working Paper 140](https://doi.org/10.54394/HETP0387): exposure of 427 occupations to generative AI | CC BY 4.0, see note |
| Eurostat | `earn_nt_unemtrp`, `earn_nt_net`, `earn_nt_taxwedge`, `lfsi_sla_a`, `lfsa_egai2d`, `une_rt_a_h`, `gov_10a_exp`, `gov_10a_taxag`, `nama_10_gdp`, `nama_10_a10_e`, `nasa_10_nf_tr`, `env_air_gge`, `env_air_emis`, `cli_iad_loss`; retrieved 23 December 2026 | CC BY 4.0. Source: Eurostat |

ILO note: This is an adaptation of a copyrighted work of the International Labour Organization (ILO). This adaptation has
not been prepared, reviewed or endorsed by the ILO and should not be considered an official ILO adaptation. The ILO disclaims
all responsibility for its content and accuracy. Responsibility rests solely with the author(s) of the adaptation.
Adaptation: scores counted and averaged by two-digit ISCO-08 group.

`python daten/folgekosten.py` builds `app/daten/folgekosten.js`: 3,037 checks, 0 deviations; `daten/folgekosten_pruefung.csv`
lists 27 peculiarities of the sources. `tools/check-planung.js` recomputes the model.

- The three areas are defined differently and must not be added up.
- Environment: emissions × damage per tonne. Climate rates are interpolated between the published years, as the source
  prescribes. Greenhouse gases exclude land use. The share of GDP uses GDP in the prices of the cost rate. This is damage to
  society, not government expenditure, so it does not enter the debt path. PM10 is left out because it contains PM2.5.
- Unemployment, per person and year: Eurostat/OECD model case (single, 67% of the average wage). Government loses the gap
  between labour cost and net pay, pays the benefit (net pay − gross pay × (1 − unemployment trap)) and loses VAT on the lost
  income (average ratio of VAT to household consumption). One case stands in for all unemployed people.
- Value added lost: from labour cost (lower) to GDP per person employed (upper). The debt path uses the lower value.
- Scenarios are assumptions. “Recession” repeats the steepest rise of the unemployment rate within five years since the
  start of the series. “AI replaces office work” is a worked example: one in ten jobs in the occupational groups in which
  every occupation is exposed is lost, half of those affected find new work, production is maintained and the wage saved
  becomes profit, taxed at the observed ratio of corporate income tax to operating surplus. Exposure is technical potential, not a
  prediction of job losses.
- Plausibility for Germany: the model gives about EUR 39,500 per person; the Institute for Employment Research (IAB)
  reports about EUR 33,000 (unemployment insurance) and EUR 27,000 (basic income support) for 2024, on a different count.

## Tariffs and central government (world map)

World Bank, World Development Indicators (CC BY 4.0), retrieved 22 December 2026: `TM.TAX.MRCH.WM.AR.ZS`,
`TM.TAX.MRCH.SM.AR.ZS`, `TM.TAX.MRCH.WM.FN.ZS` (computed from UNCTAD TRAINS, latest year 2022), `GC.TAX.IMPT.ZS`,
`GC.TAX.TOTL.GD.ZS`, `GC.XPN.TOTL.GD.ZS`, `GC.DOD.TOTL.GD.ZS`, `SP.DYN.LE00.IN`. Eurostat: `gov_10dd_edpt1` (debt),
`gov_10a_taxag` D.212 (import duties in euros).

The central government series exclude states, municipalities and mostly social security. They are not comparable with
the general government (S.13) figures and are shown as a separate group. Tariffs are averages per importing country;
rates per partner country are not included.

## Other countries (since 2.0.0)

For the other 25 EU member states, Norway, Iceland and Switzerland every value comes from Eurostat (CC BY 4.0, retrieved
22 December 2026): `gov_10a_main`, `gov_10a_taxag`, `gov_10a_exp`, `nama_10_gdp`, `nama_10_a10`, `nasa_10_nf_tr`,
`spr_exp_func`, `spr_exp_type`, `spr_rec_sumt`. `python daten/eu27.py --laden` fetches the extracts
(`daten/quellen/Original/Staat/EU27/`). Austria and Germany keep their national sources.

Definitions and comparability:

- Government: ESA 2010, sector S.13; functions by COFOG. Economy: national accounts, NACE A*10.
- Social protection: ESSPROS. It is **not** the same as COFOG 10, and for Austria (national ESSPROS tables) and Germany
  (social budget) the app shows finer national breakdowns that are not directly comparable item by item.
- Values are in euros as converted by Eurostat for countries with other currencies; exchange rate movements therefore
  affect comparisons over time.
- Eurostat datasets have different vintages. Differences between them are kept, listed in the check log and named in the
  notes of the country. Ireland publishes a statistical discrepancy between the GDP approaches.
- Gaps stay gaps: functions of government mostly end in 2024 and social protection ends in 2024;
  Denmark has revenue by type only up to 2023, Bulgaria sector accounts only up to 2022.
- Scenarios exist only for Austria and Germany. Bridges and the full chain cover all 30 countries (see below).

## Comparison and long series (since 2.8.0)

`python daten/laendervergleich.py` builds `app/daten/laendervergleich.js`; `--laden` fetches the files again. The raw OECD
files are not part of this repository, so run it with `--laden` once.

| Source | Content | Terms |
|---|---|---|
| Eurostat | `gov_10a_main`, `gov_10a_taxag`, `gov_10a_exp`, `spr_exp_func`, `gov_10dd_edpt1`, `nama_10_gdp`, `nama_10_pe`, `prc_ppp_ind_1`; retrieved 23 December 2026 | CC BY 4.0. Source: Eurostat |
| OECD | Revenue Statistics (taxes by type, % of GDP, since 1965), Social Expenditure Database SOCX (since 1980), Government at a Glance, yearly updates (OECD average of government finances and functions); via the public SDMX service, retrieved 23 December 2026 | Reuse with attribution, see [terms](https://www.oecd.org/en/about/terms-conditions.html). |
| European Commission | AMECO, autumn 2026 forecast, observed years only: real GDP, national consumer price index, unemployment rate (from 1960), government debt linked with former definitions (from 1970) | CC BY 4.0. Source: AMECO |

OECD note: This is an adaptation of original works by the OECD. The opinions expressed and arguments employed in this
adaptation should not be reported as representing the official views of the OECD or of its member countries.

- Ratios to GDP and amounts per person are divisions of published values of the same table year. The debt ratio of Eurostat
  is taken as published, because debt is converted at the exchange rate of the end of the year.
- “Adjusted for purchasing power” uses the price level index of GDP (EU-27 = 100).
- The OECD average is the published one and counts every member equally. It is shown only where the OECD uses the same definition; tax types
  and social benefits of the OECD are separate topics, because they differ from ESA 2010 and ESSPROS.
- Without a chosen year, a row uses the latest year for which all countries shown and the EU have a value. If the OECD average is
  older by up to two years, its year is given.
- 5,475 cross-checks. In eight cases for Luxembourg the functions do not add up to the total because Eurostat tables have different
  vintages; for Ireland in 1996 the OECD table itself does not add up. Both are left as published.
- No EU value is shown for the long debt series, because AMECO counts loans between governments in the EU sum.
- German values before 1991 are linked with West German series by the Commission; debt before 1995 uses former definitions.

## Climate view (since 1.8.0, all 30 countries since 2.7.0)

`daten/umwelt.py` builds `app/daten/umwelt.js` and one file per country in `app/daten/umwelt/`. It reads the Eurostat
responses in `daten/quellen/Original/Umwelt/`; `--laden` fetches them again.

| Source | Content | Terms |
|---|---|---|
| Eurostat | `env_ac_ainah_r2` (emissions by economic activity and households), `env_air_gge` (greenhouse gas inventory), `env_ac_ghgfp` (footprint), `nama_10_gdp`, `demo_gind`, `proj_25np` (population projection), `nrg_ind_ei`, `nrg_ind_ren`; retrieved 23 December 2026 | CC BY 4.0. Source: Eurostat |

- Activities and households must add up to the published total, and inventory sources to the national total. The remainder
  of the inventory (indirect CO₂ and emissions not allocated by the source) is shown as a row, not distributed.
- Emissions by activity end in 2023 for Switzerland and in 2024 for Iceland. Iceland has no published footprint.
  For Sweden in 2022, Eurostat does not report about 6 million tonnes from energy by source; the app says so.
- The pathway to 2050 is a calculation from annual rates the user sets, not a forecast.
- Official targets are kept by hand in `daten/klimaziele.json` and were checked against the legal texts on 23 December 2026:
  Regulations (EU) 2021/1119, 2026/667 and 2018/842 as amended by 2023/857 (Annex I), Bundes-Klimaschutzgesetz §§ 3 and 3a
  (DE), Klimaloven § 1 (DK), Klimaatwet art. 2 (NL), Ley 7/2021 art. 3 (ES), Climate Action and Low Carbon Development
  (Amendment) Act 2021 (IE), Klimaloven §§ 2–5 (NO). A mark is drawn only where the base year is 1990 and the scope matches
  the inventory series: Germany without land use, Denmark and the Netherlands with land use. Its height is the inventory
  value of 1990 less the statutory reduction. Other national targets are not covered.

## Bridges between the areas

`daten/ueberleitungen.py` calculates five bridges per country and year from Eurostat `nama_10_gdp`, `nasa_10_nf_tr`,
`gov_10a_main`, `gov_10a_taxag` and the social protection statistics. Amounts are published values or differences of them.
A difference between two tables is shown as a row. A year is left out, with the reason, if values are missing or if subsidies
derived as a difference would be negative (Luxembourg in seven years, Switzerland from 2000, Iceland 2025, Estonia 2003).

## Full chain (since 1.7.0)

Sources: Eurostat `nama_10_a64` (value added B.1g, D.1, D.11 and D.29−D.39 by industry) and `nasa_10_nf_tr` (D.1 and
B.2a3g by sector), retrieved 22 December 2026, CC BY 4.0; all government and social protection values are the same as in
the diagrams. `python daten/kette.py` (8,401 checks) and `node tools/check-kette.js` recompute the structure for
all 30 countries. Bulgaria (from 2023) and Norway have no sector accounts at Eurostat; value added by industry is missing for
Bulgaria and Switzerland in 2025. Where Eurostat tables have different vintages (Bulgaria, Sweden 2025, Norway, Iceland,
Switzerland), the app states the difference. `daten/kette_pruefung.csv` lists the checks with such a difference. Years: 2023–2025.

| Link | Type | Amount shown |
|---|---|---|
| Industry → value added, D.1, D.29−D.39 | identity | published |
| Industry → B.2g + B.3g | identity | calculated: B.1g − D.1 − (D.29 − D.39) |
| D.21 − D.31 → GDP | identity | published; not allocated to industries |
| Operating surplus → sectors | identity (sector accounts) | published per sector |
| D.1 → households and rest of the world | recorded payment | by residence, so not equal to domestic D.1 |
| Industry → sector | not available | none |
| Income of a sector → levies it pays | indirect | none |
| Levy paid → government | recorded payment | government's receipts per levy; not per paying sector |
| Households → D.51A+C1, D.61; corporations → D.51B+C2 | assigned by definition | none |
| Revenue → expenditure | not available (universality of the budget) | none |
| Government expenditure → social protection | not available (different scope) | none |

Sums over industries are checked wherever all parts are published; 104 sums are not checkable (mostly Germany 2025,
where the fine breakdown is not yet published). The stages are not one amount of money passing through and must not be
added up.

## World comparison (since 1.6.0)

| Office | Data | Licence and attribution |
|---|---|---|
| World Bank, World Development Indicators | `NY.GDP.MKTP.CD`, `NY.GDP.PCAP.CD`, `NY.GDP.PCAP.PP.CD`, `SP.POP.TOTL`, `SL.UEM.TOTL.ZS` (ILO modelled), `SI.POV.GINI`, `SH.XPD.CHEX.GD.ZS` (WHO), `SE.XPD.TOTL.GD.ZS` (UNESCO), `EN.GHG.ALL.MT.CE.AR5` and `EN.GHG.CO2.PC.CE.AR5` (EDGAR), `EG.FEC.RNEW.ZS`, `NE.EXP.GNFS.ZS`, `NE.IMP.GNFS.ZS`; updated 16 December 2026, retrieved 22 December 2026 | [CC BY 4.0](https://datacatalog.worldbank.org/public-licenses#cc-by). Source: World Bank |
| Eurostat | `gov_10a_main`, `gov_10a_exp`, `nama_10_pc`, `tps00098`, `spr_exp_type`, `bop_c6_a` (goods and services by partner), `gov_10a_taxag` (D.212 import duties); retrieved 22 December 2026 | CC BY 4.0. Source: Eurostat |
| International Monetary Fund, International Trade in Goods (by partner country) | `IMF.STA:IMTS`, exports FOB and imports CIF in US dollars, 2024–2025; retrieved 22 December 2026. Only an extract is published (world total and ten largest partners per country, rounded to 0.1 million) | [IMF copyright and usage](https://www.imf.org/en/about/copyright-and-terms). Source: International Monetary Fund, International Trade in Goods (by partner country), https://data.imf.org/en/datasets/IMF.STA:IMTS |
| Natural Earth | `ne_110m_admin_0_countries`; retrieved 22 December 2026, coordinates rounded to 0.1 degree, Antarctica removed | [Public domain](https://www.naturalearthdata.com/about/terms-of-use/) |

The raw files are in `daten/quellen/Original/Welt/`, unchanged. `python daten/welt.py` builds `app/daten/welt.js` and
`karte.js` (`--laden` fetches the files again). Version 1.6.0: 1,693 checks, 0 deviations (value ranges, and Austria and
Germany government expenditure equal to the government diagram).

Trade by partner: Eurostat (goods and services, euros) is used for its reporting countries where it covers the major
partners; where two or more of a country's ten largest goods partners are missing there, and for all other countries,
the IMF extract (goods only, US dollars) is used. The two are never combined. `daten/handel_abdeckung.csv` lists
source, year and totals per country; countries without data are marked as such, not as zero.

How to read the comparison:

- Each indicator has one source and one unit. Values of different currencies or price bases are never combined, and
  nothing is converted, estimated or extrapolated.
- US dollar values are at current exchange rates. PPP values (World Bank) and PPS values (Eurostat) adjust price levels
  but not inflation; they are not comparable with each other.
- Government and social protection indicators cover only countries reporting to Eurostat. Social protection (ESSPROS)
  is not a part of government expenditure.
- World Bank GDP and GDP per capita times population contradict each other by more than 1% for Cyprus, Liechtenstein,
  Morocco, Monaco, Russia, Tanzania and Ukraine (differing territorial or population coverage). The values are shown as
  published and marked "source inconsistent".
- Trade values are goods and services of the balance of payments as reported by the country itself; mirror values of
  the partner can differ. Customs duties exist only as a total per country (general government and EU), not per partner,
  and are not assigned to individual flows. Arcs on the globe connect country centres and are not transport routes.
- The borders are a simplified, de facto representation and no statement on territorial claims.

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

`python daten/aktualisieren.py` builds everything and runs all checks (Node.js needed for the checks); with `--laden` it
fetches Eurostat, AMECO, World Bank and Natural Earth first. The national tables and the IMF trade data are added by
hand. Single steps: `python daten/bauen.py` and, for the scenario view, `python daten/szenarien.py`. The source files are in `daten/quellen/`; another folder can be given with
`--quellen <folder>`.

The build writes `app/daten/` and `daten/pruefprotokoll.csv`. It stops if a cross-check deviates or if a text has no
English version. Version 1.5.1: 596 cross-checks, 0 deviations.

## Known gaps

- Austria, social protection: receipts for 2025 were not published at the time of retrieval.
- Germany, social protection 2023: the cross tables come from the Sozialbudget 2024 (as of May 2025). Its totals are 0.3%
  (benefits) and 0.4% (financing) below the 2023 totals in the Sozialbudget 2025. Both versions are never mixed in one
  diagram, and the app shows a note.
- Provisional and estimated values are marked in the app. They can change with later revisions.

## Combined view: what is linked and what is not (since 1.5.0)

The combined view adds no data. It rearranges rows of the existing tables; `node tools/check-model.js` verifies this.

| Interface | Status |
|---|---|
| Economy → government, D.2, D.5, D.61 | Linked. Sector accounts (nasa_10_nf_tr) and government revenue (gov_10a_main) agree up to source rounding. |
| Paying sector → government | Not published per sector. The diagram runs sector → levy → government or other recipients; it never assigns a share of one sector to government. |
| Other government revenue (P.11–P.131, D.4, transfers, D.91) | No paying sector published; the flows start at the type of revenue. |
| GDP production and income distribution → paying sectors | No published key. Not linked. |
| Government → social protection | Different statistics and scope (ESSPROS, German social budget). Not linked; values are shown side by side and are not added or reconciled. |

The column "Paid" shows what all sectors pay per levy (D.2, D.5, D.61). Government revenue follows as its own column, with
the same structure and values as in the government view; the part received by others than government leads to a separate
item and is not part of government revenue (changed in 1.5.1).

## Expenditure: by function and by type

Government expenditure appears in two breakdowns of the same total: by function (COFOG: education, defence, public order
and so on) and by type (ESA 2010 economic categories: compensation of employees D.1, intermediate consumption P.2,
property income D.4, mainly interest, and so on). D.1 and D.4 paid are expenditure items; D.4 received is revenue. The
two breakdowns are never mixed, and their totals agree for both countries in all three years.

Checks at the economy–government interface, EUR million (paid − government − others is source rounding; the last column compares government accounts with the sector accounts):

| Country | Year | Levy | Paid by sectors | To government | To others | Paid − distributed | Government accounts − sector accounts |
|---|---|---|---:|---:|---:|---:|---:|
| AT | 2023 | D2 | 66,333 | 65,458 | 875 | -0.1 | 0.1 |
| AT | 2023 | D5 | 66,228 | 66,028 | 200 | -0.4 | 0.4 |
| AT | 2023 | D61 | 79,803 | 73,258 | 6,546 | -0.5 | 0.5 |
| AT | 2024 | D2 | 67,959 | 67,446 | 514 | -0.6 | -0.4 |
| AT | 2024 | D5 | 69,500 | 69,304 | 196 | 0.4 | -0.4 |
| AT | 2024 | D61 | 85,929 | 78,991 | 6,937 | 0.8 | 0.2 |
| AT | 2025 | D2 | 72,666 | 71,993 | 673 | 0.3 | -0.3 |
| AT | 2025 | D5 | 71,728 | 71,524 | 204 | -0.2 | 0.2 |
| AT | 2025 | D61 | 90,651 | 83,119 | 7,532 | -0.4 | 0.4 |
| DE | 2023 | D2 | 437,066 | 428,790 | 8,276 | 0.0 | 0.0 |
| DE | 2023 | D5 | 534,776 | 534,052 | 724 | 0.0 | 0.0 |
| DE | 2023 | D61 | 875,787 | 710,845 | 164,942 | 0.0 | 0.0 |
| DE | 2024 | D2 | 449,220 | 443,702 | 5,518 | 0.0 | 0.0 |
| DE | 2024 | D5 | 554,208 | 553,452 | 756 | 0.0 | 0.0 |
| DE | 2024 | D61 | 927,497 | 756,749 | 170,748 | 0.0 | 0.0 |
| DE | 2025 | D2 | 465,847 | 459,921 | 5,926 | 0.0 | 0.0 |
| DE | 2025 | D5 | 572,411 | 571,625 | 786 | 0.0 | 0.0 |
| DE | 2025 | D61 | 998,164 | 823,069 | 175,095 | 0.0 | 0.0 |
