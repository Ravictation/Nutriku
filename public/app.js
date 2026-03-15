const API_BASE = '';
const STORAGE_KEY = 'chat_messages';

// DOM Elements
const chatPanel = document.getElementById('chat-panel');
const chatForm = document.getElementById('chat-form');
const messagesDiv = document.getElementById('messages');
const quickAddBtn = document.getElementById('quick-add-btn');

let profile = null;

// Initialize
async function init() {
  profile = await fetchProfile();
  showChat();
  loadMessages();
  await updateStats();
}

// Load messages from localStorage
function loadMessages() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const messages = JSON.parse(stored);
      messages.forEach(msg => {
        addMessage(msg.type, msg.text, false);
      });
    } catch (e) {
      console.error('Failed to load messages:', e);
    }
  }
}

// Save messages to localStorage
function saveMessages() {
  const messages = [];
  document.querySelectorAll('.message').forEach(div => {
    messages.push({
      type: div.classList.contains('user') ? 'user' : 'bot',
      text: div.textContent
    });
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
}

async function fetchProfile() {
  const res = await fetch(`${API_BASE}/api/profile`);
  return res.json();
}

function showChat() {
  chatPanel.classList.remove('hidden');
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

  // Refresh profile in case it was created
  profile = await fetchProfile();
  await updateStats();
});

function addMessage(type, text, shouldSave = true) {
  const div = document.createElement('div');
  div.className = `message ${type}`;
  div.textContent = text;
  messagesDiv.appendChild(div);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  if (shouldSave) {
    saveMessages();
  }
}

// Start
init();