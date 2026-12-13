// profile: service pattern | timing: belt / chain / unknown | fuel and gearbox are defaults the user can change.
// Where the timing type is uncertain it is left "unknown" rather than guessed.
// Model names are the stable ids; localized names live in js/i18n/.

export const PROFILES = {
  china: { label: 'Chinese / locally assembled', oil: { mineral: 4000, semi: 5000, synthetic: 7000, unknown: 5000 }, beltKm: 60000, beltMonths: 48 },
  asia: { label: 'Japanese / Korean', oil: { mineral: 5000, semi: 7000, synthetic: 10000, unknown: 7000 }, beltKm: 90000, beltMonths: 72 },
  euro: { label: 'European', oil: { mineral: 5000, semi: 7000, synthetic: 10000, unknown: 8000 }, beltKm: 90000, beltMonths: 60 },
  us: { label: 'American', oil: { mineral: 5000, semi: 7000, synthetic: 10000, unknown: 8000 }, beltKm: 90000, beltMonths: 72 },
};

// Each model: "name|timing|gearbox|fuel|drive" (empty = unknown, manual, petrol, fwd)
const m = (spec) => {
  const [name, timing, gearbox, fuel, drive] = spec.split('|');
  return { name, timing: timing || 'unknown', gearbox: gearbox || 'manual', fuel: fuel || 'petrol', drive: drive || 'fwd' };
};
const brand = (id, profile, models) => ({ id, profile, models: models.map(m) });

export const BRANDS = [
  brand('peugeot', 'euro', [
    '108', '208', '2008', '301||auto', '308', '3008||auto', '408||auto', '508||auto', '5008||auto', 'Partner / Rifter|||diesel',
  ]),
  brand('renault', 'euro', [
    'Logan|belt', 'Sandero|belt', 'Sandero Stepway Automatic|belt|auto', 'Megane|belt', 'Captur||dct', 'Koleos||cvt', 'Duster|||petrol|4wd', 'Clio|', 'Symbol|belt', 'Dacia Jogger|',
  ]),
  brand('cn-other', 'china', [
    'Chery Arrizo 5||cvt', 'Chery Arrizo 6||cvt', 'Chery Tiggo 4||cvt', 'Chery Tiggo 7 / 7 Pro||cvt', 'Chery Tiggo 8 / 8 Pro||dct', 'Haval H2||dct', 'Haval H6||dct', 'Haval H9||auto|petrol|4wd', 'JAC S3||cvt',
    'Lifan X50', 'Lifan X60', 'Lifan 620', 'Lifan 820', 'Brilliance H220', 'Brilliance H320 / H330', 'Dongfeng H30 Cross||auto', 'Besturn B30||auto', 'BAIC X25', 'BAIC X55||dct', 'Changan CS55||dct', 'Geely Coolray||dct', 'Geely Emgrand', 'MG ZS', 'MG 5', 'BYD Atto 3||auto|ev', 'BYD Song Plus DM-i||auto|hybrid', 'BYD Seal||auto|ev|rwd',
  ]),
  brand('toyota', 'asia', [
    'Yaris|chain', 'Corolla (2009 on)|chain|cvt', 'Corolla Hybrid|chain|cvt|hybrid', 'Camry 4cyl (2002 on)|chain|auto', 'Camry Hybrid|chain|cvt|hybrid', 'Prius|chain|cvt|hybrid', 'C-HR|chain|cvt', 'RAV4|chain|auto', 'RAV4 Hybrid|chain|cvt|hybrid|4wd', 'Highlander|chain|auto', '4Runner|unknown|auto|petrol|4wd', 'Land Cruiser|unknown|auto|petrol|4wd', 'Prado|unknown|auto|petrol|4wd', 'Hilux|unknown||diesel|4wd', 'Tacoma|chain|auto|petrol|4wd', 'Hiace|||diesel|rwd',
  ]),
  brand('lexus', 'asia', ['IS||auto|petrol|rwd', 'ES|chain|auto', 'NX|chain|auto', 'RX|chain|auto', 'RX Hybrid|chain|cvt|hybrid', 'LX||auto|petrol|4wd']),
  brand('hyundai', 'asia', ['i10', 'i20', 'i30', 'Accent', 'Verna', 'Elantra||auto', 'Sonata||auto', 'Azera / Grandeur||auto', 'Creta||auto', 'Kona||auto', 'Tucson / ix35||auto', 'Santa Fe||auto', 'Palisade||auto', 'Ioniq 5||auto|ev|rwd']),
  brand('kia', 'asia', ['Picanto', 'Rio', 'Cerato / Forte||auto', 'Optima / K5||auto', 'Cadenza||auto', 'Seltos||cvt', 'Sportage||auto', 'Sorento||auto', 'Carnival||auto', 'Niro Hybrid||dct|hybrid', 'EV6||auto|ev|rwd']),
  brand('nissan', 'asia', ['Sunny / Versa|chain', 'Sentra|chain|cvt', 'Tiida|chain', 'Maxima|chain|cvt', 'Altima|chain|cvt', 'Teana|chain|cvt', 'Juke|chain|cvt', 'Qashqai|chain|cvt', 'X-Trail / Rogue|chain|cvt', 'Murano|chain|cvt', 'Pathfinder||auto', 'Patrol|chain|auto|petrol|4wd', 'Leaf||auto|ev']),
  brand('honda', 'asia', ['Fit / Jazz', 'City', 'Civic (2006 on)|chain|cvt', 'Accord||cvt', 'HR-V||cvt', 'CR-V||cvt', 'Pilot||auto|petrol|4wd', 'Odyssey||auto']),
  brand('mazda', 'asia', ['Mazda 2', 'Mazda 3|chain|auto', 'Mazda 6|chain|auto', 'CX-30|chain|auto', 'CX-5|chain|auto', 'CX-9|chain|auto', 'MX-5||manual|petrol|rwd', 'Mazda Pickup (B1700/B2000)|||petrol|rwd']),
  brand('mitsubishi', 'asia', ['Mirage', 'Lancer||cvt', 'ASX||cvt', 'Outlander||cvt', 'Outlander PHEV||auto|hybrid|4wd', 'Pajero||auto|petrol|4wd', 'L200||manual|diesel|4wd']),
  brand('suzuki', 'asia', ['Swift', 'Baleno', 'Vitara / Grand Vitara', 'Jimny|||petrol|4wd']),
  brand('subaru', 'asia', ['Impreza||cvt|petrol|4wd', 'Forester||cvt|petrol|4wd', 'Outback||cvt|petrol|4wd', 'Crosstrek / XV||cvt|petrol|4wd']),
  brand('vw', 'euro', ['Polo', 'Golf||dct', 'Jetta||auto', 'Passat||dct', 'Tiguan||dct', 'Touareg||auto|petrol|4wd', 'ID.4||auto|ev|rwd']),
  brand('skoda-seat', 'euro', ['Skoda Fabia', 'Skoda Octavia||dct', 'Skoda Superb||dct', 'Skoda Kodiaq||dct', 'Seat Ibiza', 'Seat Leon||dct']),
  brand('bmw', 'euro', ['1 Series||auto', '3 Series||auto|petrol|rwd', '5 Series||auto|petrol|rwd', '7 Series||auto|petrol|rwd', 'X1||auto', 'X3||auto|petrol|4wd', 'X5||auto|petrol|4wd', 'i3 / i4 / iX||auto|ev|rwd', 'Mini Cooper']),
  brand('mercedes', 'euro', ['A-Class||dct', 'C-Class||auto|petrol|rwd', 'E-Class||auto|petrol|rwd', 'S-Class||auto|petrol|rwd', 'CLA||dct', 'GLA||dct', 'GLC||auto|petrol|4wd', 'GLE||auto|petrol|4wd', 'EQ (electric)||auto|ev|rwd']),
  brand('audi', 'euro', ['A3||dct', 'A4||dct', 'A6||dct', 'Q3||dct', 'Q5||dct|petrol|4wd', 'Q7||auto|petrol|4wd', 'e-tron||auto|ev|4wd']),
  brand('euro-other', 'euro', ['Citroën C3', 'Citroën C4', 'Citroën C5||auto', 'Citroën Xantia|belt', 'Fiat 500', 'Opel Corsa', 'Opel Astra', 'Volvo S60||auto', 'Volvo XC60||auto', 'Volvo XC90||auto|petrol|4wd', 'Land Rover / Range Rover||auto|petrol|4wd', 'Porsche Cayenne||auto|petrol|4wd', 'Porsche Macan||dct|petrol|4wd', 'Alfa Romeo Giulia||auto|petrol|rwd']),
  brand('american', 'us', ['Ford Fiesta', 'Ford Focus', 'Ford Fusion||auto', 'Ford Escape / Kuga||auto', 'Ford Explorer||auto|petrol|4wd', 'Ford F-150||auto|petrol|4wd', 'Ford Ranger||auto|diesel|4wd', 'Ford Mustang||manual|petrol|rwd', 'Chevrolet Spark', 'Chevrolet Cruze||auto', 'Chevrolet Malibu||auto', 'Chevrolet Equinox||auto', 'Chevrolet Tahoe||auto|petrol|4wd', 'Chevrolet Silverado||auto|petrol|4wd', 'Jeep Compass||auto', 'Jeep Wrangler|||petrol|4wd', 'Jeep Grand Cherokee||auto|petrol|4wd', 'Dodge Charger||auto|petrol|rwd', 'RAM 1500||auto|petrol|4wd']),
  brand('tesla', 'us', ['Model 3||auto|ev|rwd', 'Model Y||auto|ev|4wd', 'Model S||auto|ev|4wd', 'Model X||auto|ev|4wd']),
];
