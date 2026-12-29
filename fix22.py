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
# 1. src/types/index.ts
# ============================================================
apply("src/types/index.ts", [
(
r"""  status: 'PENDING' | 'APPROVED' | 'REJECTED';""",
r"""  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';"""
),
(
r"""  appUpdate?: AppUpdateSettings;
  lastUpdated?: number;
}""",
r"""  appUpdate?: AppUpdateSettings;
  lastUpdated?: number;
  // Internal bookkeeping: the last IST (Asia/Kolkata) calendar date on which every
  // user's dailyAdsWatched counter was automatically reset to 0. Not shown in any UI.
  dailyAdsLastResetIST?: string;
}"""
),
])


# ============================================================
# 2. src/utils/storage.ts
# ============================================================
apply("src/utils/storage.ts", [
(
r"""export function loadUserWallet(): UserWallet {
  const todayStr = new Date().toISOString().split('T')[0];""",
r"""// Today's calendar date as YYYY-MM-DD in Indian Standard Time (UTC+5:30, no DST),
// independent of the device's own timezone setting. Using toISOString() here would give
// the UTC date instead, which only rolls over at 5:30 AM IST — so the daily ad-watch
// limit would reset at 5:30 AM instead of midnight. This keeps it tied to real IST midnight.
function getISTDateString(d: Date = new Date()): string {
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadUserWallet(): UserWallet {
  const todayStr = getISTDateString();"""
),
])


# ============================================================
# 3. src/components/Admin/AdminPayment.tsx
# ============================================================
apply("src/components/Admin/AdminPayment.tsx", [
(
r"""  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');""",
r"""  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED'>('ALL');"""
),
(
r"""              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map(st => (""",
r"""              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] as const).map(st => ("""
),
(
r"""                      {req.status === 'REJECTED' && (
                        <span className="bg-red-500/20 text-red-300 border border-red-500/30 px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-red-400" /> REJECTED
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right space-x-1.5">
                      {req.status === 'PENDING' ? (""",
r"""                      {req.status === 'REJECTED' && (
                        <span className="bg-red-500/20 text-red-300 border border-red-500/30 px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-red-400" /> REJECTED
                        </span>
                      )}
                      {req.status === 'EXPIRED' && (
                        <span className="bg-slate-700/40 text-slate-400 border border-slate-600/40 px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" /> EXPIRED (24h)
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right space-x-1.5">
                      {(req.status === 'PENDING' || req.status === 'EXPIRED') ? ("""
),
(
r"""                <p className="text-[10px] text-slate-500">
                  Aap PhonePe/Paytm se download kiya hua QR code photo upload kar sakte hain ya link daal sakte hain.
                </p>
              </div>""",
r"""                <p className="text-[10px] text-slate-500">
                  Aap PhonePe/Paytm se download kiya hua QR code photo upload kar sakte hain ya link daal sakte hain.
                </p>
                {paymentConfig.qrCodeUrl && paymentConfig.famPayAutoDetect && (
                  <p className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2 py-1.5 mt-1">
                    ⚠️ FamPay Auto-Detect ON hai, isliye users ko ye uploaded image nahi dikhegi — har user ko uske apne
                    unique-amount wala auto-generated QR dikhega (warna amount match karke auto-approve karna possible
                    nahi hota). "Reset to Auto-Generated QR" dabana zaroori nahi, system khud sambhal lega.
                  </p>
                )}
              </div>"""
),
])


# ============================================================
# 4. server.ts
# ============================================================
apply("server.ts", [
(
r"""      const uids = await client.search({ seen: false }, { uid: true });
      if (!uids || uids.length === 0) return;""",
r"""      // IMPORTANT: we intentionally do NOT filter by the \Seen flag. If the merchant
      // (or anyone) opens Gmail and reads a FamPay email before this poller gets to it,
      // Gmail marks it \Seen and a seen:false search would then skip it forever, silently
      // breaking auto-detection. Instead we look at every email from the last 6 hours and
      // rely purely on globalProcessedFamPayTxnIds (backed by Firestore) to avoid ever
      // double-crediting the same transaction.
      const sinceDate = new Date(Date.now() - 6 * 60 * 60 * 1000);
      const uids = await client.search({ since: sinceDate }, { uid: true });
      if (!uids || uids.length === 0) return;"""
),
(
r"""          const parsedMail = await simpleParser((message as any).source);
          const bodyText = parsedMail.text || '';

          await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });

          const parsed = parseFamPayEmailText(bodyText);""",
r"""          const parsedMail = await simpleParser((message as any).source);

          // Some FamPay emails may only carry an HTML body (no plain-text alternative).
          // Fall back to a crude HTML-to-text strip so our regexes still have something
          // to match against instead of silently matching nothing.
          let bodyText = parsedMail.text || '';
          if (!bodyText && parsedMail.html) {
            bodyText = String(parsedMail.html)
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&nbsp;/gi, ' ')
              .replace(/&amp;/gi, '&')
              .replace(/\s+/g, ' ');
          }

          const parsed = parseFamPayEmailText(bodyText);"""
),
(
r"""          const now = Date.now();
          const candidates = (Object.values(globalPaymentRequestsMap) as any[]).filter((req) => {
            if (!req || req.status !== 'PENDING') return false;
            if (typeof req.uniqueAmount !== 'number') return false;
            if (req.reservedUntil && req.reservedUntil < now) return false;
            return Math.abs(req.uniqueAmount - parsed.amount) < 0.001;
          });""",
r"""          // NOTE: we deliberately do NOT exclude requests whose 5-minute reservedUntil
          // window has already passed here. That window only exists so a NEW QR reservation
          // knows which paise-offsets are free to reuse — it must never disqualify an
          // already-paid request from being matched just because the email/poll took a
          // few minutes longer than 5. A PENDING request stays matchable until it is
          // explicitly expired after 24 hours (see expireStalePaymentRequests()).
          const candidates = (Object.values(globalPaymentRequestsMap) as any[]).filter((req) => {
            if (!req || req.status !== 'PENDING') return false;
            if (typeof req.uniqueAmount !== 'number') return false;
            return Math.abs(req.uniqueAmount - parsed.amount) < 0.001;
          });"""
),
(
r"""              matchCount: candidates.length
            });
          }
        } catch (innerErr) {""",
r"""              matchCount: candidates.length
            });
            console.warn(`[FAMPAY] Could not auto-match ₹${parsed.amount} (UTR ${parsed.utr}) to exactly one pending request (${candidates.length} candidates). Logged for manual review.`);
          }
        } catch (innerErr) {"""
),
(
r"""async function saveOrdersToFirestore(orders: any[] = globalOrders): Promise<boolean> {""",
r"""// Returns today's calendar date as YYYY-MM-DD in Indian Standard Time (UTC+5:30, no DST),
// regardless of what timezone this server's OS clock is set to (Render runs in UTC).
function getISTDateString(d: Date = new Date()): string {
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Any payment request that has sat in PENDING for more than 24 hours without being
// auto-detected or manually approved is marked EXPIRED, so it stops cluttering the
// admin's Pending list and its reserved unique-amount offset becomes reusable.
async function expireStalePaymentRequests(): Promise<void> {
  const now = Date.now();
  const EXPIRY_MS = 24 * 60 * 60 * 1000;
  let expiredCount = 0;

  for (const req of Object.values(globalPaymentRequestsMap) as any[]) {
    if (!req || req.status !== 'PENDING') continue;
    const createdAt = typeof req.timestamp === 'number' ? req.timestamp : 0;
    if (!createdAt || now - createdAt < EXPIRY_MS) continue;

    req.status = 'EXPIRED';
    globalPaymentRequestsMap[req.id] = req;
    savePaymentRequestToFirestore(req).catch(() => {});
    expiredCount++;
  }

  if (expiredCount > 0) {
    savePersistedState();
    console.log(`[PAYMENT] Expired ${expiredCount} stale PENDING payment request(s) older than 24h.`);
  }
}

// Resets every user's dailyAdsWatched counter to 0 exactly once per Indian calendar day
// (IST midnight), no matter when during the day this server happens to be awake to run it.
// Render's free tier can sleep through the exact midnight moment, so instead of a fixed-time
// cron we lazily compare "today" (in IST) against the last date we did this for, and catch up
// the moment the server is next awake — this is called at boot and on every poll cycle.
async function resetDailyAdsIfNewDayIST(): Promise<void> {
  const todayIST = getISTDateString();
  if (globalAdminConfig.dailyAdsLastResetIST === todayIST) return;

  let resetCount = 0;
  const firestoreUpdates: { memberId: string }[] = [];
  for (const memberId of Object.keys(globalUsersMap)) {
    const u = globalUsersMap[memberId];
    if (u && u.dailyAdsWatched) {
      u.dailyAdsWatched = 0;
      resetCount++;
      firestoreUpdates.push({ memberId });
    }
  }

  globalAdminConfig.dailyAdsLastResetIST = todayIST;
  savePersistedState();
  saveAdminConfigToFirestore(globalAdminConfig).catch(() => {});

  // Best-effort: also push dailyAdsWatched: 0 to each user's Firestore doc, so the app's
  // live Firestore listener reflects the reset immediately instead of waiting for the
  // user's device to open the app and run its own (also IST-corrected) local reset.
  if (firestoreUpdates.length > 0) {
    try {
      const firebaseApp = getFirebaseAdminApp();
      if (firebaseApp) {
        const firestore = getAdminFirestore(firebaseApp);
        for (let i = 0; i < firestoreUpdates.length; i += 400) {
          const chunk = firestoreUpdates.slice(i, i + 400);
          const batch = firestore.batch();
          chunk.forEach(({ memberId }) => {
            batch.set(firestore.collection('users').doc(memberId), { dailyAdsWatched: 0, updatedAt: Date.now() }, { merge: true });
          });
          await batch.commit();
        }
      }
    } catch (err) {
      console.warn('[DAILY-RESET] Firestore batch reset failed (non-fatal, local reset already applied):', err);
    }
  }

  console.log(`[DAILY-RESET] Reset dailyAdsWatched for ${resetCount} user(s) at IST date ${todayIST}.`);
}

async function saveOrdersToFirestore(orders: any[] = globalOrders): Promise<boolean> {"""
),
(
r"""      }, 30000);
    });
  }, 20000);
}

startServer();""",
r"""      }, 30000);
    });
  }, 20000);

  // Housekeeping: expire stale PENDING payment requests (>24h old) and lazily reset
  // every user's daily ad-watch counter the moment a new IST calendar day begins.
  // Both run once at boot (so a server that just woke up from a Render sleep catches up
  // immediately) and then every 60s while the server stays warm.
  setTimeout(() => {
    void expireStalePaymentRequests();
    void resetDailyAdsIfNewDayIST();
    setInterval(() => {
      expireStalePaymentRequests().catch((err) => console.warn('Payment request expiry sweep crashed:', err));
      resetDailyAdsIfNewDayIST().catch((err) => console.warn('Daily ad-limit reset crashed:', err));
    }, 60000);
  }, 15000);
}

startServer();"""
),
])


# ============================================================
# 5. src/components/PaymentModal.tsx
# ============================================================
apply("src/components/PaymentModal.tsx", [
(
r"""  const [selectedMethod, setSelectedMethod] = useState<'PHONEPE' | 'PAYTM' | 'GPAY' | 'UPI_QR'>('UPI_QR');
  const [utrNumber, setUtrNumber] = useState('');""",
r"""  // Two-step flow: show package benefits + a "Buy Now" button first, and only reserve a
  // QR / start any timer once the user has actually committed to buying. This stops a
  // PENDING payment request (and, for FamPay auto-detect, a reserved unique amount) from
  // being created just because someone glanced at a package without paying.
  const [modalStep, setModalStep] = useState<'INFO' | 'PAY'>('INFO');
  const [selectedMethod, setSelectedMethod] = useState<'PHONEPE' | 'PAYTM' | 'GPAY' | 'UPI_QR'>('UPI_QR');
  const [utrNumber, setUtrNumber] = useState('');"""
),
(
r"""  useEffect(() => {
    if (isOpen) {
      setUtrNumber('');
      setStatusMsg(null);
      setIsSubmitting(false);
      setQrSecondsLeft(300); // Reset timer on modal open
      setReservation(null);
      setAutoDetectStatus('idle');
      setShowManualFallback(false);
    }
  }, [isOpen, pkg]);

  // QR Timer Countdown Effect
  useEffect(() => {
    if (!isOpen || selectedMethod !== 'UPI_QR') return;

    if (qrSecondsLeft <= 0) return;

    const timer = setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, selectedMethod, qrSecondsLeft]);

  // FamPay Auto-Detect: reserve a unique amount for this request the moment the modal opens.
  useEffect(() => {
    if (!isOpen || !pkg) return;
    if (!config?.paymentSettings?.famPayAutoDetect) return;""",
r"""  useEffect(() => {
    if (isOpen) {
      setModalStep('INFO');
      setUtrNumber('');
      setStatusMsg(null);
      setIsSubmitting(false);
      setQrSecondsLeft(300); // Reset timer on modal open
      setReservation(null);
      setAutoDetectStatus('idle');
      setShowManualFallback(false);
    }
  }, [isOpen, pkg]);

  // QR Timer Countdown Effect — only ticks once the user has clicked Buy Now.
  useEffect(() => {
    if (!isOpen || modalStep !== 'PAY' || selectedMethod !== 'UPI_QR') return;

    if (qrSecondsLeft <= 0) return;

    const timer = setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, modalStep, selectedMethod, qrSecondsLeft]);

  // FamPay Auto-Detect: reserve a unique amount only after the user clicks Buy Now —
  // not the moment the package info screen opens.
  useEffect(() => {
    if (!isOpen || !pkg || modalStep !== 'PAY') return;
    if (!config?.paymentSettings?.famPayAutoDetect) return;"""
),
(
r"""    return () => { cancelled = true; };
  }, [isOpen, pkg, config?.paymentSettings?.famPayAutoDetect]);""",
r"""    return () => { cancelled = true; };
  }, [isOpen, pkg, modalStep, config?.paymentSettings?.famPayAutoDetect]);"""
),
(
r"""          }, 1500);
        }
      } catch (err) {
        // Silently retry on next interval; a transient network hiccup shouldn't block the modal.""",
r"""          }, 1500);
        } else if (data.status === 'EXPIRED') {
          setAutoDetectStatus('failed');
          setShowManualFallback(true);
          setStatusMsg({ type: 'error', text: '⏳ Ye payment request 24 ghante baad expire ho gayi. Kripya dubara "Buy Now" dabakar naya QR generate karein, ya UTR manually daalein.' });
        }
      } catch (err) {
        // Silently retry on next interval; a transient network hiccup shouldn't block the modal."""
),
(
r"""          </div>
        </div>

        {/* QR Code Payment Method - Compact & Centered */}
        <div className="bg-slate-950 border border-purple-500/30 rounded-xl p-3 text-center space-y-2 relative overflow-hidden shadow-inner">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <span>Scan QR to Pay ₹{effectiveAmount}</span>
            </span>""",
r"""          </div>
        </div>

        {modalStep === 'INFO' ? (
          <>
            {/* Benefits / Info Screen - shown before any QR or pending request is created */}
            <div className="bg-slate-950 border border-purple-500/30 rounded-xl p-3.5 space-y-2.5">
              <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Is Package Ke Fayde</span>
              </h4>
              <ul className="space-y-1.5">
                <li className="flex items-start gap-2 text-[11px] text-slate-200 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong className="text-white">{pkg.coins} Coins</strong> payment hote hi instantly aapke account me add ho jayenge.</span>
                </li>
                <li className="flex items-start gap-2 text-[11px] text-slate-200 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>100% Secure UPI Payment — PhonePe, Paytm, GPay ya kisi bhi UPI app se.</span>
                </li>
                <li className="flex items-start gap-2 text-[11px] text-slate-200 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{famPayAutoDetectOn ? 'Koi UTR type karne ki zaroorat nahi — payment automatically detect hoga.' : 'Payment verify hote hi coins credit ho jayenge.'}</span>
                </li>
                <li className="flex items-start gap-2 text-[11px] text-slate-200 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Koi hidden charge nahi — jo price dikh raha hai, wahi final amount hai.</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setModalStep('PAY')}
              className="w-full bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-black py-3 rounded-xl shadow-md active:scale-[0.99] transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <span>Buy Now — {pkg.priceINR}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1 text-[9px] text-slate-400 font-semibold pt-0.5">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>100% Secure Instant UPI Payment</span>
            </div>
          </>
        ) : (
        <>
        {/* QR Code Payment Method - Compact & Centered */}
        <div className="bg-slate-950 border border-purple-500/30 rounded-xl p-3 text-center space-y-2 relative overflow-hidden shadow-inner">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <span>Scan QR to Pay ₹{effectiveAmount}</span>
            </span>"""
),
(
r"""        <div className="flex items-center justify-center gap-1 text-[9px] text-slate-400 font-semibold pt-0.5">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span>100% Secure Instant UPI Payment</span>
        </div>
      </div>
    </div>
  );
};""",
r"""        <div className="flex items-center justify-center gap-1 text-[9px] text-slate-400 font-semibold pt-0.5">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span>100% Secure Instant UPI Payment</span>
        </div>
        </>
        )}
      </div>
    </div>
  );
};"""
),
(
r"""  // QR Code Image URL (Auto-generated or custom from admin)
  const qrImageUrl = paymentSettings.qrCodeUrl && paymentSettings.qrCodeUrl.trim() !== ''
    ? paymentSettings.qrCodeUrl
    : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiPayString)}`;""",
r"""  // QR Code Image URL (Auto-generated or custom from admin).
  // IMPORTANT: when FamPay Auto-Detect is ON, we must ALWAYS use our own dynamically
  // generated QR (which bakes the unique reserved amount into the "am=" param) and ignore
  // any static QR image the admin uploaded. A static uploaded image is just a picture of a
  // personal UPI QR code — it cannot carry a different amount per request, so scanning it
  // never pre-fills anything, which silently breaks auto-detection matching entirely.
  const qrImageUrl = (!famPayAutoDetectOn && paymentSettings.qrCodeUrl && paymentSettings.qrCodeUrl.trim() !== '')
    ? paymentSettings.qrCodeUrl
    : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiPayString)}`;"""
),
])

print("\nAll files patched successfully. Ab 'npm run build' chalao aur deploy karo.")
