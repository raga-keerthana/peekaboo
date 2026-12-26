// Peekaboo! function. Supabase -> Edge Functions -> Deploy a new function -> name it exactly:  peekaboo
// Paste this whole file. Then turn OFF "Verify JWT" for this function (the website uses the new publishable key).
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUCKET = "surprise-images";
const DAYS = 7; // how long a surprise lives
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// long random id: nobody can guess another person's link
const ALPHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => ALPHA[n % ALPHA.length]).join("");

// deletes expired surprises AND their images
async function cleanup(limit: number) {
  const { data } = await db.from("surprises").select("id,image_count")
    .lt("expires_at", new Date().toISOString()).limit(limit);
  for (const r of data ?? []) {
    const paths = Array.from({ length: r.image_count }, (_, i) => `${r.id}/${i}.jpg`);
    if (paths.length) await db.storage.from(BUCKET).remove(paths);
    await db.from("surprises").delete().eq("id", r.id);
  }
  return data?.length ?? 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();

    if (b.action === "create") {
      const count = Number(b.imageCount) || 0;
      if (!b.data || count < 0 || count > 7 || JSON.stringify(b.data).length > 60000) return reply({ error: "bad request" }, 400);
      await cleanup(20); // every new surprise also tidies up a few expired ones
      const id = newId(), expires = new Date(Date.now() + DAYS * 864e5).toISOString();
      const { error } = await db.from("surprises").insert({ id, data: b.data, image_count: count, expires_at: expires });
      if (error) return reply({ error: error.message }, 500);
      const uploads: string[] = [];
      for (let i = 0; i < count; i++) {
        const { data: u, error: e } = await db.storage.from(BUCKET).createSignedUploadUrl(`${id}/${i}.jpg`);
        if (e || !u) return reply({ error: e?.message ?? "could not prepare image upload" }, 500);
        uploads.push(u.signedUrl);
      }
      return reply({ id, uploads, expires });
    }

    if (b.action === "get") {
      const id = String(b.id ?? "");
      const { data: r } = await db.from("surprises").select("data,image_count,expires_at").eq("id", id).maybeSingle();
      if (!r || new Date(r.expires_at) < new Date()) return reply({ error: "expired" }, 404);
      const paths = Array.from({ length: r.image_count }, (_, i) => `${id}/${i}.jpg`);
      // images are private: each gets a link that stops working after 1 hour
      const signed = paths.length ? (await db.storage.from(BUCKET).createSignedUrls(paths, 3600)).data ?? [] : [];
      return reply({ data: r.data, images: signed.map((x) => x.signedUrl), expires: r.expires_at });
    }

    if (b.action === "cleanup") return reply({ removed: await cleanup(200) });
    return reply({ error: "unknown action" }, 400);
  } catch (e) {
    return reply({ error: String(e) }, 500);
  }
});
