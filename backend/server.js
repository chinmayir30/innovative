require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/database');
const chatbotController = require('./controllers/chatbotController');
const SEO_DATA = require('./config/seoData');
const eventRegistrationController = require('./controllers/eventRegistrationController');
const newsletterController = require('./controllers/newsletterController');
const contactController = require('./controllers/contactController');
const adminController = require('./controllers/adminController');

// Register models used by refs
require('./models/Admin');

// Import CMS routes
const blogRoutes = require('./routes/blogRoutes');
const eventRoutes = require('./routes/eventRoutes');
const newsletterRoutes = require('./routes/newsletterRoutes');
const testimonialRoutes = require('./routes/testimonialRoutes');
const statsRoutes = require('./routes/statsRoutes');
const unifiedProductRoutes = require('./routes/unifiedProductRoutes');
const UnifiedProduct = require('./models/UnifiedProduct');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware - CORS Configuration
const allowedOrigins = [
  'http://localhost:3000', // Frontend dev
  'http://localhost:5000', // Backend/Server itself
  'http://127.0.0.1:5500', // Common local server
  'https://innovate-electronics.com',
  'https://www.innovate-electronics.com',
  process.env.APP_URL,     // Configurable URL
  process.env.FRONTEND_URL, // Configurable URL
  process.env.RENDER_EXTERNAL_URL // Auto-set by Render
].filter(Boolean); // Remove undefined values

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) === -1) {
      console.error('CORS blocked origin:', origin); // Log the blocked origin for debugging
      const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
      return callback(new Error(msg), false);
    }
    return callback(null, true);
  },
  credentials: true
}));
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());

// Chatbot
app.post('/api/chatbot/message', chatbotController.handleMessage);

// Newsletter subscription
app.post('/api/newsletter/subscribe', newsletterController.subscribe);

// Contact form (send email)
app.post('/api/contact', contactController.submitContact);

// Auth Routes
app.post('/api/auth/login', adminController.login);
app.post('/api/auth/register', adminController.register); // Ideally protect this, but keeping open for initial setup if needed

// Public health endpoint for Docker/platform health checks
app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok' });
});

// API Routes (must be before static file serving)
app.use('/api/unifiedproducts', unifiedProductRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/newsletters', newsletterRoutes);
app.use('/api/testimonials', testimonialRoutes);
app.use('/api/stats', statsRoutes);

const SITE_NAME = 'Innovate Electronics';
const DEFAULT_SITE_URL = 'https://www.innovate-electronics.com';
const DEFAULT_IMAGE = '/assets/logo.png';
const DEFAULT_SEO = {
  title: 'Innovate Electronics | RF, Microwave, Test & Measurement Solutions',
  description: 'Innovate Electronics supplies RF and microwave components, test and measurement systems, environmental chambers, speciality materials, robotics, and engineering software.',
  keywords: 'Innovate Electronics, RF components, microwave components, test and measurement, environmental test chambers, EMI EMC, COMSOL, speciality materials'
};

const PAGE_SEO = {
  'landingpage.html': DEFAULT_SEO,
  'products.html': {
    title: 'Products | Innovate Electronics',
    description: 'Explore Innovate Electronics product categories including RF and microwave components, test and measurement systems, environmental chambers, robotics, speciality materials, and simulation software.',
    keywords: 'Innovate Electronics products, RF microwave products, environmental chambers, vibration test systems, EMI EMC solutions'
  },
  'productpagemain.html': {
    title: 'Product Details | Innovate Electronics',
    description: 'Review product specifications, downloadable resources, and application details for Innovate Electronics engineering solutions.',
    keywords: 'product specifications, RF product datasheets, test equipment datasheets, Innovate Electronics'
  },
  'subcategory.html': {
    title: 'Product Category | Innovate Electronics',
    description: 'Browse product families and technical solutions from Innovate Electronics for engineering, testing, RF, microwave, and simulation applications.',
    keywords: 'product category, engineering solutions, RF microwave, test equipment, Innovate Electronics'
  },
  'blogs.html': {
    title: 'Blogs & Newsletters | Innovate Electronics',
    description: 'Read updates, technical articles, newsletters, product announcements, and engineering insights from Innovate Electronics.',
    keywords: 'Innovate Electronics blog, newsletters, engineering articles, product news'
  },
  'events.html': {
    title: 'Events & Webinars | Innovate Electronics',
    description: 'Discover Innovate Electronics events, webinars, demonstrations, and technical sessions for engineers and industry teams.',
    keywords: 'engineering webinars, Innovate Electronics events, product demonstrations'
  },
  'contactus.html': {
    title: 'Contact Innovate Electronics',
    description: 'Contact Innovate Electronics for RF, microwave, test and measurement, speciality materials, robotics, and simulation software enquiries.',
    keywords: 'contact Innovate Electronics, RF microwave supplier India, test equipment enquiry'
  },
  'whatarewe.html': {
    title: 'About Innovate Electronics',
    description: 'Learn about Innovate Electronics and its engineering-focused portfolio across RF, microwave, testing, materials, robotics, and software solutions.',
    keywords: 'about Innovate Electronics, engineering solutions company, RF microwave supplier'
  },
  'newsletter-subscription.html': {
    title: 'Newsletter Subscription | Innovate Electronics',
    description: 'Subscribe to Innovate Electronics newsletters for product updates, events, technical resources, and engineering insights.',
    keywords: 'Innovate Electronics newsletter, product updates, engineering insights'
  }
};

const PUBLIC_HTML_PAGES = [
  '/html/landingpage.html',
  '/html/products.html',
  '/html/productpagemain.html',
  '/html/subcategory.html',
  '/html/blogs.html',
  '/html/events.html',
  '/html/contactus.html',
  '/html/whatarewe.html',
  '/html/newsletter-subscription.html'
];

const escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const escapeXml = escapeHtml;

const stripTags = (value = '') => String(value).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const getSiteUrl = () => (process.env.APP_URL || process.env.FRONTEND_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');

const getCanonicalUrl = (req) => {
  const siteUrl = getSiteUrl();
  const cleanPath = req.path === '/' ? '/html/landingpage.html' : req.path;
  return `${siteUrl}${cleanPath}${req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''}`;
};

const upsertHeadTag = (html, matcher, tag) => (
  matcher.test(html) ? html.replace(matcher, tag) : html.replace('</head>', `    ${tag}\n</head>`)
);

const buildStructuredData = (canonicalUrl, title, description) => JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: getSiteUrl(),
  logo: `${getSiteUrl()}${DEFAULT_IMAGE}`,
  sameAs: [],
  description,
  mainEntityOfPage: canonicalUrl,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${getSiteUrl()}/html/products.html?search={search_term_string}`,
    'query-input': 'required name=search_term_string'
  },
  subjectOf: {
    '@type': 'WebPage',
    name: title,
    url: canonicalUrl
  }
});

// SEO Injection Helper
const injectSeoTags = (html, seo, req) => {
  const rawTitle = stripTags(seo.title || DEFAULT_SEO.title);
  const rawDescription = stripTags(seo.description || DEFAULT_SEO.description).slice(0, 180);
  const title = escapeHtml(rawTitle);
  const description = escapeHtml(rawDescription);
  const keywords = escapeHtml(stripTags(seo.keywords || DEFAULT_SEO.keywords));
  const canonicalUrl = getCanonicalUrl(req);
  const imageUrl = `${getSiteUrl()}${seo.image || DEFAULT_IMAGE}`;
  let modifiedHtml = html;

  modifiedHtml = upsertHeadTag(modifiedHtml, /<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${description}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']keywords["'][^>]*>/i, `<meta name="keywords" content="${keywords}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="index, follow, max-image-preview:large">');
  modifiedHtml = upsertHeadTag(modifiedHtml, /<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${canonicalUrl}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:site_name["'][^>]*>/i, `<meta property="og:site_name" content="${SITE_NAME}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${title}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${description}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:type["'][^>]*>/i, '<meta property="og:type" content="website">');
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${canonicalUrl}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+property=["']og:image["'][^>]*>/i, `<meta property="og:image" content="${imageUrl}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']twitter:card["'][^>]*>/i, '<meta name="twitter:card" content="summary_large_image">');
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']twitter:title["'][^>]*>/i, `<meta name="twitter:title" content="${title}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']twitter:description["'][^>]*>/i, `<meta name="twitter:description" content="${description}">`);
  modifiedHtml = upsertHeadTag(modifiedHtml, /<meta\s+name=["']twitter:image["'][^>]*>/i, `<meta name="twitter:image" content="${imageUrl}">`);
  modifiedHtml = modifiedHtml.replace(/<script type="application\/ld\+json" id="seo-structured-data">[\s\S]*?<\/script>\s*/i, '');
  modifiedHtml = modifiedHtml.replace('</head>', `    <script type="application/ld+json" id="seo-structured-data">${buildStructuredData(canonicalUrl, rawTitle, rawDescription)}</script>\n</head>`);

  return modifiedHtml;
};

const handleSeo = (filename) => (req, res) => {
  const filePath = path.join(__dirname, '../frontend/html', filename);
  fs.readFile(filePath, 'utf8', (err, htmlData) => {
    if (err) {
      console.error('Error reading file:', err);
      return res.status(500).send('Error loading page');
    }

    const { category, subcategory, productName, name } = req.query;
    // Resolve parameter priority: name (productpagemain), productName (subcategory) or fallbacks
    const productKey = productName || name;

    const normalize = (str) => str ? str.toLowerCase().replace(/\s+/g, ' ').trim().replace(/&/g, 'and') : '';

    const normProduct = normalize(productKey);
    const normSubcategory = normalize(subcategory);
    const normCategory = normalize(category);

    // Priority: Product > Subcategory > Category
    let seoInfo = SEO_DATA[normProduct] || SEO_DATA[normSubcategory] || SEO_DATA[normCategory];

    let seo = { ...(PAGE_SEO[filename] || DEFAULT_SEO), ...(seoInfo || {}) };

    // Default fallbacks
    if (!seoInfo && (productKey || subcategory || category)) {
      const display = productKey || subcategory || category;
      seo = {
        title: `${display} - Innovate Electronics`,
        description: `Explore precision-engineered ${display} solutions from Innovate Electronics for demanding RF, microwave, testing, and industrial applications.`,
        keywords: `${display}, Innovate Electronics, RF microwave, test and measurement, engineering solutions`
      };
    }

    res.send(injectSeoTags(htmlData, seo, req));
  });
};

const handleStaticHtmlWithSeo = (filename) => (req, res) => {
  const filePath = path.join(__dirname, '../frontend/html', filename);
  fs.readFile(filePath, 'utf8', (err, htmlData) => {
    if (err) {
      console.error('Error reading file:', err);
      return res.status(500).send('Error loading page');
    }

    res.send(injectSeoTags(htmlData, PAGE_SEO[filename] || DEFAULT_SEO, req));
  });
};

app.get('/robots.txt', (req, res) => {
  const siteUrl = getSiteUrl();
  res.type('text/plain').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /html/employeezone.html',
    'Disallow: /html/event-registrations.html',
    `Sitemap: ${siteUrl}/sitemap.xml`
  ].join('\n'));
});

const addSitemapUrl = (urls, loc, lastmod, changefreq = 'weekly', priority = '0.8') => {
  if (!loc) return;
  urls.add('  <url><loc>' + escapeXml(loc) + '</loc><lastmod>' + lastmod + '</lastmod><changefreq>' + changefreq + '</changefreq><priority>' + priority + '</priority></url>');
};

const productDetailUrl = (siteUrl, category, subcategory, productName) => (
  siteUrl + '/productpagemain.html?category=' + encodeURIComponent(category) + '&subcategory=' + encodeURIComponent(subcategory) + '&name=' + encodeURIComponent(productName)
);

const addProductTreeToSitemap = (urls, siteUrl, lastmod, categoryTitle, subcategoryName, products = []) => {
  products.forEach((product) => {
    if (!product || !product.name) return;
    addSitemapUrl(urls, productDetailUrl(siteUrl, categoryTitle, subcategoryName, product.name), lastmod, 'monthly', '0.6');
    if (Array.isArray(product.products) && product.products.length > 0) {
      addProductTreeToSitemap(urls, siteUrl, lastmod, categoryTitle, subcategoryName, product.products);
    }
  });
};

app.get('/sitemap.xml', async (req, res) => {
  try {
    const siteUrl = getSiteUrl();
    const lastmod = new Date().toISOString().slice(0, 10);
    const urls = new Set();

    addSitemapUrl(urls, siteUrl, lastmod, 'weekly', '1.0');
    PUBLIC_HTML_PAGES.forEach((page) => addSitemapUrl(urls, siteUrl + page, lastmod, 'weekly', '0.8'));

    const categories = await UnifiedProduct.find({}, { title: 1, items: 1 }).lean();
    categories.forEach((category) => {
      if (!category.title) return;
      addSitemapUrl(urls, siteUrl + '/products.html?category=' + encodeURIComponent(category.title), lastmod, 'weekly', '0.9');

      (category.items || []).forEach((item) => {
        if (!item.name) return;
        addSitemapUrl(urls, siteUrl + '/subcategory.html?category=' + encodeURIComponent(category.title) + '&productName=' + encodeURIComponent(item.name), lastmod, 'weekly', '0.8');
        addProductTreeToSitemap(urls, siteUrl, lastmod, category.title, item.name, item.products || []);
      });
    });

    const sitemapXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      Array.from(urls).join('\n'),
      '</urlset>'
    ].join('\n');

    res.type('application/xml').send(sitemapXml);
  } catch (error) {
    console.error('Error generating sitemap:', error);
    res.status(500).type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
});

// Serve HTML files with SEO Injection
app.get('/subcategory.html', handleSeo('subcategory.html'));
app.get('/html/subcategory.html', handleSeo('subcategory.html'));
app.get('/products.html', handleSeo('products.html'));
app.get('/html/products.html', handleSeo('products.html'));
app.get('/productpagemain.html', handleSeo('productpagemain.html'));
app.get('/html/productpagemain.html', handleSeo('productpagemain.html'));
app.get('/', handleStaticHtmlWithSeo('landingpage.html'));
Object.keys(PAGE_SEO).forEach((filename) => {
  if (!['products.html', 'subcategory.html', 'productpagemain.html'].includes(filename)) {
    app.get(`/html/${filename}`, handleStaticHtmlWithSeo(filename));
  }
});



// Serve static files from frontend directories
// Product data files (PDFs, product images) from frontend/public/
app.use('/public', express.static(path.join(__dirname, '../frontend/public'), { maxAge: '1d' }));

// General assets (logos, icons, videos, etc.) from frontend/assets/
app.use('/assets', express.static(path.join(__dirname, '../frontend/assets'), { maxAge: '1d' }));

// Serve all frontend files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '../frontend')));

// Uploaded files (product images and PDFs from CMS)
app.use(express.static('public'));

// Fallback: serve landingpage.html for HTML requests, 404 for others
app.get('*', (req, res) => {
  // Check if the request is for an API or static asset that wasn't found
  if (req.path.startsWith('/api/') || req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|pdf|doc|docx|csv|xls|xlsx|txt)$/i)) {
    return res.status(404).send('Not Found');
  }

  // For other requests (likely SPA navigation), serve landing page
  res.sendFile(path.join(__dirname, '../frontend/html/landingpage.html'));
});

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

startServer();

