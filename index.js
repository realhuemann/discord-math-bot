const { SlashCommandBuilder } = require('discord.js');
const { Client, Events, GatewayIntentBits } = require("discord.js");
const workerpool = require('workerpool');
const path = require('path');
require('dotenv').config();
const pool = workerpool.pool(path.join(__dirname, 'worker.js'), {
  maxWorkers: 2,
  maxQueueSize: 5
});
const TIMEOUT_MS = 5000; // 5 second cool down


if (!process.env.DISCORD_BOT_TOKEN) {
  console.error('DISCORD_BOT_TOKEN is missing from environment variables');
  process.exit(1);
}

// Create a new client instance
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

let command = new SlashCommandBuilder()
    .setName('calc')
    .setDescription('Evaluate a mathematical equation')
    .addStringOption(option => option.setName('equation')
    .setDescription('The equation to calculate')
    .setRequired(true));

// When the client is ready
client.once(Events.ClientReady, async (client) => {
  console.log(`Logged in as ${client.user.tag}`);
  try {
    await client.application.commands.set([command]);
    console.log('Slash commands registered');
  } catch (err) {
    console.error('Error registering slash commands:', err);
  }

  client.guilds.cache.forEach(async (guild) => {
    console.log(`Connected to: ${guild.name} (${guild.id})`);

    const systemChannel = guild.systemChannel;

    if (!systemChannel) {
      console.log("No system channel set for this guild.");
      return;
    }

    //await systemChannel.send("Math Bot is now online, use the /calc command to solve an equation");
  });
});
const cooldown = new Map();
const COOLDOWN_MS = 3000;

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'calc') return;

  const userId = interaction.user.id;

  if (cooldown.has(userId) && Date.now() < cooldown.get(userId)) {
    return interaction.reply({ content: "Slow down.", ephemeral: true });
  }

  cooldown.set(userId, Date.now() + COOLDOWN_MS);

  await interaction.deferReply();

  const equation = interaction.options.getString('equation');

  try {
    const result = await calc(equation);
    await interaction.editReply("That equals " + result);
  } catch (err) {
    console.log('Error evaluating expression:', err);
    await interaction.editReply("Error while solving the equation.");
  }
});

/* client.on(Events.MessageCreate, async (message) => {
  const message1 = message.content;
  if (message1.includes("/calc")) {
    if (message.author.bot) return;
    if (!message.content.startsWith('/calc')) return;

    const equation = message1.replace("/calc", "").trim();

    try {
        const result = await calc(equation)
        await message.reply("That equals " + result + " (This was done using legacy mode, please use commands for a better experience).");
      }
   catch (err) {
      console.log('Error evaluating expression:', err);
      await message.reply("Error while solving the equation. (This was done using legacy mode, please use commands for a better experience).");
    }
  }
}); */

async function calc(input) {
  if (input.length > 100) return "Expression too long";
  try{
    const SAFE_REGEX = /^[0-9+\-*/().\s^]+$/;
    if (!SAFE_REGEX.test(input)){
      console.log("unsafe charicters found")
      return "error"
    }
    else {
    const result = await pool.exec('evaluate', [input]).timeout(TIMEOUT_MS)
     if (!isNaN(result)){
    return result;
  }
    else {
      return input;
    }
    }
  }
  catch(err){
    console.log(err)
    return "error"
  }
}

client.login(process.env.DISCORD_BOT_TOKEN);

//my attempt at stoping all the errors I can
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('SIGINT', async () => {
  try {
    console.log('Shutting down...');
    await client.destroy();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
});

client.on('error', (error) => {
  console.error('Discord.js Error:', error);
});

client.on('shardError', (error) => {
  console.error('Shard Error:', error);
});