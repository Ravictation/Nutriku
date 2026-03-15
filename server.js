import { configDotenv } from "dotenv";
import { GoogleGenAI } from "@google/genai";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import {
  initDatabase,
  getDb,
  saveDatabase,
  runQuery,
  getOne,
  getAll,
} from "./database.js";

configDotenv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

async function startServer() {
  await initDatabase();
  console.log("Database initialized");

  // Profile API endpoints
  // GET /api/profile
  app.get("/api/profile", (req, res) => {
    let profile = getOne("SELECT * FROM user_profile ORDER BY id DESC LIMIT 1");
    res.json(profile || null);
  });

  // GET /api/chat-history
  app.get("/api/chat-history", (req, res) => {
    const history = getAll("SELECT * FROM chat_history ORDER BY id ASC");
    res.json(history);
  });

  // POST /api/profile
  app.post("/api/profile", (req, res) => {
    const { name, target_type, target_calories } = req.body;

    if (!name || !target_type || !target_calories) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Clear existing profile and insert new one
    runQuery("DELETE FROM user_profile");
    runQuery(
      "INSERT INTO user_profile (name, target_type, target_calories) VALUES (?, ?, ?)",
      [name, target_type, target_calories],
    );

    let profile = getOne("SELECT * FROM user_profile ORDER BY id DESC LIMIT 1");
    res.json(profile);
  });

  // GET /api/meals
  app.get("/api/meals", (req, res) => {
    const { date } = req.query;
    let query = "SELECT * FROM meals";
    const params = [];

    if (date) {
      query += " WHERE date = ?";
      params.push(date);
    }

    query += " ORDER BY created_at DESC";

    const meals = getAll(query, params);
    res.json(meals);
  });

  // POST /api/meals
  app.post("/api/meals", (req, res) => {
    const { date, meal_type, description, calories, notes } = req.body;

    if (!date || !meal_type || !description || !calories) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    runQuery(
      "INSERT INTO meals (date, meal_type, description, calories, notes) VALUES (?, ?, ?, ?, ?)",
      [date, meal_type, description, calories, notes || null],
    );

    const meal = getOne("SELECT * FROM meals ORDER BY id DESC LIMIT 1");
    res.json(meal);
  });

  // GET /api/stats?date=2026-03-15
  app.get("/api/stats", (req, res) => {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: "Date required" });
    }

    const meals = getAll("SELECT * FROM meals WHERE date = ?", [date]);
    const totalCalories = meals.reduce((sum, meal) => sum + meal.calories, 0);
    let profile = getOne("SELECT * FROM user_profile ORDER BY id DESC LIMIT 1");

    res.json({
      date,
      totalCalories,
      targetCalories: profile?.target_calories || 0,
      meals,
      remaining: (profile?.target_calories || 0) - totalCalories,
    });
  });

  // POST /api/chat
  app.post("/api/chat", async (req, res) => {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message required" });
    }

    // Save user message to history
    runQuery("INSERT INTO chat_history (role, message) VALUES (?, ?)", [
      "user",
      message,
    ]);

    let profile = getOne("SELECT * FROM user_profile ORDER BY id DESC LIMIT 1");
    const today = new Date().toISOString().split("T")[0];
    const todayMeals = getAll("SELECT * FROM meals WHERE date = ?", [today]);
    const todayTotal = todayMeals.reduce((sum, m) => sum + m.calories, 0);

    // Get chat history
    const chatHistory = getAll(
      "SELECT * FROM chat_history ORDER BY id DESC LIMIT 20",
    );
    chatHistory.reverse();

    // Build context for Gemini
    let historyText =
      chatHistory.length > 0
        ? "RIWAYAT CHAT:\n" +
          chatHistory
            .map((h) => `${h.role === "user" ? "User" : "AI"}: ${h.message}`)
            .join("\n")
        : "";

    let systemPrompt = `Nama kamu adalah Nutriku, ahli gizi pribadi yang ramah dan friendly.
${historyText}
JANGAN PERKENALKAN DIRI SETIAP KALI CHAT.
JANGAN TANYA NAMA/GOAL/CALORIES LEBIH DARI KALI.
Jawab dalam bahasa Indonesia natural.
JANGAN tampilkan JSON dalam response.
`;

    if (profile) {
      const goalText = profile.target_type === "bulking" ? "bulking" : "diet";
      systemPrompt += `\nUser sudah punya profil: ${profile.name}, ${goalText}, target ${profile.target_calories} kal/hari.\n`;
    } else {
      systemPrompt += `\nUser BELUM punya profil. Kumpulkan: NAMA, GOAL (bulking/diet), TARGET KALORI.\n`;
    }

    if (todayMeals.length > 0) {
      systemPrompt += `\nMakanan hari ini: ${todayMeals.map((m) => `${m.meal_type}: ${m.description} (${m.calories} kal)`).join(", ")}. Total: ${todayTotal} kal.\n`;
    }

    systemPrompt += `\nPesan user: "${message}"

TUGAS:
- Kalau dapat nama, goal, DAN calories -> { "action": "create_profile", "name": "...", "goal": "...", "calories": angka }
- Kalau dapat makanan -> { "action": "log_meal", "meal_type": "...", "description": "...", "calories": angka }
- Lainnya -> { "action": "chat" }
`;

    try {
      const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: systemPrompt,
      });
      const responseText = result.text;

      // Parse Gemini's response
      let parsed;
      try {
        // Extract JSON from response - handle code blocks and various formats
        const jsonMatch = responseText.match(
          /```json\s*([\s\S]*?)\s*```|(\{[\s\S]*?\})/,
        );
        const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[2] : null;
        parsed = jsonStr ? JSON.parse(jsonStr) : { action: "chat" };
      } catch {
        parsed = { action: "chat" };
      }

      // Get the text response (everything except the JSON code block)
      let textResponse = responseText
        .replace(/```json\s*[\s\S]*?\s*```/g, "")
        .replace(/\{[\s\S]*?\}/g, "")
        .trim();

      // Handle actions
      let loggedMeal = null;

      // Create profile if action is create_profile
      if (
        parsed.action === "create_profile" &&
        parsed.name &&
        parsed.goal &&
        parsed.calories
      ) {
        runQuery("DELETE FROM user_profile");
        runQuery(
          "INSERT INTO user_profile (name, target_type, target_calories) VALUES (?, ?, ?)",
          [parsed.name, parsed.goal, parsed.calories],
        );
        runQuery("DELETE FROM chat_history"); // Clear history after profile created
        profile = getOne("SELECT * FROM user_profile ORDER BY id DESC LIMIT 1");
        textResponse = `Sip! Udah kenalan nih. ${parsed.name}, goal ${parsed.goal === "bulking" ? "nambah massa" : "turunin berat"} dengan target ${parsed.calories} kal/hari. Mulai catat makanan sekarang!`;
      }

      // Log meal if action is log_meal
      if (
        parsed.action === "log_meal" &&
        parsed.meal_type &&
        parsed.description &&
        parsed.calories
      ) {
        runQuery(
          "INSERT INTO meals (date, meal_type, description, calories) VALUES (?, ?, ?, ?)",
          [today, parsed.meal_type, parsed.description, parsed.calories],
        );
        loggedMeal = getOne("SELECT * FROM meals ORDER BY id DESC LIMIT 1");
      }

      // Calculate updated stats
      const newTotal = todayTotal + (loggedMeal?.calories || 0);
      const remaining = profile ? profile.target_calories - newTotal : 0;

      let finalResponse = textResponse;
      if (loggedMeal) {
        const status =
          remaining > 0
            ? `${remaining} kal tersisa`
            : `berlebih ${Math.abs(remaining)} kal!`;
        finalResponse += `\n\n📊 Hari ini: ${newTotal} / ${profile?.target_calories || "?"} kal (${status})`;
      }

      // Save bot response to history
      runQuery("INSERT INTO chat_history (role, message) VALUES (?, ?)", [
        "bot",
        finalResponse,
      ]);

      res.json({ response: finalResponse, loggedMeal });
    } catch (error) {
      console.error("Gemini error:", error);
      // Return user-friendly error message
      const errorResponse =
        "Ups, ada masalah sama sistemnya. Cobain lagi nanti ya, atau coba restart server-nya! 🙏";
      res.json({ response: errorResponse, error: true });
    }
  });

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
