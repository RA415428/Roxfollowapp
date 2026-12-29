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
# server.ts — when parsing fails for an email whose subject contains
# a ₹ amount, print the raw body text so we can see FamX's exact
# current wording and fix the regex for real instead of guessing.
# ============================================================
apply("server.ts", [
(
r"""          const parsed = parseFamPayEmailText(bodyText);
          console.log(`[FAMPAY][DEBUG] uid ${uid} parse result: ${parsed ? `OK amount=₹${parsed.amount} utr=${parsed.utr} txnId=${parsed.transactionId}` : 'FAILED (text did not match expected pattern)'}`);
          if (!parsed) continue;""",
r"""          const parsed = parseFamPayEmailText(bodyText);
          console.log(`[FAMPAY][DEBUG] uid ${uid} parse result: ${parsed ? `OK amount=₹${parsed.amount} utr=${parsed.utr} txnId=${parsed.transactionId}` : 'FAILED (text did not match expected pattern)'}`);
          if (!parsed && /₹/.test(parsedMail.subject || '')) {
            console.log(`[FAMPAY][DEBUG] uid ${uid} RAW BODY (source=${parsedMail.text ? 'plain-text' : 'html-fallback'}, len=${bodyText.length}): ${bodyText.replace(/\s+/g, ' ').slice(0, 600)}`);
          }
          if (!parsed) continue;"""
),
])

print("\nAll files patched successfully. Ab 'npm run build' chalao aur deploy karo.")
