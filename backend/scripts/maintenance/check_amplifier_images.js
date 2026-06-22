const http = require('http');
const urls = [
  'http://localhost:5000/api/unifiedproducts/rfandmicrowave/subcategory/AMPLIFIER%20Products',
  'http://localhost:5000/api/unifiedproducts/rfandmicrowave/subcategory/GaN%20Radar%20Lineup%20(L%2C%20S%20%26%20C%20Band)'
];

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

(async () => {
  for (const url of urls) {
    try {
      const result = await fetchJson(url);
      const image = result?.data?.subcategory?.image;
      console.log(`${url} => ${image}`);
    } catch (err) {
      console.error(`Error fetching ${url}:`, err.message);
    }
  }
})();
