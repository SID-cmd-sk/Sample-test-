// backend/utils/whatsappBot.js
// WhatsApp automation using whatsapp-web.js
// Scan QR code once on server, sessions persist

// NOTE: whatsapp-web.js requires puppeteer which is a heavy dependency.
// Install separately: npm install whatsapp-web.js qrcode-terminal
// This file gracefully handles cases where it's not installed.

let client = null;
let clientReady = false;
let qrCode = null;

/**
 * Initialize WhatsApp client (called once at server start)
 * The QR code is printed to terminal for scanning
 */
export const initWhatsAppBot = async () => {
  try {
    // Dynamic import - won't crash if not installed
    const { Client, LocalAuth } = await import('whatsapp-web.js').catch(() => {
      throw new Error('whatsapp-web.js not installed. Run: npm install whatsapp-web.js qrcode-terminal');
    });

    const { default: qrTerminal } = await import('qrcode-terminal');

    const sessionPath = process.env.WHATSAPP_SESSION_PATH || './whatsapp-session';

    client = new Client({
      authStrategy: new LocalAuth({ dataPath: sessionPath }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu',
        ],
      },
    });

    client.on('qr', (qr) => {
      console.log('\n📱 WhatsApp QR Code (scan with your phone):');
      qrTerminal.generate(qr, { small: true });
      qrCode = qr;
      clientReady = false;
    });

    client.on('ready', () => {
      console.log('✅ WhatsApp bot is ready!');
      clientReady = true;
      qrCode = null;
    });

    client.on('authenticated', () => {
      console.log('✅ WhatsApp authenticated!');
    });

    client.on('auth_failure', (msg) => {
      console.error('❌ WhatsApp auth failure:', msg);
      clientReady = false;
    });

    client.on('disconnected', (reason) => {
      console.warn('⚠️ WhatsApp disconnected:', reason);
      clientReady = false;
    });

    await client.initialize();
    console.log('📱 WhatsApp bot initializing...');

  } catch (error) {
    console.warn('⚠️ WhatsApp bot not initialized:', error.message);
    console.warn('   Daily reports will show preview only (no auto-send).');
  }
};

/**
 * Send a message to a WhatsApp group by name
 * @param {string} groupName - Name of the WhatsApp group
 * @param {string} message - Message to send
 */
export const sendWhatsAppMessage = async (groupName, message) => {
  if (!client || !clientReady) {
    throw new Error('WhatsApp bot is not ready. Please scan the QR code first.');
  }

  // Find the group by name
  const chats = await client.getChats();
  const group = chats.find(
    (chat) =>
      chat.isGroup &&
      chat.name.toLowerCase().includes(groupName.toLowerCase())
  );

  if (!group) {
    throw new Error(
      `WhatsApp group "${groupName}" not found. Make sure the group exists and the bot is a member.`
    );
  }

  await group.sendMessage(message);
  console.log(`✅ WhatsApp message sent to group: ${group.name}`);
};

/**
 * Get current WhatsApp bot status
 */
export const getWhatsAppStatus = () => ({
  ready: clientReady,
  hasQR: !!qrCode,
  qrCode,
});

/**
 * Get QR code for scanning (for frontend display)
 */
export const getQRCode = () => qrCode;

export default { initWhatsAppBot, sendWhatsAppMessage, getWhatsAppStatus, getQRCode };
