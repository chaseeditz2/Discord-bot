require('dotenv').config();
const { Client, GatewayIntentBits, PermissionsBitField } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const warningsPath = path.join(__dirname, 'data', 'warnings.json');

// Safe warnings loader (prevents Railway crashes)
let warnings = {};
try {
    if (!fs.existsSync(warningsPath)) {
        fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
        fs.writeFileSync(warningsPath, "{}");
    }
    warnings = JSON.parse(fs.readFileSync(warningsPath));
} catch (err) {
    console.error("Failed to load warnings.json. Resetting file.");
    warnings = {};
    fs.writeFileSync(warningsPath, "{}");
}

const STAFF_ROLES = [
    "1469462545458008267",
    "1469462687745577050",
    "1469462892574412983",
    "1469462918536888602",
    "1469468239200518327",
    "1473465009366499518",
    "1469463039240704020",
    "1469463288705192037"
];

const STRIKE_KICK = 3;
const STRIKE_BAN = 5;

function saveWarnings() {
    fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));
}

function isStaff(member) {
    return member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        member.roles.cache.some(role => STAFF_ROLES.includes(role.id));
}

client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const allowedGuilds = [
        process.env.MAIN_GUILD_ID,
        process.env.MOD_GUILD_ID
    ];

    if (!allowedGuilds.includes(interaction.guildId)) {
        return interaction.reply({
            content: "This command cannot be used in this server.",
            ephemeral: true
        });
    }

    const mainGuild = await client.guilds.fetch(process.env.MAIN_GUILD_ID);

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || "No reason provided.";

    if (!targetUser && interaction.commandName !== "resetwarnings") {
        return interaction.reply({ content: "User not provided.", ephemeral: true });
    }

    const member = targetUser
        ? await mainGuild.members.fetch(targetUser.id).catch(() => null)
        : null;

    const commandSource =
        interaction.guildId === process.env.MAIN_GUILD_ID
            ? "Main Server"
            : "Moderation Server";

    // ================= WARN =================
    if (interaction.commandName === "warn") {

        if (!warnings[targetUser.id]) warnings[targetUser.id] = [];

        warnings[targetUser.id].push({
            reason,
            moderator: interaction.user.tag,
            date: new Date().toISOString()
        });

        fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

        const strikeCount = warnings[targetUser.id].length;

        await interaction.reply({
            content: `⚠️ ${targetUser.tag} warned in MAIN server.\nTotal warnings: ${strikeCount}`,
            ephemeral: true
        });

        try {
            await targetUser.send(
                `⚠️ You were warned in ${mainGuild.name}\nReason: ${reason}`
            );
        } catch {}

        if (strikeCount === 3 && member) {
            await member.kick("Reached 3 warnings");
        }

        if (strikeCount === 5) {
            await mainGuild.members.ban(targetUser.id, {
                reason: "Reached 5 warnings"
            });
        }

        await sendLogs({
            action: "WARNING",
            user: targetUser,
            moderator: interaction.user,
            reason,
            total: strikeCount,
            source: commandSource
        });
    }

    // ================= RESET WARNINGS =================
    if (interaction.commandName === "resetwarnings") {

        if (!targetUser) {
            return interaction.reply({
                content: "You must select a user.",
                ephemeral: true
            });
        }

        if (!warnings[targetUser.id]) {
            return interaction.reply({
                content: "User has no warnings.",
                ephemeral: true
            });
        }

        delete warnings[targetUser.id];

        fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

        await interaction.reply({
            content: `✅ Warnings reset for ${targetUser.tag}.`,
            ephemeral: true
        });

        await sendLogs({
            action: "RESET WARNINGS",
            user: targetUser,
            moderator: interaction.user,
            reason: "Manual reset",
            source: commandSource
        });
    }

    // ================= KICK =================
    if (interaction.commandName === "kick") {

        if (member) {
            await member.kick(reason);
        }

        await interaction.reply({
            content: `👢 ${targetUser.tag} kicked from MAIN server.`,
            ephemeral: true
        });

        await sendLogs({
            action: "KICK",
            user: targetUser,
            moderator: interaction.user,
            reason,
            source: commandSource
        });
    }

    // ================= BAN =================
    if (interaction.commandName === "ban") {

        await mainGuild.members.ban(targetUser.id, { reason });

        await interaction.reply({
            content: `🔨 ${targetUser.tag} banned from MAIN server.`,
            ephemeral: true
        });

        await sendLogs({
            action: "BAN",
            user: targetUser,
            moderator: interaction.user,
            reason,
            source: commandSource
        });
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const allowedGuilds = [
        process.env.MAIN_GUILD_ID,
        process.env.MOD_GUILD_ID
    ];

    if (!allowedGuilds.includes(interaction.guildId)) {
        return interaction.reply({
            content: "This command cannot be used in this server.",
            ephemeral: true
        });
    }

    const mainGuild = await client.guilds.fetch(process.env.MAIN_GUILD_ID);

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || "No reason provided.";

    if (!targetUser && interaction.commandName !== "resetwarnings") {
        return interaction.reply({ content: "User not provided.", ephemeral: true });
    }

    const member = targetUser
        ? await mainGuild.members.fetch(targetUser.id).catch(() => null)
        : null;

    const commandSource =
        interaction.guildId === process.env.MAIN_GUILD_ID
            ? "Main Server"
            : "Moderation Server";

    // ================= WARN =================
    if (interaction.commandName === "warn") {

        if (!warnings[targetUser.id]) warnings[targetUser.id] = [];

        warnings[targetUser.id].push({
            reason,
            moderator: interaction.user.tag,
            date: new Date().toISOString()
        });

        fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

        const strikeCount = warnings[targetUser.id].length;

        await interaction.reply({
            content: `⚠️ ${targetUser.tag} warned in MAIN server.\nTotal warnings: ${strikeCount}`,
            ephemeral: true
        });

        try {
            await targetUser.send(
                `⚠️ You were warned in ${mainGuild.name}\nReason: ${reason}`
            );
        } catch {}

        if (strikeCount === 3 && member) {
            await member.kick("Reached 3 warnings");
        }

        if (strikeCount === 5) {
            await mainGuild.members.ban(targetUser.id, {
                reason: "Reached 5 warnings"
            });
        }

        await sendLogs({
            action: "WARNING",
            user: targetUser,
            moderator: interaction.user,
            reason,
            total: strikeCount,
            source: commandSource
        });
    }

    // ================= RESET WARNINGS =================
    if (interaction.commandName === "resetwarnings") {

        if (!targetUser) {
            return interaction.reply({
                content: "You must select a user.",
                ephemeral: true
            });
        }

        if (!warnings[targetUser.id]) {
            return interaction.reply({
                content: "User has no warnings.",
                ephemeral: true
            });
        }

        delete warnings[targetUser.id];

        fs.writeFileSync(warningsPath, JSON.stringify(warnings, null, 2));

        await interaction.reply({
            content: `✅ Warnings reset for ${targetUser.tag}.`,
            ephemeral: true
        });

        await sendLogs({
            action: "RESET WARNINGS",
            user: targetUser,
            moderator: interaction.user,
            reason: "Manual reset",
            source: commandSource
        });
    }

    // ================= KICK =================
    if (interaction.commandName === "kick") {

        if (member) {
            await member.kick(reason);
        }

        await interaction.reply({
            content: `👢 ${targetUser.tag} kicked from MAIN server.`,
            ephemeral: true
        });

        await sendLogs({
            action: "KICK",
            user: targetUser,
            moderator: interaction.user,
            reason,
            source: commandSource
        });
    }

    // ================= BAN =================
    if (interaction.commandName === "ban") {

        await mainGuild.members.ban(targetUser.id, { reason });

        await interaction.reply({
            content: `🔨 ${targetUser.tag} banned from MAIN server.`,
            ephemeral: true
        });

        await sendLogs({
            action: "BAN",
            user: targetUser,
            moderator: interaction.user,
            reason,
            source: commandSource
        });
    }
if (interaction.commandName === 'softban') {

    const member = interaction.options.getMember('user');

    if (!member) {
        return interaction.reply({ content: 'User not found.', ephemeral: true });
    }

    try {
        await interaction.guild.members.ban(member, { deleteMessageDays: 7 });

        await interaction.guild.members.unban(member.id);

        await interaction.reply(`${member.user.tag} has been softbanned (messages deleted).`);

    } catch (err) {
        console.error(err);
        await interaction.reply({ content: 'Failed to softban user.', ephemeral: true });
    }
}
// ================= MUTE =================
if (interaction.commandName === "mute") {

    const durationMinutes = interaction.options.getInteger('duration');
    const muteReason = interaction.options.getString('reason') || "No reason provided.";

    if (!member) {
        return interaction.reply({
            content: "User not found in Main Server.",
            ephemeral: true
        });
    }

    const durationMs = durationMinutes * 60 * 1000;

    try {
        await member.timeout(durationMs, muteReason);

        await interaction.reply({
            content: `🔇 ${targetUser.tag} muted in MAIN server for ${durationMinutes} minute(s).`,
            ephemeral: true
        });

        await sendLogs({
            action: "MUTE",
            user: targetUser,
            moderator: interaction.user,
            reason: `${muteReason} | Duration: ${durationMinutes} minutes`,
            source: commandSource
        });

    } catch (error) {
        console.error(error);
        await interaction.reply({
            content: "Failed to mute user.",
            ephemeral: true
        });
    }
}
if (interaction.commandName === 'unmute') {

    const member = interaction.options.getMember('user');

    if (!member) {
        return interaction.reply({ content: 'User not found.', ephemeral: true });
    }

    try {
        await member.timeout(null); // removes timeout

        await interaction.reply(`${member.user.tag} has been unmuted.`);

    } catch (err) {
        console.error(err);
        await interaction.reply({ content: 'Failed to unmute user.', ephemeral: true });
    }
}
});
   
client.login(process.env.TOKEN);