"""Begriffe für Tabelle, Detailbereich und Hilfe (deutsch und englisch).

Grundlage: ESVG 2010 (Verordnung (EU) Nr. 549/2013, Anhang A), COFOG, ESSOSS-Handbuch, NACE Rev. 2.
Die Texte erklären die Begriffe; sie enthalten keine Zahlen. Jeder Eintrag:
  (id, Kennung, Name deutsch, Erklärung deutsch, Name englisch, Erklärung englisch)
Knoten werden über die ESVG-Kennung in ihrem Namen verknüpft (z. B. „(D.214A)“ → D.214 → D.21 → D.2).
"""

GLOSSAR = [
    # ── Einkommen aus Produktion
    ("D.1", "D.1", "Arbeitnehmerentgelt",
     "Alles, was Arbeitgeber für geleistete Arbeit aufwenden: Bruttolöhne und -gehälter (D.11) und Sozialbeiträge der Arbeitgeber (D.12). "
     "Gemessen am Arbeitsort im Inland. Lohnsteuer und Arbeitnehmerbeiträge sind darin enthalten; sie werden erst aus diesem Einkommen gezahlt.",
     "Compensation of employees",
     "Everything employers spend on work done: gross wages and salaries (D.11) plus employers' social contributions (D.12). "
     "Measured where the work is done (domestic concept). Income tax on wages and employees' contributions are included; they are paid out of this income."),
    ("D.11", "D.11", "Bruttolöhne und -gehälter",
     "Löhne und Gehälter vor Abzug von Lohnsteuer und Arbeitnehmerbeiträgen zur Sozialversicherung, einschließlich Sachleistungen an Beschäftigte.",
     "Wages and salaries",
     "Wages and salaries before deduction of income tax and employees' social contributions, including benefits in kind to employees."),
    ("D.12", "D.12", "Sozialbeiträge der Arbeitgeber",
     "Beiträge, die Arbeitgeber für ihre Beschäftigten an Sozialversicherungen und andere Sicherungssysteme zahlen (tatsächliche Beiträge), "
     "sowie unterstellte Beiträge für Leistungen, die sie selbst gewähren, etwa Beamtenpensionen.",
     "Employers' social contributions",
     "Contributions employers pay to social insurance and other schemes on behalf of their employees (actual contributions), "
     "plus imputed contributions for benefits they provide themselves, such as civil-service pensions."),
    ("B.2g/B.3g", "B.2g + B.3g", "Betriebsüberschuss und Selbständigeneinkommen, brutto",
     "Der Teil der Wertschöpfung, der nach Arbeitnehmerentgelt und Produktionsabgaben (abzüglich Subventionen) bleibt. Der Betriebsüberschuss (B.2) "
     "entsteht in Unternehmen und durch die unterstellte Miete selbstnutzender Eigentümer:innen; das Selbständigeneinkommen (B.3) bei Selbständigen "
     "und kleinen Betrieben, wo Arbeitslohn und Gewinn nicht trennbar sind. „Brutto“ heißt: Abschreibungen sind noch nicht abgezogen. "
     "Er ist kein Gewinn im betrieblichen Sinn und keine Steuerbemessungsgrundlage – Zinsen, Pachten und Dividenden sind noch nicht berücksichtigt. "
     "Volkswirtschaftlich zeigt er, welcher Teil des Einkommens aus Produktion an Kapital, Wohneigentum und unternehmerische Tätigkeit geht; "
     "das Verhältnis zum Arbeitnehmerentgelt beschreibt die Verteilung zwischen Arbeit und Kapital (funktionale Einkommensverteilung).",
     "Gross operating surplus and mixed income",
     "The part of value added left after compensation of employees and taxes on production (less subsidies). Operating surplus (B.2) arises in "
     "enterprises and from the imputed rent of owner-occupiers; mixed income (B.3) arises in self-employment and small unincorporated businesses, "
     "where pay for work and profit cannot be separated. 'Gross' means that depreciation has not been deducted. It is not profit in the business sense "
     "and not a tax base – interest, rents and dividends are not yet taken into account. In macroeconomic terms it shows which part of income from "
     "production goes to capital, owner-occupied housing and entrepreneurship; its ratio to compensation of employees describes the split between "
     "labour and capital (functional income distribution)."),
    # ── Abgaben und Subventionen
    ("D.2", "D.2", "Produktions- und Importabgaben",
     "Zwangsabgaben an den Staat oder an EU-Institutionen auf Produktion und Einfuhr von Gütern oder auf den Einsatz von Produktionsfaktoren – "
     "unabhängig vom Gewinn. Umfasst Gütersteuern (D.21) und sonstige Produktionsabgaben (D.29). In der BIP-Verteilungsrechnung erscheinen sie "
     "abzüglich der Subventionen (D.2 − D.3); der Staat erhält sie brutto.",
     "Taxes on production and imports",
     "Compulsory payments to government or EU institutions on the production and import of goods or on the use of factors of production – "
     "regardless of profit. Comprises taxes on products (D.21) and other taxes on production (D.29). In the income approach to GDP they appear "
     "net of subsidies (D.2 − D.3); government receives them gross."),
    ("D.21", "D.21", "Gütersteuern",
     "Abgaben je Einheit eines produzierten oder gehandelten Gutes: Mehrwertsteuer (D.211), Importabgaben, Verbrauchsteuern auf Mineralöl, Tabak "
     "oder Alkohol, Versicherung- und Glücksspielsteuern (D.214). Sie stecken in den Marktpreisen, aber nicht in der Wertschöpfung der Wirtschaftsbereiche.",
     "Taxes on products",
     "Taxes payable per unit of a good or service produced or traded: value added tax (D.211), import duties, excise duties on fuel, tobacco or "
     "alcohol, insurance and gambling taxes (D.214). They are part of market prices but not of the value added of industries."),
    ("D.211", "D.211", "Mehrwertsteuer",
     "Umsatzsteuer, die auf jeder Stufe erhoben wird; Unternehmen ziehen die gezahlte Vorsteuer ab, getragen wird sie letztlich vom Endverbrauch.",
     "Value added tax (VAT)",
     "Tax on sales collected at every stage; businesses deduct the tax they have paid on inputs, so it is ultimately borne by final consumption."),
    ("D.214", "D.214", "Sonstige Gütersteuern",
     "Gütersteuern außer Mehrwertsteuer und Importabgaben, z. B. Verbrauchsteuern, Stempelsteuern, Versicherung-, Vergnügung- und Glücksspielsteuern "
     "sowie Gewinne von Fiskalmonopolen.",
     "Other taxes on products",
     "Taxes on products other than VAT and import duties, e.g. excise duties, stamp duties, taxes on insurance, entertainment and gambling, "
     "and profits of fiscal monopolies."),
    ("D.29", "D.29", "Sonstige Produktionsabgaben",
     "Abgaben, die Betriebe für das Produzieren zahlen, unabhängig von Menge oder Wert ihrer Güter – etwa Grundsteuern auf Betriebsgebäude oder "
     "Abgaben auf die Lohnsumme. Sie sind in der Wertschöpfung der Wirtschaftsbereiche enthalten.",
     "Other taxes on production",
     "Taxes businesses pay for engaging in production, independent of the quantity or value of their output – e.g. taxes on business land and "
     "buildings or on the payroll. They are included in the value added of industries."),
    ("D.3", "D.3", "Subventionen",
     "Laufende Zahlungen ohne Gegenleistung, die der Staat oder EU-Institutionen an Produzenten leisten: Gütersubventionen (D.31) je Einheit eines Gutes "
     "und sonstige Subventionen (D.39), etwa für Beschäftigung oder Umweltschutz.",
     "Subsidies",
     "Current unrequited payments by government or EU institutions to producers: subsidies on products (D.31), per unit of a good, and other "
     "subsidies on production (D.39), e.g. for employment or environmental protection."),
    # ── Vermögenseinkommen, Steuern auf Einkommen, Sozialbeiträge und -leistungen
    ("D.4", "D.4", "Vermögenseinkommen",
     "Einkommen aus der Überlassung von Finanzvermögen oder Grund und Boden: Zinsen (D.41), Ausschüttungen und Entnahmen (D.42), reinvestierte Gewinne "
     "aus Direktinvestitionen (D.43), sonstige Kapitalerträge (D.44) und Pachten (D.45).",
     "Property income",
     "Income from lending financial assets or land: interest (D.41), distributed income of corporations (D.42), reinvested earnings on foreign direct "
     "investment (D.43), other investment income (D.44) and rents on land (D.45)."),
    ("D.5", "D.5", "Einkommen- und Vermögensteuern",
     "Laufende Steuern auf Einkommen, Gewinne und Vermögen: Lohn- und Einkommensteuer, Körperschaftsteuer, Kapitalertragsteuer (D.51) sowie sonstige "
     "laufende Steuern, etwa auf das Vermögen (D.59). Sie werden aus Einkommen gezahlt und sind deshalb kein Bestandteil des BIP.",
     "Current taxes on income, wealth, etc.",
     "Current taxes on income, profits and wealth: taxes on wages and personal income, corporate income tax, taxes on investment income (D.51) and "
     "other current taxes, e.g. on wealth (D.59). They are paid out of income and are therefore not a component of GDP."),
    ("D.51", "D.51", "Einkommensteuern",
     "Steuern auf Einkommen, Gewinne und Veräußerungsgewinne von Haushalten und Kapitalgesellschaften. Bei den Haushalten umfasst das auch Steuern "
     "auf Pensionen und Renten, auf Kapitalerträge und auf das Einkommen Selbständiger – nicht nur die Lohnsteuer.",
     "Taxes on income",
     "Taxes on income, profits and capital gains of households and corporations. For households this also covers taxes on pensions, on investment "
     "income and on self-employment income – not only tax on wages."),
    ("D.59", "D.59", "Sonstige laufende Steuern",
     "Laufende Steuern außer Einkommensteuern, z. B. laufende Steuern auf das Vermögen oder Zahlungen privater Haushalte für Genehmigungen.",
     "Other current taxes",
     "Current taxes other than taxes on income, e.g. recurrent taxes on net wealth or payments by households for licences."),
    ("D.61", "D.61", "Sozialbeiträge",
     "Beiträge an Systeme der sozialen Sicherung: tatsächliche Beiträge der Arbeitgeber (D.611), unterstellte Beiträge (D.612) und Beiträge der "
     "privaten Haushalte (D.613) – von Arbeitnehmer:innen, Selbständigen und Nichterwerbstätigen. In der VGR zahlen die Haushalte alle Beiträge, "
     "auch den Arbeitgeberanteil, weil er Teil ihres Arbeitnehmerentgelts ist.",
     "Net social contributions",
     "Contributions to social protection schemes: employers' actual contributions (D.611), imputed contributions (D.612) and households' contributions "
     "(D.613) – from employees, the self-employed and the non-employed. In national accounts households pay all contributions, including the "
     "employer's share, because it is part of their compensation."),
    ("D.62", "D.62", "Monetäre Sozialleistungen",
     "Geldleistungen an private Haushalte, z. B. Pensionen und Renten, Arbeitslosengeld, Familienbeihilfe bzw. Kindergeld, Sozialhilfe.",
     "Social benefits other than social transfers in kind",
     "Cash benefits to households, e.g. pensions, unemployment benefit, child benefit and social assistance."),
    ("D.632", "D.632", "Soziale Sachleistungen über Marktproduzenten",
     "Güter und Dienste, die der Staat bei Marktproduzenten für Haushalte kauft, z. B. von der Krankenversicherung bezahlte Arztleistungen und "
     "Medikamente. Was der Staat selbst erbringt (etwa in öffentlichen Spitälern), steht nicht hier, sondern bei Arbeitnehmerentgelt und Vorleistungen.",
     "Social transfers in kind – purchased market production",
     "Goods and services government buys from market producers for households, e.g. doctors' services and medicines paid by health insurance. "
     "What government produces itself (e.g. in public hospitals) is not shown here but under compensation of employees and intermediate consumption."),
    ("D.7", "D.7", "Sonstige laufende Transfers",
     "Laufende Übertragungen ohne Gegenleistung, die nicht zu den obigen Arten gehören: Schadenversicherungen (D.71, D.72), Zahlungen zwischen "
     "staatlichen Ebenen (D.73), internationale Zusammenarbeit (D.74), Eigenmittel der EU (D.76) und übrige (D.75).",
     "Other current transfers",
     "Current unrequited transfers not covered above: non-life insurance (D.71, D.72), transfers between levels of government (D.73), international "
     "cooperation (D.74), EU own resources (D.76) and miscellaneous (D.75)."),
    ("D.8", "D.8", "Zunahme betrieblicher Versorgungsansprüche",
     "Veränderung der Ansprüche aus betrieblichen Altersversorgungssystemen, die Beschäftigten gegenüber dem Arbeitgeber zustehen.",
     "Adjustment for change in pension entitlements",
     "Change in the pension entitlements that employees hold against their employer's pension scheme."),
    ("D.9", "D.9", "Vermögenstransfers",
     "Einmalige Übertragungen von Vermögen ohne Gegenleistung: vermögenswirksame Steuern wie Erbschaft- und Schenkungsteuern (D.91), "
     "Investitionszuschüsse (D.92) und sonstige Vermögenstransfers (D.99).",
     "Capital transfers",
     "One-off unrequited transfers of wealth: capital taxes such as inheritance and gift taxes (D.91), investment grants (D.92) and other capital "
     "transfers (D.99)."),
    # ── Produktion und Investitionen
    ("P.1", "P.1", "Produktionserlöse",
     "Einnahmen des Staates aus Verkäufen (Marktproduktion, P.11), Produktion für die Eigenverwendung (P.12) und Gebühren und Entgelten für "
     "Nichtmarktproduktion (P.131), z. B. Kindergartenbeiträge.",
     "Sales and output",
     "Government revenue from sales (market output, P.11), output for own final use (P.12) and fees and charges for non-market output (P.131), "
     "e.g. childcare fees."),
    ("P.2", "P.2", "Vorleistungen",
     "Waren und Dienstleistungen, die im Produktionsprozess verbraucht werden, z. B. Material, Energie, Mieten und eingekaufte Dienstleistungen.",
     "Intermediate consumption",
     "Goods and services used up in production, e.g. materials, energy, rents and purchased services."),
    ("P.5", "P.5", "Bruttoinvestitionen",
     "Bruttoanlageinvestitionen (P.51g) wie Bauten, Ausrüstungen und Software sowie Vorratsveränderungen und Wertsachen (P.52, P.53).",
     "Gross capital formation",
     "Gross fixed capital formation (P.51g) such as buildings, equipment and software, plus changes in inventories and valuables (P.52, P.53)."),
    ("NP", "NP", "Nettozugang an nichtproduzierten Vermögensgütern",
     "Käufe minus Verkäufe von Grund und Boden, Lizenzen und ähnlichen Gütern, die nicht produziert wurden.",
     "Net acquisition of non-produced non-financial assets",
     "Purchases less sales of land, licences and similar assets that were not produced."),
    # ── Kennzahlen
    ("B.1g", "B.1g", "Bruttowertschöpfung",
     "Produktionswert minus Vorleistungen, bewertet zu Herstellungspreisen (ohne Gütersteuern, einschließlich Gütersubventionen). "
     "„Brutto“ heißt: Abschreibungen sind nicht abgezogen.",
     "Gross value added",
     "Output less intermediate consumption, valued at basic prices (excluding taxes on products, including subsidies on products). "
     "'Gross' means that depreciation has not been deducted."),
    ("B.1*g", "B.1*g", "Bruttoinlandsprodukt (BIP)",
     "Wert aller im Inland produzierten Waren und Dienstleistungen abzüglich Vorleistungen, zu Marktpreisen. Entstehungsrechnung: Bruttowertschöpfung "
     "plus Gütersteuern minus Gütersubventionen. Verteilungsrechnung: Arbeitnehmerentgelt plus Betriebsüberschuss und Selbständigeneinkommen plus "
     "Produktions- und Importabgaben minus Subventionen.",
     "Gross domestic product (GDP)",
     "Value of all goods and services produced in the country less intermediate consumption, at market prices. Production approach: gross value added "
     "plus taxes less subsidies on products. Income approach: compensation of employees plus operating surplus and mixed income plus taxes on "
     "production and imports less subsidies."),
    ("B.9", "B.9", "Finanzierungssaldo",
     "Gesamteinnahmen minus Gesamtausgaben des Staates. Negativ heißt Finanzierungsdefizit (der Staat muss sich zusätzlich verschulden), "
     "positiv Überschuss. Diese Größe zählt für die Defizitregel der EU.",
     "Net lending (+) / net borrowing (−)",
     "Total government revenue less total expenditure. A negative value is a deficit (government has to borrow), a positive value a surplus. "
     "This is the measure used in the EU deficit rule."),
    ("TR", "TR", "Gesamteinnahmen des Staates",
     "Summe aller Einnahmen des Sektors Staat nach ESVG: Steuern, Sozialbeiträge, Verkäufe, Vermögenseinkommen und Transfers, konsolidiert.",
     "Total general government revenue",
     "Sum of all general government revenue under ESA: taxes, social contributions, sales, property income and transfers, consolidated."),
    ("TE", "TE", "Gesamtausgaben des Staates",
     "Summe aller Ausgaben des Sektors Staat nach ESVG, konsolidiert; nach Art (ESVG) oder nach Aufgabenbereich (COFOG) gegliedert.",
     "Total general government expenditure",
     "Sum of all general government expenditure under ESA, consolidated; broken down by type (ESA) or by function (COFOG)."),
    # ── Sektoren
    ("S.1", "S.1", "Volkswirtschaft insgesamt",
     "Alle im Inland ansässigen Einheiten: Unternehmen, Staat, private Haushalte und Organisationen ohne Erwerbszweck.",
     "Total economy",
     "All resident units: corporations, government, households and non-profit institutions."),
    ("S.11", "S.11", "Nichtfinanzielle Kapitalgesellschaften",
     "Unternehmen, die Waren und nichtfinanzielle Dienstleistungen für den Markt produzieren.",
     "Non-financial corporations",
     "Enterprises producing goods and non-financial services for the market."),
    ("S.12", "S.12", "Finanzielle Kapitalgesellschaften",
     "Banken, Versicherungen, Pensionskassen und andere Finanzunternehmen.",
     "Financial corporations",
     "Banks, insurance corporations, pension funds and other financial institutions."),
    ("S.13", "S.13", "Staat",
     "Bund, Länder, Gemeinden und Sozialversicherung sowie die von ihnen kontrollierten Einheiten, die überwiegend nicht für den Markt produzieren.",
     "General government",
     "Central, state and local government and social security funds, plus the units they control that mainly produce non-market output."),
    ("S.14–S.15", "S.14–S.15", "Private Haushalte und Organisationen ohne Erwerbszweck",
     "Haushalte als Konsumenten und als Selbständige sowie Vereine, Kirchen und ähnliche Organisationen, die Haushalten dienen.",
     "Households and non-profit institutions serving households",
     "Households as consumers and as self-employed producers, plus associations, churches and similar organisations serving households."),
    ("S.2", "S.2", "Übrige Welt",
     "Alle gebietsfremden Einheiten, einschließlich der Institutionen der EU.",
     "Rest of the world",
     "All non-resident units, including the institutions of the EU."),
    # ── Systematiken und Begriffe
    ("ESVG", "ESVG 2010", "Europäisches System Volkswirtschaftlicher Gesamtrechnungen",
     "Verbindlicher Rechnungsrahmen der EU für BIP, Sektorkonten und Staatsfinanzen. Die Kennungen D.…, P.…, B.… und S.… stammen daraus.",
     "European System of Accounts (ESA 2010)",
     "The EU's binding accounting framework for GDP, sector accounts and government finance. The codes D.…, P.…, B.… and S.… come from it."),
    ("COFOG", "COFOG", "Aufgabenbereiche des Staates (COFOG)",
     "Classification of the Functions of Government: gliedert Staatsausgaben nach ihrem Zweck in zehn Abteilungen (01–10) und Gruppen (z. B. 09.1).",
     "Functions of government (COFOG)",
     "Classification of the Functions of Government: groups government expenditure by purpose into ten divisions (01–10) and groups (e.g. 09.1)."),
    ("ESSOSS", "ESSOSS", "Europäisches System der integrierten Sozialschutzstatistik",
     "Erfasst alle Sozialschutzsysteme – staatliche ebenso wie betriebliche und andere mit sozialem Zweck – nach Funktionen (Krankheit, Alter, Familie …) "
     "und Finanzierungsquellen. Es ist nach Funktionen, nicht nach Sektoren abgegrenzt; seine Summen weichen deshalb von denen des Sektors Staat ab.",
     "European System of integrated Social Protection Statistics (ESSPROS)",
     "Covers all social protection schemes – government schemes as well as employer and other schemes with a social purpose – by function "
     "(sickness, old age, family …) and source of financing. It is delimited by function, not by sector, so its totals differ from those of the "
     "government sector."),
    ("Sozialbudget", "Sozialbudget", "Sozialbudget (BMAS)",
     "Gesamtrechnung des deutschen Bundesministeriums für Arbeit und Soziales über die Sozialleistungen, gegliedert nach Institutionen, Funktionen, "
     "Leistungsarten und Finanzierung. Neben Sozialversicherung und öffentlichen Systemen umfasst es Arbeitgebersysteme sowie private Kranken-, "
     "Pflege- und Altersvorsorge.",
     "Social budget (BMAS)",
     "The German Federal Ministry of Labour and Social Affairs' account of social benefits, broken down by institution, function, type of benefit "
     "and financing. Besides social insurance and public schemes it covers employer schemes and private health, long-term care and old-age provision."),
    ("NACE", "NACE Rev. 2", "Wirtschaftszweige (NACE)",
     "Statistische Systematik der Wirtschaftszweige in der EU. Die Gliederung A*10 fasst die Abschnitte A bis U zu zehn Bereichen zusammen.",
     "Economic activities (NACE)",
     "The EU's statistical classification of economic activities. The A*10 breakdown groups sections A to U into ten industries."),
    ("konsolidiert", "", "Konsolidiert",
     "Zahlungen innerhalb einer Gesamtheit, etwa zwischen Bund, Ländern und Sozialversicherung, sind herausgerechnet, damit nichts doppelt zählt.",
     "Consolidated",
     "Payments within a whole, e.g. between central government, states and social security, are netted out so that nothing is counted twice."),
    ("intern", "", "Interne Zahlungen",
     "Zahlungen zwischen Sozialschutzsystemen oder Institutionen. Sie sind markiert, standardmäßig ausgeblendet und nicht zu den Summen zu addieren.",
     "Internal payments",
     "Payments between social protection schemes or institutions. They are marked, hidden by default and must not be added to the totals."),
    ("preise", "", "Jeweilige Preise",
     "Alle Werte sind nominal in Euro des jeweiligen Jahres, nicht inflationsbereinigt. Mio. € = Millionen Euro, Mrd. € = Milliarden Euro.",
     "Current prices",
     "All values are nominal, in euros of the respective year, not adjusted for inflation. € m = million euros, € bn = billion euros."),
    ("vorlaeufig", "", "Vorläufig, geschätzt",
     "Jüngste Jahre werden von den Statistikämtern noch überarbeitet. „Geschätzt“ ist ein Wert, den die Quelle selbst als Schätzung ausweist; "
     "die App schätzt nichts.",
     "Provisional, estimated",
     "The most recent years are still being revised by the statistical offices. 'Estimated' marks values the source itself labels as estimates; "
     "the app estimates nothing."),
]

# Funktionsabteilungen COFOG 01–10 (für Knoten „… (01)“)
COFOG_TEXTE = {
    "01": ("Allgemeine öffentliche Verwaltung, Finanz- und Steuerverwaltung, auswärtige Angelegenheiten, Grundlagenforschung und Zinsen für Staatsschulden.",
           "General public services: executive and legislative bodies, financial and fiscal affairs, external affairs, basic research and interest on public debt."),
    "02": ("Militärische und zivile Verteidigung sowie Militärhilfe für das Ausland.", "Military and civil defence and foreign military aid."),
    "03": ("Polizei, Feuerwehr, Gerichte und Strafvollzug.", "Police, fire protection, law courts and prisons."),
    "04": ("Wirtschaftsförderung und Arbeitsmarkt, Landwirtschaft, Energie, Verkehr und Kommunikation.",
           "Economic affairs: general economic and labour affairs, agriculture, energy, transport and communication."),
    "05": ("Abfall- und Abwasserwirtschaft, Beseitigung von Verunreinigungen, Arten- und Landschaftsschutz.",
           "Waste and waste-water management, pollution abatement, protection of biodiversity and landscape."),
    "06": ("Wohnbau, Raumplanung, Wasserversorgung und Straßenbeleuchtung.", "Housing development, community development, water supply and street lighting."),
    "07": ("Medizinische Erzeugnisse, ambulante und stationäre Behandlung, öffentlicher Gesundheitsdienst.",
           "Medical products, outpatient and hospital services, public health services."),
    "08": ("Sport, Kultur, Rundfunk und Verlagswesen, religiöse und andere Gemeinschaftsangelegenheiten.",
           "Recreation, sport, culture, broadcasting and publishing, religious and other community services."),
    "09": ("Elementar-, Primar-, Sekundar- und Tertiärbereich sowie Hilfsdienste für das Bildungswesen.",
           "Pre-primary, primary, secondary and tertiary education and subsidiary services to education."),
    "10": ("Krankheit und Erwerbsunfähigkeit, Alter, Hinterbliebene, Familie, Arbeitslosigkeit, Wohnen und soziale Ausgrenzung – "
           "überwiegend Geldleistungen. Gesundheitsleistungen stehen unter 07.",
           "Sickness and disability, old age, survivors, family, unemployment, housing and social exclusion – mostly cash benefits. "
           "Health services are under 07."),
}
