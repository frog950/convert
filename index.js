const { Client, GatewayIntentBits, ApplicationCommandOptionType, AttachmentBuilder } = require('discord.js');
const express = require('express');

// ==============================================================================
// 1. CONFIGURAÇÕES E SERVIDOR WEB (OBRIGATÓRIO PARA O RAILWAY)
// ==============================================================================
const CONFIG = {
    // Puxa o token e a URL de forma segura do painel do Railway
    TOKEN: process.env.DISCORD_TOKEN,
    REDZ_LIB_URL: process.env.REDZ_LIB_URL || 'https://raw.githubusercontent.com/haru7932/v4/refs/heads/main/Source.lua',
    PORT: process.env.PORT || 3000
};

// Pequeno servidor para o Railway não dar erro de "Crash" por falta de porta aberta
const app = express();
app.get('/', (req, res) => res.send('🤖 Bot está online e operando!'));
app.listen(CONFIG.PORT, () => console.log(`🌐 Servidor web rodando na porta ${CONFIG.PORT}`));

// Inicialização do cliente do Discord
const client = new Client({
    intents: [GatewayIntentBits.Guilds] 
});

// ==============================================================================
// 2. FUNÇÕES AUXILIARES (SISTEMA DE CONVERSÃO)
// ==============================================================================
function converterParaRedz(scriptAntigo) {
    let scriptNovo = scriptAntigo;

    // [Regra 1] Substituição da inicialização da biblioteca antiga pela REDz
    scriptNovo = scriptNovo.replace(
        /loadstring\(game:HttpGet\(["'].*?["']\)\)\(\)/i,
        `local redzlib = loadstring(game:HttpGet("${CONFIG.REDZ_LIB_URL}"))()\n\nredzlib:SetTheme("Theme Name")\nredzlib:SetTransparency(0)`
    );

    // [Regra 2] Mapeamento e criação da Janela principal (Window)
    scriptNovo = scriptNovo.replace(
        /(?:\w+):(?:CreateWindow|MakeWindow)\s*\(\s*\{?[\s\S]*?Name\s*=\s*(["'].*?["'])[\s\S]*?\}?\s*\)/gi,
        (match, nomeJanela) => {
            return `local Window = redzlib:MakeWindow({\n    Title = ${nomeJanela},\n    SubTitle = "by : Bot Converter",\n    LoadText = "Carregando...",\n    Flags = "RedzHub | Convertido.lua"\n})`;
        }
    );

    // [Regra 3] Mapeamento de Abas (Tabs)
    scriptNovo = scriptNovo.replace(
        /local\s+(\w+)\s*=\s*(?:\w+):(?:CreateTab|MakeTab)\s*\(\s*\{?[\s\S]*?Name\s*=\s*(["'].*?["'])[\s\S]*?\}?\s*\)/gi,
        'local $1 = Window:MakeTab({ Name = $2, Icon = "Home" })'
    );

    // [Regra 4] Mapeamento de Botões (Buttons)
    scriptNovo = scriptNovo.replace(
        /(\w+):(?:CreateButton|AddButton)\s*\(\s*\{?[\s\S]*?Name\s*=\s*(["'].*z["'])\s*,\s*(?:Callback|callback)\s*=\s*(function\([\s\S]*?end)[\s\S]*?\}?\s*\)/gi,
        '$1:AddButton({\n    Name = $2,\n    Callback = $3\n})'
    );

    // [Regra 5] Mapeamento de Alternadores (Toggles)
    scriptNovo = scriptNovo.replace(
        /(\w+):(?:CreateToggle|AddToggle)\s*\(\s*\{?[\s\S]*?Name\s*=\s*(["'].*?["'])\s*,[\s\S]*?(?:Callback|callback)\s*=\s*(function\([\s\S]*?end)[\s\S]*?\}?\s*\)/gi,
        '$1:AddToggle({\n    Name = $2,\n    Default = false,\n    Callback = $3\n})'
    );

    return scriptNovo;
}

// ==============================================================================
// 3. EVENTOS DO CLIENTE (DISCORD)
// ==============================================================================
client.once('ready', async () => {
    console.log(`🤖 Bot online como: ${client.user.tag}`);

    try {
        console.log('🔄 Registrando Slash Commands globais...');
        await client.application.commands.set([
            {
                name: 'converter',
                description: 'Converte um arquivo de script antigo para a REDz Library',
                options: [
                    {
                        name: 'arquivo',
                        description: 'Suba o arquivo (.txt ou .lua) do seu script antigo',
                        type: ApplicationCommandOptionType.Attachment,
                        required: true
                    }
                ]
            }
        ]);
        console.log('✅ Slash Commands registrados com sucesso!');
    } catch (error) {
        console.error('❌ Erro crítico ao registrar comandos:', error);
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'converter') {
        const attachment = interaction.options.getAttachment('arquivo');

        try {
            await interaction.deferReply();

            const response = await fetch(attachment.url);
            const scriptParaConverter = await response.text();

            const resultado = converterParaRedz(scriptParaConverter);

            const buffer = Buffer.from(resultado, 'utf-8');
            const arquivoFinal = new AttachmentBuilder(buffer, { name: 'REDz_Converted.lua' });
            
            await interaction.editReply({
                content: "✅ Seu script foi convertido com sucesso para a **REDz Library**! Baixe o arquivo abaixo:",
                files: [arquivoFinal]
            });

        } catch (error) {
            console.error('❌ Erro ao processar arquivo anexado:', error);
            const msgErro = "⚠️ Ocorreu um erro ao ler ou processar o seu arquivo.";
            
            if (interaction.deferred) {
                await interaction.editReply({ content: msgErro });
            } else {
                await interaction.reply({ content: msgErro, ephemeral: true });
            }
        }
    }
});

// ==============================================================================
// 4. INICIALIZAÇÃO DO BOT
// ==============================================================================
if (!CONFIG.TOKEN) {
    console.error("❌ ERRO: A variável de ambiente DISCORD_TOKEN não foi configurada!");
    process.exit(1);
}

client.login(CONFIG.TOKEN);
