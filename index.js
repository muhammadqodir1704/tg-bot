const { CONFIG } = require('./src/config');
const { bot } = require('./src/bot');
const dataStore = require('./src/services/dataStore');
const { createAdminCommands } = require('./src/commands/adminCommands');
const { createUserCommands } = require('./src/commands/userCommands');
const { handleMessage } = require('./src/handlers/messageHandler');
const { registerErrorHandlers } = require('./src/handlers/errorHandlers');

dataStore.init().catch((error) => {
  console.error('Ma\'lumotlarni yuklashda xato:', error);
});

const adminCommands = createAdminCommands({ bot, dataStore, config: CONFIG });
const userCommands = createUserCommands({ bot });

bot.on('message', (msg) => {
  handleMessage(msg, {
    bot,
    config: CONFIG,
    adminCommands,
    userCommands,
    dataStore
  });
});

registerErrorHandlers(bot);

console.log('🤖 Bot ishga tushdi!');
console.log(`👨‍💼 Admin ID: ${CONFIG.ADMIN_ID}`);