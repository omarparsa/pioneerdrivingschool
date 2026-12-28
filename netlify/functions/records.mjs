import { getStore } from "@netlify/blobs";
import { scrypt, timingSafeEqual } from "node:crypto";

import { promisify } from "node:util";
const derive = promisify(scrypt);
const salt = "ff5913dd422492975a197a93473d3ef7";
const digest = Buffer.from("63da463cfa73ac249c9bc612f0c1daaa4ffa554d4a0d049fc1f537c1ff6863f72b733f310b12153c6471b031a058eb4f25be7dedbedc45f9ffd741f9ae547bb3", "hex");
export const config = { rateLimit: { windowSize: 60, windowLimit: 40, aggregateBy: ["ip"] } };

export default async function records(req) {
  const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};
  const reply = (body,status=200) => Response.json(body,{status,headers});
  if (req.method !== "POST" || req.headers.get("origin") !== "https://pioneerdrivingschools.com" ||
      new URL(req.url).hostname !== "pioneerdrivingschools.com") return reply(null,403);
  const token = req.headers.get("authorization")?.match(/^Bearer ([!-~]{1,128})$/)?.[1];
  if (!token || !timingSafeEqual(await derive(token, salt, 64, {N:131072, maxmem:256*1024*1024}), digest)) return reply(null,401);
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
