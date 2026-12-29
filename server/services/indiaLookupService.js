/**
 * Smart Indian Postal PIN Code & Bank/IFSC Lookup Service
 * Combines fast offline curated Indian localities/banks with live India Post & Razorpay IFSC APIs.
 */

const CITY_PIN_DIRECTORY = [
  { keywords: ['mumbai', 'fort', 'nariman point', 'churchgate', 'colaba', 'marine drive'], city: 'Mumbai', state: 'Maharashtra', pincode: '400001', area: 'Fort / South Mumbai' },
  { keywords: ['bandra', 'pali hill', 'khar'], city: 'Mumbai', state: 'Maharashtra', pincode: '400050', area: 'Bandra West' },
  { keywords: ['andheri', 'marol', 'chakala', 'seepz'], city: 'Mumbai', state: 'Maharashtra', pincode: '400069', area: 'Andheri East' },
  { keywords: ['powai', 'hiranandani', 'vikhroli'], city: 'Mumbai', state: 'Maharashtra', pincode: '400076', area: 'Powai' },
  { keywords: ['bkc', 'bandra kurla', 'kurla'], city: 'Mumbai', state: 'Maharashtra', pincode: '400051', area: 'Bandra Kurla Complex' },
  { keywords: ['thane', 'ghodbunder'], city: 'Thane', state: 'Maharashtra', pincode: '400601', area: 'Thane West' },
  { keywords: ['navi mumbai', 'vashi', 'nerul', 'belapur'], city: 'Navi Mumbai', state: 'Maharashtra', pincode: '400703', area: 'Vashi' },
  { keywords: ['pune', 'shivajinagar', 'mg road pune', 'camp pune', 'deccan'], city: 'Pune', state: 'Maharashtra', pincode: '411001', area: 'Pune GPO / MG Road' },
  { keywords: ['hinjewadi', 'wakad', 'baner'], city: 'Pune', state: 'Maharashtra', pincode: '411057', area: 'Hinjewadi' },
  { keywords: ['kothrud', 'karve nagar'], city: 'Pune', state: 'Maharashtra', pincode: '411038', area: 'Kothrud' },
  { keywords: ['nagpur', 'sitabuldi', 'civil lines nagpur'], city: 'Nagpur', state: 'Maharashtra', pincode: '440001', area: 'Nagpur GPO' },
  { keywords: ['nashik', 'college road nashik'], city: 'Nashik', state: 'Maharashtra', pincode: '422001', area: 'Nashik City' },
  { keywords: ['new delhi', 'delhi', 'connaught place', 'janpath', 'barakhamba'], city: 'New Delhi', state: 'Delhi (NCT)', pincode: '110001', area: 'Connaught Place' },
  { keywords: ['saket', 'hauz khas', 'malviya nagar'], city: 'New Delhi', state: 'Delhi (NCT)', pincode: '110017', area: 'Saket / South Delhi' },
  { keywords: ['dwarka', 'janakpuri'], city: 'New Delhi', state: 'Delhi (NCT)', pincode: '110075', area: 'Dwarka' },
  { keywords: ['rohini', 'pitampura'], city: 'New Delhi', state: 'Delhi (NCT)', pincode: '110085', area: 'Rohini' },
  { keywords: ['noida', 'sector 62', 'sector 18 noida'], city: 'Noida', state: 'Uttar Pradesh', pincode: '201301', area: 'Noida Sector 18' },
  { keywords: ['gurgaon', 'gurugram', 'cyber city', 'dlf phase', 'mg road gurgaon'], city: 'Gurugram', state: 'Haryana', pincode: '122002', area: 'DLF Cyber City' },
  { keywords: ['faridabad'], city: 'Faridabad', state: 'Haryana', pincode: '121001', area: 'Faridabad NIT' },
  { keywords: ['bengaluru', 'bangalore', 'mg road bangalore', 'brigade road', 'indiranagar'], city: 'Bengaluru', state: 'Karnataka', pincode: '560001', area: 'Bengaluru GPO' },
  { keywords: ['koramangala', 'hsr layout', 'btm layout'], city: 'Bengaluru', state: 'Karnataka', pincode: '560034', area: 'Koramangala' },
  { keywords: ['whitefield', 'marathahalli', 'itpl'], city: 'Bengaluru', state: 'Karnataka', pincode: '560066', area: 'Whitefield' },
  { keywords: ['electronic city', 'hosur road'], city: 'Bengaluru', state: 'Karnataka', pincode: '560100', area: 'Electronic City' },
  { keywords: ['jayanagar', 'jp nagar', 'basavanagudi'], city: 'Bengaluru', state: 'Karnataka', pincode: '560011', area: 'Jayanagar' },
  { keywords: ['hyderabad', 'abids', 'koti'], city: 'Hyderabad', state: 'Telangana', pincode: '500001', area: 'Hyderabad GPO' },
  { keywords: ['banjara hills', 'jubilee hills'], city: 'Hyderabad', state: 'Telangana', pincode: '500034', area: 'Banjara Hills' },
  { keywords: ['hitech city', 'madhapur', 'gachibowli', 'kondapur'], city: 'Hyderabad', state: 'Telangana', pincode: '500081', area: 'HITEC City / Madhapur' },
  { keywords: ['chennai', 'parrys', 'george town', 'anna salai'], city: 'Chennai', state: 'Tamil Nadu', pincode: '600001', area: 'Chennai GPO' },
  { keywords: ['t nagar', 'thyagaraya nagar', 'adyar', 'velachery'], city: 'Chennai', state: 'Tamil Nadu', pincode: '600017', area: 'T. Nagar' },
  { keywords: ['omr', 'sholinganallur', 'guindy'], city: 'Chennai', state: 'Tamil Nadu', pincode: '600119', area: 'OMR Sholinganallur' },
  { keywords: ['coimbatore', 'rs puram', 'gandhipuram'], city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641001', area: 'Coimbatore Central' },
  { keywords: ['kolkata', 'dalhousie', 'bbd bag', 'park street'], city: 'Kolkata', state: 'West Bengal', pincode: '700001', area: 'BBD Bag / Kolkata GPO' },
  { keywords: ['salt lake', 'sector v kolkata', 'new town kolkata'], city: 'Kolkata', state: 'West Bengal', pincode: '700091', area: 'Salt Lake Sector V' },
  { keywords: ['ahmedabad', 'lal darwaja', 'ashram road', 'navrangpura', 'cg road'], city: 'Ahmedabad', state: 'Gujarat', pincode: '380001', area: 'Ahmedabad GPO' },
  { keywords: ['satellite ahmedabad', 'sg highway', 'prahlad nagar', 'bopal'], city: 'Ahmedabad', state: 'Gujarat', pincode: '380015', area: 'Satellite / SG Highway' },
  { keywords: ['surat', 'athwa', 'ring road surat', 'vesu'], city: 'Surat', state: 'Gujarat', pincode: '395001', area: 'Surat GPO' },
  { keywords: ['vadodara', 'alkapuri'], city: 'Vadodara', state: 'Gujarat', pincode: '390001', area: 'Vadodara Central' },
  { keywords: ['rajkot'], city: 'Rajkot', state: 'Gujarat', pincode: '360001', area: 'Rajkot City' },
  { keywords: ['jaipur', 'mi road', 'c-scheme', 'c scheme', 'johari bazar'], city: 'Jaipur', state: 'Rajasthan', pincode: '302001', area: 'Jaipur GPO / MI Road' },
  { keywords: ['malviya nagar jaipur', 'vaishali nagar jaipur', 'mansarovar'], city: 'Jaipur', state: 'Rajasthan', pincode: '302017', area: 'Malviya Nagar' },
  { keywords: ['udaipur'], city: 'Udaipur', state: 'Rajasthan', pincode: '313001', area: 'Udaipur City' },
  { keywords: ['jodhpur'], city: 'Jodhpur', state: 'Rajasthan', pincode: '342001', area: 'Jodhpur City' },
  { keywords: ['lucknow', 'hazratganj', 'gomti nagar'], city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001', area: 'Hazratganj / GPO' },
  { keywords: ['kanpur', 'civil lines kanpur'], city: 'Kanpur', state: 'Uttar Pradesh', pincode: '208001', area: 'Kanpur GPO' },
  { keywords: ['varanasi', 'banaras'], city: 'Varanasi', state: 'Uttar Pradesh', pincode: '221001', area: 'Varanasi City' },
  { keywords: ['agra', 'tajganj'], city: 'Agra', state: 'Uttar Pradesh', pincode: '282001', area: 'Agra GPO' },
  { keywords: ['indore', 'vijay nagar indore', 'mg road indore', 'rajwada'], city: 'Indore', state: 'Madhya Pradesh', pincode: '452001', area: 'Indore GPO' },
  { keywords: ['bhopal', 'arera colony', 'mp nagar'], city: 'Bhopal', state: 'Madhya Pradesh', pincode: '462001', area: 'Bhopal GPO' },
  { keywords: ['chandigarh', 'sector 17 chandigarh', 'mohali', 'panchkula'], city: 'Chandigarh', state: 'Chandigarh', pincode: '160017', area: 'Sector 17 Chandigarh' },
  { keywords: ['ludhiana'], city: 'Ludhiana', state: 'Punjab', pincode: '141001', area: 'Ludhiana GPO' },
  { keywords: ['amritsar'], city: 'Amritsar', state: 'Punjab', pincode: '143001', area: 'Amritsar GPO' },
  { keywords: ['patna', 'boring road', 'kankarbagh'], city: 'Patna', state: 'Bihar', pincode: '800001', area: 'Patna GPO' },
  { keywords: ['ranchi', 'main road ranchi'], city: 'Ranchi', state: 'Jharkhand', pincode: '834001', area: 'Ranchi GPO' },
  { keywords: ['bhubaneswar', 'saheed nagar'], city: 'Bhubaneswar', state: 'Odisha', pincode: '751001', area: 'Bhubaneswar GPO' },
  { keywords: ['guwahati', 'gs road'], city: 'Guwahati', state: 'Assam', pincode: '781001', area: 'Guwahati GPO' },
  { keywords: ['kochi', 'ernakulam', 'mg road kochi', 'kakkanad'], city: 'Kochi', state: 'Kerala', pincode: '682001', area: 'Ernakulam / Kochi' },
  { keywords: ['thiruvananthapuram', 'trivandrum'], city: 'Thiruvananthapuram', state: 'Kerala', pincode: '695001', area: 'Trivandrum GPO' },
  { keywords: ['panaji', 'goa', 'margao'], city: 'Panaji', state: 'Goa', pincode: '403001', area: 'Panaji Goa' },
  { keywords: ['dehradun', 'rajpur road'], city: 'Dehradun', state: 'Uttarakhand', pincode: '248001', area: 'Dehradun GPO' },
  { keywords: ['mysuru', 'mysore'], city: 'Mysuru', state: 'Karnataka', pincode: '570001', area: 'Mysuru GPO' },
  { keywords: ['mangaluru', 'mangalore'], city: 'Mangaluru', state: 'Karnataka', pincode: '575001', area: 'Mangaluru GPO' },
  { keywords: ['hubballi', 'hubli', 'dharwad'], city: 'Hubballi', state: 'Karnataka', pincode: '580020', area: 'Hubballi' },
  { keywords: ['belagavi', 'belgaum'], city: 'Belagavi', state: 'Karnataka', pincode: '590001', area: 'Belagavi GPO' },
  { keywords: ['visakhapatnam', 'vizag'], city: 'Visakhapatnam', state: 'Andhra Pradesh', pincode: '530001', area: 'Visakhapatnam GPO' },
  { keywords: ['vijayawada'], city: 'Vijayawada', state: 'Andhra Pradesh', pincode: '520001', area: 'Vijayawada GPO' },
  { keywords: ['tirupati'], city: 'Tirupati', state: 'Andhra Pradesh', pincode: '517501', area: 'Tirupati' },
  { keywords: ['warangal'], city: 'Warangal', state: 'Telangana', pincode: '506002', area: 'Warangal' },
  { keywords: ['madurai'], city: 'Madurai', state: 'Tamil Nadu', pincode: '625001', area: 'Madurai GPO' },
  { keywords: ['tiruchirappalli', 'trichy'], city: 'Tiruchirappalli', state: 'Tamil Nadu', pincode: '620001', area: 'Trichy GPO' },
  { keywords: ['salem'], city: 'Salem', state: 'Tamil Nadu', pincode: '636001', area: 'Salem GPO' },
  { keywords: ['kozhikode', 'calicut'], city: 'Kozhikode', state: 'Kerala', pincode: '673001', area: 'Kozhikode GPO' },
  { keywords: ['thrissur'], city: 'Thrissur', state: 'Kerala', pincode: '680001', area: 'Thrissur GPO' },
  { keywords: ['raipur'], city: 'Raipur', state: 'Chhattisgarh', pincode: '492001', area: 'Raipur GPO' },
  { keywords: ['bilaspur'], city: 'Bilaspur', state: 'Chhattisgarh', pincode: '495001', area: 'Bilaspur' },
  { keywords: ['bhilai'], city: 'Bhilai', state: 'Chhattisgarh', pincode: '490001', area: 'Bhilai' },
  { keywords: ['jabalpur'], city: 'Jabalpur', state: 'Madhya Pradesh', pincode: '482001', area: 'Jabalpur GPO' },
  { keywords: ['gwalior'], city: 'Gwalior', state: 'Madhya Pradesh', pincode: '474001', area: 'Gwalior GPO' },
  { keywords: ['ujjain'], city: 'Ujjain', state: 'Madhya Pradesh', pincode: '456001', area: 'Ujjain GPO' },
  { keywords: ['kota'], city: 'Kota', state: 'Rajasthan', pincode: '324001', area: 'Kota GPO' },
  { keywords: ['ajmer'], city: 'Ajmer', state: 'Rajasthan', pincode: '305001', area: 'Ajmer GPO' },
  { keywords: ['bikaner'], city: 'Bikaner', state: 'Rajasthan', pincode: '334001', area: 'Bikaner GPO' },
  { keywords: ['prayagraj', 'allahabad'], city: 'Prayagraj', state: 'Uttar Pradesh', pincode: '211001', area: 'Prayagraj GPO' },
  { keywords: ['ghaziabad'], city: 'Ghaziabad', state: 'Uttar Pradesh', pincode: '201001', area: 'Ghaziabad HPO' },
  { keywords: ['greater noida'], city: 'Greater Noida', state: 'Uttar Pradesh', pincode: '201308', area: 'Greater Noida' },
  { keywords: ['meerut'], city: 'Meerut', state: 'Uttar Pradesh', pincode: '250001', area: 'Meerut GPO' },
  { keywords: ['bareilly'], city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243001', area: 'Bareilly GPO' },
  { keywords: ['aligarh'], city: 'Aligarh', state: 'Uttar Pradesh', pincode: '202001', area: 'Aligarh GPO' },
  { keywords: ['moradabad'], city: 'Moradabad', state: 'Uttar Pradesh', pincode: '244001', area: 'Moradabad GPO' },
  { keywords: ['gorakhpur'], city: 'Gorakhpur', state: 'Uttar Pradesh', pincode: '273001', area: 'Gorakhpur GPO' },
  { keywords: ['jamshedpur'], city: 'Jamshedpur', state: 'Jharkhand', pincode: '831001', area: 'Jamshedpur GPO' },
  { keywords: ['dhanbad'], city: 'Dhanbad', state: 'Jharkhand', pincode: '826001', area: 'Dhanbad GPO' },
  { keywords: ['cuttack'], city: 'Cuttack', state: 'Odisha', pincode: '753001', area: 'Cuttack GPO' },
  { keywords: ['siliguri'], city: 'Siliguri', state: 'West Bengal', pincode: '734001', area: 'Siliguri' },
  { keywords: ['howrah'], city: 'Howrah', state: 'West Bengal', pincode: '711101', area: 'Howrah GPO' },
  { keywords: ['jammu'], city: 'Jammu', state: 'Jammu & Kashmir', pincode: '180001', area: 'Jammu GPO' },
  { keywords: ['srinagar'], city: 'Srinagar', state: 'Jammu & Kashmir', pincode: '190001', area: 'Srinagar GPO' },
  { keywords: ['shimla'], city: 'Shimla', state: 'Himachal Pradesh', pincode: '171001', area: 'Shimla GPO' },
  { keywords: ['jalandhar'], city: 'Jalandhar', state: 'Punjab', pincode: '144001', area: 'Jalandhar GPO' },
  { keywords: ['patiala'], city: 'Patiala', state: 'Punjab', pincode: '147001', area: 'Patiala GPO' },
  { keywords: ['chhatrapati sambhajinagar', 'aurangabad'], city: 'Chhatrapati Sambhajinagar', state: 'Maharashtra', pincode: '431001', area: 'Aurangabad GPO' },
  { keywords: ['solapur'], city: 'Solapur', state: 'Maharashtra', pincode: '413001', area: 'Solapur GPO' },
  { keywords: ['kolhapur'], city: 'Kolhapur', state: 'Maharashtra', pincode: '416001', area: 'Kolhapur GPO' },
  { keywords: ['amravati'], city: 'Amravati', state: 'Maharashtra', pincode: '444601', area: 'Amravati' },
  { keywords: ['nanded'], city: 'Nanded', state: 'Maharashtra', pincode: '431601', area: 'Nanded' },
  { keywords: ['kalyan', 'dombivli'], city: 'Kalyan', state: 'Maharashtra', pincode: '421301', area: 'Kalyan' },
  { keywords: ['vasai', 'virar'], city: 'Vasai', state: 'Maharashtra', pincode: '401201', area: 'Vasai' },
  { keywords: ['bhavnagar'], city: 'Bhavnagar', state: 'Gujarat', pincode: '364001', area: 'Bhavnagar GPO' },
  { keywords: ['jamnagar'], city: 'Jamnagar', state: 'Gujarat', pincode: '361001', area: 'Jamnagar GPO' },
  { keywords: ['gandhinagar'], city: 'Gandhinagar', state: 'Gujarat', pincode: '382010', area: 'Gandhinagar' },
  { keywords: ['anand', 'nadiad'], city: 'Anand', state: 'Gujarat', pincode: '388001', area: 'Anand' },
  { keywords: ['agartala'], city: 'Agartala', state: 'Tripura', pincode: '799001', area: 'Agartala GPO' },
  { keywords: ['imphal'], city: 'Imphal', state: 'Manipur', pincode: '795001', area: 'Imphal GPO' },
  { keywords: ['shillong'], city: 'Shillong', state: 'Meghalaya', pincode: '793001', area: 'Shillong GPO' },
  { keywords: ['aizawl'], city: 'Aizawl', state: 'Mizoram', pincode: '796001', area: 'Aizawl GPO' },
  { keywords: ['kohima'], city: 'Kohima', state: 'Nagaland', pincode: '797001', area: 'Kohima GPO' },
  { keywords: ['itanagar'], city: 'Itanagar', state: 'Arunachal Pradesh', pincode: '791111', area: 'Itanagar' },
  { keywords: ['gangtok'], city: 'Gangtok', state: 'Sikkim', pincode: '737101', area: 'Gangtok GPO' },
  { keywords: ['puducherry', 'pondicherry'], city: 'Puducherry', state: 'Puducherry', pincode: '605001', area: 'Puducherry GPO' },
  { keywords: ['leh'], city: 'Leh', state: 'Ladakh', pincode: '194101', area: 'Leh' }
];

// Normalize India Post state names to match Step 2 dropdown options
const STATE_ALIASES = {
  'delhi': 'Delhi (NCT)',
  'nct of delhi': 'Delhi (NCT)',
  'new delhi': 'Delhi (NCT)',
  'jammu and kashmir': 'Jammu & Kashmir',
  'jammu & kashmir': 'Jammu & Kashmir',
  'orissa': 'Odisha',
  'pondicherry': 'Puducherry',
  'uttaranchal': 'Uttarakhand',
  'chattisgarh': 'Chhattisgarh'
};

const CANONICAL_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi (NCT)', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Chandigarh', 'Jammu & Kashmir', 'Ladakh', 'Puducherry'
];

function normalizeStateName(raw = '') {
  const trimmed = String(raw || '').trim();
  const lower = trimmed.toLowerCase();
  if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
  const canonical = CANONICAL_STATES.find((s) => s.toLowerCase() === lower);
  return canonical || trimmed;
}

/**
 * Known Indian bank IFSC hub codes per city + account number pattern heuristics.
 * Note: Account numbers alone do not encode branch IFSC in India, so we pair
 * length/prefix recognition (or chosen Bank Name) with Step 2 City to suggest the IFSC.
 */
const BANK_DIRECTORY = [
  {
    name: 'State Bank of India',
    code: 'SBIN',
    defaultIfsc: 'SBIN0000300',
    defaultBranch: 'Mumbai Main Branch',
    cities: {
      mumbai: { ifsc: 'SBIN0000300', branch: 'Mumbai Main Branch' },
      'new delhi': { ifsc: 'SBIN0000691', branch: 'New Delhi Main Branch' },
      delhi: { ifsc: 'SBIN0000691', branch: 'New Delhi Main Branch' },
      bengaluru: { ifsc: 'SBIN0000813', branch: 'Bengaluru Main Branch' },
      hyderabad: { ifsc: 'SBIN0000847', branch: 'Hyderabad Main Branch' },
      pune: { ifsc: 'SBIN0000454', branch: 'Pune Main Branch' },
      chennai: { ifsc: 'SBIN0000800', branch: 'Chennai Main Branch' },
      kolkata: { ifsc: 'SBIN0000001', branch: 'Kolkata Main Branch' },
      ahmedabad: { ifsc: 'SBIN0000301', branch: 'Ahmedabad Main Branch' },
      jaipur: { ifsc: 'SBIN0000656', branch: 'Jaipur Main Branch' },
      lucknow: { ifsc: 'SBIN0000125', branch: 'Lucknow Main Branch' },
      indore: { ifsc: 'SBIN0000387', branch: 'Indore Main Branch' },
      surat: { ifsc: 'SBIN0000488', branch: 'Surat Main Branch' },
      chandigarh: { ifsc: 'SBIN0000628', branch: 'Chandigarh Sector 17' }
    },
    matchesAccount: (acc) => acc.length === 11 && /^[1-6]/.test(acc)
  },
  {
    name: 'HDFC Bank',
    code: 'HDFC',
    defaultIfsc: 'HDFC0000001',
    defaultBranch: 'Nariman Point Mumbai',
    cities: {
      mumbai: { ifsc: 'HDFC0000001', branch: 'Tulsiani Chambers, Nariman Point' },
      'new delhi': { ifsc: 'HDFC0000003', branch: 'Kasturba Gandhi Marg, New Delhi' },
      delhi: { ifsc: 'HDFC0000003', branch: 'Kasturba Gandhi Marg, New Delhi' },
      bengaluru: { ifsc: 'HDFC0000009', branch: 'Richmond Road, Bengaluru' },
      hyderabad: { ifsc: 'HDFC0000021', branch: 'Lakdikapul, Hyderabad' },
      pune: { ifsc: 'HDFC0000007', branch: 'Bhandarkar Road, Pune' },
      chennai: { ifsc: 'HDFC0000004', branch: 'Anna Salai, Chennai' },
      kolkata: { ifsc: 'HDFC0000008', branch: 'Stephen House, Kolkata' },
      ahmedabad: { ifsc: 'HDFC0000006', branch: 'Navrangpura, Ahmedabad' },
      jaipur: { ifsc: 'HDFC0000054', branch: 'Ashok Marg, C-Scheme Jaipur' },
      lucknow: { ifsc: 'HDFC0000078', branch: 'Hazratganj, Lucknow' },
      indore: { ifsc: 'HDFC0000036', branch: 'MG Road, Indore' },
      surat: { ifsc: 'HDFC0000067', branch: 'Parle Point, Surat' }
    },
    matchesAccount: (acc) => acc.length === 14 && /^(5010|5020|0\d{3})/.test(acc)
  },
  {
    name: 'ICICI Bank',
    code: 'ICIC',
    defaultIfsc: 'ICIC0000004',
    defaultBranch: 'Nariman Point Mumbai',
    cities: {
      mumbai: { ifsc: 'ICIC0000004', branch: 'Nariman Point, Mumbai' },
      'new delhi': { ifsc: 'ICIC0000007', branch: 'Connaught Place, New Delhi' },
      delhi: { ifsc: 'ICIC0000007', branch: 'Connaught Place, New Delhi' },
      bengaluru: { ifsc: 'ICIC0000002', branch: 'MG Road, Bengaluru' },
      hyderabad: { ifsc: 'ICIC0000008', branch: 'Khairatabad, Hyderabad' },
      pune: { ifsc: 'ICIC0000005', branch: 'Bund Garden Road, Pune' },
      chennai: { ifsc: 'ICIC0000009', branch: 'Nungambakkam, Chennai' },
      kolkata: { ifsc: 'ICIC0000006', branch: 'RN Mukherjee Road, Kolkata' },
      ahmedabad: { ifsc: 'ICIC0000024', branch: 'JMC House, Ahmedabad' },
      jaipur: { ifsc: 'ICIC0000012', branch: 'C-Scheme, Jaipur' },
      surat: { ifsc: 'ICIC0000052', branch: 'Ring Road, Surat' }
    },
    matchesAccount: (acc) => acc.length === 12
  },
  {
    name: 'Axis Bank',
    code: 'UTIB',
    defaultIfsc: 'UTIB0000004',
    defaultBranch: 'Nariman Point Mumbai',
    cities: {
      mumbai: { ifsc: 'UTIB0000004', branch: 'Maker Chambers, Nariman Point' },
      'new delhi': { ifsc: 'UTIB0000007', branch: 'Statesman House, Barakhamba Road' },
      delhi: { ifsc: 'UTIB0000007', branch: 'Statesman House, Barakhamba Road' },
      bengaluru: { ifsc: 'UTIB0000009', branch: 'MG Road, Bengaluru' },
      hyderabad: { ifsc: 'UTIB0000008', branch: 'Begumpet, Hyderabad' },
      pune: { ifsc: 'UTIB0000037', branch: 'FC Road, Pune' },
      chennai: { ifsc: 'UTIB0000006', branch: 'Radhakrishnan Salai, Chennai' },
      kolkata: { ifsc: 'UTIB0000005', branch: 'Shakespeare Sarani, Kolkata' },
      ahmedabad: { ifsc: 'UTIB0000003', branch: 'Ashram Road, Ahmedabad' },
      jaipur: { ifsc: 'UTIB0000010', branch: 'O-15 Ashoka Marg, Jaipur' }
    },
    matchesAccount: (acc) => acc.length === 15 && /^(91|92)/.test(acc)
  },
  {
    name: 'Kotak Mahindra Bank',
    code: 'KKBK',
    defaultIfsc: 'KKBK0000958',
    defaultBranch: 'Nariman Point Mumbai',
    cities: {
      mumbai: { ifsc: 'KKBK0000958', branch: 'Nariman Point, Mumbai' },
      'new delhi': { ifsc: 'KKBK0000172', branch: 'KG Marg, New Delhi' },
      delhi: { ifsc: 'KKBK0000172', branch: 'KG Marg, New Delhi' },
      bengaluru: { ifsc: 'KKBK0000422', branch: 'MG Road, Bengaluru' },
      hyderabad: { ifsc: 'KKBK0000446', branch: 'Somajiguda, Hyderabad' },
      pune: { ifsc: 'KKBK0000721', branch: 'MG Road, Pune' },
      ahmedabad: { ifsc: 'KKBK0000801', branch: 'CG Road, Ahmedabad' }
    },
    matchesAccount: (acc) => acc.length === 10
  },
  {
    name: 'Punjab National Bank',
    code: 'PUNB',
    defaultIfsc: 'PUNB0015300',
    defaultBranch: 'Sansad Marg New Delhi',
    cities: {
      'new delhi': { ifsc: 'PUNB0015300', branch: 'Sansad Marg, New Delhi' },
      delhi: { ifsc: 'PUNB0015300', branch: 'Sansad Marg, New Delhi' },
      mumbai: { ifsc: 'PUNB0006200', branch: 'Fort, Mumbai' },
      jaipur: { ifsc: 'PUNB0022400', branch: 'MI Road, Jaipur' },
      lucknow: { ifsc: 'PUNB0028500', branch: 'Hazratganj, Lucknow' }
    },
    matchesAccount: (acc) => acc.length === 16
  },
  {
    name: 'Bank of Baroda',
    code: 'BARB',
    defaultIfsc: 'BARB0FORTXX',
    defaultBranch: 'Mumbai Main Office',
    cities: {
      mumbai: { ifsc: 'BARB0FORTXX', branch: 'Mumbai Samachar Marg' },
      ahmedabad: { ifsc: 'BARB0ASHRAM', branch: 'Ashram Road, Ahmedabad' },
      surat: { ifsc: 'BARB0SURAT', branch: 'Surat Main Branch' },
      vadodara: { ifsc: 'BARB0MANDVI', branch: 'Mandvi, Vadodara' }
    },
    matchesAccount: (acc) => acc.length === 14 && /^[2-9]/.test(acc)
  },
  {
    name: 'Canara Bank',
    code: 'CNRB',
    defaultIfsc: 'CNRB0000401',
    defaultBranch: 'Town Hall Bengaluru',
    cities: {
      bengaluru: { ifsc: 'CNRB0000401', branch: 'Town Hall, Bengaluru' },
      mumbai: { ifsc: 'CNRB0000101', branch: 'Fort Tamarind Lane, Mumbai' },
      'new delhi': { ifsc: 'CNRB0000265', branch: 'Connaught Circus, New Delhi' }
    },
    matchesAccount: (acc) => acc.length === 13
  }
];

async function fetchJsonWithTimeout(url, timeoutMs = 2800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickPrimaryPostOffice(offices = [], targetCity = '') {
  const lowerCity = String(targetCity || '').trim().toLowerCase();
  if (lowerCity) {
    const exactHpo = offices.find(
      (o) => o.BranchType === 'Head Post Office' &&
        (String(o.District || '').toLowerCase() === lowerCity || String(o.Name || '').toLowerCase().includes(lowerCity))
    );
    if (exactHpo) return exactHpo;

    const exactDistrictSpo = offices.find(
      (o) => o.BranchType === 'Sub Post Office' && String(o.District || '').toLowerCase() === lowerCity
    );
    if (exactDistrictSpo) return exactDistrictSpo;
  }
  return offices.find((o) => o.BranchType === 'Head Post Office') || offices[0];
}

function dedupeSuggestions(items = [], limit = 4) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item?.pincode || seen.has(item.pincode)) continue;
    seen.add(item.pincode);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Lookup PIN code / City / State from an address string, city name, or 6-digit PIN.
 */
async function lookupLocation({ query = '', pincode = '', city = '' }) {
  const cleanPin = String(pincode || '').replace(/\D/g, '').slice(0, 6);
  const rawCity = String(city || '').trim();
  const rawQuery = String(query || '').trim();
  const embeddedPinMatch = rawQuery.match(/\b([1-9]\d{5})\b/);
  const targetPin = cleanPin.length === 6 ? cleanPin : (embeddedPinMatch ? embeddedPinMatch[1] : '');

  // 1. Direct 6-digit PIN lookup (local first, then India Post API)
  if (targetPin) {
    const localPinMatch = CITY_PIN_DIRECTORY.find((item) => item.pincode === targetPin);
    const liveData = await fetchJsonWithTimeout(`https://api.postalpincode.in/pincode/${targetPin}`);
    if (Array.isArray(liveData) && liveData[0]?.Status === 'Success' && Array.isArray(liveData[0].PostOffice) && liveData[0].PostOffice.length > 0) {
      const po = liveData[0].PostOffice[0];
      return {
        matched: true,
        source: 'INDIA_POST_LIVE',
        pincode: targetPin,
        city: po.District || po.Block || localPinMatch?.city || '',
        state: normalizeStateName(po.State || localPinMatch?.state || ''),
        suggestions: liveData[0].PostOffice.slice(0, 4).map((p) => ({
          pincode: p.Pincode,
          city: p.District || p.Block,
          state: normalizeStateName(p.State),
          area: p.Name
        }))
      };
    }

    if (localPinMatch) {
      return {
        matched: true,
        source: 'CURATED_DIRECTORY',
        pincode: localPinMatch.pincode,
        city: localPinMatch.city,
        state: localPinMatch.state,
        suggestions: [localPinMatch]
      };
    }

    return { matched: false, suggestions: [] };
  }

  // 2. Direct City lookup (exact city / alias match first, then India Post API)
  const lowerCity = rawCity.toLowerCase();
  if (lowerCity.length >= 3) {
    const exactEntry = CITY_PIN_DIRECTORY.find(
      (item) => item.city.toLowerCase() === lowerCity || item.keywords.some((kw) => kw === lowerCity)
    );
    if (exactEntry) {
      const citySuggestions = CITY_PIN_DIRECTORY
        .filter((item) => item.city.toLowerCase() === exactEntry.city.toLowerCase())
        .map(({ pincode: p, city: c, state: s, area }) => ({ pincode: p, city: c, state: s, area }));
      return {
        matched: true,
        source: 'CURATED_DIRECTORY',
        pincode: exactEntry.pincode,
        city: exactEntry.city,
        state: exactEntry.state,
        area: exactEntry.area,
        suggestions: dedupeSuggestions(citySuggestions, 4)
      };
    }

    const liveCitySearch = await fetchJsonWithTimeout(`https://api.postalpincode.in/postoffice/${encodeURIComponent(rawCity)}`);
    if (Array.isArray(liveCitySearch) && liveCitySearch[0]?.Status === 'Success' && Array.isArray(liveCitySearch[0].PostOffice) && liveCitySearch[0].PostOffice.length > 0) {
      const offices = liveCitySearch[0].PostOffice;
      const primary = pickPrimaryPostOffice(offices, rawCity);
      const suggestions = dedupeSuggestions(
        offices.map((p) => ({
          pincode: p.Pincode,
          city: p.District || p.Block || rawCity,
          state: normalizeStateName(p.State),
          area: p.Name
        })),
        4
      );
      return {
        matched: true,
        source: 'INDIA_POST_LIVE',
        pincode: primary.Pincode,
        city: primary.District || primary.Block || rawCity,
        state: normalizeStateName(primary.State || ''),
        area: primary.Name,
        suggestions
      };
    }

    return { matched: false, suggestions: [] };
  }

  // 3. Text lookup from address tokens / locality / city
  const lowerQuery = rawQuery.toLowerCase();
  if (lowerQuery.length < 3) {
    return { matched: false, suggestions: [] };
  }

  // Score against curated Indian localities & cities first (fast & handles full multi-word street addresses)
  const localMatches = [];
  for (const item of CITY_PIN_DIRECTORY) {
    let bestKwScore = 0;
    for (const kw of item.keywords) {
      if (lowerQuery.includes(kw)) {
        const isGenericCity = kw === item.city.toLowerCase() || kw === 'delhi' || kw === 'bangalore';
        const score = kw.length + (isGenericCity ? 0 : 100);
        if (score > bestKwScore) bestKwScore = score;
      }
    }
    if (bestKwScore > 0) {
      localMatches.push({ ...item, score: bestKwScore });
    }
  }
  localMatches.sort((a, b) => b.score - a.score);

  if (localMatches.length > 0) {
    const best = localMatches[0];
    return {
      matched: true,
      source: 'CURATED_DIRECTORY',
      pincode: best.pincode,
      city: best.city,
      state: best.state,
      area: best.area,
      suggestions: dedupeSuggestions(
        localMatches.map(({ pincode: p, city: c, state: s, area }) => ({
          pincode: p,
          city: c,
          state: s,
          area
        })),
        4
      )
    };
  }

  // 4. Fallback to India Post postoffice search on the last meaningful address token
  const tokens = rawQuery
    .split(/[,\s-]+/)
    .map((t) => t.trim().replace(/[^A-Za-z]/g, ''))
    .filter((t) => t.length >= 4);

  const searchToken = tokens[tokens.length - 1];
  if (!searchToken) {
    return { matched: false, suggestions: [] };
  }

  const liveSearch = await fetchJsonWithTimeout(`https://api.postalpincode.in/postoffice/${encodeURIComponent(searchToken)}`);
  if (Array.isArray(liveSearch) && liveSearch[0]?.Status === 'Success' && Array.isArray(liveSearch[0].PostOffice) && liveSearch[0].PostOffice.length > 0) {
    const offices = liveSearch[0].PostOffice;
    const primary = pickPrimaryPostOffice(offices, searchToken);
    return {
      matched: true,
      source: 'INDIA_POST_LIVE',
      pincode: primary.Pincode,
      city: primary.District || primary.Block || '',
      state: normalizeStateName(primary.State || ''),
      area: primary.Name,
      suggestions: dedupeSuggestions(
        offices.map((p) => ({
          pincode: p.Pincode,
          city: p.District || p.Block,
          state: normalizeStateName(p.State),
          area: p.Name
        })),
        4
      )
    };
  }

  return { matched: false, suggestions: [] };
}

/**
 * Lookup exact IFSC details via Razorpay IFSC public API + local fallback.
 */
async function lookupIfsc(ifscCode = '') {
  const clean = String(ifscCode || '').trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) {
    return { matched: false };
  }

  const live = await fetchJsonWithTimeout(`https://ifsc.razorpay.com/${clean}`);
  if (live && live.IFSC) {
    return {
      matched: true,
      source: 'RAZORPAY_IFSC_LIVE',
      ifsc: live.IFSC,
      bankName: live.BANK || '',
      branch: live.BRANCH || '',
      city: live.CITY || '',
      state: normalizeStateName(live.STATE || '')
    };
  }

  const prefix = clean.slice(0, 4);
  const bankEntry = BANK_DIRECTORY.find((b) => b.code === prefix);
  if (bankEntry) {
    return {
      matched: true,
      source: 'CURATED_DIRECTORY',
      ifsc: clean,
      bankName: bankEntry.name,
      branch: bankEntry.defaultBranch
    };
  }

  return { matched: false };
}

/**
 * Suggest Bank Name & IFSC from entered Bank Account Number + optional Bank Name & City.
 */
function suggestIfscFromAccount({ accountNumber = '', bankName = '', city = '' }) {
  const digits = String(accountNumber || '').replace(/\D/g, '');
  const cleanBank = String(bankName || '').trim().toLowerCase();
  const cleanCity = String(city || '').trim().toLowerCase();

  let matchedBank = null;
  let detectionBasis = 'bank_name';

  if (cleanBank) {
    matchedBank = BANK_DIRECTORY.find(
      (b) =>
        b.name.toLowerCase().includes(cleanBank) ||
        cleanBank.includes(b.code.toLowerCase()) ||
        (b.code === 'SBIN' && cleanBank.includes('sbi')) ||
        (b.code === 'UTIB' && cleanBank.includes('axis')) ||
        (b.code === 'KKBK' && cleanBank.includes('kotak')) ||
        (b.code === 'PUNB' && cleanBank.includes('pnb')) ||
        (b.code === 'BARB' && (cleanBank.includes('bob') || cleanBank.includes('baroda')))
    );
  }

  if (!matchedBank && digits.length >= 9) {
    matchedBank = BANK_DIRECTORY.find((b) => b.matchesAccount(digits)) || null;
    detectionBasis = 'account_pattern';
  }

  if (!matchedBank) {
    return { matched: false };
  }

  const cityMatch = cleanCity ? matchedBank.cities[cleanCity] : null;
  return {
    matched: true,
    detectionBasis,
    bankName: matchedBank.name,
    ifsc: cityMatch ? cityMatch.ifsc : matchedBank.defaultIfsc,
    branch: cityMatch ? cityMatch.branch : matchedBank.defaultBranch
  };
}

module.exports = {
  lookupLocation,
  lookupIfsc,
  suggestIfscFromAccount
};
