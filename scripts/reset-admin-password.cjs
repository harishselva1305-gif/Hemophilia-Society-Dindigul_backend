const path = require("node:path");
const readline = require("node:readline/promises");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const { Client } = require("pg");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

function askSecret(label) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== "function") {
      reject(new Error("Run this command in an interactive terminal so the password can be entered privately."));
      return;
    }

    let value = "";
    process.stdout.write(label);
    input.setEncoding("utf8");
    input.setRawMode(true);
    input.resume();

    const cleanup = () => {
      input.off("data", onData);
      input.setRawMode(false);
      process.stdout.write("\n");
    };

    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Password reset cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += character;
      }
    };

    input.on("data", onData);
  });
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing from backend/.env.");

  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  const defaultEmail = process.env.ADMIN_EMAIL || "";
  const enteredEmail = await prompt.question(`Admin email${defaultEmail ? ` [${defaultEmail}]` : ""}: `);
  prompt.close();
  const email = (enteredEmail || defaultEmail).trim().toLowerCase();
  if (!email) throw new Error("Enter the email address of an existing admin account.");

  const password = await askSecret("New password (12+ characters; input hidden): ");
  const confirmation = await askSecret("Confirm new password: ");
  if (password.length < 12) throw new Error("Password must be at least 12 characters.");
  if (password !== confirmation) throw new Error("The passwords do not match.");

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(
      `SELECT u.id, u.is_active, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = $1`,
      [email],
    );
    const user = result.rows[0];
    if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      throw new Error("No admin account was found for that email. Check ADMIN_EMAIL and try again.");
    }
    if (!user.is_active) throw new Error("This admin account is inactive; activate it before resetting its password.");

    const passwordHash = await bcrypt.hash(password, 12);
    await client.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [passwordHash, user.id]);
    process.stdout.write(`Password reset complete for ${email}. Sign in with the new password.\n`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Password reset failed."}\n`);
  process.exitCode = 1;
});
