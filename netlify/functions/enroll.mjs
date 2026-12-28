import { getStore } from "@netlify/blobs";
import { readFile } from "node:fs/promises";

export const config = { rateLimit: { windowSize: 60, windowLimit: 10, aggregateBy: ["ip"] } };

export default async function enroll(request) {
  if (request.method !== "POST" || request.headers.get("content-type") !== "application/json")
    return new Response(null, {status:400});
  const data = await request.json().catch(() => null);
  const invalid = () => new Response(null, {status:422});
  if (!data || !data.agreement || !data.safety) return invalid();
  const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Los_Angeles"}).format(new Date());
  for (const date of [data.dob,data.issued,data.expires]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10) !== date) return invalid();
  }
  if (data.issued < data.dob || data.issued > today || data.expires < today) return invalid();
  const fields = ["dob","issued","expires","documentType","documentNumber","support","emergencyName",
    "relationship","emergencyPhone","signature","package"];
  if (Number(today.replaceAll("-", "")) - Number(data.dob.replaceAll("-", "")) < 180000) {
    if (data.consent !== true) return invalid();
    fields.push("guardianName","guardianPhone","guardianSignature","consent");
  }
  const record = {submittedAt:new Date().toISOString()};
  for (const key of [...fields,"safety","agreement","notes"]) {
    const value = data[key];
    if (["consent","safety","agreement"].includes(key) ? value !== true :
      typeof value !== "string" || value.length > 600 || (!value.trim() && key !== "notes")) return invalid();
    record[key] = value;
  }
  for (const key of ["name","email","phone","city","availability"]) {
    if (typeof data[key] === "string") record[key] = data[key].slice(0,600);
  }
  const page = await readFile("enrollment.html","utf8");
  record.terms = page.split('<article id="terms">')[1].split("</article>")[0].trim();
  const reference = crypto.randomUUID();
  await getStore("student-records").setJSON(reference, record);
  return Response.json({reference});
}
