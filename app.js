const express = require('express');
const app = express();

const PORT = 3000;

app.get('/', (req, res) => {
  res.send('CI/CD Pipeline with AWS Native Services - SUCCESS');
});

app.listen(PORT, () => {
  console.log(`Application running on port ${PORT}`);
});
