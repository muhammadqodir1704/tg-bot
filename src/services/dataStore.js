const fs = require('fs');
const { CONFIG } = require('../config');

const fsp = fs.promises;

let logs = [];
let blockedUsers = new Set();
let userStats = {};
let saveTimer = null;

async function loadData() {
  try {
    const [logData, blockedData] = await Promise.all([
      fsp.readFile(CONFIG.LOG_FILE, 'utf8').catch(() => null),
      fsp.readFile(CONFIG.BLOCKED_USERS_FILE, 'utf8').catch(() => null)
    ]);

    if (logData) {
      logs = JSON.parse(logData);
    }
    if (blockedData) {
      blockedUsers = new Set(JSON.parse(blockedData));
    }

    rebuildUserStats();
  } catch (error) {
    console.error('Ma\'lumotlarni yuklashda xato:', error);
  }
}

function rebuildUserStats() {
  userStats = {};
  logs.forEach((log) => {
    const userId = log.userId;
    if (!userStats[userId]) {
      userStats[userId] = { count: 0, username: log.username };
    }
    userStats[userId].count += 1;
  });
}

function scheduleSave() {
  if (saveTimer) {
    return;
  }

  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try {
      await Promise.all([
        fsp.writeFile(CONFIG.LOG_FILE, JSON.stringify(logs, null, 2)),
        fsp.writeFile(CONFIG.BLOCKED_USERS_FILE, JSON.stringify([...blockedUsers], null, 2))
      ]);
    } catch (error) {
      console.error('Ma\'lumotlarni saqlashda xato:', error);
    }
  }, 500);
}

function logMessage(msg) {
  const logEntry = {
    id: logs.length + 1,
    userId: msg.from.id,
    username: msg.from.username || msg.from.first_name,
    text: msg.text || '[Media]',
    date: new Date().toISOString(),
    chatId: msg.chat.id
  };

  logs.push(logEntry);

  if (!userStats[msg.from.id]) {
    userStats[msg.from.id] = { count: 0, username: msg.from.username || msg.from.first_name };
  }
  userStats[msg.from.id].count += 1;

  scheduleSave();
  return logEntry;
}

function isBlocked(userId) {
  return blockedUsers.has(userId);
}

function blockUser(userId) {
  blockedUsers.add(userId);
  scheduleSave();
}

function unblockUser(userId) {
  blockedUsers.delete(userId);
  scheduleSave();
}

function getStats() {
  const totalMessages = logs.length;
  const totalUsers = Object.keys(userStats).length;
  const blockedCount = blockedUsers.size;
  const topUsers = Object.entries(userStats)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map((item) => ({
      userId: item[0],
      username: item[1].username,
      count: item[1].count
    }));

  return { totalMessages, totalUsers, blockedCount, topUsers };
}

function getLastLogs(count = 10) {
  return logs.slice(-count).reverse();
}

function getUsersSorted() {
  return Object.entries(userStats)
    .sort((a, b) => b[1].count - a[1].count)
    .map((item) => ({
      userId: item[0],
      username: item[1].username,
      count: item[1].count,
      blocked: isBlocked(parseInt(item[0], 10))
    }));
}

function getUserInfo(userId) {
  const userData = userStats[userId];
  if (!userData) {
    return null;
  }

  const userMessages = logs.filter((log) => String(log.userId) === String(userId));
  const lastMessages = userMessages.slice(-5).reverse();

  return {
    userId,
    username: userData.username,
    count: userData.count,
    blocked: isBlocked(parseInt(userId, 10)),
    lastMessages
  };
}

function searchUsers(query) {
  const q = query.toLowerCase();
  const results = [];

  Object.entries(userStats).forEach(([userId, userData]) => {
    if (userData.username.toLowerCase().includes(q) || userId.includes(q)) {
      results.push({
        userId,
        username: userData.username,
        count: userData.count,
        blocked: isBlocked(parseInt(userId, 10))
      });
    }
  });

  return results;
}

async function init() {
  await loadData();
}

module.exports = {
  init,
  logMessage,
  isBlocked,
  blockUser,
  unblockUser,
  getStats,
  getLastLogs,
  getUsersSorted,
  getUserInfo,
  searchUsers
};
