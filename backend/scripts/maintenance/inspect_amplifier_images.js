const http = require('http');
function fetch(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

(async () => {
  const data = await fetch('http://localhost:5000/api/unifiedproducts/rfandmicrowave');
  const ampl = data.data.items.find(i => i.name === 'AMPLIFIER Products');
  console.log('AMPLIFIER image=', ampl.image);
  const gaN = ampl.products.find(p => p.name === 'GaN Radar Lineup (L, S & C Band)');
  console.log('GaN image=', gaN.image);
  console.log('GaN children count=', gaN.products ? gaN.products.length : 0);
  if (gaN.products && gaN.products.length) console.log('First child image=', gaN.products[0].image);
})();
