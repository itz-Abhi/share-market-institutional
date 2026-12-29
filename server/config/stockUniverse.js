/**
 * Curated Universe of 59 NSE Equities (Large Cap, Mid Cap & Small Cap)
 * IDs 1-15 preserve baseline seed IDs for watchlists, enquiries, and E2E tests.
 */

const RAW_STOCK_DEFINITIONS = [
  // ---- BASELINE SEEDED EQUITIES (IDs 1-15) ----
  [1, 'RELIANCE', 'Reliance Industries Ltd.', 'Large Cap', 'Energy & Conglomerate', 1347.30, 1369.10, 1368.00, 1341.00, 1611.80, 1152.20, 8432100, '18,22,500 Cr', 27.2, 0.38, 'INE002A01018', 'Leading energy, petrochemicals, telecommunications, and retail conglomerate in India.'],
  [2, 'TCS', 'Tata Consultancy Services Ltd.', 'Large Cap', 'Information Technology', 2520.00, 2625.00, 2630.00, 2505.00, 3490.00, 2410.00, 3125400, '9,12,400 Cr', 24.8, 1.95, 'INE467B01029', 'Global multinational information technology and IT consulting corporation.'],
  [3, 'HDFCBANK', 'HDFC Bank Ltd.', 'Large Cap', 'Banking & Finance', 853.50, 868.10, 872.00, 849.00, 995.00, 780.00, 14205600, '12,96,400 Cr', 17.8, 1.15, 'INE040A01034', 'Largest private sector bank in India offering commercial, retail and corporate services.'],
  [4, 'INFY', 'Infosys Ltd.', 'Large Cap', 'Information Technology', 1147.60, 1175.00, 1180.00, 1142.00, 1650.00, 1115.00, 6542100, '4,76,800 Cr', 21.5, 2.35, 'INE009A01021', 'Global leader in next-generation digital services, cloud and cognitive consulting.'],
  [5, 'ICICIBANK', 'ICICI Bank Ltd.', 'Large Cap', 'Banking & Finance', 1646.40, 1646.00, 1662.00, 1635.00, 1720.00, 1210.00, 9871200, '11,62,300 Cr', 19.2, 0.75, 'INE090A01021', 'Leading private sector bank providing comprehensive retail and institutional banking.'],
  [6, 'BHARTIARTL', 'Bharti Airtel Ltd.', 'Large Cap', 'Telecommunications', 2059.10, 2097.50, 2108.00, 2048.00, 2190.00, 1460.00, 5214000, '11,72,800 Cr', 58.4, 0.45, 'INE397D01024', 'Global telecommunications company operating across India, South Asia and Africa.'],
  [7, 'LT', 'Larsen & Toubro Ltd.', 'Large Cap', 'Infrastructure & Engineering', 4119.20, 4158.00, 4175.00, 4090.20, 4350.00, 3150.00, 2410200, '5,66,400 Cr', 35.1, 0.85, 'INE018A01030', 'Major Indian multinational conglomerate with key operations in engineering, construction, and manufacturing.'],
  [8, 'TATAMOTORS', 'Tata Motors Ltd.', 'Large Cap', 'Automobile', 264.10, 268.00, 271.50, 261.00, 390.00, 235.00, 11234000, '97,200 Cr', 11.2, 0.70, 'INE155A01022', 'Automotive manufacturing company known for passenger cars and EV mobility solutions.', 'TMPV.NS'],
  [9, 'SUNPHARMA', 'Sun Pharmaceutical Industries Ltd.', 'Large Cap', 'Healthcare & Pharma', 1893.10, 1875.20, 1905.00, 1868.00, 1995.00, 1480.00, 2894000, '4,54,100 Cr', 39.2, 0.72, 'INE044A01036', 'Largest specialty generic pharmaceutical company in India with strong global presence.'],
  [10, 'TITAN', 'Titan Company Ltd.', 'Large Cap', 'Consumer Goods & Luxury', 4608.70, 4640.00, 4660.00, 4590.00, 4880.00, 3355.00, 1420000, '4,09,200 Cr', 92.4, 0.28, 'INE280A01028', 'Leading lifestyle brand company specializing in jewelry, watches, eyewear and accessories.'],
  [11, 'POLYCAB', 'Polycab India Ltd.', 'Mid Cap', 'Electrical Equipment', 7472.00, 7380.00, 7520.00, 7350.00, 7850.00, 5200.00, 890000, '1,12,400 Cr', 48.6, 0.44, 'INE455K01017', 'Leading manufacturer of wires and cables and fast growing player in the FMEG space.'],
  [12, 'PERSISTENT', 'Persistent Systems Ltd.', 'Mid Cap', 'Information Technology', 6165.50, 6190.00, 6230.00, 6110.00, 6780.00, 4350.00, 640000, '96,100 Cr', 61.3, 0.58, 'INE262H01013', 'Digital engineering and enterprise modernization software specialist.'],
  [13, 'DIXON', 'Dixon Technologies (India) Ltd.', 'Mid Cap', 'Electronics Manufacturing', 13209.00, 13080.00, 13450.00, 12950.00, 18400.00, 9100.00, 480000, '79,400 Cr', 108.5, 0.08, 'INE935N01020', 'Electronic manufacturing services (EMS) partner for global consumer tech brands.'],
  [14, 'KAYNES', 'Kaynes Technology India Ltd.', 'Small Cap', 'Electronics Manufacturing', 2693.00, 2650.00, 2740.00, 2610.00, 5600.00, 2200.00, 340000, '17,200 Cr', 74.2, 0.05, 'INE918Z01012', 'Integrated electronics manufacturing company with IoT-enabled solutions capability.'],
  [15, 'CDSL', 'Central Depository Services Ltd.', 'Mid Cap', 'Financial Services', 1430.90, 1410.00, 1452.00, 1395.00, 1989.00, 1050.00, 2100000, '29,900 Cr', 55.9, 1.32, 'INE736A01011', 'Leading securities depository in India facilitating electronic holdings.'],

  // ---- ADDITIONAL LARGE CAP LEADERS (IDs 16-39) ----
  [16, 'SBIN', 'State Bank of India', 'Large Cap', 'Banking & Finance', 1127.20, 1135.00, 1142.00, 1118.00, 1190.00, 740.00, 14500000, '10,06,100 Cr', 12.8, 1.35, 'INE062A01020', 'India’s largest public sector bank serving retail, SME, corporate and treasury segments.'],
  [17, 'ITC', 'ITC Limited', 'Large Cap', 'Consumer Goods & FMCG', 302.30, 305.00, 307.00, 300.50, 528.00, 295.00, 18200000, '3,78,400 Cr', 22.1, 3.85, 'INE154A01025', 'Diversified conglomerate with leadership across FMCG, paperboards, packaging and agribusiness.'],
  [18, 'WIPRO', 'Wipro Ltd.', 'Large Cap', 'Information Technology', 192.15, 196.40, 198.00, 190.80, 324.00, 188.00, 9100000, '2,01,300 Cr', 18.4, 1.15, 'INE075A01022', 'Global information technology, consulting and business process services provider.'],
  [19, 'HCLTECH', 'HCL Technologies Ltd.', 'Large Cap', 'Information Technology', 1388.00, 1415.00, 1425.00, 1380.00, 2012.00, 1310.00, 3450000, '3,76,600 Cr', 23.6, 3.40, 'INE860A01027', 'Next-generation global technology enterprise helping companies reimagine operations for the digital age.'],
  [20, 'BAJFINANCE', 'Bajaj Finance Ltd.', 'Large Cap', 'Banking & Finance', 1078.70, 1088.00, 1096.00, 1070.00, 1140.00, 690.00, 5800000, '6,68,200 Cr', 36.4, 0.42, 'INE296A01024', 'India’s leading diversified non-banking financial company focused on consumer and SME lending.'],
  [21, 'MARUTI', 'Maruti Suzuki India Ltd.', 'Large Cap', 'Automobile', 13550.00, 13620.00, 13700.00, 13480.00, 14200.00, 10800.00, 520000, '4,26,100 Cr', 28.9, 0.92, 'INE585B01010', 'India’s largest passenger vehicle manufacturer with nationwide sales and service network.'],
  [22, 'AXISBANK', 'Axis Bank Ltd.', 'Large Cap', 'Banking & Finance', 1395.40, 1408.00, 1416.00, 1388.00, 1465.00, 1040.00, 8200000, '4,31,900 Cr', 15.8, 0.12, 'INE238A01034', 'Major private sector bank offering corporate, retail and wealth banking solutions across India.'],
  [23, 'KOTAKBANK', 'Kotak Mahindra Bank Ltd.', 'Large Cap', 'Banking & Finance', 517.15, 522.00, 526.00, 514.00, 595.00, 410.00, 6100000, '5,14,200 Cr', 21.4, 0.15, 'INE237A01028', 'Leading private sector bank and financial services group in India.'],
  [24, 'HINDUNILVR', 'Hindustan Unilever Ltd.', 'Large Cap', 'Consumer Goods & FMCG', 2140.50, 2158.00, 2170.00, 2130.00, 2980.00, 2090.00, 1950000, '5,02,900 Cr', 49.5, 1.98, 'INE030A01027', 'India’s largest fast-moving consumer goods company across home, personal care and foods.'],
  [25, 'ASIANPAINT', 'Asian Paints Ltd.', 'Large Cap', 'Consumer Goods & FMCG', 2566.80, 2585.00, 2600.00, 2550.00, 3394.00, 2210.00, 1420000, '2,46,200 Cr', 51.2, 1.25, 'INE021A01026', 'India’s premier decorative and industrial coatings manufacturer.'],
  [26, 'ADANIENT', 'Adani Enterprises Ltd.', 'Large Cap', 'Energy & Conglomerate', 2613.40, 2645.00, 2660.00, 2595.00, 3417.00, 2180.00, 2650000, '3,01,600 Cr', 64.8, 0.06, 'INE423A01024', 'Flagship incubator of the Adani Group across airports, data centers, green hydrogen and roads.'],
  [27, 'ADANIPORTS', 'Adani Ports & SEZ Ltd.', 'Large Cap', 'Infrastructure & Engineering', 1915.00, 1932.00, 1945.00, 1902.00, 2040.00, 1180.00, 3840000, '4,13,600 Cr', 36.2, 0.35, 'INE742F01042', 'India’s largest private commercial port operator and integrated logistics provider.'],
  [28, 'NTPC', 'NTPC Ltd.', 'Large Cap', 'Power & Utilities', 325.95, 329.00, 331.50, 323.00, 448.00, 295.00, 12800000, '3,16,000 Cr', 16.4, 2.38, 'INE733E01010', 'India’s largest integrated power utility expanding rapidly into renewable energy capacity.'],
  [29, 'POWERGRID', 'Power Grid Corporation of India Ltd.', 'Large Cap', 'Power & Utilities', 268.35, 271.00, 273.50, 266.80, 366.00, 255.00, 14100000, '2,49,600 Cr', 16.9, 4.10, 'INE752E01010', 'Maharatna central transmission utility operating India’s national power grid.'],
  [30, 'ONGC', 'Oil & Natural Gas Corporation Ltd.', 'Large Cap', 'Energy & Conglomerate', 221.06, 224.00, 225.50, 219.80, 345.00, 212.00, 16500000, '2,78,100 Cr', 7.4, 5.10, 'INE213A01029', 'India’s largest crude oil and natural gas exploration and production enterprise.'],
  [31, 'COALINDIA', 'Coal India Ltd.', 'Large Cap', 'Metals & Mining', 390.75, 394.00, 397.00, 388.50, 543.00, 362.00, 7400000, '2,40,800 Cr', 7.8, 6.20, 'INE522F01014', 'Largest state-owned coal producer in the world supplying core energy demand in India.'],
  [32, 'TATASTEEL', 'Tata Steel Ltd.', 'Large Cap', 'Metals & Mining', 161.07, 163.20, 164.50, 159.90, 184.60, 128.00, 28500000, '2,01,000 Cr', 29.4, 2.15, 'INE081A01020', 'Leading global steelmaker with integrated operations across India and Europe.'],
  [33, 'JSWSTEEL', 'JSW Steel Ltd.', 'Large Cap', 'Metals & Mining', 1315.50, 1326.00, 1335.00, 1306.00, 1380.00, 880.00, 2140000, '3,21,700 Cr', 44.1, 0.56, 'INE019A01038', 'Flagship steel company of JSW Group and India’s largest steel exporter.'],
  [34, 'M&M', 'Mahindra & Mahindra Ltd.', 'Large Cap', 'Automobile', 3408.00, 3432.00, 3455.00, 3385.00, 3650.00, 2450.00, 2480000, '4,23,800 Cr', 31.8, 0.65, 'INE101A01026', 'Market leader in SUVs, commercial utility vehicles and farm tractors across India.'],
  [35, 'ULTRACEMCO', 'UltraTech Cement Ltd.', 'Large Cap', 'Infrastructure & Engineering', 12342.00, 12420.00, 12490.00, 12280.00, 12950.00, 9980.00, 360000, '3,56,300 Cr', 47.6, 0.58, 'INE481G01011', 'Largest manufacturer of grey cement and ready mix concrete in India.'],
  [36, 'BAJAJFINSV', 'Bajaj Finserv Ltd.', 'Large Cap', 'Financial Services', 1809.50, 1825.00, 1838.00, 1798.00, 2029.00, 1490.00, 1780000, '2,88,900 Cr', 33.4, 0.08, 'INE918I01026', 'Holding company for lending, general insurance, life insurance and wealth businesses.'],
  [37, 'DRREDDY', 'Dr. Reddy’s Laboratories Ltd.', 'Large Cap', 'Healthcare & Pharma', 1361.70, 1352.00, 1374.00, 1345.00, 1421.00, 1120.00, 1520000, '1,13,600 Cr', 20.8, 0.62, 'INE089A01031', 'Integrated global pharmaceutical enterprise offering generics, APIs and biosimilars.'],
  [38, 'CIPLA', 'Cipla Ltd.', 'Large Cap', 'Healthcare & Pharma', 1433.70, 1425.00, 1448.00, 1418.00, 1702.00, 1310.00, 1890000, '1,15,800 Cr', 26.2, 0.90, 'INE059A01026', 'Global pharmaceutical company focused on respiratory, complex generics and wellness products.'],
  [39, 'TRENT', 'Trent Ltd.', 'Large Cap', 'Consumer Goods & Luxury', 3439.00, 3475.00, 3495.00, 3415.00, 7490.00, 3210.00, 1650000, '1,22,200 Cr', 82.4, 0.10, 'INE849A01020', 'Tata Group retail powerhouse operating Westside, Zudio and Star format stores.'],

  // ---- DEFENCE, RAIL, NEW-AGE & MID CAP LEADERS (IDs 40-52) ----
  [40, 'HAL', 'Hindustan Aeronautics Ltd.', 'Large Cap', 'Aerospace & Defence', 5440.00, 5485.00, 5520.00, 5410.00, 5674.00, 3480.00, 1980000, '3,63,800 Cr', 44.8, 0.72, 'INE066F01020', 'Premier Indian aerospace and defence PSU designing and manufacturing aircraft and helicopters.'],
  [41, 'BEL', 'Bharat Electronics Ltd.', 'Large Cap', 'Aerospace & Defence', 416.60, 420.00, 424.00, 413.50, 445.00, 245.00, 18500000, '3,04,500 Cr', 59.4, 0.55, 'INE263A01024', 'Navratna defence electronics PSU manufacturing radar, avionics and communication systems.'],
  [42, 'DMART', 'Avenue Supermarts Ltd.', 'Large Cap', 'Consumer Goods & FMCG', 3515.40, 3545.00, 3568.00, 3490.00, 5484.00, 3340.00, 1120000, '2,28,700 Cr', 81.2, 0.00, 'INE192R01011', 'National supermarket chain operating D-Mart value retail stores across India.'],
  [43, 'ETERNAL', 'Eternal Ltd. (Zomato)', 'Large Cap', 'Consumer Tech & Services', 372.70, 376.00, 381.00, 369.00, 398.00, 195.00, 32400000, '3,59,600 Cr', 195.0, 0.00, 'INE758T01015', 'India’s leading food delivery, quick-commerce (Blinkit) and dining-out platform.'],
  [44, 'VBL', 'Varun Beverages Ltd.', 'Large Cap', 'Consumer Goods & FMCG', 423.05, 427.00, 431.00, 419.50, 681.00, 405.00, 6420000, '1,43,100 Cr', 52.8, 0.25, 'INE200M01039', 'Second largest PepsiCo franchise bottler worldwide outside the United States.'],
  [45, 'INDIGO', 'InterGlobe Aviation Ltd.', 'Large Cap', 'Aviation & Logistics', 5469.50, 5510.00, 5545.00, 5435.00, 5890.00, 3720.00, 1340000, '2,11,300 Cr', 28.4, 0.00, 'INE646L01027', 'India’s largest passenger airline operating IndiGo domestic and international routes.'],
  [46, 'PFC', 'Power Finance Corporation Ltd.', 'Mid Cap', 'Financial Services', 322.00, 326.00, 329.00, 319.50, 580.00, 305.00, 8950000, '1,06,200 Cr', 5.2, 4.15, 'INE134E01011', 'Maharatna NBFC financing India’s power generation, transmission and renewable projects.'],
  [47, 'RECLTD', 'REC Limited', 'Mid Cap', 'Financial Services', 294.15, 298.00, 301.00, 291.50, 654.00, 282.00, 9640000, '77,400 Cr', 5.1, 4.80, 'INE020B01018', 'Infrastructure finance company powering India’s rural and urban electricity modernization.'],
  [48, 'CGPOWER', 'CG Power & Industrial Solutions Ltd.', 'Mid Cap', 'Electrical Equipment', 816.40, 824.00, 832.00, 811.00, 874.00, 540.00, 2950000, '1,24,800 Cr', 112.4, 0.18, 'INE067A01029', 'Murugappa Group engineering leader in transformers, motors, switchgear and OSAT semiconductors.'],
  [49, 'COFORGE', 'Coforge Ltd.', 'Mid Cap', 'Information Technology', 2041.20, 2068.00, 2085.00, 2028.00, 2240.00, 1280.00, 1450000, '68,200 Cr', 62.5, 1.10, 'INE591G01025', 'Global digital services and cloud engineering solutions firm focused on BFS, travel and insurance.'],
  [50, 'IRCTC', 'IRCTC Ltd.', 'Mid Cap', 'Consumer Tech & Services', 447.55, 452.00, 456.00, 444.00, 1138.00, 430.00, 3120000, '35,800 Cr', 31.4, 1.55, 'INE335Y01020', 'Indian Railways digital ticketing, catering, tourism and packaged drinking water subsidiary.'],
  [51, 'SUZLON', 'Suzlon Energy Ltd.', 'Mid Cap', 'Power & Utilities', 35.77, 36.25, 36.80, 35.40, 86.00, 34.20, 48500000, '48,800 Cr', 41.2, 0.00, 'INE040H01021', 'Renewable energy wind turbine manufacturer and O&M services provider in India.'],
  [52, 'KPITTECH', 'KPIT Technologies Ltd.', 'Mid Cap', 'Information Technology', 514.80, 522.00, 528.00, 511.00, 1928.00, 498.00, 1980000, '14,100 Cr', 22.8, 0.95, 'INE04I401011', 'Software partner to global automotive OEMs for SDVs, autonomous driving and EV powertrains.'],

  // ---- SMALL CAP & EMERGING LEADERS (IDs 53-59) ----
  [53, 'RVNL', 'Rail Vikas Nigam Ltd.', 'Mid Cap', 'Infrastructure & Engineering', 186.55, 189.20, 191.50, 185.00, 647.00, 178.00, 14200000, '38,900 Cr', 32.5, 0.98, 'INE415G01027', 'Railway infrastructure PSU executing track doubling, electrification, metro and bridge projects.'],
  [54, 'ANGELONE', 'Angel One Ltd.', 'Small Cap', 'Financial Services', 380.00, 385.50, 389.00, 376.00, 3500.00, 350.00, 2650000, '3,430 Cr', 19.4, 2.20, 'INE732I01021', 'Technology-led Indian retail stock broking, wealth management and financial distribution platform.'],
  [55, 'CAMS', 'Computer Age Management Services Ltd.', 'Small Cap', 'Financial Services', 718.95, 724.00, 730.00, 712.00, 1070.00, 640.00, 980000, '17,700 Cr', 38.6, 1.85, 'INE596I01020', 'India’s largest mutual fund transfer agency and financial infrastructure technology provider.'],
  [56, 'NBCC', 'NBCC (India) Ltd.', 'Small Cap', 'Infrastructure & Engineering', 74.35, 75.40, 76.20, 73.60, 139.00, 68.00, 19800000, '20,070 Cr', 39.8, 0.85, 'INE095N01031', 'Navratna PSU specializing in project management consultancy, redevelopment and EPC works.'],
  [57, 'IREDA', 'Indian Renewable Energy Dev. Agency', 'Small Cap', 'Financial Services', 123.81, 125.50, 127.00, 122.40, 310.00, 118.00, 16500000, '33,270 Cr', 21.6, 0.00, 'INE202E01016', 'Navratna green financing NBFC funding solar, wind, hydro and clean energy infrastructure.'],
  [58, 'TATATECH', 'Tata Technologies Ltd.', 'Small Cap', 'Information Technology', 696.95, 704.00, 710.00, 692.00, 1136.00, 650.00, 1840000, '28,270 Cr', 42.1, 1.35, 'INE142M01025', 'Global engineering and product lifecycle digital services company part of the Tata Group.'],
  [59, 'CYIENT', 'Cyient Ltd.', 'Small Cap', 'Information Technology', 1222.60, 1238.00, 1245.00, 1212.00, 2155.00, 1150.00, 720000, '13,560 Cr', 23.4, 2.15, 'INE136B01020', 'Global engineering, manufacturing and digital technology solutions provider.'],
];

const STOCK_UNIVERSE = RAW_STOCK_DEFINITIONS.map(
  ([
    id,
    symbol,
    name,
    category,
    sector,
    current_price,
    previous_close,
    day_high,
    day_low,
    year_high,
    year_low,
    volume,
    market_cap,
    pe_ratio,
    dividend_yield,
    isin,
    description,
    yahooSymbolOverride = null,
  ]) => {
    const day_change = Number((current_price - previous_close).toFixed(2));
    const day_change_percent = Number(((day_change / previous_close) * 100).toFixed(2));
    return {
      id,
      symbol,
      name,
      exchange: 'NSE',
      category,
      sector,
      isin,
      yahoo_symbol: yahooSymbolOverride || `${symbol}.NS`,
      current_price,
      previous_close,
      day_change,
      day_change_percent,
      day_high,
      day_low,
      year_high,
      year_low,
      volume,
      market_cap,
      pe_ratio,
      dividend_yield,
      description,
      is_active: 1,
      data_source: 'DEMO',
    };
  }
);

const createFallbackStocks = () => {
  const now = new Date().toISOString();
  return STOCK_UNIVERSE.map(({ isin, yahoo_symbol, ...stock }) => ({
    ...stock,
    last_updated_at: now,
  }));
};

module.exports = {
  STOCK_UNIVERSE,
  createFallbackStocks,
};
