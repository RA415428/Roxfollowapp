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
# server.ts — THE REAL FIX. FamX's actual email wording is
# "...with transaction id FMPIB1234567." (lowercase, no colon),
# not "Transaction ID : FMPIB1234567" as originally assumed — so
# txnMatch always failed, and the whole parse always returned null.
# Also, UTR is NOT always present (only for some transfers), but the
# old code required it — so make it optional, falling back to the
# transaction ID as the reference shown to the admin.
# Confirmed against real captured email bodies before sending this.
# ============================================================
apply("server.ts", [
(
r"""  // Matches the amount right after the word "received" specifically, so this never
  // accidentally grabs the later "Updated Balance : ₹..." figure instead.
  const amountMatch = text.match(/received[\s\S]{0,20}?₹\s*([\d,]+\.?\d*)/i);
  const utrMatch = text.match(/UTR\s*:\s*(\d+)/i);
  const txnMatch = text.match(/Transaction ID\s*:\s*(\S+)/i);
  const fromMatch = text.match(/from\s+([\w.\-]+@[\w.\-]+)/i);

  if (!amountMatch || !utrMatch || !txnMatch) return null;

  const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
  if (!amount || isNaN(amount)) return null;

  return {
    amount: Math.round(amount * 100) / 100,
    utr: utrMatch[1].trim(),
    transactionId: txnMatch[1].trim(),
    senderUpi: fromMatch ? fromMatch[1].trim() : ''
  };
}""",
r"""  // Matches the amount right after the word "received" specifically, so this never
  // accidentally grabs the later "Updated Balance : ₹..." figure instead.
  const amountMatch = text.match(/received[\s\S]{0,20}?₹\s*([\d,]+\.?\d*)/i);
  // FamX's actual wording is "...with transaction id FMPIB1234567." (no colon, lowercase),
  // not "Transaction ID : FMPIB1234567" as originally assumed — accept both forms, and
  // only capture alphanumeric characters so a trailing "." doesn't get swept into the ID.
  const txnMatch = text.match(/transaction\s*id\s*:?\s*([A-Za-z0-9]+)/i);
  // UTR is NOT always present (FamX only includes it for some transfers) — so it must be
  // optional. When missing, fall back to the transaction ID as the unique reference shown
  // to the admin instead of failing the whole parse.
  const utrMatch = text.match(/UTR\s*:?\s*(\d+)/i);
  const fromMatch = text.match(/from\s+([\w.\-]+@[\w.\-]+)/i);

  if (!amountMatch || !txnMatch) return null;

  const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
  if (!amount || isNaN(amount)) return null;

  return {
    amount: Math.round(amount * 100) / 100,
    utr: utrMatch ? utrMatch[1].trim() : txnMatch[1].trim(),
    transactionId: txnMatch[1].trim(),
    senderUpi: fromMatch ? fromMatch[1].trim() : ''
  };
}"""
),
])

print("\nAll files patched successfully. Ab 'npm run build' chalao aur deploy karo.")
