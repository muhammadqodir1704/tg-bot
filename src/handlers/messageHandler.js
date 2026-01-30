const { formatDate } = require('../utils/formatDate');

function handleMessage(msg, { bot, config, adminCommands, userCommands, dataStore }) {
  const userId = msg.from.id;
  const isAdmin = userId === config.ADMIN_ID;

  if (isAdmin && msg.text && msg.text.startsWith('/')) {
    const command = msg.text.split(' ')[0];
    if (adminCommands[command]) {
      return adminCommands[command](msg);
    }
  }

  if (!isAdmin && msg.text && msg.text.startsWith('/')) {
    const command = msg.text.split(' ')[0];
    if (userCommands[command]) {
      return userCommands[command](msg);
    }
  }

  if (dataStore.isBlocked(userId)) {
    return bot.sendMessage(msg.chat.id, '🚫 Siz bloklangansiz.');
  }

  if (isAdmin) {
    return;
  }

  const log = dataStore.logMessage(msg);
  const user = msg.from.username ? `@${msg.from.username}` : msg.from.first_name;
  const text = msg.text || '[Media yoki boshqa xabar]';

  const info = `
📩 YANGI XABAR #${log.id}

👤 User: ${user}
🆔 ID: ${userId}
🕒 Vaqt: ${formatDate(new Date())}
💬 Xabar: ${text}

📊 Bu foydalanuvchidan ${dataStore.getUserInfo(userId).count}-xabar

💡 Javob berish: /reply ${userId} [xabar]
🚫 Bloklash: /block ${userId}
  `;

  bot.sendMessage(config.ADMIN_ID, info);
  bot.sendMessage(msg.chat.id, '✅ Xabaringiz adminga yuborildi. Tez orada javob olasiz.');
}

module.exports = { handleMessage };
