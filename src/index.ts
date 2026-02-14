import { Client, GatewayIntentBits, Message } from "discord.js";
import { execFile } from "node:child_process";
import pino from "pino";

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
if (!DISCORD_TOKEN) {
  logger.fatal("DISCORD_TOKEN is not set");
  process.exit(1);
}

const KIRO_TIMEOUT = Number(process.env.KIRO_TIMEOUT) || 120_000;
const MAX_LENGTH = 2000;
const TRUNCATION_SUFFIX = "\n…（truncated）";
const TYPING_INTERVAL = 9_000;
const MAX_QUESTION_LENGTH = 4000;
const RATE_LIMIT_MS = 30_000;

const lastUsed = new Map<string, number>();

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

client.once("clientReady", (c) => {
  logger.info({ tag: c.user.tag }, "Logged in");
});

client.on("error", (err) => {
  logger.error(err, "Client error");
});

client.on("warn", (warning) => {
  logger.warn({ warning }, "Client warning");
});

client.on("messageCreate", async (message: Message) => {
  if (message.author.bot) return;
  if (!client.user || !message.mentions.has(client.user)) return;

  const user = message.author.tag;
  const guild = message.guild?.name;

  const question = message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, "g"), "")
    .trim();

  if (!question) {
    await message
      .reply({ content: "Please enter a question.", allowedMentions: { parse: [] } })
      .catch(() => {});
    return;
  }

  // Rate limit per user
  const now = Date.now();
  const last = lastUsed.get(message.author.id) || 0;
  if (now - last < RATE_LIMIT_MS) {
    const wait = Math.ceil((RATE_LIMIT_MS - (now - last)) / 1000);
    logger.warn({ user, guild }, "Rate limited");
    await message
      .reply({ content: `Please wait ${wait}s before asking again.`, allowedMentions: { parse: [] } })
      .catch(() => {});
    return;
  }
  lastUsed.set(message.author.id, now);

  // Input length limit
  if (question.length > MAX_QUESTION_LENGTH) {
    await message
      .reply({ content: `Question too long (max ${MAX_QUESTION_LENGTH} chars).`, allowedMentions: { parse: [] } })
      .catch(() => {});
    return;
  }

  const typingInterval =
    "sendTyping" in message.channel
      ? setInterval(() => {
          (message.channel as { sendTyping: () => Promise<void> })
            .sendTyping()
            .catch(() => {});
        }, TYPING_INTERVAL)
      : undefined;

  const start = Date.now();
  try {
    if (typingInterval) {
      await (
        message.channel as { sendTyping: () => Promise<void> }
      ).sendTyping();
    }
    const answer = await runKiro(question);
    const ms = Date.now() - start;
    logger.info({ user, guild, ms }, "query completed");
    const trimmed =
      answer.length > MAX_LENGTH
        ? answer.slice(0, MAX_LENGTH - TRUNCATION_SUFFIX.length) +
          TRUNCATION_SUFFIX
        : answer;
    await message.reply({
      content: trimmed || "(no response)",
      allowedMentions: { parse: [] },
    });
  } catch (err: unknown) {
    const ms = Date.now() - start;
    logger.error({ err, user, guild, ms }, "kiro-cli error");
    const isTimeout =
      err instanceof Error && (err as unknown as { killed?: boolean }).killed === true;
    await message
      .reply({
        content: isTimeout ? "Request timed out." : "An error occurred.",
        allowedMentions: { parse: [] },
      })
      .catch(() => {});
  } finally {
    clearInterval(typingInterval);
  }
});

function stripAnsi(str: string): string {
  return str.replace(/\x1B\[\??[0-9;]*[a-zA-Z]/g, "");
}

function parseResponse(raw: string): string {
  const clean = stripAnsi(raw);
  const lastPrompt = clean.lastIndexOf("\n> ");
  const response =
    lastPrompt !== -1
      ? clean.slice(lastPrompt + 3)
      : clean.startsWith("> ")
        ? clean.slice(2)
        : clean;
  return response.replace(/\n\s*▸ Time:.*$/s, "").trim();
}

function runKiro(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "kiro-cli",
      [
        "chat",
        "--no-interactive",
        "--trust-all-tools",
        "--agent",
        "discord-bot",
        "--",
        question,
      ],
      { timeout: KIRO_TIMEOUT, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout) => {
        if (err) reject(err);
        else resolve(parseResponse(stdout));
      },
    );
  });
}

process.on("unhandledRejection", (err) => {
  logger.error({ err }, "Unhandled rejection");
});

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    logger.info(`Received ${sig}, shutting down...`);
    client.destroy();
    process.exit(0);
  });
}

client.login(DISCORD_TOKEN).catch((err) => {
  logger.fatal(err, "Login failed");
  process.exit(1);
});
