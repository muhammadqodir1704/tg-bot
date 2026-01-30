require('dotenv').config();

const CONFIG = {
  TOKEN: process.env.BOT_TOKEN || '7769306403:AAG8kqDc90VvP6X3aWduX7TJhP16P6SFocc',
  ADMIN_ID: Number(process.env.ADMIN_ID) || 5427747795,
  LOG_FILE: process.env.LOG_FILE || 'bot_logs.json',
  BLOCKED_USERS_FILE: process.env.BLOCKED_USERS_FILE || 'blocked_users.json',
  MT_API_ID: Number(process.env.MT_API_ID) || 0,
  MT_API_HASH: process.env.MT_API_HASH || '',
  MT_SESSION: process.env.MT_SESSION || '',
  MT_DIALOG_LIMIT: Number(process.env.MT_DIALOG_LIMIT) || 30,
  MT_MESSAGES_PER_DIALOG: Number(process.env.MT_MESSAGES_PER_DIALOG) || 50,
  MT_WORDS_LIMIT: Number(process.env.MT_WORDS_LIMIT) || 5
};

module.exports = { CONFIG };
