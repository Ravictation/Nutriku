require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { initDatabase, getDb, saveDatabase, runQuery, getOne, getAll } = require('./database');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;

async function startServer() {
  await initDatabase();
  console.log('Database initialized');

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();