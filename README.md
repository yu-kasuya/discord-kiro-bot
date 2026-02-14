# discord-kiro-bot

A Discord bot that answers questions using AI. Mention the bot and it replies via [Kiro CLI](https://kiro.dev).

> [!IMPORTANT]
> For personal use only. Designed for individuals who want to make use of their Kiro credits. Do not deploy as a public bot or use in public channels. Use in your own server's private channels.

## Prerequisites

- Node.js >= 20.6.0
- [Kiro CLI](https://kiro.dev) (`kiro-cli` command available in PATH)
- A Discord bot token (see below)

## Setup

### 1. Create a Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. "New Application" → enter a name → Create
3. Left menu "Bot" → "Reset Token" → copy the token
4. MESSAGE CONTENT INTENT can stay **OFF** (not needed for mention-driven bots)

### 2. Invite the Bot to Your Server

1. Left menu "OAuth2" → "OAuth2 URL Generator"
2. Scopes: check `bot`
3. Bot Permissions: **Send Messages**, **Read Message History**
4. Open the generated URL and add the bot to your server

### 3. Install

```bash
git clone https://github.com/yu-kasuya/discord-kiro-bot.git
cd discord-kiro-bot
npm install
npm run build
```

### 4. Set Your Token

```bash
echo "DISCORD_TOKEN=paste_your_token_here" > .env
```

### 5. Start

```bash
npm run dev
```

You should see `{"level":30,...,"msg":"Logged in"}` in the terminal. Try mentioning the bot in Discord.

Press `Ctrl+C` to stop.

## Usage

In Discord, type `@` followed by your bot's name to mention it, then write your question:

```
@MyBot What are TypeScript generics?
```

> `MyBot` is the application name you entered in "New Application" during step 1. Discord will show it as a suggestion when you type `@`.

The bot shows a typing indicator and replies within a few seconds.

## Running with pm2 (Always-On)

To keep the bot running in the background:

```bash
npm install -g pm2

# Pass the token via environment variable (not .env)
export DISCORD_TOKEN=your_token
npm start

# Useful commands
npm stop         # Stop
npm restart      # Restart
npm run logs     # View logs

# Auto-start on system reboot
pm2 save
pm2 startup      # Run the command it outputs
```

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `DISCORD_TOKEN` | Yes | — | Discord bot token |
| `KIRO_TIMEOUT` | No | `120000` | kiro-cli timeout in ms |
| `LOG_LEVEL` | No | `info` | Log level (debug/info/warn/error/fatal) |

## Security

- The AI agent has no access to local files
- Replies never trigger `@everyone` or `@here` notifications
- User input is passed safely without shell interpretation
- Consecutive questions are rate-limited (30s cooldown per user)

## Project Structure

```
discord-kiro-bot/
├── .kiro/agents/
│   └── discord-bot.json   # AI agent config
├── src/
│   └── index.ts           # Bot entry point
├── ecosystem.config.cjs   # pm2 config
├── package.json
├── tsconfig.json
└── .gitignore
```

## Note

This project was built with [Kiro](https://kiro.dev) + Claude Opus 4 (claude-sonnet-4-20250514).

## License

MIT
