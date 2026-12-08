# 🛡️ PingHost | Moderação — Bot de Moderação para Discord

Bot de moderação **self-hosted** em Node.js, inspirado no que há de melhor nos bots mais usados
(Dyno, Carl-bot, Wick, Phantom) e nas proteções nativas do Discord — com foco em **automação
inteligente e não sensível**: limites altos o suficiente para nunca punir membros normais, mas
rápidos o bastante para deter spam, raids e nukes.

---

## ✨ Destaques

| Área | O que faz |
|---|---|
| **Anti-raid** | Detecta entrada em massa (10 entradas/10s por padrão) e aplica **lockdown automático** ou quarentena |
| **Anti-nuke** | Detecta deleção em massa de canais/cargos, bans/kicks em massa e age (quarentena/kick/ban) |
| **Anti-phishing** | Lista embutida de domínios de golpe (nitro/steam/crypto), links "disfarçados" e padrões de scam textual |
| **Anti-spam** | Taxa de mensagens + detecção de duplicatas + cooldown anti-cascata (não pune duas vezes) |
| **Automod completo** | Palavrões, mentions excessivas, links, convites, MAIÚSCULAS, zalgo, spam de emoji, anexos, contas novas |
| **Sistema de strikes** | Warns acumulam strikes → timeout automático em 3, kick em 5, ban em 7 (configurável) |
| **Verificação** | Botão de verificação para novos membros antes de ganhar cargo de acesso |
| **Logs completos** | Mensagens deletadas/editadas, entradas/saídas, e toda ação de moderação com **nº de caso** |
| **Dashboard web** | Painel em `http://localhost:3000` para ver tudo e configurar (canais, cargos, limites, lockdown remoto, eventos em tempo real) |
| **Context menu** | Botão direito no usuário → "Ver histórico de moderação" |
| **Configuração por guild** | Tudo em JSON, ajustável por comandos, sem dashboard externa |

### Anti-sensibilidade (o diferencial)

- Uma mensagem só recebe **uma** ação (primeiro filtro que bater).
- Cargos de mod/admin e quem tem permissão de moderação são **isentos**.
- **Cooldown de 60s** entre punições severas automáticas por usuário.
- Anti-nuke/anti-raid só agem quando o **threshold** é atingido — ações isoladas nunca disparam.
- Sensibilidade global ajustável no `.env` (`low` / `medium` / `high`) e por guild via `/sensitivity`.

---

## 🚀 Como usar

### 1. Criar o bot no Discord
1. Acesse https://discord.com/developers/applications → **New Application**.
2. Aba **Bot** → **Reset Token** e copie o token.
3. Em **OAuth2 → URL Generator**:
   - SCOPES: `bot`, `applications.commands`
   - PERMISSIONS: `Administrator` (recomendado para um bot de moderação)
4. Abra a URL gerada e adicione o bot ao servidor.

### 2. Instalar e configurar
```bash
cd NullShield
npm install
cp .env.example .env        # edite e coloque seu DISCORD_TOKEN
npm start
```

### 3. Configuração inicial (no Discord)
```
/setlog modlog    # canal de logs de moderação
/setlog log       # canal de logs de eventos
/autodelete canal # apaga automaticamente tudo que for enviado nesse canal
/setrole mod      # cargo de moderador
/setrole admin    # cargo de administrador
/setrole verified # cargo entregue na verificação (opcional)
/setrole quarantine # cargo de quarentena (opcional)
/verify on        # ativa o painel de verificação no canal atual
/settings         # confira tudo
```

### 4. Dashboard web
Defina `DASHBOARD_PASSWORD` no `.env` e reinicie. Acesse `http://localhost:3000`:
- **Visão geral**: status do bot, botão de lockdown remoto e lista de proteções ativas
- **Canais e Cargos / Automod / Segurança / Strikes / Verificação / Logs**: edite tudo e salve
- **Eventos recentes**: mensagens deletadas, editadas, acionamentos do automod e ações de moderação em tempo real

---

## 📖 Comandos

### Moderação
| Comando | Descrição |
|---|---|
| `/ban <usuario> [motivo] [tempo] [apagar]` | Ban com duração opcional (ex: `1d`) e apagar mensagens |
| `/unban <id>` | Desbane |
| `/kick <usuario>` | Expulsa |
| `/timeout <usuario> <tempo>` | Timeout (mute) temporário |
| `/warn <usuario> <motivo>` | Advertência → conta como strike |
| `/unwarn <usuario> <caso>` | Remove uma advertência |
| `/purge <quantidade> [usuario] [contem] [bots]` | Limpeza com filtros |
| `/history <usuario>` / `/case <n>` | Histórico e detalhes de casos |
| `/lock` `/unlock` `/slowmode` | Controle de canal |

### Segurança
| Comando | Descrição |
|---|---|
| `/lockdown on|off` | Congela / libera o servidor inteiro |
| `/raidmode` | Ativa/desativa modo raid manual |
| `/quarantine <usuario>` | Remove todos os cargos e isola |
| `/verify on|off` | Sistema de verificação por botão |

### Configuração
| Comando | Descrição |
|---|---|
| `/settings` | Painel completo da configuração |
| `/setlog` `/setrole` | Canais e cargos |
| `/autodelete` | Canal onde todas as mensagens são apagadas automaticamente |
| `/sensitivity` | Ajusta limites/limiares (maior = menos sensível) |
| `/toggle` | Liga/desliga cada módulo |
| `/config` `/help` | Guias |

---

## ⚙️ Configuração avançada

Todos os valores ficam em `config/defaults.js` e são **mesclados** por servidor em
`data/guilds/<guildId>.json` (criado ao alterar algo). Exemplos de ajuste fino:

- `automod.spam.maxMessages` / `windowSec` — ritmo de spam
- `automod.mentions.maxMentions` — limite de pings
- `security.antiRaid.joins` / `windowSec` — sensibilidade anti-raid
- `security.antiNuke.channelDeletes` etc. — thresholds anti-nuke
- `strikes.timeoutAt` / `kickAt` / `banAt` — escalonamento de punição
- `automod.links.blockedDomains` / `allowedDomains` — listas de domínios
- `automod.newAccount.maxAgeDays` — gate de conta nova

> **Dica:** para um servidor grande e ativo, use `SENSITIVITY=low` no `.env`.

---

## 📁 Estrutura

```
NullShield/                 # (nome da pasta no disco)
├── config/defaults.js        # valores padrão (per-guild merge)
├── data/                     # persistência JSON (guilds, casos)
├── src/
│   ├── index.js              # bootstrap
│   ├── commands/             # slash commands (moderation/security/config/util)
│   ├── contextMenus/         # menu direito "Ver histórico"
│   ├── events/               # handlers de eventos + logging
│   ├── automod/              # pipeline de filtros, anti-raid, anti-nuke, phishing
│   ├── dashboard/            # painel web de configuração (localhost:3000)
│   ├── services/             # settings, cases, logger, moderation, logStore
│   └── utils/                # store JSON, constantes
└── .env.example
```

## 🧪 Teste rápido
```bash
node --check src/index.js   # valida a sintaxe
npm start                  # inicia o bot (requer token no .env)
```

---

## ⚠️ Observações
- Requer Node.js **18+** e `Message Content Intent` habilitada no Developer Portal.
- Dados ficam em arquivos JSON locais (`data/`) — sem banco externo.
- Recomenda-se o cargo `Administrator`, mas o mínimo é: Gerenciar Mensagens, Moderar Membros,
  Banir, Expulsar, Gerenciar Canais, Gerenciar Cargos, Enviar Mensagens e Ver Canal.