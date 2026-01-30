const TelegramBot = require('node-telegram-bot-api');
const { CONFIG } = require('./config');

const bot = new TelegramBot(CONFIG.TOKEN, { polling: true });

module.exports = { bot };
