import crypto from "crypto";

export function makeReference(prefix: "M" | "D" | "R") {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `HSD-${prefix}-${year}-${rand}`;
}

export function makeAccessToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function formatInrFromPaise(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(paise / 100);
}
