function registerErrorHandlers(bot) {
  bot.on('polling_error', (error) => {
    console.error('Polling error:', error);
  });
}

module.exports = { registerErrorHandlers };
