const { Client, GatewayIntentBits, PermissionsBitField } = require('discord.js');
const fs = require('fs');
const path = require('path');

// ================= CLIENT =================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ================= ENV =================
const TOKEN = process.env.TOKEN;
const MAIN_GUILD_ID = process.env.MAIN_GUILD_ID;

// Safety check
if (!TOKEN) console.error("❌ Missing TOKEN");
if (!MAIN_GUILD_ID) console.warn("⚠️ Missing MAIN_GUILD_ID");

// ================= DATA FILE =================
const dataPath = path.join(__dirname, 'data');
const warningsPath = path.join(dataPath, 'warnings.json');

if (!fs.existsSync(dataPath)) fs.mkdirSync(dataPath);
if (!fs.existsSync(warningsPath)) fs.writeFileSync(warningsPath, "{}");

let warnings = JSON.parse(fs.readFileSync(warningsPath, 'utf8'));

function saveWarnings() {
    fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));
}

// ================= READY =================
client.once('ready', () => {
    console.log(`✅ Logged in as ${client.user.tag}`);
});

// ================= INTERACTIONS =================
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    // Must have guild
    if (!interaction.guild) return;

    // Only allow main server (safe check)
    if (MAIN_GUILD_ID && interaction.guildId !== MAIN_GUILD_ID) {
        return interaction.reply({
            content: "❌ This bot is not enabled in this server.",
            ephemeral: true
        });
    }

    const guild = interaction.guild;

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || "No reason provided";

    let member = null;
    if (user) {
        member = await guild.members.fetch(user.id).catch(() => null);
    }

    // ================= WARN =================
    if (interaction.commandName === 'warn') {

        if (!warnings[user.id]) warnings[user.id] = [];

        warnings[user.id].push({
            reason,
            moderator: interaction.user.tag,
            date: new Date().toISOString()
        });

        saveWarnings();

        const count = warnings[user.id].length;

        await interaction.reply(`⚠️ Warned ${user.tag}. Total: ${count}`);

        if (count === 3 && member) {
            await member.kick("Reached 3 warnings");
        }

        if (count === 5) {
            await guild.members.ban(user.id, { reason: "Reached 5 warnings" });
        }
    }

    // ================= RESET WARNINGS =================
    if (interaction.commandName === 'resetwarnings') {

        if (!warnings[user.id]) {
            return interaction.reply("User has no warnings.");
        }

        delete warnings[user.id];
        saveWarnings();

        return interaction.reply(`✅ Reset warnings for ${user.tag}`);
    }

    // ================= KICK =================
    if (interaction.commandName === 'kick') {

        if (!member) return interaction.reply("User not found.");

        await member.kick(reason);

        return interaction.reply(`👢 Kicked ${user.tag}`);
    }

    // ================= BAN =================
    if (interaction.commandName === 'ban') {

        await guild.members.ban(user.id, { reason });

        return interaction.reply(`🔨 Banned ${user.tag}`);
    }

    // ================= MUTE =================
    if (interaction.commandName === 'mute') {

        const duration = interaction.options.getInteger('duration') || 10;

        if (!member) return interaction.reply("User not found.");

        await member.timeout(duration * 60 * 1000, reason);

        return interaction.reply(`🔇 Muted ${user.tag} for ${duration} minutes`);
    }

    // ================= UNMUTE =================
    if (interaction.commandName === 'unmute') {

        if (!member) return interaction.reply("User not found.");

        await member.timeout(null);

        return interaction.reply(`🔊 Unmuted ${user.tag}`);
    }

    // ================= SOFTBAN =================
    if (interaction.commandName === 'softban') {

        if (!member) return interaction.reply("User not found.");

        await guild.members.ban(member, { deleteMessageDays: 7 });
        await guild.members.unban(member.id);

        return interaction.reply(`🧹 Softbanned ${user.tag}`);
    }
});

// ================= LOGIN =================
client.login(TOKEN);
