// Reports people send from the app, for the founder's panel (promovote.com/admin, ADMIN_API_TOKEN). The list says what
// was reported and why, never who reported it. Closing a report writes the decision and the time; nothing is deleted,
// and nothing happens to the reported promo or profile by itself.
const OPEN = "status in ('open', 'in_review')";
const DONE = { ok: "dismissed", done: "actioned" }; // "looked, no problem" and "something was done"
const TAG = /^\[(undisclosed_ai|chain)\]/;

export function mountReports(app, { adminOk, fail }) {
  app.get("/v1/admin/reports", async (c) => {
    if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
    const { results } = await c.env.DB.prepare(
      `select r.id, r.reason, r.details, r.target_type, r.priority, r.status, r.created_at, p.handle, p.display_name, pr.title, pr.slug, pr.status as promo_status,
         case when u.email = ?1 then 'review' when u.is_test = 1 or u.email like 'founder+%@promovote.com' then 'test' else 'person' end as sender
       from reports r left join "user" u on u.id = r.reporter_user_id left join profiles p on p.id = r.target_profile_id
         left join promos pr on r.target_type = 'promo' and pr.id = r.target_id
       where r.${OPEN} order by (case when u.email = ?1 or u.is_test = 1 or u.email like 'founder+%@promovote.com' then 1 else 0 end), r.priority, r.created_at limit 200`,
    ).bind(c.env.REVIEW_EMAIL || "").all();
    const items = results.map((r) => ({
      id: r.id, reason: r.reason, tag: r.details?.match(TAG)?.[1] || null, target: r.target_type, urgent: r.priority <= 1, status: r.status, at: r.created_at, sender: r.sender,
      handle: r.handle || null, name: r.display_name || null, title: r.title || null, slug: r.promo_status === "live" ? r.slug : null,
    }));
    const people = items.filter((i) => i.sender === "person");
    c.header("Cache-Control", "no-store");
    return c.json({ items, counts: { people: people.length, urgent: people.filter((i) => i.urgent).length, others: items.length - people.length } });
  });

  app.post("/v1/admin/reports/:id", async (c) => {
    if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
    const b = await c.req.json().catch(() => null), status = Object.hasOwn(DONE, b?.action) ? DONE[b.action] : null;
    if (!status) return fail(c, 400, "bad_action", "Use ok or done.");
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 280) : "";
    const u = await c.env.DB.prepare(`update reports set status = ?1, resolution_note = ?2, resolved_at = ?3 where id = ?4 and ${OPEN}`)
      .bind(status, note || null, new Date().toISOString(), c.req.param("id")).run();
    if (!u.meta.changes) return fail(c, 404, "not_found", "This report is already closed.");
    return c.json({ ok: true, status });
  });
}
