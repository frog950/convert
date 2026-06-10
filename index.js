const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const JavaScriptObfuscator = require('javascript-obfuscator');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

if (!TOKEN || !CLIENT_ID) {
    console.error("ERRO: As variáveis DISCORD_TOKEN ou CLIENT_ID não foram definidas!");
    process.exit(1);
}

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

// Definição do comando usando addAttachmentOption
const comandos = [
    new SlashCommandBuilder()
        .setName('ofuscar')
        .setDescription('Envie um arquivo de script para ser ofuscado')
        .addAttachmentOption(option =>
            option.setName('arquivo')
                .setDescription('O arquivo contendo o código JavaScript (.js, .txt, etc.)')
                .setRequired(true)
        )
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('ready', async () => {
    console.log(`Bot online como ${client.user.tag}!`);
    try {
        await rest.put(
            Routes.applicationCommands(CLIENT_ID),
            { body: comandos },
        );
        console.log('Slash Commands atualizados com sucesso!');
    } catch (error) {
        console.error('Erro ao registrar comandos:', error);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'ofuscar') {
        await interaction.deferReply();

        // Pega o arquivo enviado pelo usuário
        const arquivoEnviado = interaction.options.getAttachment('arquivo');

        try {
            // Faz o download do conteúdo do arquivo enviado
            const respostaObjeto = await fetch(arquivoEnviado.url);
            
            if (!respostaObjeto.ok) {
                return await interaction.editReply({ content: '❌ Não foi possível baixar o arquivo enviado.' });
            }

            const codigoOriginal = await respostaObjeto.text();

            if (!codigoOriginal.trim()) {
                return await interaction.editReply({ content: '❌ O arquivo enviado está vazio.' });
            }

            // Configuração de ofuscação pesada (Estilo WeAreDevs)
            const resultadoOfuscado = JavaScriptObfuscator.obfuscate(codigoOriginal, {
                compact: true,
                controlFlowFlattening: true,
                controlFlowFlatteningThreshold: 1,
                deadCodeInjection: true,
                deadCodeInjectionThreshold: 1,
                stringArray: true,
                stringArrayEncoding: ['rc4'],
                stringArrayThreshold: 1,
                transformObjectKeys: true,
                unicodeEscapeSequence: true
            });

            const codigoFinal = resultadoOfuscado.getObfuscatedCode();

            // Cria o arquivo de resposta contendo o código ofuscado
            const buffer = Buffer.from(codigoFinal, 'utf-8');
            const anexoOfuscado = new AttachmentBuilder(buffer, { name: 'script_ofuscado.js' });

            // Envia o arquivo de volta para o usuário
            return await interaction.editReply({
                content: `✅ **Script ofuscado com sucesso!** Aqui está o seu arquivo protegido:`,
                files: [anexoOfuscado]
            });

        } catch (erro) {
            console.error(erro);
            return await interaction.editReply({
                content: '❌ Ocorreu um erro ao processar o arquivo. Verifique se o código possui erros de sintaxe ou se o arquivo é válido.'
            });
        }
    }
});

client.login(TOKEN);
