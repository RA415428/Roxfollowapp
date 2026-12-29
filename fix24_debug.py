import os

BASE = os.path.expanduser("~/myapp/instaboost-app")

def apply(path, replacements):
    full = os.path.join(BASE, path)
    with open(full, "r", encoding="utf-8") as f:
        s = f.read()
    for i, (old, new) in enumerate(replacements):
        c = s.count(old)
        assert c == 1, f"{path}: anchor #{i} matched {c} times (expected 1). Aborting, file not changed."
        s = s.replace(old, new, 1)
    with open(full, "w", encoding="utf-8") as f:
        f.write(s)
    print(f"OK: {path} patched ({len(replacements)} edits)")


# ============================================================
# server.ts — add temporary DEBUG logging to pollFamPayInbox()
# so every previously-silent early-return/skip is now visible
# in Render logs.
# ============================================================
apply("server.ts", [
(
r"""async function pollFamPayInbox(): Promise<void> {
  const gmailUser = process.env.FAMPAY_GMAIL_USER;
  const gmailPass = process.env.FAMPAY_GMAIL_APP_PASSWORD;
  if (!gmailUser || !gmailPass) return;
  if (!globalAdminConfig?.paymentSettings?.famPayAutoDetect) return;""",
r"""async function pollFamPayInbox(): Promise<void> {
  const gmailUser = process.env.FAMPAY_GMAIL_USER;
  const gmailPass = process.env.FAMPAY_GMAIL_APP_PASSWORD;
  // TEMPORARY DEBUG LOGGING (safe to remove once auto-detect is confirmed working):
  // this makes every previously-silent early-return visible in Render logs.
  console.log(`[FAMPAY][DEBUG] poll cycle: user=${gmailUser ? 'SET' : 'MISSING'}, pass=${gmailPass ? 'SET(len=' + gmailPass.length + ')' : 'MISSING'}, autoDetectToggle=${!!globalAdminConfig?.paymentSettings?.famPayAutoDetect}`);
  if (!gmailUser || !gmailPass) return;
  if (!globalAdminConfig?.paymentSettings?.famPayAutoDetect) return;"""
),
(
r"""      const sinceDate = new Date(Date.now() - 6 * 60 * 60 * 1000);
      const uids = await client.search({ since: sinceDate }, { uid: true });
      if (!uids || uids.length === 0) return;

      for (const uid of uids) {
        try {
          const message = await client.fetchOne(uid, { source: true }, { uid: true });
          if (!message) continue;

          const parsedMail = await simpleParser((message as any).source);""",
r"""      const sinceDate = new Date(Date.now() - 6 * 60 * 60 * 1000);
      const uids = await client.search({ since: sinceDate }, { uid: true });
      console.log(`[FAMPAY][DEBUG] search since ${sinceDate.toISOString()} found ${uids ? uids.length : 0} email uid(s): ${uids ? JSON.stringify(uids) : '[]'}`);
      if (!uids || uids.length === 0) return;

      for (const uid of uids) {
        try {
          const message = await client.fetchOne(uid, { source: true }, { uid: true });
          if (!message) continue;

          const parsedMail = await simpleParser((message as any).source);
          console.log(`[FAMPAY][DEBUG] uid ${uid} subject="${parsedMail.subject || ''}"`);"""
),
(
r"""          const parsed = parseFamPayEmailText(bodyText);
          if (!parsed) continue;
          if (globalProcessedFamPayTxnIds.has(parsed.transactionId)) continue;""",
r"""          const parsed = parseFamPayEmailText(bodyText);
          console.log(`[FAMPAY][DEBUG] uid ${uid} parse result: ${parsed ? `OK amount=₹${parsed.amount} utr=${parsed.utr} txnId=${parsed.transactionId}` : 'FAILED (text did not match expected pattern)'}`);
          if (!parsed) continue;
          if (globalProcessedFamPayTxnIds.has(parsed.transactionId)) {
            console.log(`[FAMPAY][DEBUG] uid ${uid} txnId ${parsed.transactionId} already in processed-set, skipping.`);
            continue;
          }"""
),
])

print("\nAll files patched successfully. Ab 'npm run build' chalao aur deploy karo.")
