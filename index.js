const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');

// ========================
// KONFIGURATSIYA
// ========================
const CONFIG = {
  TOKEN: '7769306403:AAG8kqDc90VvP6X3aWduX7TJhP16P6SFocc',
  ADMIN_ID: 5427747795,
  LOG_FILE: 'bot_logs.json',
  BLOCKED_USERS_FILE: 'blocked_users.json'
};

const bot = new TelegramBot(CONFIG.TOKEN, { polling: true });

// ========================
// MA'LUMOTLAR BAZASI (JSON)
// ========================
let logs = [];
let blockedUsers = new Set();
let userStats = {};

const fsp = fs.promises;

// Fayllarni yuklash (async)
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
  } catch (error) {
    console.error('Ma\'lumotlarni yuklashda xato:', error);
  }
}

let saveTimer = null;

function scheduleSave() {
  if (saveTimer) {
    return;
  }

  // Tez-tez yozishni kamaytirish uchun kichik debounce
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

loadData();

// ========================
// YORDAMCHI FUNKSIYALAR
// ========================
function formatDate(date) {
  const d = new Date(date);
  return d.toLocaleString('uz-UZ', { 
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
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
  
  // Statistika
  if (!userStats[msg.from.id]) {
    userStats[msg.from.id] = { count: 0, username: msg.from.username || msg.from.first_name };
  }
  userStats[msg.from.id].count++;
  
  scheduleSave();
  return logEntry;
}

function isBlocked(userId) {
  return blockedUsers.has(userId);
}

// ========================
// ADMIN KOMMANDALARI
// ========================
const adminCommands = {
  '/stats': (msg) => {
    const totalMessages = logs.length;
    const totalUsers = Object.keys(userStats).length;
    const blockedCount = blockedUsers.size;
    
    let topUsers = Object.entries(userStats)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map((item, index) => `${index + 1}. ${item[1].username}: ${item[1].count} xabar`)
      .join('\n');
    
    const stats = `
📊 BOT STATISTIKASI

📩 Jami xabarlar: ${totalMessages}
👥 Jami foydalanuvchilar: ${totalUsers}
🚫 Bloklangan: ${blockedCount}

🏆 TOP 5 FAOL FOYDALANUVCHILAR:
${topUsers || 'Ma\'lumot yo\'q'}
    `;
    
    bot.sendMessage(CONFIG.ADMIN_ID, stats);
  },

  '/logs': (msg) => {
    const lastLogs = logs.slice(-10).reverse();
    
    if (lastLogs.length === 0) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Loglar mavjud emas');
    }
    
    let logText = '📋 OXIRGI 10 XABAR:\n\n';
    lastLogs.forEach(log => {
      logText += `${log.id}. ${log.username} (ID: ${log.userId})\n`;
      logText += `   💬 ${log.text.substring(0, 50)}${log.text.length > 50 ? '...' : ''}\n`;
      logText += `   🕒 ${formatDate(log.date)}\n\n`;
    });
    
    bot.sendMessage(CONFIG.ADMIN_ID, logText);
  },

  '/block': (msg) => {
    const args = msg.text.split(' ');
    if (args.length < 2) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /block [user_id]');
    }
    
    const userId = parseInt(args[1]);
    if (isNaN(userId)) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Noto\'g\'ri user ID');
    }
    
    blockedUsers.add(userId);
    scheduleSave();
    bot.sendMessage(CONFIG.ADMIN_ID, `✅ Foydalanuvchi ${userId} bloklandi`);
  },

  '/unblock': (msg) => {
    const args = msg.text.split(' ');
    if (args.length < 2) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /unblock [user_id]');
    }
    
    const userId = parseInt(args[1]);
    if (isNaN(userId)) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Noto\'g\'ri user ID');
    }
    
    blockedUsers.delete(userId);
    scheduleSave();
    bot.sendMessage(CONFIG.ADMIN_ID, `✅ Foydalanuvchi ${userId} blokdan chiqarildi`);
  },

  '/broadcast': (msg) => {
    const text = msg.text.replace('/broadcast', '').trim();
    if (!text) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /broadcast [xabar matni]');
    }
    
    const users = Object.keys(userStats);
    let sent = 0;
    let failed = 0;
    
    users.forEach(userId => {
      if (!isBlocked(parseInt(userId))) {
        bot.sendMessage(userId, `📢 ADMIN XABARI:\n\n${text}`)
          .then(() => sent++)
          .catch(() => failed++);
      }
    });
    
    setTimeout(() => {
      bot.sendMessage(CONFIG.ADMIN_ID, `✅ Broadcast natijasi:\n✔️ Yuborildi: ${sent}\n❌ Xato: ${failed}`);
    }, 2000);
  },

  '/users': (msg) => {
    const totalUsers = Object.keys(userStats).length;
    
    if (totalUsers === 0) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Hozircha foydalanuvchilar yo\'q');
    }
    
    let userList = '👥 FOYDALANUVCHILAR RO\'YXATI:\n\n';
    userList += `Jami: ${totalUsers} ta foydalanuvchi\n`;
    userList += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    // Foydalanuvchilarni xabar soniga qarab saralash
    const sortedUsers = Object.entries(userStats)
      .sort((a, b) => b[1].count - a[1].count);
    
    sortedUsers.forEach((item, index) => {
      const userId = item[0];
      const userData = item[1];
      const isBlockedUser = isBlocked(parseInt(userId));
      const status = isBlockedUser ? '🚫' : '✅';
      
      userList += `${index + 1}. ${status} ${userData.username}\n`;
      userList += `   🆔 ID: ${userId}\n`;
      userList += `   💬 Xabarlar: ${userData.count}\n`;
      userList += `   📍 Holat: ${isBlockedUser ? 'Bloklangan' : 'Faol'}\n\n`;
      
      // Telegram xabar limiti (4096 belgi)
      if (userList.length > 3500) {
        bot.sendMessage(CONFIG.ADMIN_ID, userList);
        userList = '';
      }
    });
    
    if (userList) {
      bot.sendMessage(CONFIG.ADMIN_ID, userList);
    }
  },

  '/user': (msg) => {
    const args = msg.text.split(' ');
    if (args.length < 2) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /user [user_id]');
    }
    
    const userId = args[1];
    const userData = userStats[userId];
    
    if (!userData) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Bunday foydalanuvchi topilmadi');
    }
    
    // Foydalanuvchi xabarlarini topish
    const userMessages = logs.filter(log => log.userId == userId);
    const lastMessages = userMessages.slice(-5).reverse();
    
    let userInfo = `
👤 FOYDALANUVCHI MA'LUMOTLARI

📝 Ism: ${userData.username}
🆔 ID: ${userId}
💬 Jami xabarlar: ${userData.count}
📍 Holat: ${isBlocked(parseInt(userId)) ? '🚫 Bloklangan' : '✅ Faol'}

📩 OXIRGI 5 XABARI:
━━━━━━━━━━━━━━━━━━━━
`;
    
    lastMessages.forEach((msg, index) => {
      userInfo += `\n${index + 1}. ${msg.text.substring(0, 100)}${msg.text.length > 100 ? '...' : ''}\n`;
      userInfo += `   🕒 ${formatDate(msg.date)}\n`;
    });
    
    userInfo += `\n💡 Javob: /reply ${userId} [xabar]`;
    userInfo += `\n🚫 Bloklash: /block ${userId}`;
    
    bot.sendMessage(CONFIG.ADMIN_ID, userInfo);
  },

  '/search': (msg) => {
    const args = msg.text.split(' ');
    if (args.length < 2) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /search [username yoki ID]');
    }
    
    const query = args[1].toLowerCase();
    const results = [];
    
    Object.entries(userStats).forEach(([userId, userData]) => {
      if (userData.username.toLowerCase().includes(query) || userId.includes(query)) {
        results.push({
          userId,
          username: userData.username,
          count: userData.count,
          blocked: isBlocked(parseInt(userId))
        });
      }
    });
    
    if (results.length === 0) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Hech narsa topilmadi');
    }
    
    let searchResults = `🔍 QIDIRUV NATIJALARI: "${query}"\n\n`;
    searchResults += `Topildi: ${results.length} ta\n`;
    searchResults += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    results.forEach((user, index) => {
      const status = user.blocked ? '🚫' : '✅';
      searchResults += `${index + 1}. ${status} ${user.username}\n`;
      searchResults += `   🆔 ID: ${user.userId}\n`;
      searchResults += `   💬 Xabarlar: ${user.count}\n\n`;
    });
    
    bot.sendMessage(CONFIG.ADMIN_ID, searchResults);
  },

  '/help': (msg) => {
    const help = `
🤖 ADMIN KOMMANDALARI:

📊 STATISTIKA:
/stats - Bot statistikasi
/users - Barcha foydalanuvchilar ro'yxati
/user [user_id] - Foydalanuvchi ma'lumotlari
/search [query] - Foydalanuvchi qidirish
/logs - Oxirgi 10 xabar

👥 BOSHQARUV:
/block [user_id] - Foydalanuvchini bloklash
/unblock [user_id] - Blokdan chiqarish
/reply [user_id] [xabar] - Foydalanuvchiga javob
/broadcast [xabar] - Hammaga xabar yuborish

ℹ️ YORDAM:
/help - Barcha komandalar
    `;
    bot.sendMessage(CONFIG.ADMIN_ID, help);
  },

  '/reply': (msg) => {
    const args = msg.text.split(' ');
    if (args.length < 3) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Ishlatish: /reply [user_id] [xabar]');
    }
    
    const userId = parseInt(args[1]);
    const replyText = args.slice(2).join(' ');
    
    if (isNaN(userId)) {
      return bot.sendMessage(CONFIG.ADMIN_ID, '❌ Noto\'g\'ri user ID');
    }
    
    bot.sendMessage(userId, `💬 Admin javobi:\n\n${replyText}`)
      .then(() => {
        bot.sendMessage(CONFIG.ADMIN_ID, '✅ Xabar yuborildi!');
      })
      .catch(() => {
        bot.sendMessage(CONFIG.ADMIN_ID, '❌ Xabar yuborishda xato');
      });
  }
};

// ========================
// FOYDALANUVCHI KOMMANDALARI
// ========================
const userCommands = {
  '/start': (msg) => {
    const welcome = `
👋 Assalomu alaykum, ${msg.from.first_name}!

Men support botman. Sizning xabarlaringizni admin ko'radi va tez orada javob beradi.

📝 Xabar yuboring yoki /help bosing.
    `;
    bot.sendMessage(msg.chat.id, welcome);
  },

  '/help': (msg) => {
    const help = `
ℹ️ YORDAM

Menga xabar yuboring va admin ko'radi.
Tez orada javob olasiz.

/start - Botni qayta ishga tushirish
/help - Yordam
    `;
    bot.sendMessage(msg.chat.id, help);
  }
};

// ========================
// ASOSIY XABAR HANDLERI
// ========================
bot.on('message', (msg) => {
  const userId = msg.from.id;
  const isAdmin = userId === CONFIG.ADMIN_ID;
  
  // Admin kommandalari
  if (isAdmin && msg.text && msg.text.startsWith('/')) {
    const command = msg.text.split(' ')[0];
    if (adminCommands[command]) {
      return adminCommands[command](msg);
    }
  }
  
  // Foydalanuvchi kommandalari
  if (!isAdmin && msg.text && msg.text.startsWith('/')) {
    const command = msg.text.split(' ')[0];
    if (userCommands[command]) {
      return userCommands[command](msg);
    }
  }
  
  // Bloklangan foydalanuvchi
  if (isBlocked(userId)) {
    return bot.sendMessage(msg.chat.id, '🚫 Siz bloklangansiz.');
  }
  
  // Admin xabarlarini ignore qilish
  if (isAdmin) {
    return;
  }
  
  // Oddiy xabarlarni loglash va adminga yuborish
  const log = logMessage(msg);
  
  const user = msg.from.username ? `@${msg.from.username}` : msg.from.first_name;
  const text = msg.text || '[Media yoki boshqa xabar]';
  
  const info = `
📩 YANGI XABAR #${log.id}

👤 User: ${user}
🆔 ID: ${userId}
🕒 Vaqt: ${formatDate(new Date())}
💬 Xabar: ${text}

📊 Bu foydalanuvchidan ${userStats[userId].count}-xabar

💡 Javob berish: /reply ${userId} [xabar]
🚫 Bloklash: /block ${userId}
  `;
  
  bot.sendMessage(CONFIG.ADMIN_ID, info);
  
  // Foydalanuvchiga tasdiq
  bot.sendMessage(msg.chat.id, '✅ Xabaringiz adminga yuborildi. Tez orada javob olasiz.');
});

// ========================
// XATOLARNI BOSHQARISH
// ========================
bot.on('polling_error', (error) => {
  console.error('Polling error:', error);
});

console.log('🤖 Bot ishga tushdi!');
console.log(`👨‍💼 Admin ID: ${CONFIG.ADMIN_ID}`);