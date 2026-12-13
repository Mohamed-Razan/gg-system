import bcrypt from "bcryptjs";

const pw = process.argv[2];
if (!pw) {
  console.error('Usage: npm run hash-password -- "your password"');
  process.exit(1);
}
const hash = bcrypt.hashSync(pw, 10);
console.log("\nFor Vercel env vars (paste as is):");
console.log(`AUTH_PASSWORD_HASH=${hash}`);
console.log("\nFor local .env (dollar signs must be escaped):");
console.log(`AUTH_PASSWORD_HASH=${hash.replace(/\$/g, "\\$")}\n`);
