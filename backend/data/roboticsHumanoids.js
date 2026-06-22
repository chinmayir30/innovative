const fs = require('fs');
const path = require('path');

const rawText = fs.readFileSync(path.join(__dirname, 'robotics-humanoids-raw.txt'), 'utf8');

function cleanText(value) {
  return (value || '')
    .replace(/â€“/g, '–')
    .replace(/â€”/g, '—')
    .replace(/â€¢/g, '•')
    .replace(/âœ“/g, '✓')
    .replace(/Â°/g, '°')
    .replace(/Â±/g, '±')
    .replace(/Ã—/g, '×')
    .replace(/âˆ’/g, '−')
    .replace(/â‰¥/g, '≥')
    .replace(/\$\s*\\pm5\\text\{\s*mm\}\s*\/\s*\\pm1\^\{\\circ\}\$/g, '±5 mm / ±1°')
    .trim();
}

const lines = rawText.split(/\r?\n/).map(cleanText).filter(Boolean);

const ASSET = 'tnm_assets/EMI_EMC_Solutions/Robotics_&_humanoid.jpg';

const PRODUCTS = [
  {
    documentName: 'DOGY – Autonomous Quadruped Robot',
    name: 'DOGY – Autonomous Quadruped Robot',
    datasheet: 'VistanNextGen_Robots_Dogy.pdf'
  },
  {
    documentName: 'VIHR – Humanoid Robot',
    name: 'VIHR – Humanoid Robot',
    datasheet: 'VistanNextGen_Robots_Humanoid.pdf',
    documents: ['Humanoid-robot-Research_paper2.pdf', 'Humanoid-robot-Research_paper3.pdf', 'Humanoid-robot-Dual Arm_Research_paper3.pdf']
  },
  {
    documentName: 'Tavio – Industrial Autonomous Mobile Robot (AMR)',
    name: 'Tavio – Industrial Autonomous Mobile Robot (AMR)',
    datasheet: 'VistanNextGen_Robots_Industrial_Movement.pdf'
  },
  {
    documentName: 'Robotic Painting System',
    name: 'Robotic Painting System',
    datasheet: 'VistanNextGen_Robots_painting.pdf'
  },
  {
    documentName: 'Flunkey – Autonomous Service Robots',
    name: 'Flunkey – Autonomous Service Robots',
    datasheet: 'VistanNextGen_Robots_Service.pdf'
  },
  {
    documentName: 'Intelligent Forklift',
    name: 'Intelligent Forklift (VISTAN F2000)',
    datasheet: 'VistanNextGen_Robots_ForkLift_VISTAN F2000.pdf'
  }
];

const PRODUCT_TITLES = PRODUCTS.map(product => product.documentName);

function findLineIndex(name, fromIndex = 0) {
  return lines.findIndex((line, index) => index >= fromIndex && line === name);
}

function sectionFor(product) {
  const start = findLineIndex(product.documentName);
  if (start === -1) return [];

  const nextIndexes = PRODUCT_TITLES
    .filter(title => title !== product.documentName)
    .map(title => findLineIndex(title, start + 1))
    .filter(index => index > start);

  const end = Math.min(...nextIndexes);
  return lines.slice(start, Number.isFinite(end) ? end : undefined);
}

function valueAfter(section, label) {
  const index = section.findIndex(line => line === label);
  return index >= 0 ? section[index + 1] || '' : '';
}

function linesBetween(section, startLabel, endLabels) {
  const start = section.findIndex(line => line === startLabel);
  if (start === -1) return [];
  const end = section.findIndex((line, index) => index > start && endLabels.includes(line));
  return section.slice(start + 1, end === -1 ? undefined : end);
}

function splitMarkedList(value) {
  return (value || '')
    .split(/[•✓]/)
    .map(item => item.trim())
    .filter(Boolean);
}

function specificationRows(section) {
  const start = section.findIndex(line => line === 'Specifications' || line === 'SPECIFICATIONS');
  if (start === -1) return [];

  const rows = [];
  let group = 'Product Specifications';
  const specLines = section.slice(start + 1);

  for (let index = 0; index < specLines.length; index += 1) {
    const line = specLines[index];

    if (line === 'Parameter' || line === 'Specification') continue;

    if (line === 'Intelligent AGV Charger (Charging Pile)') {
      group = line;
      continue;
    }

    const next = specLines[index + 1];
    if (!next || next === 'Parameter' || next === 'Specification') continue;

    rows.push({
      Section: group,
      Parameter: line,
      Specification: next
    });
    index += 1;
  }

  return rows;
}

function productFromDocument(product) {
  const section = sectionFor(product);
  const description = valueAfter(section, 'Description');
  const features = splitMarkedList(valueAfter(section, 'Features'));
  const applications = linesBetween(section, 'Applications', ['Specifications', 'SPECIFICATIONS']);

  return {
    name: product.name,
    image: ASSET,
    imageUrl: ASSET,
    shortDescription: description,
    subcategory: 'Robotics & Humanoids',
    overview: {
      body: [description],
      description,
      features,
      applications
    },
    specifications: {
      table: {
        headers: ['Section', 'Parameter', 'Specification'],
        rows: specificationRows(section)
      }
    },
    library: {
      datasheet: product.datasheet,
      documents: [
        ...(product.documents || []),
        product.datasheet,
        ASSET
      ],
      executionFiles: []
    }
  };
}

const roboticsHumanoids = {
  name: 'Robotics & Humanoids',
  image: ASSET,
  description: lines[1] || '',
  overview: {
    description: lines[1] || ''
  },
  products: PRODUCTS.map(productFromDocument)
};

module.exports = roboticsHumanoids;
