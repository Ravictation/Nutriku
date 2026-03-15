const API_BASE = '';

// DOM Elements
const setupPanel = document.getElementById('setup-panel');
const chatPanel = document.getElementById('chat-panel');
const setupForm = document.getElementById('setup-form');
const chatForm = document.getElementById('chat-form');
const messagesDiv = document.getElementById('messages');
const quickAddBtn = document.getElementById('quick-add-btn');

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