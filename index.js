const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

if (!TOKEN || !CLIENT_ID) {
    console.error("ERRO: As variáveis DISCORD_TOKEN ou CLIENT_ID não foram definidas!");
    process.exit(1);
}

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

// Definição dos comandos expandidos
const comandos = [
    // /kick
    new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Expulsa um membro do servidor')
        .addUserOption(option => option.setName('usuario').setDescription('O usuário a ser expulso').setRequired(true))
        .addStringOption(option => option.setName('motivo').setDescription('O motivo da expulsão').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    // /ban
    new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bane um membro do servidor')
        .addUserOption(option => option.setName('usuario').setDescription('O usuário a ser banido').setRequired(true))
        .addStringOption(option => option.setName('motivo').setDescription('O motivo do banimento').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    // /limpar
    new SlashCommandBuilder()
        .setName('limpar')
        .setDescription('Deleta uma quantidade específica de mensagens do chat')
        .addIntegerOption(option => 
            option.setName('quantidade')
                .setDescription('Número de mensagens a deletar (1 a 100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // /mute (Timeout)
    new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Silencia um membro temporariamente')
        .addUserOption(option => option.setName('usuario').setDescription('O usuário a ser silenciado').setRequired(true))
        .addIntegerOption(option => 
            option.setName('tempo')
                .setDescription('Tempo em minutos')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(40320) // Máximo de 28 dias permitido pelo Discord
        )
        .addStringOption(option => option.setName('motivo').setDescription('O motivo do silenciamento').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    // /unmute
    new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Remove o silenciamento de um membro')
        .addUserOption(option => option.setName('usuario').setDescription('O usuário a ter o castigo removido').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    // /warn
    new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Avisa formalmente um membro no chat')
        .addUserOption(option => option.setName('usuario').setDescription('O usuário a ser avisado').setRequired(true))
        .addStringOption(option => option.setName('motivo').setDescription('O motivo do aviso').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // /slowmode
    new SlashCommandBuilder()
        .setName('slowmode')
        .setDescription('Altera o modo lento do canal atual')
        .addIntegerOption(option => 
            option.setName('segundos')
                .setDescription('Tempo de espera em segundos (0 para desligar)')
                .setRequired(true)
                .setMinValue(0)
                .setMaxValue(21600)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('ready', async () => {
    console.log(`Bot de Moderação Premium online como ${client.user.tag}!`);
    try {
        await rest.put(Routes.applicationCommands(CLIENT_ID), { body: comandos });
    } catch (error) {
        console.error('Erro ao registrar comandos:', error);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const { commandName, options, guild, channel } = interaction;

    // Função auxiliar para criar respostas rápidas de erro em formato Embed
    const responderErro = (texto) => {
        const embed = new EmbedBuilder().setColor('#FF4B4B').setDescription(`❌ ${texto}`);
        return interaction.reply({ embeds: [embed], ephemeral: true });
    };

    // Comando KICK
    if (commandName === 'kick') {
        const usuario = options.getUser('usuario');
        const motivo = options.getString('motivo') || 'Nenhum motivo fornecido';
        const membro = guild.members.cache.get(usuario.id);

        if (!membro) return responderErro('Usuário não encontrado neste servidor.');
        if (!membro.kickable) return responderErro('Eu não tenho permissão para expulsar este usuário.');

        await membro.kick(motivo);

        const embed = new EmbedBuilder()
            .setTitle('👞 Membro Expulso')
            .setColor('#FFA500')
            .addFields(
                { name: 'Usuário', value: `${usuario.tag} (${usuario.id})`, inline: true },
                { name: 'Moderador', value: `${interaction.user.tag}`, inline: true },
                { name: 'Motivo', value: motivo }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // Comando BAN
    if (commandName === 'ban') {
        const usuario = options.getUser('usuario');
        const motivo = options.getString('motivo') || 'Nenhum motivo fornecido';
        const membro = guild.members.cache.get(usuario.id);

        if (!membro) return responderErro('Usuário não encontrado neste servidor.');
        if (!membro.bannable) return responderErro('Eu não tenho permissão para banir este usuário.');

        await membro.ban({ reason: motivo });

        const embed = new EmbedBuilder()
            .setTitle('🔨 Membro Banido')
            .setColor('#FF0000')
            .addFields(
                { name: 'Usuário', value: `${usuario.tag} (${usuario.id})`, inline: true },
                { name: 'Moderador', value: `${interaction.user.tag}`, inline: true },
                { name: 'Motivo', value: motivo }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // Comando LIMPAR
    if (commandName === 'limpar') {
        const quantidade = options.getInteger('quantidade');
        await interaction.deferReply({ ephemeral: true });

        try {
            const mensagensDeletadas = await channel.bulkDelete(quantidade, true);
            const embed = new EmbedBuilder()
                .setColor('#00FF00')
                .setDescription(`🧹 Sucesso! **${mensagensDeletadas.size}** mensagens foram apagadas.`);
            return interaction.editReply({ embeds: [embed] });
        } catch (erro) {
            const embedErro = new EmbedBuilder()
                .setColor('#FF4B4B')
                .setDescription('❌ Não foi possível apagar as mensagens. Mensagens com mais de 14 dias não podem ser limpas em massa.');
            return interaction.editReply({ embeds: [embedErro] });
        }
    }

    // Comando MUTE (Timeout)
    if (commandName === 'mute') {
        const usuario = options.getUser('usuario');
        const tempo = options.getInteger('tempo');
        const motivo = options.getString('motivo') || 'Nenhum motivo fornecido';
        const membro = guild.members.cache.get(usuario.id);

        if (!membro) return responderErro('Usuário não encontrado.');
        if (!membro.moderatable) return responderErro('Eu não posso silenciar este membro.');

        await membro.timeout(tempo * 60 * 1000, motivo);

        const embed = new EmbedBuilder()
            .setTitle('🤫 Membro Silenciado')
            .setColor('#3498DB')
            .addFields(
                { name: 'Usuário', value: `${usuario.tag}`, inline: true },
                { name: 'Duração', value: `${tempo} minuto(s)`, inline: true },
                { name: 'Motivo', value: motivo }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // Comando UNMUTE
    if (commandName === 'unmute') {
        const usuario = options.getUser('usuario');
        const membro = guild.members.cache.get(usuario.id);

        if (!membro) return responderErro('Usuário não encontrado.');
        if (!membro.moderatable) return responderErro('Eu não posso gerenciar este membro.');

        await membro.timeout(null);

        const embed = new EmbedBuilder()
            .setColor('#2ECC71')
            .setDescription(`🔊 O castigo de **${usuario.tag}** foi removido.`);

        return interaction.reply({ embeds: [embed] });
    }

    // Comando WARN
    if (commandName === 'warn') {
        const usuario = options.getUser('usuario');
        const motivo = options.getString('motivo');

        const embed = new EmbedBuilder()
            .setTitle('⚠️ Aviso Formal')
            .setColor('#F1C40F')
            .setDescription(`O usuário ${usuario} recebeu uma advertência formal.`)
            .addFields(
                { name: 'Moderador', value: `${interaction.user.tag}`, inline: true },
                { name: 'Motivo', value: motivo }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // Comando SLOWMODE
    if (commandName === 'slowmode') {
        const segundos = options.getInteger('segundos');

        await channel.setRateLimitPerUser(segundos);

        const embed = new EmbedBuilder()
            .setColor('#9B59B6')
            .setDescription(segundos === 0 ? '⏱️ O Modo Lento foi desativado neste canal.' : `⏱️ O Modo Lento deste canal foi definido para **${segundos} segundos**.`);

        return interaction.reply({ embeds: [embed] });
    }
});

client.login(TOKEN);
