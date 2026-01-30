const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { CONFIG } = require('../config');

let client = null;
let isConnected = false;

function validateConfig() {
  if (!CONFIG.MT_API_ID || !CONFIG.MT_API_HASH) {
    throw new Error('MT_API_ID va MT_API_HASH sozlanmagan');
  }
  if (!CONFIG.MT_SESSION) {
    throw new Error('MT_SESSION yo\'q. scripts/mtproto-session.js ni ishga tushiring');
  }
}

async function getClient() {
  if (client && isConnected) {
    return client;
  }

  validateConfig();

  const session = new StringSession(CONFIG.MT_SESSION || '');
  client = new TelegramClient(session, CONFIG.MT_API_ID, CONFIG.MT_API_HASH, {
    connectionRetries: 3
  });

  await client.connect();
  isConnected = true;

  return client;
}

function normalizeIdentifier(input) {
  const value = String(input).trim();
  if (!value) {
    return null;
  }
  if (value.startsWith('@')) {
    return value;
  }
  if (/^\d+$/.test(value)) {
    return BigInt(value);
  }
  return value;
}

function getHourInTashkent(date) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    hour: '2-digit',
    hour12: false
  });
  return Number(formatter.format(date));
}

function normalizeText(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[@#]\w+/g, ' ')
    .toLowerCase();
}

const STOP_WORDS = new Set([
  'va', 'ham', 'bu', 'u', 'men', 'sen', 'siz', 'biz', 'ular', 'bilan',
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'is', 'are',
  'ya', 'da', 'нет', 'что', 'это', 'как', 'не', 'на', 'я', 'ты', 'мы', 'они'
]);

function countWords(text, wordsCount) {
  const cleaned = normalizeText(text);
  const tokens = cleaned.split(/[^a-z0-9\u0400-\u04FF]+/i).filter(Boolean);
  tokens.forEach((token) => {
    if (token.length < 2) {
      return;
    }
    if (STOP_WORDS.has(token)) {
      return;
    }
    wordsCount[token] = (wordsCount[token] || 0) + 1;
  });
}

async function lookupUser(identifier) {
  const clientInstance = await getClient();
  const target = normalizeIdentifier(identifier);

  if (!target) {
    throw new Error('Noto\'g\'ri identifikator');
  }

  const entity = await clientInstance.getEntity(target);
  if (!entity || !entity.id) {
    return null;
  }

  return {
    id: entity.id.toString(),
    username: entity.username || null,
    firstName: entity.firstName || null,
    lastName: entity.lastName || null,
    phone: entity.phone || null,
    isBot: Boolean(entity.bot)
  };
}

function isGroupEntity(entity) {
  if (!entity || !entity.className) {
    return false;
  }
  return entity.className === 'Chat' || entity.className === 'Channel';
}

function getMessageSenderId(message) {
  if (!message || !message.senderId) {
    return null;
  }
  if (message.senderId.userId) {
    return message.senderId.userId.toString();
  }
  return null;
}

async function getUserStats(identifier) {
  const clientInstance = await getClient();
  const target = normalizeIdentifier(identifier);

  if (!target) {
    throw new Error('Noto\'g\'ri identifikator');
  }

  const entity = await clientInstance.getEntity(target);
  if (!entity || !entity.id) {
    return null;
  }

  const targetId = entity.id.toString();
  const dialogs = await clientInstance.getDialogs({ limit: CONFIG.MT_DIALOG_LIMIT });

  let totalMessages = 0;
  let commonGroups = 0;
  const wordsCount = {};
  const hoursCount = {};

  for (const dialog of dialogs) {
    const dialogEntity = dialog.entity;
    if (!dialogEntity) {
      continue;
    }

    const messages = await clientInstance.getMessages(dialogEntity, {
      limit: CONFIG.MT_MESSAGES_PER_DIALOG
    });

    let foundInDialog = 0;

    for (const message of messages) {
      const senderId = getMessageSenderId(message);
      if (!senderId || senderId !== targetId) {
        continue;
      }

      totalMessages += 1;
      foundInDialog += 1;

      if (message.message || message.text) {
        countWords(message.message || message.text, wordsCount);
      }

      const date = message.date instanceof Date ? message.date : new Date(message.date * 1000);
      const hour = getHourInTashkent(date);
      hoursCount[hour] = (hoursCount[hour] || 0) + 1;
    }

    if (foundInDialog > 0 && isGroupEntity(dialogEntity)) {
      commonGroups += 1;
    }
  }

  const topWords = Object.entries(wordsCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, CONFIG.MT_WORDS_LIMIT)
    .map(([word, count]) => ({ word, count }));

  const activeHourEntry = Object.entries(hoursCount).sort((a, b) => b[1] - a[1])[0];
  const activeHour = activeHourEntry ? Number(activeHourEntry[0]) : null;

  return {
    user: {
      id: targetId,
      username: entity.username || null,
      firstName: entity.firstName || null,
      lastName: entity.lastName || null,
      phone: entity.phone || null,
      isBot: Boolean(entity.bot)
    },
    stats: {
      totalMessages,
      commonGroups,
      topWords,
      activeHour,
      scannedDialogs: dialogs.length,
      scannedMessagesPerDialog: CONFIG.MT_MESSAGES_PER_DIALOG
    }
  };
}

module.exports = { lookupUser, getUserStats };
