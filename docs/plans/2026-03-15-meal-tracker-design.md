# Personal Meal Tracker Chatbot - Design

**Date:** 2026-03-15
**Author:** Adjie

## 1. Overview

A personal meal tracking web app with AI-powered chat interface. Uses Google Gemini as the LLM to understand meal input conversationally. Stores user profile and meal history in SQLite for persistent memory across sessions.

## 2. Tech Stack

- **Frontend:** Vanilla HTML/CSS/JS
- **Backend:** Node.js + Express
- **AI:** Google Gemini 1.5 Flash
- **Database:** SQLite (better-sqlite3)
- **Storage:** Local file system

## 3. Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Browser    │────▶│  Express    │────▶│  Gemini AI  │
│  (HTML/JS)  │◀────│  Backend    │◀────│  API        │
└─────────────┘     └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   SQLite    │
                    │  Database   │
                    └─────────────┘
```

## 4. Data Model (SQLite)

### Table: user_profile

| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| name | TEXT | User's name |
| target_type | TEXT | "bulking" or "diet" |
| target_calories | INTEGER | Daily calorie goal |
| created_at | DATETIME | Profile creation time |

### Table: meals

| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| date | DATE | Meal date |
| meal_type | TEXT | breakfast/lunch/dinner/snack |
| description | TEXT | What they ate |
| calories | INTEGER | Calorie count |
| notes | TEXT | Any additional notes |
| created_at | DATETIME | When logged |

## 5. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/profile` | Get user profile |
| POST | `/api/profile` | Create/update profile |
| POST | `/api/chat` | Send message to Gemini |
| GET | `/api/meals` | Get meal history (with filters) |
| POST | `/api/meals` | Add a meal |
| GET | `/api/stats` | Get calorie stats |

## 6. AI Integration (Gemini)

**Model:** Gemini 1.5 Flash

**System Prompt:**
- User's name and calorie target
- Today's meals so far
- Instructions to parse meal messages into structured data

**API Call Example:**
```javascript
const result = await model.generateContent(`
User said: "${userMessage}"
Their profile: ${profile.name}, target ${profile.target_calories} cal (${profile.target_type})
Today's meals: ${todayMeals}

Is this a meal? Extract: meal_type, description, calories.
Respond in JSON: { "is_meal": true/false, "meal_type", "description", "calories" }
`);
```

## 7. UI Layout

```
┌────────────────────────────────────────┐
│  Header: "Meal Tracker" + Daily Stats  │
├────────────────────────────────────────┤
│                                        │
│  Chat Messages (scrollable)            │
│                                        │
├────────────────────────────────────────┤
│  Quick Add Form: [Meal] [Cal] [Add]    │
├────────────────────────────────────────┤
│  Message Input: [Type message...]      │
└────────────────────────────────────────┘
```

- **Top:** Shows today's total vs target
- **Middle:** Chat history with bot
- **Bottom:** Quick form + message input

## 8. Features

1. **Chat input** - Type meals naturally ("I had breakfast: 2 eggs")
2. **Quick add form** - Structured entry for speed
3. **User profile** - Remember name, goal (bulking/diet), daily calorie target
4. **Persistent memory** - Profile and meal history saved in SQLite
5. **Daily stats** - Show progress toward calorie goal
6. **History view** - View past meals by date

## 9. Example Conversation

```
User: "Hi, I'm Adjie and I want to bulk. My target is 2800 cal"
Bot: "Got it Adjie! Your profile is set: bulking goal with 2800 cal/day.

User: "I had breakfast - oatmeal and banana, 400 cal"
Bot: "Logged! Breakfast: oatmeal and banana (400 cal). Today: 400 / 2800 cal. You have 2400 cal left for the rest of the day.

User: "What's my progress?"
Bot: "Today so far: 400 cal eaten, 2400 cal remaining. You've had breakfast. Keep it up for your bulk goal!"
```