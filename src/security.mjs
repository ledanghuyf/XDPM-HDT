import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
export function hashPassword(password, salt) {
  return pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("hex");
}
export function newPassword(password) {
  const salt = randomBytes(20).toString("hex");
  return { salt, hash: hashPassword(password, salt) };
}
export function verifyPassword(password, account) {
  if (
    typeof account?.salt !== "string" ||
    typeof account?.password_hash !== "string"
  )
    return false;
  const a = Buffer.from(hashPassword(password, account.salt), "hex"),
    b = Buffer.from(account.password_hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
