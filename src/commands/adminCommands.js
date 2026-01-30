const { formatDate } = require('../utils/formatDate');
const { getUserStats } = require('../services/mtprotoClient');

function createAdminCommands({ bot, dataStore, config }) {
  return {
    '/stats': () => {
      const { totalMessages, totalUsers, blockedCount, topUsers } = dataStore.getStats();

      const topUsersText = topUsers
        .map((item, index) => `${index + 1}. ${item.username}: ${item.count} xabar`)
        .join('\n');

      const stats = `
📊 BOT STATISTIKASI

📩 Jami xabarlar: ${totalMessages}
👥 Jami foydalanuvchilar: ${totalUsers}
🚫 Bloklangan: ${blockedCount}

🏆 TOP 5 FAOL FOYDALANUVCHILAR:
${topUsersText || 'Ma\'lumot yo\'q'}
      `;

      bot.sendMessage(config.ADMIN_ID, stats);
    },

    '/logs': () => {
      const lastLogs = dataStore.getLastLogs(10);

      if (lastLogs.length === 0) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Loglar mavjud emas');
      }

      let logText = '📋 OXIRGI 10 XABAR:\n\n';
      lastLogs.forEach((log) => {
        logText += `${log.id}. ${log.username} (ID: ${log.userId})\n`;
        logText += `   💬 ${log.text.substring(0, 50)}${log.text.length > 50 ? '...' : ''}\n`;
        logText += `   🕒 ${formatDate(log.date)}\n\n`;
      });

      bot.sendMessage(config.ADMIN_ID, logText);
    },

    '/block': (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 2) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /block [user_id]');
      }

      const userId = parseInt(args[1], 10);
      if (isNaN(userId)) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Noto\'g\'ri user ID');
      }

      dataStore.blockUser(userId);
      bot.sendMessage(config.ADMIN_ID, `✅ Foydalanuvchi ${userId} bloklandi`);
    },

    '/unblock': (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 2) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /unblock [user_id]');
      }

      const userId = parseInt(args[1], 10);
      if (isNaN(userId)) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Noto\'g\'ri user ID');
      }

      dataStore.unblockUser(userId);
      bot.sendMessage(config.ADMIN_ID, `✅ Foydalanuvchi ${userId} blokdan chiqarildi`);
    },

    '/broadcast': (msg) => {
      const text = msg.text.replace('/broadcast', '').trim();
      if (!text) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /broadcast [xabar matni]');
      }

      const users = dataStore.getUsersSorted();
      let sent = 0;
      let failed = 0;

      users.forEach((user) => {
        if (!user.blocked) {
          bot.sendMessage(user.userId, `📢 ADMIN XABARI:\n\n${text}`)
            .then(() => { sent += 1; })
            .catch(() => { failed += 1; });
        }
      });

      setTimeout(() => {
        bot.sendMessage(config.ADMIN_ID, `✅ Broadcast natijasi:\n✔️ Yuborildi: ${sent}\n❌ Xato: ${failed}`);
      }, 2000);
    },

    '/users': () => {
      const users = dataStore.getUsersSorted();
      const totalUsers = users.length;

      if (totalUsers === 0) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Hozircha foydalanuvchilar yo\'q');
      }

      let userList = '👥 FOYDALANUVCHILAR RO\'YXATI:\n\n';
      userList += `Jami: ${totalUsers} ta foydalanuvchi\n`;
      userList += `━━━━━━━━━━━━━━━━━━━━\n\n`;

      users.forEach((user, index) => {
        const status = user.blocked ? '🚫' : '✅';

        userList += `${index + 1}. ${status} ${user.username}\n`;
        userList += `   🆔 ID: ${user.userId}\n`;
        userList += `   💬 Xabarlar: ${user.count}\n`;
        userList += `   📍 Holat: ${user.blocked ? 'Bloklangan' : 'Faol'}\n\n`;

        if (userList.length > 3500) {
          bot.sendMessage(config.ADMIN_ID, userList);
          userList = '';
        }
      });

      if (userList) {
        bot.sendMessage(config.ADMIN_ID, userList);
      }
    },

    '/user': (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 2) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /user [user_id]');
      }

      const userId = args[1];
      const userInfoData = dataStore.getUserInfo(userId);

      if (!userInfoData) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Bunday foydalanuvchi topilmadi');
      }

      let userInfo = `
👤 FOYDALANUVCHI MA'LUMOTLARI

📝 Ism: ${userInfoData.username}
🆔 ID: ${userInfoData.userId}
💬 Jami xabarlar: ${userInfoData.count}
📍 Holat: ${userInfoData.blocked ? '🚫 Bloklangan' : '✅ Faol'}

📩 OXIRGI 5 XABARI:
━━━━━━━━━━━━━━━━━━━━
`;

      userInfoData.lastMessages.forEach((item, index) => {
        userInfo += `\n${index + 1}. ${item.text.substring(0, 100)}${item.text.length > 100 ? '...' : ''}\n`;
        userInfo += `   🕒 ${formatDate(item.date)}\n`;
      });

      userInfo += `\n💡 Javob: /reply ${userId} [xabar]`;
      userInfo += `\n🚫 Bloklash: /block ${userId}`;

      bot.sendMessage(config.ADMIN_ID, userInfo);
    },

    '/search': (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 2) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /search [username yoki ID]');
      }

      const query = args[1];
      const results = dataStore.searchUsers(query);

      if (results.length === 0) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Hech narsa topilmadi');
      }

      let searchResults = `🔍 QIDIRUV NATIJALARI: "${query.toLowerCase()}"\n\n`;
      searchResults += `Topildi: ${results.length} ta\n`;
      searchResults += `━━━━━━━━━━━━━━━━━━━━\n\n`;

      results.forEach((user, index) => {
        const status = user.blocked ? '🚫' : '✅';
        searchResults += `${index + 1}. ${status} ${user.username}\n`;
        searchResults += `   🆔 ID: ${user.userId}\n`;
        searchResults += `   💬 Xabarlar: ${user.count}\n\n`;
      });

      bot.sendMessage(config.ADMIN_ID, searchResults);
    },

    '/help': () => {
      const help = `
🤖 ADMIN KOMMANDALARI:

📊 STATISTIKA:
/stats - Bot statistikasi
/users - Barcha foydalanuvchilar ro'yxati
/user [user_id] - Foydalanuvchi ma'lumotlari
/search [query] - Foydalanuvchi qidirish
/logs - Oxirgi 10 xabar
/lookup [user_id|@username] - MTProto orqali qidirish

👥 BOSHQARUV:
/block [user_id] - Foydalanuvchini bloklash
/unblock [user_id] - Blokdan chiqarish
/reply [user_id] [xabar] - Foydalanuvchiga javob
/broadcast [xabar] - Hammaga xabar yuborish

ℹ️ YORDAM:
/help - Barcha komandalar
      `;
      bot.sendMessage(config.ADMIN_ID, help);
    },

    '/reply': (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 3) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /reply [user_id] [xabar]');
      }

      const userId = parseInt(args[1], 10);
      const replyText = args.slice(2).join(' ');

      if (isNaN(userId)) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Noto\'g\'ri user ID');
      }

      bot.sendMessage(userId, `💬 Admin javobi:\n\n${replyText}`)
        .then(() => {
          bot.sendMessage(config.ADMIN_ID, '✅ Xabar yuborildi!');
        })
        .catch(() => {
          bot.sendMessage(config.ADMIN_ID, '❌ Xabar yuborishda xato');
        });
    },

    '/lookup': async (msg) => {
      const args = msg.text.split(' ');
      if (args.length < 2) {
        return bot.sendMessage(config.ADMIN_ID, '❌ Ishlatish: /lookup [user_id yoki @username]');
      }

      const query = args[1];
      try {
        const result = await getUserStats(query);
        if (!result) {
          return bot.sendMessage(config.ADMIN_ID, '❌ Foydalanuvchi topilmadi');
        }

        const info = result.user;
        const stats = result.stats;
        const topWordsText = stats.topWords.length
          ? stats.topWords.map((item) => `- ${item.word}: ${item.count}`).join('\n')
          : 'ma\'lumot yo\'q';

        const text = `
🔎 USER MA'LUMOTI

🆔 ID: ${info.id}
👤 Ism: ${info.firstName || ''} ${info.lastName || ''}`.trim() + `
🔤 Username: ${info.username ? '@' + info.username : 'yo\'q'}
📞 Telefon: ${info.phone || 'yo\'q'}
🤖 Bot: ${info.isBot ? 'ha' : 'yo\'q'}

📊 STATISTIKA (cheklangan)
💬 Xabarlar: ${stats.totalMessages}
👥 Umumiy guruhlar: ${stats.commonGroups}
🕒 Faol soat (Toshkent): ${stats.activeHour === null ? 'yo\'q' : stats.activeHour + ':00'}
🔤 Top so\'zlar:
${topWordsText}

ℹ️ Bu ma'lumotlar oxirgi ${stats.scannedDialogs} dialog va har biridan ${stats.scannedMessagesPerDialog} ta xabar asosida hisoblandi.
        `;

        bot.sendMessage(config.ADMIN_ID, text);
      } catch (error) {
        bot.sendMessage(config.ADMIN_ID, `❌ Xato: ${error.message}`);
      }
    }
  };
}

module.exports = { createAdminCommands };
