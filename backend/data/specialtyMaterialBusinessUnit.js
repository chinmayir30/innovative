const fs = require('fs');
const path = require('path');

const rawText = fs.readFileSync(path.join(__dirname, 'specialty-material-raw.txt'), 'utf8');
const lines = rawText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

const SOURCE_LINKS = {
  rohacell: 'https://www.evonik.daicel.com/english/product/rohacell.html',
  carbonFibre: 'https://www.m-chemical.co.jp/carbon-fiber/en/product/fabric/',
  carbonPrepreg: 'https://northerncomposites.com/2020/09/18/prepreg/',
  insulation: 'https://www.ebay.es/itm/265742618626'
};

const ASSETS = {
  header: 'specialty_materials/specialty-materials.png',
  rohacell: 'specialty_materials/rohacell-core.jpg',
  carbonFibre: 'specialty_materials/carbon-fibre.png',
  carbonPrepreg: 'specialty_materials/carbon-prepreg.png',
  insulation: 'specialty_materials/thermal-acoustic-insulation.png'
};

const ROHACELL_PRODUCTS = [
  'ROHACELL® IG-F',
  'ROHACELL® A',
  'ROHACELL® HE',
  'ROHACELL® HERO',
  'ROHACELL® WF / WF-HT',
  'ROHACELL® RIMA',
  'ROHACELL® RIMA-HT',
  'ROHACELL® EC',
  'ROHACELL® HF',
  'ROHACELL® XT',
  'ROHACELL® RIST-HT',
  'ROHACELL® S'
];

const ROHACELL_DATASHEETS = Object.fromEntries([
  ['IG-F', 'ROHACELL_IG_F.pdf'],
  ['A', 'ROHACELL_A.pdf'],
  ['HE', 'ROHACELL_HE.pdf'],
  ['HERO', 'ROHACELL_HERO.pdf'],
  ['WF / WF-HT', 'ROHACELL_WF_and_WF_HT.pdf'],
  ['RIMA', 'ROHACELL_RIMA.pdf'],
  ['RIMA-HT', 'ROHACELL_RIMA.pdf'],
  ['EC', 'ROHACELL_EC.pdf'],
  ['HF', 'ROHACELL_HF.pdf'],
  ['XT', 'ROHACELL_XT.pdf'],
  ['RIST-HT', 'ROHACELL_RIST_HT.pdf'],
  ['S', 'ROHACELL_S.pdf']
].map(([grade, file]) => [`ROHACELLÂ® ${grade}`, `documents/rohacell/${file}`]));

const ROHACELL_DATASHEETS_BY_GRADE = {
  'IG-F': 'documents/rohacell/ROHACELL_IG_F.pdf',
  A: 'documents/rohacell/ROHACELL_A.pdf',
  HE: 'documents/rohacell/ROHACELL_HE.pdf',
  HERO: 'documents/rohacell/ROHACELL_HERO.pdf',
  'WF / WF-HT': 'documents/rohacell/ROHACELL_WF_and_WF_HT.pdf',
  RIMA: 'documents/rohacell/ROHACELL_RIMA.pdf',
  'RIMA-HT': 'documents/rohacell/ROHACELL_RIMA.pdf',
  EC: 'documents/rohacell/ROHACELL_EC.pdf',
  HF: 'documents/rohacell/ROHACELL_HF.pdf',
  XT: 'documents/rohacell/ROHACELL_XT.pdf',
  'RIST-HT': 'documents/rohacell/ROHACELL_RIST_HT.pdf',
  S: 'documents/rohacell/ROHACELL_S.pdf'
};

function rohacellDatasheetFor(name) {
  if (!name.startsWith('ROHACELL')) return '';
  const grade = name.replace(/^ROHACELL\S*\s*/, '');
  return ROHACELL_DATASHEETS_BY_GRADE[grade] || '';
}

const CARBON_FIBRE_PRODUCTS = [
  'High Strength Carbon Fiber',
  'High Modulus Carbon Fiber',
  'Intermediate Modulus Carbon Fiber',
  'Unidirectional Carbon Fabric',
  'Woven Carbon Fabric',
  'Multiaxial Carbon Fabric',
  'Spread Tow Carbon Fabric',
  'Carbon Fiber Tow / Yarn',
  'Low Modulus Carbon Fiber',
  'Large Tow Carbon Fiber',
  'Short Carbon Fiber / Milled Fiber',
  'Braided Carbon Fiber Sleeves / Braided Reinforcement',
  'Carbon Fiber Tape',
  'Non-Crimp Carbon Fabric (NCF)'
];

const CARBON_PREPREG_PRODUCTS = [
  'UD Carbon Prepreg (Unidirectional Prepreg)',
  'Woven Carbon Fabric Prepreg',
  'Fast Cure Carbon Prepreg',
  'High Temperature Carbon Prepreg',
  'Aerospace Structural Carbon Prepreg',
  'Out-of-Autoclave (OOA) Carbon Prepreg',
  'Low Temperature Cure Carbon Prepreg',
  'High Modulus Carbon Prepreg',
  'Toughened Carbon Prepreg',
  'Glass Fiber Prepreg',
  'Hybrid Fiber Prepreg'
];

const SOLIMIDE_PRODUCTS = [
  'SOLIMIDE® CC-306',
  'SOLIMIDE® HT-340',
  'SOLIMIDE® TA-301',
  'SOLIMIDE® AC-530',
  'SOLIMIDE® AC-550'
];

const SOLIMIDE_DATASHEETS_BY_GRADE = {
  'HT-340': 'documents/solimide/HT-340 Data sheet.pdf',
  'AC-530': 'documents/solimide/AC530-Prod DataSheet.pdf',
  'AC-550': 'documents/solimide/AC550-Prod DataSheet.pdf'
};

const CARBON_FIBRE_CATALOGUE_DATASHEET = 'uploads/pdfs/Fabrics Carbon Catalogue.pdf';

function solimideDatasheetFor(name) {
  if (!name.startsWith('SOLIMIDE')) return '';
  const grade = name.replace(/^SOLIMIDE\S*\s*/, '');
  return SOLIMIDE_DATASHEETS_BY_GRADE[grade] || '';
}

const ALL_PRODUCT_NAMES = [
  ...ROHACELL_PRODUCTS,
  ...CARBON_FIBRE_PRODUCTS,
  ...CARBON_PREPREG_PRODUCTS
];

function findLineIndex(name, fromIndex = 0) {
  return lines.findIndex((line, index) => index >= fromIndex && line === name);
}

function sectionFor(name) {
  const start = findLineIndex(name);
  if (start === -1) return [];

  const nextIndexes = ALL_PRODUCT_NAMES
    .filter(productName => productName !== name)
    .map(productName => findLineIndex(productName, start + 1))
    .filter(index => index > start);

  nextIndexes.push(findLineIndex('THERMAL AND ACOUSTIC INSULATION MATERIAL', start + 1));
  nextIndexes.push(findLineIndex('cARBON pREPEG', start + 1));
  const end = Math.min(...nextIndexes.filter(index => index > start));
  return lines.slice(start, Number.isFinite(end) ? end : undefined);
}

function valueAfter(section, label) {
  const index = section.findIndex(line => line === label);
  return index >= 0 ? section[index + 1] || '' : '';
}

function splitList(value) {
  return (value || '')
    .split('•')
    .map(item => item.trim())
    .filter(Boolean);
}

function specificationRows(section) {
  const start = section.findIndex(line => line === 'Specifications');
  if (start === -1) return [];
  const specLines = section.slice(start + 1);
  const rows = [];
  for (let index = 2; index < specLines.length - 1; index += 2) {
    rows.push({
      Property: specLines[index],
      Specification: specLines[index + 1]
    });
  }
  return rows;
}

function library(source, imageName, datasheet = source) {
  return {
    datasheet,
    documents: [
      { name: 'Technical Resource', path: source },
      { name: imageName, path: ASSETS[imageName] || ASSETS.header }
    ],
    executionFiles: []
  };
}

function productFromSection(name, subcategory, image, source) {
  const section = sectionFor(name);
  const overview = valueAfter(section, 'Overview');
  const description = valueAfter(section, 'Description');

  const datasheetPath = subcategory === 'Carbon Fibre'
    ? CARBON_FIBRE_CATALOGUE_DATASHEET
    : (rohacellDatasheetFor(name) || source);

  return {
    name,
    image,
    imageUrl: image,
    subcategory,
    overview: {
      body: [overview, description].filter(Boolean),
      description,
      features: splitList(valueAfter(section, 'Features')),
      applications: splitList(valueAfter(section, 'Applications'))
    },
    specifications: {
      table: {
        headers: ['Property', 'Specification'],
        rows: specificationRows(section)
      }
    },
    library: library(source, image, datasheetPath)
  };
}

const solimideStart = findLineIndex('Description', findLineIndex('SOLIMIDE® AC-550'));
const solimideFeaturesStart = findLineIndex('Key Features');
const solimideApplicationsStart = findLineIndex('Applications', solimideFeaturesStart);
const solimideSpecsStart = findLineIndex('SPECIFICATION SOLIMIDE® CC-306');

const solimideDescription = lines.slice(solimideStart + 1, solimideFeaturesStart);
const solimideFeatures = lines.slice(solimideFeaturesStart + 1, solimideApplicationsStart);
const solimideApplications = lines.slice(solimideApplicationsStart + 1, solimideSpecsStart);

function solimideSpecRows(name) {
  const start = findLineIndex(`SPECIFICATION ${name}`);
  if (start === -1) return [];

  const nextSpecIndexes = SOLIMIDE_PRODUCTS
    .filter(productName => productName !== name)
    .map(productName => findLineIndex(`SPECIFICATION ${productName}`, start + 1))
    .filter(index => index > start);
  const end = Math.min(...nextSpecIndexes);
  const section = lines.slice(start, Number.isFinite(end) ? end : undefined);
  const rows = [];
  let currentSection = 'General';

  const sectionLines = section.slice(2);
  for (let index = 0; index < sectionLines.length; index += 1) {
    const line = sectionLines[index];
    if (line.endsWith('Specifications')) {
      currentSection = line.replace(' Specifications', '');
      continue;
    }
    if (line === 'Property' || line === 'Value') continue;
    const next = sectionLines[index + 1];
    if (next && next !== 'Property' && next !== 'Value' && !next.endsWith('Specifications')) {
      rows.push({
        Section: currentSection,
        Property: line,
        Specification: next
      });
      index += 1;
    }
  }

  return rows;
}

function solimideProduct(name) {
  const start = findLineIndex(`SPECIFICATION ${name}`);
  const gradeDescription = start >= 0 ? lines[start + 1] : '';
  return {
    name,
    image: ASSETS.insulation,
    imageUrl: ASSETS.insulation,
    subcategory: 'Thermal and Acoustic Insulation',
    overview: {
      body: [gradeDescription, ...solimideDescription].filter(Boolean),
      description: solimideDescription.join('\n'),
      features: solimideFeatures,
      applications: solimideApplications
    },
    specifications: {
      table: {
        headers: ['Section', 'Property', 'Specification'],
        rows: solimideSpecRows(name)
      }
    },
    library: library(SOURCE_LINKS.insulation, ASSETS.insulation, solimideDatasheetFor(name) || SOURCE_LINKS.insulation)
  };
}

const specialtyMaterialBusinessUnit = {
  title: 'Specialty Material Business Unit',
  headerImage: ASSETS.header,
  description: 'Provides advanced composite materials, high-performance foam cores, carbon fiber solutions, prepregs, and thermal/acoustic insulation for aerospace, defense, and industrial applications.',
  items: [
    {
      name: 'Rohacell Core',
      image: ASSETS.rohacell,
      description: 'ROHACELL® is a lightweight high-performance foam core material offering excellent strength, thermal stability, and low dielectric properties. It is widely used in aerospace, defense, radomes, and composite structures for weight reduction and enhanced performance.',
      products: ROHACELL_PRODUCTS.map(name => productFromSection(name, 'Rohacell Core', ASSETS.rohacell, SOURCE_LINKS.rohacell))
    },
    {
      name: 'Carbon Fibre',
      image: ASSETS.carbonFibre,
      description: 'Carbon fibre and fabric reinforcements for lightweight composite structures across aerospace, defense, automotive, industrial, marine, and sporting applications.',
      products: CARBON_FIBRE_PRODUCTS.map(name => productFromSection(name, 'Carbon Fibre', ASSETS.carbonFibre, SOURCE_LINKS.carbonFibre))
    },
    {
      name: 'Carbon Prepreg',
      image: ASSETS.carbonPrepreg,
      description: 'Carbon prepreg systems with controlled resin content and fiber architecture for high-performance structural composite manufacturing.',
      products: CARBON_PREPREG_PRODUCTS.map(name => productFromSection(name, 'Carbon Prepreg', ASSETS.carbonPrepreg, SOURCE_LINKS.carbonPrepreg))
    },
    {
      name: 'Thermal and Acoustic Insulation',
      image: ASSETS.insulation,
      description: 'SOLIMIDE® polyimide foam insulation for thermal, acoustic, flame-resistant, low-smoke, and low-toxicity applications.',
      products: SOLIMIDE_PRODUCTS.map(solimideProduct)
    }
  ]
};

module.exports = specialtyMaterialBusinessUnit;
