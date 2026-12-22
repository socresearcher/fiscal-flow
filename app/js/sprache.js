/* Sprache der Oberfläche und des Datenpakets (Englisch als Standard, Deutsch als Quellsprache).

   Oberfläche:  FF.t("Deutscher Text mit {platz}", { platz }) liefert den Text in der gewählten Sprache; EN unten
                ordnet jedem deutschen Text die englische Fassung zu. Fehlt eine, bleibt der deutsche Text stehen
                und wird in FF.sprache.fehlend vermerkt (tools/check-texts.js prüft das).
   Daten:       window.FISKAL_EN (daten/texte-en.js, erzeugt von bauen.py) ordnet die Anzeigetexte des Datenpakets zu.
                Die Texte werden an Ort und Stelle ausgetauscht; die deutschen Originale bleiben gemerkt.
                Welche Felder Texte sind, steht hier und in bauen.py gleich.
   Markup:      data-t (Text), data-t-title, data-t-label (aria-label), data-t-platz (placeholder) nennen den deutschen Text. */
(function (FF) {
  "use strict";
  const EN = {
    // Simulation im Flussdiagramm
    "In den Details einer Position lässt sich ihr Betrag ändern: eine Simulation, die bis zum Schließen der Sitzung bleibt.": "The details of an item let you change its amount: a simulation that lasts until the session is closed.",
    "Simulation": "Simulation",
    "Änderung in Prozent": "Change in per cent",
    "Prozent (auch über 100)": "Per cent (may exceed 100)",
    "Betrag {jahr} in Mio. €": "Amount {jahr} in € million",
    "Amtlich: {wert}": "Official: {wert}",
    "Simulation: {wert}": "Simulation: {wert}",
    "Eigene Änderung: {p}": "Your change: {p}",
    "Amtlichen Wert herstellen": "Restore official value",
    "Gerechnet wird statisch, für alle Jahre mit demselben Prozentsatz. Die Änderungen bleiben für diese Browser-Sitzung erhalten.": "Static calculation, with the same percentage for all years. Changes are kept for this browser session.",
    "Der Saldo lässt sich nicht direkt ändern: Er ergibt sich aus den Änderungen an Einnahmen und Ausgaben.": "The balance cannot be changed directly: it results from the changes to revenue and expenditure.",
    "Verbinden": "Combine",
    "an andere Empfänger": "to other recipients",
    "Bereiche verbinden: nur für ein Land": "Combining areas works for one country only",
    "Wieder nur einen Bereich zeigen": "Show a single area again",
    "Bereiche verbinden: mehrere gemeinsam zeigen": "Combine areas: show several together",
    "Zu einem Teil springen": "Jump to part",
    "Wirtschaft und Staat": "Economy and government",
    "Staat und andere Empfänger": "Government and other recipients",
    "Empfänger": "Recipients",
    "Sektoren → {kette}": "Sectors → {kette}",
    "nicht veröffentlicht": "not published",
    "Wirtschaft → Staat: durchgängig belegt für D.2, D.5 und D.61": "Economy → government: documented throughout for D.2, D.5 and D.61",
    "Die zweite Spalte zeigt, was die Sektoren je Abgabe zahlen. Was der Staat davon erhält, führt in seine Einnahmen, gegliedert wie in der Staatsansicht; der Rest geht an andere Empfänger. Welcher Sektor welchen Teil an den Staat zahlt, veröffentlichen die Quellen nicht. Andere Einnahmen des Staates haben keinen zahlenden Sektor und beginnen erst bei der Einnahmeart.": "The second column shows what the sectors pay per levy. What government receives of it leads into its revenue, broken down as in the government view; the rest goes to other recipients. The sources do not publish which sector pays which part to government. Other government revenue has no paying sector and starts at the type of revenue.",
    "Abgabe": "Levy",
    "Gezahlte Abgaben": "Levies paid",
    "Gezahlt": "Paid",
    "{name}, gezahlt": "{name}, paid",
    "Ausgabenarten (ESVG 2010): wofür der Staat wirtschaftlich zahlt, etwa Arbeitnehmerentgelt oder Vermögenseinkommen (vor allem Zinsen). Bildung, Verteidigung und öffentliche Sicherheit zeigt die Gliederung nach Aufgabenbereichen.": "Expenditure by type (ESA 2010): what government pays in economic terms, such as compensation of employees or property income (mainly interest). Education, defence and public order are shown in the breakdown by function.",
    "Nach Aufgabenbereichen zeigen": "Show by function",
    "Flüsse dieser Kategorie hervorheben": "Highlight the flows of this category",
    "{neu} ({p} %)": "{neu} ({p}%)",
    "Ausgangswert {jahr}: {betrag} ({quote} des BIP). Regler: {von} bis {bis}.": "Base value {jahr}: {betrag} ({quote} of GDP). Slider: {von} to {bis}.",
    "Zusätzliches Aufkommen gegenüber heute: 0 bedeutet geltendes Recht.": "Additional revenue compared with today: 0 means current law.",
    "Die Prozentregler verändern die Positionen im Diagramm. Vermögensteuer, CO₂, Investitionen, Einzelmaßnahmen und Pensionsalter haben keine eigene Position: Sie wirken nur im Ergebnis hier. Gerechnet wird statisch auf dem Stand {jahr}.": "The percentage sliders change the items in the diagram. Wealth tax, CO₂, investment, individual measures and retirement age have no item of their own: they only affect the result shown here. The calculation is static, based on {jahr}.",
    "Szenario-Regler neben dem Diagramm zeigen": "Show scenario levers next to the diagram",
    "Jahr auf {jahr} gestellt: Darauf beruhen die Ausgangswerte der Szenarien.": "Year set to {jahr}: the base values of the scenarios refer to it.",
    "Ausgewählt: {name}. Die Details sind durch die Szenarien verdeckt.": "Selected: {name}. The details are hidden behind the scenarios.",
    "Details zeigen": "Show details",
    "Gewählter Fluss: {von} → {nach}: {wert}": "Selected flow: {von} → {nach}: {wert}",
    "Das Diagramm zeigt Ausgabenarten: Die Ausgabenregler wirken darin nur in der Gliederung nach Aufgabenbereichen.": "The diagram shows types of expenditure: the spending sliders only take effect in the breakdown by function.",
    "Gesamtkette: vom Wirtschaftsbereich bis zur Staatsausgabe": "Full chain: from industry to government expenditure",
    "Kette": "Chain",
    "Die Kette umfasst alle Bereiche": "The chain covers all areas",
    "Rechnerisch (Identität)": "Accounting identity",
    "Teil derselben Größe in der Volkswirtschaftlichen Gesamtrechnung. Kein Geld, das weitergeleitet wird.": "Part of the same aggregate in the national accounts. Not money that is passed on.",
    "Zahlungsstrom (gebucht)": "Payment (as recorded)",
    "In den amtlichen Konten als Zahlung zwischen diesen beiden Seiten gebucht.": "Recorded in the official accounts as a payment between these two sides.",
    "Zuordnung nach Definition": "Assigned by definition",
    "Die Abgrenzung der Position sagt, wer zahlt. Ein Betrag je Zahlergruppe ist damit nicht zwingend veröffentlicht.": "The definition of the item says who pays. An amount per group of payers is not necessarily published.",
    "Indirekt, nicht aufteilbar": "Indirect, not divisible",
    "Sachlich verbunden, aber die Statistik teilt den Betrag nicht zu.": "Related in substance, but the statistics do not allocate the amount.",
    "Nicht verfügbar": "Not available",
    "Es gibt keine veröffentlichte Zuordnung. Es wird keine geschätzt.": "No allocation is published. None is estimated.",
    "Wirtschaftsbereiche": "Industries",
    "Bruttowertschöpfung je Bereich (NACE Rev. 2)": "Gross value added by industry (NACE Rev. 2)",
    "BIP und Einkommensentstehung": "GDP and generation of income",
    "Zwei Rechenwege zum selben BIP: nicht addieren": "Two ways of arriving at the same GDP: do not add",
    "Einkommen je Sektor": "Income by sector",
    "Wer die Einkommen erhält (Sektorkonten)": "Who receives the income (sector accounts)",
    "D.2, D.5 und D.61 nach zahlendem Sektor": "D.2, D.5 and D.61 by paying sector",
    "Staatseinnahmen": "Government revenue",
    "Gesamtstaat S.13": "General government S.13",
    "Staatsausgaben": "Government expenditure",
    "Nach Aufgabenbereich (COFOG) oder nach Art": "By function (COFOG) or by type",
    "Eigene Statistik, nur zum Vergleich": "Separate statistics, for comparison only",
    "Bruttowertschöpfung: Produktionswert minus Vorleistungen dieses Bereichs.": "Gross value added: output minus intermediate consumption of this industry.",
    "Bruttoinlandsprodukt (BIP)": "Gross domestic product (GDP)",
    "BIP = Bruttowertschöpfung + Gütersteuern − Gütersubventionen.": "GDP = gross value added + taxes on products − subsidies on products.",
    "Bruttowertschöpfung aller Bereiche": "Gross value added, all industries",
    "Summe der Wertschöpfung aller Wirtschaftsbereiche.": "Sum of the value added of all industries.",
    "Gütersteuern (D.21)": "Taxes on products (D.21)",
    "abzüglich Gütersubventionen (D.31)": "less subsidies on products (D.31)",
    "Wird vom BIP abgezogen.": "Deducted from GDP.",
    "Arbeitnehmerentgelt (D.1)": "Compensation of employees (D.1)",
    "Bruttolöhne und -gehälter (D.11)": "Wages and salaries (D.11)",
    "Sozialbeiträge der Arbeitgeber (D.12)": "Employers' social contributions (D.12)",
    "D.1 minus D.11, einschließlich unterstellter Beiträge und Beiträgen an nichtstaatliche Systeme.": "D.1 minus D.11, including imputed contributions and contributions to non-government schemes.",
    "Betriebsüberschuss und Selbstständigeneinkommen (B.2g + B.3g)": "Operating surplus and mixed income (B.2g + B.3g)",
    "Produktions- und Importabgaben abzüglich Subventionen (D.2 − D.3)": "Taxes on production and imports less subsidies (D.2 − D.3)",
    "Saldo aus allen Produktions- und Importabgaben und allen Subventionen.": "Balance of all taxes on production and imports and all subsidies.",
    "Verteilungsrechnung: D.1 + B.2a3g + (D.2 − D.3) = BIP": "Income approach: D.1 + B.2a3g + (D.2 − D.3) = GDP",
    "Arbeitnehmerentgelt dieses Bereichs": "Compensation of employees in this industry",
    "B.1g − D.1 − (D.29 − D.39) dieses Bereichs, berechnet": "B.1g − D.1 − (D.29 − D.39) of this industry, calculated",
    "nur sonstige Produktionsabgaben abzüglich Subventionen (D.29 − D.39); Gütersteuern sind keinem Bereich zugeordnet": "only other taxes less subsidies on production (D.29 − D.39); taxes on products are not allocated to industries",
    "Überschüsse und Selbstständigeneinkommen (B.2g + B.3g)": "Operating surplus and mixed income (B.2g + B.3g)",
    "Empfangenes Arbeitnehmerentgelt (D.1)": "Compensation of employees received (D.1)",
    "Nach Wohnsitz der Empfänger; enthält Grenzgänger und ist deshalb nicht gleich dem im Inland entstandenen D.1.": "By residence of the recipients; includes cross-border workers and therefore differs from D.1 generated domestically.",
    "Anteil des Sektors am Betriebsüberschuss aller Bereiche": "The sector's share of the operating surplus of all industries",
    "Empfangen nach Wohnsitz; grenzüberschreitende Entgelte eingeschlossen": "Received by residence; cross-border pay included",
    "Welcher Sektor die Einkommen eines Bereichs erhält, ist hier nicht veröffentlicht.": "Which sector receives the income of an industry is not published here.",
    "Derselbe Sektor. Aus welchem Einkommen er zahlt, ist nicht veröffentlicht.": "The same sector. From which income it pays is not published.",
    "D.2 ist der Abgabenteil von D.2 − D.3 (alle Empfänger, auch EU)": "D.2 is the tax part of D.2 − D.3 (all recipients, including the EU)",
    "Arbeitgeberbeiträge sind ein Teil der Sozialbeiträge; D.12 und D.61 sind verschieden abgegrenzt.": "Employers' contributions are part of social contributions; D.12 and D.61 are delimited differently.",
    "Lohnsteuer wird aus Arbeitsentgelten gezahlt; die Konten weisen sie nicht getrennt nach Einkommensart aus.": "Wage tax is paid out of pay; the accounts do not show it by type of income.",
    "Gewinn- und Einkommensteuern auf Überschüsse sind nicht getrennt nach Einkommensart veröffentlicht.": "Profit and income taxes on surpluses are not published by type of income.",
    "Davon erhält der Staat; der Rest geht an andere Empfänger (EU, Sozialsysteme außerhalb des Staates u. a.).": "The part government receives; the rest goes to others (EU, social schemes outside government and more).",
    "Wie viel dieses Sektors beim Staat ankommt, ist nicht veröffentlicht.": "How much of this sector's payment reaches government is not published.",
    "D.51A + D.51C1: Steuern auf Einkommen der privaten Haushalte": "D.51A + D.51C1: taxes on income of households",
    "D.51B + D.51C2: Steuern auf Gewinne der Kapitalgesellschaften": "D.51B + D.51C2: taxes on profits of corporations",
    "Im ESVG werden alle Sozialbeiträge als Zahlung der privaten Haushalte gebucht.": "ESA records all social contributions as paid by households.",
    "Tatsächliche Arbeitgeberbeiträge an den Staat sind in D.12 enthalten.": "Actual employers' contributions to government are included in D.12.",
    "Anteil des Staates an den Gütersteuern im BIP; der Rest geht an die EU.": "Government's share of the taxes on products in GDP; the rest goes to the EU.",
    "Sonstige Produktionsabgaben an den Staat sind in D.2 − D.3 enthalten.": "Other taxes on production paid to government are included in D.2 − D.3.",
    "Gesamtdeckung: Einnahmen fließen in den Haushalt. Keine Statistik ordnet eine Einnahme einer Ausgabe zu.": "Universality: revenue goes into the budget. No statistics allocate revenue to expenditure.",
    "Löhne des Staates sind Teil der Arbeitnehmerentgelte (im Bereich öffentliche Verwaltung, Erziehung, Gesundheit und weiteren).": "Government pay is part of compensation of employees (in public administration, education, health and other industries).",
    "Subventionen des Staates sind Teil von D.3; dazu kommen Subventionen der EU.": "Government subsidies are part of D.3, which also includes EU subsidies.",
    "Andere Abgrenzung (auch außerhalb des Staates): nicht verknüpft, nicht addieren.": "Different scope (also outside government): not linked, do not add.",
    "{name}: zuklappen": "{name}: collapse",
    "{name}: Teilpositionen zeigen": "{name}: show sub-items",
    "Eine Position antippen: Teile, Summen und Verbindungen erscheinen hier und werden in den Stufen markiert. Die Kette lässt sich in beide Richtungen verfolgen.": "Tap an item: its parts, totals and links appear here and are marked in the stages. The chain can be followed in both directions.",
    "Auswahl aufheben": "Clear selection",
    "Kennung": "ID",
    "Euro, jeweilige Preise": "euro, current prices",
    "Gehört zu": "Part of",
    "Besteht aus": "Consists of",
    "Kommt von / hängt zusammen mit (davor)": "Comes from / related (before)",
    "Führt zu / hängt zusammen mit (danach)": "Leads to / related (after)",
    "{n} Positionen": "{n} items",
    "{a} Wertschöpfung = {b} Arbeitnehmerentgelt + {c} Überschüsse und Selbstständigeneinkommen + {d} sonstige Produktionsabgaben abzüglich Subventionen": "{a} value added = {b} compensation of employees + {c} operating surplus and mixed income + {d} other taxes less subsidies on production",
    "Für diesen Bereich und dieses Jahr ist die Einkommensaufteilung nicht vollständig veröffentlicht.": "The income breakdown for this industry and year is not fully published.",
    "nach Aufgabenbereichen": "by function",
    "nach Ausgabenarten": "by type",
    "Gesamtkette {land} {jahr}": "Full chain {land} {jahr}",
    "Die Stufen sind keine durchlaufende Geldmenge: BIP-Bestandteile werden nicht an den Staat weitergeleitet, und Spalten dürfen nicht addiert werden. Jede Verbindung nennt ihre Art.": "The stages are not one sum of money passing through: GDP components are not handed on to government, and columns must not be added. Every link states its type.",
    "Entstehung": "Output",
    "Einkommen (Verteilung)": "Income",
    "Daten werden geladen …": "Loading data …",
    "Die Daten konnten nicht geladen werden. Seite neu laden.": "The data could not be loaded. Reload the page.",
    "Weltvergleich: Länder auf der Karte": "World comparison: countries on a map",
    "Karte": "Map",
    "Der Weltvergleich hat eigene Auswahlfelder": "The world comparison has its own selectors",
    "Gesundheit, Bildung, Arbeit": "Health, education, work",
    "Mrd. US-$": "US$ bn",
    "US-$": "US$",
    "intern. $ (KKP)": "int. $ (PPP)",
    "KKS": "PPS",
    "Mio. Personen": "million persons",
    "%": "%",
    "Index 0–100": "index 0–100",
    "vorläufig": "provisional",
    "geschätzt": "estimated",
    "Reihenbruch": "break in series",
    "abweichende Definition": "definition differs",
    "unsicher": "low reliability",
    "Europäische Union (27)": "European Union (27)",
    "Weltkarte: {name}. Die Werte stehen auch in der Rangliste darunter.": "World map: {name}. The values are also listed in the ranking below.",
    "keine Daten": "no data",
    "Nach Westen drehen": "Turn west",
    "Nach Osten drehen": "Turn east",
    "Europa": "Europe",
    "Auf Europa zoomen": "Zoom to Europe",
    "Welt": "World",
    "Ganze Welt": "Whole world",
    "Weltbank": "World Bank",
    "Ländervergleich": "Country comparison",
    "Land auf der Karte antippen oder oben hinzufügen: bis zu vier nebeneinander.": "Tap a country on the map or add it above: up to four side by side.",
    "{name} aus dem Vergleich nehmen": "Remove {name} from the comparison",
    "Kennzahl": "Indicator",
    "Quelle uneinheitlich": "source inconsistent",
    "„–“: für dieses Land und Jahr nicht veröffentlicht. Nichts wird geschätzt oder fortgeschrieben. Abrufstand {datum}.": "“–”: not published for this country and year. Nothing is estimated or extrapolated. Retrieved {datum}.",
    "Rangliste: {n} Länder mit Daten": "Ranking: {n} countries with data",
    "Bezugsjahr": "Reference year",
    "je Land neuestes": "latest per country",
    "Globus": "Globe",
    "Land hinzufügen": "Add country",
    "wählen …": "choose …",
    "Die Länder zeigen verschiedene Jahre. Vor einem Vergleich die Jahresangabe prüfen.": "Countries show different years. Check the year before comparing.",
    "Für dieses Jahr sind keine Werte veröffentlicht. Anderes Jahr wählen.": "No values are published for this year. Choose another year.",
    "Grenzen: Natural Earth (gemeinfrei), vereinfacht; keine Aussage zu völkerrechtlichen Ansprüchen. Kleinstaaten fehlen auf der Karte, stehen aber in Auswahl und Rangliste.": "Borders: Natural Earth (public domain), simplified; no statement on territorial claims. Small states are missing on the map but listed in the selector and ranking.",
    "Kartendaten werden geladen …": "Loading map data …",
    "Die Kartendaten konnten nicht geladen werden. Seite neu laden.": "The map data could not be loaded. Reload the page.",
    "gezahlt": "paid",
    "an den Staat": "to government",
    "an andere": "to others",
    "Rundungsdifferenz": "Rounding difference",
    "Entstehung und Verteilung des BIP lassen sich nicht anschließen: Kein Schlüssel führt vom Einkommen zum zahlenden Sektor.": "Production and distribution of GDP cannot be attached: nothing published leads from income to the paying sector.",
    "BIP-Diagramm öffnen": "Open GDP diagram",
    "Nahtstelle zum Sozialschutz: keine belegte Verbindung": "Seam to social protection: no documented link",
    "Die Sozialschutzstatistik grenzt anders ab als der Staatshaushalt. Kein veröffentlichter Wert führt von einer Position des Staates in dieses Diagramm, deshalb gibt es kein Band. Die Werte nicht addieren.": "Social protection statistics are defined differently from government accounts. No published value leads from a government item into this diagram, so there is no band. Do not add the values up.",
    "Zum Vergleich, keine Rechnung": "For comparison, not a calculation",
    "Warum? Zur Überleitung": "Why? Open the bridge",
    "Gliederung Sozialschutz": "Social protection breakdown",
    "{bereich}: eigene Darstellung ohne Band zu den anderen Teilen": "{bereich}: shown on its own, without bands to the other parts",
    "Zwischen diesem Bereich und den anderen gewählten Bereichen gibt es keinen veröffentlichten Übergang.": "There is no published link between this area and the other selected areas.",
    "Simulation aktiv": "Simulation active",
    "Der Zeitverlauf zeigt weiterhin die amtlichen Werte.": "The time series still shows the official values.",
    "Das Diagramm zeigt geänderte Werte. Die amtlichen Daten bleiben unverändert.": "The diagram shows changed values. The official data remain untouched.",
    "Alle Änderungen verwerfen": "Discard all changes",
    "Zuflüsse": "Inflows",
    "Abflüsse": "Outflows",
    "amtlich {wert}": "official {wert}",
    "Änderung zurücknehmen: {name}": "Undo change: {name}",
    "{n} Änderung(en) betreffen eine Gliederung, die dieses Diagramm nicht enthält. Sie bleiben gespeichert.": "{n} change(s) concern a breakdown this diagram does not contain. They remain saved.",
    "{n} weitere Änderung(en) in anderen Bereichen oder Ländern sind gespeichert.": "{n} more change(s) in other areas or countries are saved.",
    // Szenarien
    "Szenarien: Stellschrauben und ihre Wirkung": "Scenarios: policy levers and their effect",
    "Szenarien": "Scenarios",
    "Szenarien rechnen den Staatshaushalt": "Scenarios calculate the government budget",
    "Stellschrauben drehen und sehen, was sie im Staatshaushalt {jahr} ausgemacht hätten. Gerechnet wird statisch: ohne Ausweichverhalten und Folgen für die Wirtschaft. Das ist eine Überschlagsrechnung, keine Prognose.": "Move the levers and see what they would have meant for the {jahr} government budget. The calculation is static: no avoidance behaviour and no effects on the economy. It is a rough calculation, not a forecast.",
    "Stellschrauben zurücksetzen": "Reset levers",
    "Lohn- und Einkommensteuer": "Wage and income tax",
    "Körperschaftsteuer": "Corporate income tax",
    "Mehrwertsteuer": "Value added tax",
    "Verbrauchsteuern (u. a. Energie, Tabak)": "Excise duties (energy, tobacco and others)",
    "Sozialbeiträge (Arbeitgeber und Beschäftigte)": "Social contributions (employers and employees)",
    "Gesundheit": "Health",
    "Bildung": "Education",
    "Soziale Sicherung (inkl. Pensionen und Renten)": "Social protection (incl. pensions)",
    "Verteidigung": "Defence",
    "Vermögen und Erbschaften": "Wealth and inheritance",
    "Klimaschädliche Förderungen abbauen": "Remove climate-harmful support",
    "Weitere Steuern": "Other taxes",
    "Pensionen": "Pensions",
    "Vermögensteuer": "Net wealth tax",
    "Zusätzliche Investitionen in die Wende": "Additional transition investment",
    "CO₂-Preis Verkehr und Gebäude": "CO₂ price on transport and buildings",
    "Rückverteilung der CO₂-Mehreinnahmen": "Paying back extra CO₂ revenue",
    "{von} bis {bis}": "{von} to {bis}",
    "Saldo im Szenario: {saldo} ({quote} des BIP)": "Scenario balance: {saldo} ({quote} of GDP)",
    "Staatshaushalt {jahr}": "Government budget {jahr}",
    "Amtlich": "Official",
    "Szenario": "Scenario",
    "Änderung": "Change",
    "Einnahmen": "Revenue",
    "Ausgaben": "Expenditure",
    "Saldo in % des BIP": "Balance in % of GDP",
    "Punkte": "points",
    "Defizit innerhalb des EU-Referenzwerts von 3 % des BIP.": "Deficit within the EU reference value of 3% of GDP.",
    "Ob der EU-Referenzwert von 3 % des BIP eingehalten wird, hängt von der Spanne ab.": "Whether the EU reference value of 3% of GDP is met depends on where in the range it falls.",
    "Defizit über dem EU-Referenzwert von 3 % des BIP: Dafür fehlen {betrag}.": "Deficit above the EU reference value of 3% of GDP: {betrag} short.",
    "Im Saldo, aber weder Einnahmen noch Ausgaben zugeordnet: {betrag}.": "In the balance but assigned to neither revenue nor expenditure: {betrag}.",
    "Wirkung der einzelnen Änderungen auf den Saldo": "Effect of each change on the balance",
    "Noch nichts verändert.": "Nothing changed yet.",
    "{betrag} je Jahr": "{betrag} a year",
    "Basis {jahr}: {preis} € je Tonne auf rund {menge} Mio. Tonnen.": "Base {jahr}: €{preis} per tonne on about {menge} million tonnes.",
    "Preis je Tonne CO₂": "Price per tonne of CO₂",
    "Eigene Annahme: Rückgang der Emissionsmenge": "Your assumption: fall in emissions",
    "Mehreinnahmen an Haushalte zurückgeben": "Pay extra revenue back to households",
    "Steuern und Beiträge": "Taxes and contributions",
    "Aufkommen einer Vermögensteuer": "Revenue from a net wealth tax",
    "{betrag}: {name}": "{betrag}: {name}",
    "nicht umsetzen": "do not implement",
    "Wirkung im Jahr {jahr}: {betrag}": "Effect in {jahr}: {betrag}",
    "Umweltsteuern, CO₂-Preise und Emissionen": "Environmental taxes, CO₂ prices and emissions",
    "Umweltsteuern sind in den Staatseinnahmen enthalten; sie kommen nicht hinzu.": "Environmental taxes are part of government revenue; they do not come on top.",
    "Energiesteuern": "Energy taxes",
    "Verkehrssteuern": "Transport taxes",
    "Umweltverschmutzung und Ressourcen": "Pollution and resources",
    "Umweltsteuern zusammen": "Environmental taxes total",
    "Anteil an Steuern und Sozialbeiträgen": "Share of taxes and social contributions",
    "in % des BIP": "in % of GDP",
    "Treibhausgase gesamt": "Greenhouse gases, total",
    "davon Verkehr": "of which transport",
    "davon Gebäude und Kleinverbraucher": "of which buildings and small consumers",
    "CO₂-Preis Verkehr und Gebäude {jahr}: {preis} € je Tonne, Einnahmen {betrag}": "CO₂ price on transport and buildings {jahr}: €{preis} per tonne, revenue {betrag}",
    "Versteigerungen im EU-Emissionshandel (Industrie, Energie) {jahr}: {betrag}": "EU emissions trading auctions (industry, energy) {jahr}: {betrag}",
    "Was Nicht-Handeln kostet": "What not acting costs",
    "Ergebnisse einzelner Studien mit unterschiedlichen Abgrenzungen und Preisständen. Sie überschneiden sich, werden nicht addiert und sind nicht Teil der Rechnung oben.": "Results of individual studies with different definitions and price bases. They overlap, are not added up and are not part of the calculation above.",
    // Kopf, Steuerleiste
    "Zum Inhalt springen": "Skip to content",
    "Wirtschaft, Staat und Sozialschutz · Österreich und Deutschland · 2023–2025": "Economy, government and social protection · Austria and Germany · 2023–2025",
    "Allgemeine Funktionen": "General functions",
    "Rückgängig": "Undo", "Wiederholen": "Redo",
    "Rückgängig (Strg + Z)": "Undo (Ctrl + Z)", "Wiederholen (Strg + Y)": "Redo (Ctrl + Y)",
    "Link zu dieser Ansicht kopieren": "Copy link to this view",
    "Anleitung, Begriffe und Daten (?)": "Guide, glossary and data (?)",
    "Anleitung, Begriffe und Daten": "Guide, glossary and data",
    "Helles Design einschalten": "Switch to light theme", "Dunkles Design einschalten": "Switch to dark theme",
    "Ansicht wählen": "Choose view", "Land": "Country", "Bereich": "Area", "Ansicht": "View",
    "Österreich": "Austria", "Deutschland": "Germany", "Österreich und Deutschland nebeneinander": "Austria and Germany side by side",
    "AT": "AT", "DE": "DE", "AT | DE": "AT | DE",
    "Wirtschaftsleistung (BIP) und Abgaben": "Economic output (GDP) and taxes", "Wirtschaft": "Economy",
    "Gesamtstaat": "General government", "Staat": "Government", "Sozialschutz": "Social protection",
    "Flüsse": "Flows", "Zeitverlauf": "Over time",
    "Überleitungen: wie die Bereiche zusammenhängen": "Bridges: how the areas fit together", "Überleitungen": "Bridges",
    "Quellen und Prüfung": "Sources and checks", "Quellen": "Sources",
    "Überleitungen verbinden alle drei Bereiche": "Bridges connect all three areas",
    "Gliederung": "Breakdown", "Jahr": "Year", "Jahre": "Years",
    "Jahre nacheinander abspielen": "Play the years in sequence", "Abspielen anhalten": "Pause playback",
    "Weitere Einstellungen: Vergleichsjahr, Einheit, Färbung": "More settings: comparison year, unit, colouring", "Weitere Einstellungen": "More settings",
    "Vergleichsjahr": "Compare with", "keines": "none", "Einheit": "Unit",
    "Mrd. €": "€ bn", "Mio. €": "€ m", "% der Summe": "% of total", "% des BIP": "% of GDP",
    "Färbung": "Colour by", "Herkunft und Zweck (Kategorien)": "Origin and purpose (categories)",
    "Richtung (Einnahmen/Ausgaben)": "Direction (revenue/expenditure)", "Veränderung": "Change",
    "Amtliche Summen": "Official totals",

    "Quellcode auf GitHub": "Source code on GitHub",

    // Werkzeuge
    "Diagrammwerkzeuge": "Diagram tools", "Position suchen …": "Search items …", "Position im Diagramm suchen (Taste /)": "Search for an item in the diagram (key /)", "Treffer": "Results",
    "Ebenen und Filter": "Levels and filters", "Ebenen": "Levels",
    "Zoom": "Zoom", "Verkleinern": "Zoom out", "Vergrößern": "Zoom in", "Ganzes Diagramm auf Breite einpassen": "Fit the whole diagram to the width",
    "Zoom {wert} – auf 100 % zurücksetzen": "Zoom {wert} – reset to 100%",
    "Tabelle statt Diagramm": "Table instead of diagram", "Flüsse als Tabelle statt als Diagramm": "Show the flows as a table instead of a diagram", "Tabelle": "Table",
    "Ansicht zurücksetzen": "Reset view", "Aufklappen, Ausblenden, Gruppen und Fokus dieser Ansicht zurücksetzen (rückgängig machbar)": "Reset expanded items, hidden items, groups and focus of this view (can be undone)", "Zurücksetzen": "Reset",
    "Ansicht zurückgesetzt": "View reset",
    "Details": "Details", "Detailbereich ein- oder ausblenden (D)": "Show or hide the details (D)",
    "Detailbereich ausblenden (D)": "Hide the details (D)", "Detailbereich einblenden (D)": "Show the details (D)", "eine Auswahl ist vorhanden": "an item is selected",
    "Legende": "Legend", "Legende ein- oder ausblenden (L)": "Show or hide the legend (L)", "Legende ausblenden (L)": "Hide the legend (L)", "Legende einblenden (L)": "Show the legend (L)",
    "Vollbild": "Full screen", "Beenden": "Exit", "Vollbild beenden": "Exit full screen", "Vollbild beenden (Esc oder F)": "Exit full screen (Esc or F)", "Diagramm im Vollbild zeigen (F)": "Show the diagram in full screen (F)",
    "Keine Position gefunden": "No item found",
    "Link zu dieser Ansicht kopiert": "Link to this view copied",
    "Kopieren nicht möglich – bitte die Adresse aus der Adresszeile verwenden": "Copying is not possible – please use the address in the address bar",

    // Ebenen und Filter
    "Gliederungstiefe je Stufe": "Level of detail per stage",
    "{stufe}: eine Ebene weniger": "{stufe}: one level less", "{stufe}: eine Ebene mehr": "{stufe}: one level more",
    "{a} von {n}": "{a} of {n}", "Ebene {a} von {n}": "Level {a} of {n}", "eine Ebene": "one level",
    "Teilweise aufgeklappt: Ebene {a} überall, einzelne Positionen bis Ebene {b}": "Partly expanded: level {a} everywhere, some items down to level {b}",
    "anzeigen": "show", "Stufe „{stufe}“ anzeigen": "Show stage “{stufe}”", "Stufe „{stufe}“ ein- oder ausblenden": "Show or hide stage “{stufe}”",
    "Nicht ausblendbar: Für die angrenzenden Stufen gibt es keine gemeinsame Tabelle.": "Cannot be hidden: there is no table that links the neighbouring stages.",
    "Zwischenebenen zeigen": "Show intermediate levels", "Aufgeklappte Knoten bleiben als Sammelknoten stehen": "Expanded items stay visible as subtotals",
    "Interne Zahlungen zeigen": "Show internal payments", "Zahlungen zwischen Systemen (nicht additiv)": "Payments between schemes (not additive)",
    "Fester Maßstab über die Jahre": "Same scale for all years", "Balkenhöhen bleiben zwischen den Jahren vergleichbar": "Bar heights stay comparable between years",
    "Gleicher Maßstab für beide Länder": "Same scale for both countries", "In % des BIP: gleiche Höhe heißt gleicher BIP-Anteil": "In % of GDP: equal height means equal share of GDP",
    "Aufklappen in beiden Ländern": "Expand in both countries", "Aufklappen, Fokus und Ausblenden gelten für beide Länder, wo die Position existiert": "Expanding, focus and hiding apply to both countries where the item exists",
    "Kleine Positionen bündeln": "Bundle small items", "nein": "no", "unter {p}": "below {p}",
    "Fokus: {name}": "Focus: {name}", "Fokus aufheben": "Clear focus", "ausgeblendet: {name}": "hidden: {name}", "Wieder einblenden": "Show again",
    "Gruppe": "Group", "Gruppe: {name}": "Group: {name}", "Gruppe auftrennen": "Split group",

    // Auswahl
    "{n} vorgemerkt: {namen}": "{n} marked: {namen}", "Zusammenführen": "Merge",
    "Vorgemerkte Knoten zu einer Gruppe zusammenführen": "Merge the marked items into one group",
    "Mindestens zwei Knoten derselben Stufe und desselben Landes vormerken": "Mark at least two items of the same stage and country",
    "Auswahl leeren": "Clear marks", "{name} + {n} weitere": "{name} + {n} more", "Zusammengeführt: {name}": "Merged: {name}", "Ausgeblendet: {name}": "Hidden: {name}",
    "Ausgewählt: {name}. Der Detailbereich ist ausgeblendet.": "Selected: {name}. The details are hidden.", "Einblenden": "Show", 
    // Diagramm
    "Flussdiagramm {land} {jahr}: {name}": "Flow diagram {land} {jahr}: {name}", "{n} Ebenen": "{n} levels",
    "aufklappbar": "expandable", "aufgeklappt": "expanded", "zuklappen": "collapse", "Unterpositionen aufklappen": "expand sub-items",
    "Kontext: nicht nach dem Fokus aufteilbar": "Context: cannot be split by the focus", "Zwischenebene – Doppelklick klappt zu": "Intermediate level – double-click to collapse", "Doppelklick klappt auf": "Double-click to expand",
    "{anteil} von „{name}“": "{anteil} of “{name}”", "Kontext: Diese Tabelle lässt sich nicht nach dem Fokus aufteilen.": "Context: this table cannot be split by the focus.",
    "Zusammenfassung innerhalb derselben Gliederung (kein Zahlungsstrom).": "Subtotal within the same breakdown (not a payment).",
    "Veränderung: kein Vorjahr in den Daten – Vergleichsjahr wählen": "Change: no previous year in the data – choose a comparison year",
    "Veränderung {a} → {b}": "Change {a} → {b}", "übrige": "other", "Einnahmen nach": "Revenue by", "Ausgaben nach": "Expenditure by", "neutral: {namen}": "neutral: {namen}",
    "Einnahmen, Finanzierung (fließt zum Mittelpunkt)": "Revenue, financing (flows to the centre)", "Ausgaben, Leistungen (fließt vom Mittelpunkt weg)": "Expenditure, benefits (flows away from the centre)",
    "schraffiert, unten abgesetzt: Saldo, kein Zahlungsstrom – {a} / {b}": "hatched, set apart at the bottom: balance, not a payment – {a} / {b}",
    "intern (nicht additiv)": "internal (not additive)", "Rahmen: Wert {jahr}": "Outline: value in {jahr}",
    "übrige „{name}“ ({n})": "other “{name}” ({n})", "übrige Positionen ({n})": "other items ({n})",

    // Hinweise des Modells
    "Stufe „{stufe}“ lässt sich nicht ausblenden: Für die angrenzenden Stufen gibt es keine gemeinsame Tabelle.": "Stage “{stufe}” cannot be hidden: there is no table that links the neighbouring stages.",
    "{jahr}: {stufen} – keine Daten für dieses Jahr.": "{jahr}: {stufen} – no data for this year.",
    "Für {jahr} fehlt die Verbindung {von} → {nach}.": "The link {von} → {nach} is missing for {jahr}.",
    "Für {jahr} gibt es in dieser Ansicht keine Daten.": "There are no data for {jahr} in this view.", "Für {jahr} verfügbar:": "Available for {jahr}:",
    "„{name}“ lässt sich in dieser Ansicht nicht aufteilen: Beide angrenzenden Tabellen gliedern gröber.": "“{name}” cannot be split in this view: both neighbouring tables are less detailed.",
    "Im Fokus wird kein Saldo gezeigt: Einnahmen lassen sich nicht nach dem Fokus aufteilen.": "No balance is shown while a focus is set: revenue cannot be split by the focus.",
    "Der gewählte Fokus hat in diesem Jahr keine Werte.": "The chosen focus has no values in this year.",
    "Jedes Land hat einen eigenen Maßstab: gleiche Höhe heißt nicht gleicher Wert. Für den Vergleich unter „Ebenen“ den gleichen Maßstab einschalten.": "Each country has its own scale: equal height does not mean equal value. To compare, switch on the same scale under “Levels”.",
    "Gleicher Maßstab in Mrd. €: Österreichs Beträge sind rund ein Achtel der deutschen und erscheinen entsprechend schmal. Für einen Strukturvergleich „% des BIP“ wählen.": "Same scale in € bn: Austria’s amounts are about one eighth of Germany’s and look accordingly thin. Choose “% of GDP” to compare the structure.",
    "Diese Position ist in der gewählten Gliederung und im Jahr {jahr} nicht enthalten.": "This item is not part of the chosen breakdown in {jahr}.",
    "„{name}“ ist hier nur als Teil von „{teil}“ ausgewiesen.": "Here “{name}” is only shown as part of “{teil}”.",

    // Details
    "Details schließen": "Close details", "Details schließen (Esc)": "Close details (Esc)", "Code: {code}": "Code: {code}",
    "Was bedeutet das?": "What does this mean?", "Diese Position ist ein Teil davon.": "This item is one part of it.", "Begriffe in dieser Tabelle ({n})": "Terms in this table ({n})",
    "Zwischenebene: Die angrenzende Tabelle gliedert hier nicht feiner, oder Zwischenebenen sind eingeschaltet. Der Knoten fasst seine sichtbaren Unterpositionen zusammen.": "Intermediate level: the neighbouring table is not more detailed here, or intermediate levels are switched on. The item sums up its visible sub-items.",
    "Automatisch gebündelt, weil jede Position unter der eingestellten Schwelle liegt.": "Bundled automatically because each item is below the chosen threshold.",
    "Interne Zahlung zwischen Systemen: nicht additiv zu den übrigen Werten.": "Internal payment between schemes: must not be added to the other values.",
    "Kontext: Diese Werte lassen sich nicht nach dem gewählten Fokus aufteilen und zeigen den gesamten Fluss.": "Context: these values cannot be split by the chosen focus and show the whole flow.",
    "Saldo, kein Zahlungsstrom: Differenz zwischen Einnahmen und Ausgaben der angeschlossenen Positionen. Im Diagramm schraffiert und unten abgesetzt.": "Balance, not a payment: the difference between revenue and expenditure of the connected items. Hatched and set apart at the bottom of the diagram.",
    "Aufklappen": "Expand", "Unterpositionen anzeigen": "Show sub-items", "Zuklappen": "Collapse", "Unterpositionen zusammenfassen": "Combine the sub-items",
    "Auftrennen": "Split", "Gruppe wieder in ihre Positionen auftrennen": "Split the group into its items again",
    "Fokus": "Focus", "Wieder alle Flüsse zeigen": "Show all flows again", "Nur Flüsse zeigen, die durch diesen Knoten laufen": "Show only flows that pass through this item",
    "Ausblenden": "Hide", "Diesen Knoten und seine Flüsse ausblenden": "Hide this item and its flows",
    "Vorgemerkt": "Marked", "Vormerken": "Mark", "Nicht mehr zum Zusammenführen vormerken": "Remove the mark for merging",
    "Zum Zusammenführen mit anderen Positionen derselben Stufe vormerken (auch mit Strg-Klick)": "Mark for merging with other items of the same stage (also with Ctrl-click)",
    "Diese Größe steht auch in einem anderen Bereich, dort mit anderer Abgrenzung. Die Überleitung zeigt, wie die Werte zusammenhängen.": "This figure also appears in another area, where it is defined differently. The bridge shows how the values fit together.",
    "Überleitung öffnen": "Open the bridge",
    "Werte": "Values", "Wert": "Value", "Δ Vorjahr": "Δ prev. year", "Anteil": "Share",     "Datenstand: {liste}": "Data status: {liste}", "Datenstand": "Data status", "Datenstand {jahr}": "Data status {jahr}", "Bestandteile {jahr}": "Components {jahr}",
    "Die Summe der Bestandteile kann wegen Rundung der Quelle geringfügig abweichen.": "The sum of the components may differ slightly because the source rounds its figures.",
    "Zusammengeführt aus": "Merged from", "Quelle": "Source",
    "Eine Position oder einen Fluss anklicken: Bedeutung, Werte aller Jahre, Bestandteile und Quellen erscheinen hier.": "Click an item or a flow: its meaning, the values of all years, its components and its sources appear here.",
    "Der Kreis neben einer Position klappt Unterpositionen auf oder zu.": "The circle next to an item expands or collapses its sub-items.",
    "„Fokus“ zeigt nur die Flüsse durch eine Position.": "“Focus” shows only the flows through one item.",
    "Mit Strg-Klick mehrere Positionen vormerken und zusammenführen.": "Ctrl-click several items to mark and merge them.",
    "Taste / öffnet die Suche nach Positionen.": "Press / to search for items.",
    "Strg + Z macht jeden Schritt rückgängig.": "Ctrl + Z undoes every step.",
    "{land}: Datengrundlage dieser Ansicht": "{land}: data used in this view",

    // Tabellen, Zeitverlauf
    "Flüsse {land} {jahr}: {name}": "Flows {land} {jahr}: {name}", "Flüsse als Tabelle": "Flows as a table", "Von": "From", "Nach": "To", "Art": "Type",
    "Zahlungsstrom": "Payment", "Zusammenfassung": "Subtotal", "Saldo": "Balance", "Kontext": "Context",
    "Stufe": "Stage", "Struktur je Jahr": "Structure by year",
    "Anteile der sichtbaren Positionen an der Summe (ohne interne Zahlungen). Aufklappen und Zusammenführen aus der Flussansicht gelten auch hier.": "Shares of the visible items in the total (without internal payments). Items expanded or merged in the flow view are treated the same way here.",
    "von": "from", "bis": "to", "Struktur je Jahr in Prozent": "Structure by year in percent", "keine Daten für dieses Jahr": "no data for this year",
    "Veränderung {a} bis {b} in Prozent": "Change from {a} to {b} in percent", "Bitte ein späteres „bis“-Jahr wählen.": "Please choose a later “to” year.",
    "{land} {jahr}: Werte aus „{name}“": "{land} {jahr}: values from “{name}”", "{land} {jahr}: keine Daten": "{land} {jahr}: no data", "Werte nach {name}": "Values by {name}",
    "Position": "Item", "Δ nominal": "Δ nominal", "intern": "internal", "Summe (ohne interne)": "Total (without internal)",
    "nicht veröffentlicht": "not published", "{p} gegenüber {jahr}": "{p} vs {jahr}",

    // Überleitungen
    "Dieselbe Größe ist in den drei Bereichen verschieden abgegrenzt. Diese Rechnungen führen von einem Wert zum anderen – nur mit amtlichen Werten, ohne Schätzung. Wo sich etwas nicht zuordnen lässt, steht ein Rest oder ein Vergleich statt einer Rechnung.": "The same figure is defined differently in the three areas. These calculations lead from one value to the other, using official values only and no estimates. Where something cannot be allocated, a remainder or a comparison is shown instead.",
    "Schritt": "Step", "nicht genau zuordenbar": "cannot be allocated exactly", "Vergleich, keine Rechnung": "comparison, not a calculation", "geht genau auf": "adds up exactly",
    "Rundung der Quelle: {w}": "Rounding in the source: {w}", "Warum sich die Werte unterscheiden": "Why the values differ", "Im Diagramm ansehen": "See it in the diagram", "Herkunft der Werte": "Where the values come from",
    "Je Land eigener Maßstab; für einen Vergleich „% des BIP“ wählen.": "Each country has its own scale; choose “% of GDP” to compare.",
    "Gesamtwert": "Total", "kommt hinzu": "added", "geht ab": "deducted", "Teil des Werts darüber": "part of the value above",

    // Quellen und Prüfung
    "Grundsätze": "Principles", "Version {version}, Daten vom {datum}": "Version {version}, data as of {datum}",
    "Version {version}, Daten vom {datum}. {n} automatische Gegenproben, davon {a} mit Abweichung.": "Version {version}, data as of {datum}. {n} automatic cross-checks, {a} with deviations.",
    "BIP": "GDP", "Hinweise und Lücken": "Notes and gaps", "Tabellen und Jahre": "Tables and years", "Verbindung": "Link", "Zeilen": "Rows",
    "Prüfprotokoll ({n} Einträge, {a} Abweichungen)": "Check log ({n} entries, {a} deviations)", "Prüfung": "Check", "Soll": "Expected", "Ist": "Actual", "Differenz": "Difference", "Ergebnis": "Result",

    // Hilfe
    "So funktioniert Fiscal Flow": "How Fiscal Flow works", "Schließen": "Close", "Hilfe schließen": "Close help", "Hilfe": "Help",
    "Anleitung": "Guide", "Begriffe": "Glossary", "Daten und Lizenz": "Data and licence", "Begriff suchen …": "Search the glossary …", "Begriff suchen": "Search the glossary", "Kein Begriff gefunden": "No term found",
    "Daten: Eurostat, Statistik Austria, Statistisches Bundesamt (Destatis), Bundesministerium für Arbeit und Soziales; eigene Berechnung und Darstellung. Alle Werte in Euro zu jeweiligen Preisen. Einzelheiten unter „Quellen“.": "Data: Eurostat, Statistics Austria, Federal Statistical Office of Germany (Destatis), Federal Ministry of Labour and Social Affairs (BMAS); own calculations and presentation. All values in euros at current prices. Details under “Sources”.",
  };
  const DATEN = window.FISKAL_EN || {};
  const TITEL = {
    de: ["Fiscal Flow – Wirtschaftsleistung, Staatsfinanzen und Sozialschutz in Österreich und Deutschland 2023–2025",
      "Interaktives Flussdiagramm zu Wirtschaftsleistung, Steuern, Staatsausgaben und Sozialschutz in Österreich und Deutschland 2023 bis 2025, mit Quellen und Gegenproben."],
    en: ["Fiscal Flow – economic output, public finances and social protection in Austria and Germany 2023–2025",
      "Interactive flow diagram of economic output, taxes, government expenditure and social protection in Austria and Germany from 2023 to 2025, with sources and cross-checks."],
  };
  let sprache = null;
  const fehlend = new Set();

  function t(text, werte) {
    let s = text;
    if (sprache !== "de") {
      if (Object.prototype.hasOwnProperty.call(EN, text)) s = EN[text];
      else fehlend.add(text);
    }
    return werte ? s.replace(/\{(\w+)\}/g, (m, k) => (werte[k] == null ? m : String(werte[k]))) : s;
  }

  /* ───── Texte des Datenpakets ───── */
  const TEXTFELDER = new Set(["name", "kurz", "hinweis", "system", "pruefung", "titel", "stand", "einheit", "text", "kennung"]);
  const LISTENFELDER = new Set(["hinweise", "grundsaetze", "gruende"]);
  const KARTENFELDER = new Set(["jahrStatus", "jahrHinweis", "summenNamen", "bilanzNamen", "legende"]);
  let stellen = null; // [Objekt, Schlüssel, deutscher Text]
  const deutschVon = new Map();
  function merke(o, k) { if (typeof o[k] === "string" && o[k]) stellen.push([o, k, o[k]]); }
  function sammle(o) {
    if (Array.isArray(o)) { for (const v of o) if (v && typeof v === "object") sammle(v); return; }
    for (const [k, v] of Object.entries(o)) {
      if (k === "pruefungen") continue;
      if (TEXTFELDER.has(k) && typeof v === "string") { merke(o, k); if (k === "name") deutschVon.set(o, v); }
      else if (LISTENFELDER.has(k) && Array.isArray(v)) v.forEach((_, i) => merke(v, i));
      else if (KARTENFELDER.has(k) && v && typeof v === "object") for (const x of Object.keys(v)) merke(v, x);
      else if (v && typeof v === "object") sammle(v);
    }
  }
  function vorbereiten(P) {
    stellen = [];
    sammle(P);
    // Merkmale, die vom deutschen Wortlaut abhängen, einmal sprachunabhängig festhalten
    for (const ds of P.datensaetze) {
      ds.jahrFest = {};
      for (const [j, s] of Object.entries(ds.jahrStatus)) ds.jahrFest[j] = s === "endgültig" || /nicht als vorläufig/.test(s);
    }
    for (const p of P.pruefungen.liste) {
      p.art = p[5] === "ok" ? "ok" : p[5] === "Hinweis" ? "hinweis" : "abweichung";
      merke(p, 1);
      merke(p, 5);
    }
  }

  /* ───── Markup ───── */
  function seite() {
    for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
    for (const e of document.querySelectorAll("[data-t-title]")) e.title = t(e.dataset.tTitle);
    for (const e of document.querySelectorAll("[data-t-label]")) e.setAttribute("aria-label", t(e.dataset.tLabel));
    for (const e of document.querySelectorAll("[data-t-platz]")) e.placeholder = t(e.dataset.tPlatz);
    document.documentElement.lang = sprache;
    document.title = TITEL[sprache][0];
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = TITEL[sprache][1];
  }

  /* Sprache umstellen; liefert false, wenn sie schon gilt */
  function setze(neu) {
    if (neu === sprache) return false;
    const P = window.FISKAL;
    if (!stellen) vorbereiten(P);
    sprache = neu;
    for (const [o, k, de] of stellen) o[k] = neu === "de" ? de : (DATEN[de] || de);
    for (const ds of P.datensaetze) ds._v = null; // abgeleitete Bäume tragen Namen
    seite();
    return true;
  }

  FF.t = t;
  FF.sprache = {
    setze, fehlend, EN,
    aktuell: () => sprache || "en",
    /** deutscher Originalname eines Datenobjekts, nur wenn eine andere Sprache gilt und er abweicht */
    deutsch: (o) => { const d = sprache !== "de" && o ? deutschVon.get(o) : null; return d && d !== o.name ? d : null; },
    /** Eurostat-Adressen in der Sprache der Oberfläche */
    url: (u) => (sprache === "en" ? u.replace(/([?&]lang=)de\b/, "$1en") : u),
  };
})(window.FF = window.FF || {});
