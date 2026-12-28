import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

// Only the digest of a randomly generated 192-bit credential belongs in source.
const digest = Buffer.from("a7049275aa96e650eef6c760d9bd30ce8cbdc058e68c9922fa645b5b40e89d0f", "hex");
export const config = { rateLimit: { windowSize: 60, windowLimit: 40, aggregateBy: ["ip"] } };

export default async function records(req) {
  const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};
  const reply = (body,status=200) => Response.json(body,{status,headers});
  if (req.method !== "POST" || req.headers.get("origin") !== "https://pioneerdrivingschools.com" ||
      new URL(req.url).hostname !== "pioneerdrivingschools.com") return reply(null,403);
  const token = req.headers.get("authorization")?.match(/^Bearer ([a-zA-Z0-9_-]{32})$/)?.[1];
  if (!token || !timingSafeEqual(createHash("sha256").update(token).digest(),digest)) return reply(null,401);
  const query = await req.json().catch(()=>null);
  if (!query) return reply(null,400);
  const store = getStore({name:"student-records",consistency:"strong"});
  const read = key => store.get(key,{type:"json"});
  if (query.reference && /^[0-9a-f-]{36}$/.test(query.reference)) {
    const record = await read(query.reference);
    return reply(record,record ? 200 : 404);
  }
  if (!Number.isSafeInteger(query.offset) || query.offset < 0) return reply(null,400);
  const {blobs} = await store.list();
  const rows = await Promise.all(blobs.slice(query.offset,query.offset+25).map(async ({key})=>{
    const r = await read(key);
    return {reference:key,name:r.signature,submittedAt:r.submittedAt,package:r.package};
  }));
  return reply({rows,total:blobs.length});
}
