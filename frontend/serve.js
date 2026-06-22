const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.static(path.join(__dirname)));

app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'html', 'landingpage.html'));
});

app.listen(PORT, () => {
  console.log(`Frontend static server running on http://localhost:${PORT}`);
});
