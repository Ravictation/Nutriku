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

  // Profile API endpoints
  // GET /api/profile
  app.get('/api/profile', (req, res) => {
    const profile = getOne('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1');
    res.json(profile || null);
  });

  // POST /api/profile
  app.post('/api/profile', (req, res) => {
    const { name, target_type, target_calories } = req.body;

    if (!name || !target_type || !target_calories) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Clear existing profile and insert new one
    runQuery('DELETE FROM user_profile');
    runQuery(
      'INSERT INTO user_profile (name, target_type, target_calories) VALUES (?, ?, ?)',
      [name, target_type, target_calories]
    );

    const profile = getOne('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1');
    res.json(profile);
  });

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();