# Personal Meal Tracker Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a personal meal tracking web app with AI-powered chat interface using Gemini, SQLite for storage, and hybrid chat + form input.

**Architecture:** Simple Express backend with SQLite, vanilla HTML/JS frontend, Gemini 1.5 Flash for natural language meal parsing. Single-page app with chat interface.

**Tech Stack:** Node.js, Express, better-sqlite3, @google/generative-ai, vanilla HTML/CSS/JS

---

## Task 1: Project Setup

**Files:**
- Create: `package.json`
- Create: `.env.example`
- Create: `server.js`

**Step 1: Write package.json**

```json
{
  "name": "meal-tracker",
  "version": "1.0.0",
  "description": "Personal meal tracker with Gemini AI",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "better-sqlite3": "^9.4.3",
    "@google/generative-ai": "^0.2.1",
    "dotenv": "^16.4.1",
    "cors": "^2.8.5"
  }
}
```

**Step 2: Create .env.example**

```
GEMINI_API_KEY=your_api_key_here
PORT=3000
```

**Step 3: Create server.js with basic Express setup**

```javascript
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
```

**Step 4: Install dependencies**

Run: `npm install`
Expected: Packages installed successfully

**Step 5: Test server starts**

Run: `npm start`
Expected: "Server running on http://localhost:3000"

**Step 6: Commit**

```bash
git init
git add package.json .env.example server.js
git commit -m "feat: initial project setup"
```

---

## Task 2: Database Setup (SQLite)

**Files:**
- Create: `database.js`
- Modify: `server.js`

**Step 1: Write database.js**

```javascript
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'meal_tracker.db'));

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS user_profile (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    target_type TEXT NOT NULL CHECK(target_type IN ('bulking', 'diet')),
    target_calories INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATE NOT NULL,
    meal_type TEXT NOT NULL CHECK(meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    description TEXT NOT NULL,
    calories INTEGER NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

module.exports = db;
```

**Step 2: Import database in server.js**

Add after express setup:
```javascript
const db = require('./database');
```

**Step 3: Test database creates**

Run: `ls -la` and check for `meal_tracker.db`
Expected: Database file exists

**Step 4: Commit**

```bash
git add database.js server.js
git commit -m "feat: add SQLite database setup"
```

---

## Task 3: User Profile API

**Files:**
- Modify: `server.js`

**Step 1: Add profile endpoints to server.js**

```javascript
// GET /api/profile
app.get('/api/profile', (req, res) => {
  const profile = db.prepare('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1').get();
  res.json(profile || null);
});

// POST /api/profile
app.post('/api/profile', (req, res) => {
  const { name, target_type, target_calories } = req.body;

  if (!name || !target_type || !target_calories) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Clear existing profile and insert new one
  db.prepare('DELETE FROM user_profile').run();

  const result = db.prepare(
    'INSERT INTO user_profile (name, target_type, target_calories) VALUES (?, ?, ?)'
  ).run(name, target_type, target_calories);

  const profile = db.prepare('SELECT * FROM user_profile WHERE id = ?').get(result.lastInsertRowid);
  res.json(profile);
});
```

**Step 2: Test profile API**

Run: `curl -X POST http://localhost:3000/api/profile -H "Content-Type: application/json" -d '{"name":"Adjie","target_type":"bulking","target_calories":2800}'`
Expected: Returns created profile JSON

**Step 3: Commit**

```bash
git add server.js
git commit -m "feat: add user profile API endpoints"
```

---

## Task 4: Meals API

**Files:**
- Modify: `server.js`

**Step 1: Add meals endpoints to server.js**

```javascript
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

  const meals = db.prepare(query).all(...params);
  res.json(meals);
});

// POST /api/meals
app.post('/api/meals', (req, res) => {
  const { date, meal_type, description, calories, notes } = req.body;

  if (!date || !meal_type || !description || !calories) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const result = db.prepare(
    'INSERT INTO meals (date, meal_type, description, calories, notes) VALUES (?, ?, ?, ?, ?)'
  ).run(date, meal_type, description, calories, notes || null);

  const meal = db.prepare('SELECT * FROM meals WHERE id = ?').get(result.lastInsertRowid);
  res.json(meal);
});
```

**Step 2: Add stats endpoint**

```javascript
// GET /api/stats?date=2026-03-15
app.get('/api/stats', (req, res) => {
  const { date } = req.query;

  if (!date) {
    return res.status(400).json({ error: 'Date required' });
  }

  const meals = db.prepare('SELECT * FROM meals WHERE date = ?').all(date);
  const totalCalories = meals.reduce((sum, meal) => sum + meal.calories, 0);
  const profile = db.prepare('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1').get();

  res.json({
    date,
    totalCalories,
    targetCalories: profile?.target_calories || 0,
    meals,
    remaining: (profile?.target_calories || 0) - totalCalories
  });
});
```

**Step 3: Test meals API**

Run: `curl -X POST http://localhost:3000/api/meals -H "Content-Type: application/json" -d '{"date":"2026-03-15","meal_type":"breakfast","description":"oatmeal","calories":400}'`
Expected: Returns created meal JSON

**Step 4: Commit**

```bash
git add server.js
git commit -m "feat: add meals and stats API endpoints"
```

---

## Task 5: Gemini Chat Integration

**Files:**
- Modify: `server.js`

**Step 1: Add Gemini setup**

Add near top of server.js:
```javascript
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
```

**Step 2: Add chat endpoint**

```javascript
// POST /api/chat
app.post('/api/chat', async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message required' });
  }

  const profile = db.prepare('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1').get();
  const today = new Date().toISOString().split('T')[0];
  const todayMeals = db.prepare('SELECT * FROM meals WHERE date = ?').all(today);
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
      const result = db.prepare(
        'INSERT INTO meals (date, meal_type, description, calories) VALUES (?, ?, ?, ?)'
      ).run(today, parsed.meal_type, parsed.description, parsed.calories);
      loggedMeal = db.prepare('SELECT * FROM meals WHERE id = ?').get(result.lastInsertRowid);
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
```

**Step 3: Test chat endpoint**

Run: `curl -X POST http://localhost:3000/api/chat -H "Content-Type: application/json" -d '{"message":"I had lunch - chicken rice 600 cal"}'`
Expected: Returns response with loggedMeal if parsed correctly

**Step 4: Commit**

```bash
git add server.js
git commit -f"feat: add Gemini chat integration"
```

---

## Task 6: Frontend - HTML Structure

**Files:**
- Create: `public/index.html`

**Step 1: Write index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meal Tracker</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="container">
    <header>
      <h1>🍽️ Meal Tracker</h1>
      <div id="stats-bar" class="stats-bar">
        <span id="today-calories">0</span> / <span id="target-calories">--</span> cal
        <span id="remaining-calories"></span>
      </div>
    </header>

    <main>
      <div id="setup-panel" class="panel hidden">
        <h2>Welcome! Let's set up your profile</h2>
        <form id="setup-form">
          <input type="text" id="setup-name" placeholder="Your name" required>
          <select id="setup-goal" required>
            <option value="">Select goal</option>
            <option value="bulking">Bulking</option>
            <option value="diet">Diet</option>
          </select>
          <input type="number" id="setup-calories" placeholder="Daily calorie target" required>
          <button type="submit">Start Tracking</button>
        </form>
      </div>

      <div id="chat-panel" class="panel">
        <div id="messages" class="messages"></div>

        <div class="quick-add">
          <select id="quick-meal-type">
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
          </select>
          <input type="text" id="quick-description" placeholder="What did you eat?">
          <input type="number" id="quick-calories" placeholder="Calories">
          <button id="quick-add-btn">Add</button>
        </div>

        <form id="chat-form" class="chat-input">
          <input type="text" id="chat-input" placeholder="Type a message... (e.g., 'I had breakfast: 2 eggs')">
          <button type="submit">Send</button>
        </form>
      </div>
    </main>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

**Step 2: Commit**

```bash
git add public/index.html
git commit -m "feat: add HTML structure"
```

---

## Task 7: Frontend - CSS Styling

**Files:**
- Create: `public/styles.css`

**Step 1: Write styles.css**

```css
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f5f5f5;
  height: 100vh;
}

.container {
  max-width: 600px;
  margin: 0 auto;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: white;
}

header {
  padding: 16px;
  background: #2563eb;
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stats-bar {
  font-size: 14px;
  background: rgba(255,255,255,0.2);
  padding: 6px 12px;
  border-radius: 20px;
}

main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.hidden {
  display: none !important;
}

#setup-panel {
  padding: 24px;
  justify-content: center;
}

#setup-panel h2 {
  margin-bottom: 20px;
  color: #333;
}

#setup-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

#setup-form input,
#setup-form select {
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 16px;
}

#setup-form button {
  padding: 12px;
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
}

#chat-panel {
  display: none;
}

#chat-panel:not(.hidden) {
  display: flex;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.message {
  max-width: 80%;
  padding: 12px 16px;
  border-radius: 16px;
  line-height: 1.4;
}

.message.user {
  align-self: flex-end;
  background: #2563eb;
  color: white;
}

.message.bot {
  align-self: flex-start;
  background: #e5e7eb;
  color: #333;
}

.quick-add {
  padding: 12px;
  background: #f9fafb;
  border-top: 1px solid #e5e7eb;
  display: flex;
  gap: 8px;
}

.quick-add select,
.quick-add input {
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
}

.quick-add input[type="text"] {
  flex: 1;
}

.quick-add input[type="number"] {
  width: 80px;
}

.quick-add button {
  padding: 8px 16px;
  background: #10b981;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}

.chat-input {
  padding: 12px;
  background: #f9fafb;
  border-top: 1px solid #e5e7eb;
  display: flex;
  gap: 8px;
}

.chat-input input {
  flex: 1;
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 24px;
  font-size: 16px;
}

.chat-input button {
  padding: 12px 20px;
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 24px;
  cursor: pointer;
}
```

**Step 2: Commit**

```bash
git add public/styles.css
git commit -m "feat: add CSS styling"
```

---

## Task 8: Frontend - JavaScript

**Files:**
- Create: `public/app.js`

**Step 1: Write app.js**

```javascript
const API_BASE = '';

// DOM Elements
const setupPanel = document.getElementById('setup-panel');
const chatPanel = document.getElementById('chat-panel');
const setupForm = document.getElementById('setup-form');
const chatForm = document.getElementById('chat-form');
const messagesDiv = document.getElementById('messages');
const quickAddBtn = document.getElementById('quick-add-btn');
const statsBar = document.getElementById('stats-bar');

let profile = null;

// Initialize
async function init() {
  profile = await fetchProfile();
  if (profile) {
    showChat();
    await updateStats();
  }
}

async function fetchProfile() {
  const res = await fetch(`${API_BASE}/api/profile`);
  return res.json();
}

function showChat() {
  setupPanel.classList.add('hidden');
  chatPanel.classList.remove('hidden');

  addMessage('bot', 'Hi! 👋 How can I help you track your meals today?');
}

async function updateStats() {
  const today = new Date().toISOString().split('T')[0];
  const res = await fetch(`${API_BASE}/api/stats?date=${today}`);
  const stats = await res.json();

  document.getElementById('today-calories').textContent = stats.totalCalories;
  document.getElementById('target-calories').textContent = stats.targetCalories;

  const remaining = stats.remaining;
  document.getElementById('remaining-calories').textContent =
    remaining > 0 ? `(${remaining} left)` : (remaining < 0 ? `(over by ${Math.abs(remaining)})` : '');
}

// Setup Form
setupForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('setup-name').value;
  const target_type = document.getElementById('setup-goal').value;
  const target_calories = parseInt(document.getElementById('setup-calories').value);

  const res = await fetch(`${API_BASE}/api/profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, target_type, target_calories })
  });

  profile = await res.json();
  showChat();
  await updateStats();
});

// Quick Add
quickAddBtn.addEventListener('click', async () => {
  const meal_type = document.getElementById('quick-meal-type').value;
  const description = document.getElementById('quick-description').value;
  const calories = parseInt(document.getElementById('quick-calories').value);

  if (!description || !calories) return;

  await fetch(`${API_BASE}/api/meals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: new Date().toISOString().split('T')[0],
      meal_type,
      description,
      calories
    })
  });

  document.getElementById('quick-description').value = '';
  document.getElementById('quick-calories').value = '';

  await updateStats();
  addMessage('user', `${meal_type}: ${description} (${calories} cal)`);
  addMessage('bot', `Logged! Added ${meal_type}: ${description} (${calories} cal)`);
});

// Chat Form
chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const input = document.getElementById('chat-input');
  const message = input.value.trim();
  if (!message) return;

  addMessage('user', message);
  input.value = '';

  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  });

  const data = await res.json();

  addMessage('bot', data.response);
  await updateStats();
});

function addMessage(type, text) {
  const div = document.createElement('div');
  div.className = `message ${type}`;
  div.textContent = text;
  messagesDiv.appendChild(div);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// Start
init();
```

**Step 2: Test the app**

1. Open http://localhost:3000 in browser
2. Fill out setup form
3. Try adding a meal via quick add
4. Try chatting

**Step 3: Commit**

```bash
git add public/app.js
git commit -m "feat: add frontend JavaScript"
```

---

## Task 9: Final Testing & Verification

**Files:**
- Test full flow

**Step 1: Test complete flow**

1. Start server: `npm start`
2. Open browser to http://localhost:3000
3. Fill profile: name="Adjie", goal="bulking", calories=2800
4. Add meal via quick add
5. Add meal via chat ("I had lunch: chicken rice 600 cal")
6. Check stats update

**Step 2: Commit**

```bash
git add .
git commit -m "feat: complete meal tracker app"
```

---

## Task 10: Create .env file

**Files:**
- Create: `.env`

**Step 1: Create .env**

```
GEMINI_API_KEY=your_actual_api_key_here
PORT=3000
```

**Note:** Remind user to add their actual Gemini API key.

---

**Plan complete!**