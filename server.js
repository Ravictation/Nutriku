require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const { initDatabase, getDb, saveDatabase, runQuery, getOne, getAll } = require('./database');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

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

  // POST /api/chat
  app.post('/api/chat', async (req, res) => {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message required' });
    }

    const profile = getOne('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1');
    const today = new Date().toISOString().split('T')[0];
    const todayMeals = getAll('SELECT * FROM meals WHERE date = ?', [today]);
    const todayTotal = todayMeals.reduce((sum, m) => sum + m.calories, 0);

    // Build context for Gemini
    let systemPrompt = `You are a helpful meal tracking assistant. `;

    if (profile) {
      systemPrompt += `The user's name is ${profile.name}. `;
      systemPrompt += `Their goal is ${profile.target_type} with a daily target of ${profile.target_calories} calories. `;
    } else {
      systemPrompt += `The user hasn't set up their profile yet. Ask them for their name, goal (bulking or diet), and daily calorie target. `;
    }

    if (todayMeals.length > 0) {
      systemPrompt += `Today (${today}) they've eaten: ${todayMeals.map(m => `${m.meal_type}: ${m.description} (${m.calories} cal)`).join(', ')}. `;
      systemPrompt += `Total so far: ${todayTotal} calories. `;
    }

    systemPrompt += `\n\nUser said: "${message}"\n\nRespond helpfully. If they mention a meal, extract the details and I'll log it. Format your response as JSON: { "response": "your message", "is_meal": true/false, "meal_type": "breakfast/lunch/dinner/snack or null", "description": "food description or null", "calories": number or null }`;

    try {
      const result = await model.generateContent(systemPrompt);
      const responseText = result.response.text();

      // Parse Gemini's response
      let parsed;
      try {
        // Extract JSON from response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { response: responseText, is_meal: false };
      } catch {
        parsed = { response: responseText, is_meal: false };
      }

      // If it's a meal, log it
      let loggedMeal = null;
      if (parsed.is_meal && parsed.meal_type && parsed.description && parsed.calories) {
        runQuery(
          'INSERT INTO meals (date, meal_type, description, calories) VALUES (?, ?, ?, ?)',
          [today, parsed.meal_type, parsed.description, parsed.calories]
        );
        loggedMeal = getOne('SELECT * FROM meals ORDER BY id DESC LIMIT 1');
      }

      // Calculate updated stats
      const newTotal = todayTotal + (loggedMeal?.calories || 0);
      const remaining = profile ? profile.target_calories - newTotal : 0;

      let finalResponse = parsed.response;
      if (loggedMeal) {
        finalResponse += `\n\n📊 Today: ${newTotal} / ${profile?.target_calories || '?'} cal (${remaining > 0 ? remaining + ' cal remaining' : 'over target!'})`;
      }

      res.json({ response: finalResponse, loggedMeal });
    } catch (error) {
      console.error('Gemini error:', error);
      res.status(500).json({ error: 'AI processing failed' });
    }
  });

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();