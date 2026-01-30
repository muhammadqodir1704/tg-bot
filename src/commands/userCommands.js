function createUserCommands({ bot }) {
  return {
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
}

module.exports = { createUserCommands };
