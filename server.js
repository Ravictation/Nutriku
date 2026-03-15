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

  // GET /api/meals
  app.get('/api/meals', (req, res) => {
    const { date } = req.query;
    let query = 'SELECT * FROM meals';
    const params = [];

    if (date) {
      query += ' WHERE date = ?';
      params.push(date);
    }

    query += ' ORDER BY created_at DESC';

    const meals = getAll(query, params);
    res.json(meals);
  });

  // POST /api/meals
  app.post('/api/meals', (req, res) => {
    const { date, meal_type, description, calories, notes } = req.body;

    if (!date || !meal_type || !description || !calories) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    runQuery(
      'INSERT INTO meals (date, meal_type, description, calories, notes) VALUES (?, ?, ?, ?, ?)',
      [date, meal_type, description, calories, notes || null]
    );

    const meal = getOne('SELECT * FROM meals ORDER BY id DESC LIMIT 1');
    res.json(meal);
  });

  // GET /api/stats?date=2026-03-15
  app.get('/api/stats', (req, res) => {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date required' });
    }

    const meals = getAll('SELECT * FROM meals WHERE date = ?', [date]);
    const totalCalories = meals.reduce((sum, meal) => sum + meal.calories, 0);
    const profile = getOne('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1');

    res.json({
      date,
      totalCalories,
      targetCalories: profile?.target_calories || 0,
      meals,
      remaining: (profile?.target_calories || 0) - totalCalories
    });
  });

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();