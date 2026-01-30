const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const readline = require('readline');
const { CONFIG } = require('../src/config');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

async function run() {
  if (!CONFIG.MT_API_ID || !CONFIG.MT_API_HASH) {
    console.error('MT_API_ID va MT_API_HASH ni .env ga yozing.');
    process.exit(1);
  }

  const client = new TelegramClient(new StringSession(''), CONFIG.MT_API_ID, CONFIG.MT_API_HASH, {
    connectionRetries: 3
  });

  await client.start({
    phoneNumber: () => ask('Telefon raqam (+998...): '),
    password: () => ask('2FA parol (agar bo\'lsa, bo\'lmasa Enter): '),
    phoneCode: () => ask('Telegramdan kelgan kod: '),
    onError: (err) => console.log(err)
  });

  const sessionString = client.session.save();
  console.log('\nMT_SESSION:');
  console.log(sessionString);

  await client.disconnect();
  rl.close();
}

run().catch((err) => {
  console.error(err);
  rl.close();
});
