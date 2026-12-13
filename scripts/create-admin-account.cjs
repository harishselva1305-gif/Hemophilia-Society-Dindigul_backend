const path = require("node:path");
const { randomUUID } = require("node:crypto");
const readline = require("node:readline/promises");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const { Client } = require("pg");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

function askHidden(label) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== "function") {
      reject(new Error("Run this command in an interactive aaPanel terminal so the password can be entered privately."));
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
          reject(new Error("Admin account setup cancelled."));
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
  const email = (await prompt.question("Admin email: ")).trim().toLowerCase();
  prompt.close();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid admin email address.");

  const password = await askHidden("Admin password (12+ characters; input hidden): ");
  const confirmation = await askHidden("Confirm password: ");
  if (password.length < 12) throw new Error("Password must be at least 12 characters.");
  if (password !== confirmation) throw new Error("The passwords do not match.");

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      `SELECT u.id, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = $1
       FOR UPDATE OF u`,
      [email],
    );

    const passwordHash = await bcrypt.hash(password, 12);
    if (existing.rows.length) {
      const user = existing.rows[0];
      if (!["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        throw new Error("This email already belongs to a non-admin account. Use a different admin email.");
      }
      await client.query(
        "UPDATE users SET password_hash = $1, is_active = TRUE, updated_at = NOW() WHERE id = $2",
        [passwordHash, user.id],
      );
      await client.query("COMMIT");
      process.stdout.write(`Admin credentials updated for ${email}.\n`);
      return;
    }

    await client.query(
      `INSERT INTO roles (id, name, created_at, updated_at)
       VALUES ($1, 'ADMIN', NOW(), NOW())
       ON CONFLICT (name) DO NOTHING`,
      [randomUUID()],
    );
    const role = await client.query("SELECT id FROM roles WHERE name = 'ADMIN'");
    if (!role.rows[0]) throw new Error("Could not find or create the ADMIN role.");

    await client.query(
      `INSERT INTO users (id, email, password_hash, name, role_id, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, NOW(), NOW())`,
      [randomUUID(), email, passwordHash, "HSD Administrator", role.rows[0].id],
    );
    await client.query("COMMIT");
    process.stdout.write(`Admin account created for ${email}.\n`);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Admin account setup failed."}\n`);
  process.exitCode = 1;
});
