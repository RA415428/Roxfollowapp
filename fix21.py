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
r"""  autoApproveUtr?: boolean;
  instructionText?: string;
}""",
r"""  autoApproveUtr?: boolean;
  instructionText?: string;
  // When true, every QR is generated with a unique per-request amount (a few
  // extra paise) and the server auto-detects the matching FamPay payment-received
  // email, so the user never has to type a UTR number at all.
  famPayAutoDetect?: boolean;
}"""
),
(
r"""  createdAt: string;
  timestamp: number;
}""",
r"""  createdAt: string;
  timestamp: number;
  // FamPay auto-detect fields (only set when famPayAutoDetect is used for this request)
  baseAmount?: number;       // the real package price before the unique-offset was added
  uniqueAmount?: number;     // the exact amount shown on this request's QR code
  reservedUntil?: number;    // epoch ms after which this uniqueAmount can be reused by another request
  autoDetected?: boolean;    // true once auto-approved via a matched FamPay email
}"""
),
])


# ============================================================
# 2. server.ts
# ============================================================
apply("server.ts", [
(
r"""import { DEFAULT_ADMIN_CONFIG } from './src/utils/defaultAdminConfig';
""",
r"""import { DEFAULT_ADMIN_CONFIG } from './src/utils/defaultAdminConfig';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
"""
),
(
r"""let globalPaymentRequestsMap: Record<string, any> = {};
let globalConnectedInstagramAccounts""",
r"""let globalPaymentRequestsMap: Record<string, any> = {};
// FamPay auto-detect: transaction IDs already matched/processed, so we never
// credit the same incoming email twice (persisted to Firestore, reloaded at boot).
const globalProcessedFamPayTxnIds = new Set<string>();
let globalConnectedInstagramAccounts"""
),
(
r"""async function saveOrdersToFirestore(orders: any[] = globalOrders): Promise<boolean> {""",
r"""// ============================================================
// FAMPAY AUTO-DETECT (unique-amount QR + Gmail email matching)
// ============================================================
//
// How this works, end to end:
// 1. When the user opens the QR screen, the client calls POST /api/payment/reserve-qr.
//    That picks a small, currently-unused paise offset (e.g. +0.07) for this exact
//    package price, so this one request's QR amount (e.g. ₹30.07) is unique among
//    every OTHER pending request for the same ₹30 price right now.
// 2. The user scans that QR and pays — the amount is baked into the QR, so most UPI
//    apps don't even let them edit it.
// 3. FamPay emails the merchant's Gmail inbox "You have successfully received ₹30.07
//    ... UTR : ...". pollFamPayInbox() reads that inbox every 30s, and matches the
//    exact amount back to the one pending request that reserved it — no UTR typing,
//    no manual admin check needed for the common case.
// 4. If an amount can't be matched to exactly one pending request (none pending, or
//    — should never happen given the reservation above — more than one), nothing is
//    auto-approved. The payment is logged to the fampay_unmatched_payments Firestore
//    collection so the admin can still find and credit it manually. We never guess.

// Finds a free +0.01..+0.99 paise offset for this exact base price, by looking at
// every currently-PENDING, not-yet-expired request that already reserved one for the
// same price. Returns null only in the practically-impossible case that all 99 slots
// for this exact price are reserved at the same moment.
function reserveUniqueFamPayAmount(baseAmount: number): number | null {
  const roundedBase = Math.round(baseAmount * 100) / 100;
  const now = Date.now();
  const usedOffsets = new Set<number>();

  for (const req of Object.values(globalPaymentRequestsMap) as any[]) {
    if (!req || req.status !== 'PENDING') continue;
    if (typeof req.uniqueAmount !== 'number' || typeof req.baseAmount !== 'number') continue;
    if (req.reservedUntil && req.reservedUntil < now) continue; // expired reservation, ignore
    if (Math.round(req.baseAmount * 100) / 100 !== roundedBase) continue;

    const offset = Math.round((req.uniqueAmount - req.baseAmount) * 100);
    if (offset >= 1 && offset <= 99) usedOffsets.add(offset);
  }

  const available: number[] = [];
  for (let o = 1; o <= 99; o++) {
    if (!usedOffsets.has(o)) available.push(o);
  }
  if (available.length === 0) return null;

  const pick = available[Math.floor(Math.random() * available.length)];
  return Math.round((roundedBase + pick / 100) * 100) / 100;
}

async function loadProcessedFamPayTxnIdsFromFirestore(): Promise<void> {
  try {
    const firebaseApp = getFirebaseAdminApp();
    if (!firebaseApp) return;
    const firestore = getAdminFirestore(firebaseApp);
    const snap = await firestore.collection('fampay_processed_emails').get();
    snap.forEach((doc) => globalProcessedFamPayTxnIds.add(doc.id));
    console.log(`[FAMPAY] Loaded ${globalProcessedFamPayTxnIds.size} previously processed transaction IDs from Firestore.`);
  } catch (err) {
    console.warn('[FAMPAY] Failed to load processed transaction IDs from Firestore:', err);
  }
}

async function markFamPayTxnProcessed(txnId: string, details: any): Promise<void> {
  globalProcessedFamPayTxnIds.add(txnId);
  try {
    const firebaseApp = getFirebaseAdminApp();
    if (!firebaseApp) return;
    const firestore = getAdminFirestore(firebaseApp);
    await firestore.collection('fampay_processed_emails').doc(txnId).set({ ...details, processedAt: Date.now() }, { merge: true });
  } catch (err) {
    console.warn('[FAMPAY] Failed to persist processed transaction ID:', err);
  }
}

async function logUnmatchedFamPayPayment(details: any): Promise<void> {
  try {
    const firebaseApp = getFirebaseAdminApp();
    if (!firebaseApp) return;
    const firestore = getAdminFirestore(firebaseApp);
    const docId = String(details.transactionId || `unknown_${Date.now()}`);
    await firestore.collection('fampay_unmatched_payments').doc(docId).set({ ...details, loggedAt: Date.now() }, { merge: true });
    console.warn('[FAMPAY] Unmatched incoming payment logged for manual review:', details);
  } catch (err) {
    console.warn('[FAMPAY] Failed to log unmatched payment:', err);
  }
}

// Parses a FamPay "payment received" email body (plain text) for the amount, UTR
// number and FamPay's own transaction ID. Returns null for anything that doesn't
// look like one of these emails, so unrelated mail is safely ignored.
function parseFamPayEmailText(text: string): { amount: number; utr: string; transactionId: string; senderUpi: string } | null {
  if (!text || !/successfully received/i.test(text)) return null;

  // Matches the amount right after the word "received" specifically, so this never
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
}

// Credits coins exactly like the existing manual-approve path does, but triggered
// automatically from a matched FamPay email instead of an admin click.
async function creditCoinsForFamPayPayment(payReq: any, utrNumber: string): Promise<void> {
  const targetMemberId = (payReq.userMemberId || '').toString().trim();
  const coinsToAdd = Number(payReq.coins) || 0;

  payReq.status = 'APPROVED';
  payReq.utrNumber = utrNumber;
  payReq.autoDetected = true;
  payReq.approvedAt = Date.now();
  globalPaymentRequestsMap[payReq.id] = payReq;
  savePaymentRequestToFirestore(payReq).catch(() => {});

  if (!globalUsersMap[targetMemberId]) {
    globalUsersMap[targetMemberId] = {
      id: `usr_${targetMemberId}`,
      memberId: targetMemberId,
      name: payReq.userName || `User #${targetMemberId}`,
      coins: coinsToAdd,
      ordersCount: 0,
      status: 'ACTIVE',
      joinedDate: 'Today',
      isOnline: true,
      lastActive: 'Just now'
    };
  } else {
    globalUsersMap[targetMemberId].coins = (globalUsersMap[targetMemberId].coins || 0) + coinsToAdd;
    globalUsersMap[targetMemberId].coinsUpdatedByAdmin = false;
  }

  globalActivityLogs.unshift({
    id: `log_fampay_${Date.now()}`,
    type: 'COIN_PURCHASE',
    title: '⚡ Auto-Detected FamPay Payment',
    detail: `Member #${targetMemberId} ka payment FamPay email se automatically detect hua. +${coinsToAdd} Coins credited. UTR #${utrNumber}.`,
    timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    userMemberId: targetMemberId,
    badgeColor: 'bg-emerald-500'
  });

  savePersistedState();

  try {
    const firebaseApp = getFirebaseAdminApp();
    if (firebaseApp) {
      const firestore = getAdminFirestore(firebaseApp);
      await firestore.collection('users').doc(targetMemberId).set(
        { coins: globalUsersMap[targetMemberId].coins, updatedAt: Date.now() },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('[FAMPAY] Failed to sync credited coins to Firestore users collection:', err);
  }
}

// Polls the configured Gmail inbox for new FamPay "payment received" emails and
// auto-approves any that match exactly one reserved, not-yet-expired QR amount.
// Silently does nothing if FAMPAY_GMAIL_USER / FAMPAY_GMAIL_APP_PASSWORD aren't set
// as Render environment variables, or if the admin hasn't turned the feature on.
async function pollFamPayInbox(): Promise<void> {
  const gmailUser = process.env.FAMPAY_GMAIL_USER;
  const gmailPass = process.env.FAMPAY_GMAIL_APP_PASSWORD;
  if (!gmailUser || !gmailPass) return;
  if (!globalAdminConfig?.paymentSettings?.famPayAutoDetect) return;

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: gmailUser, pass: gmailPass },
    logger: false
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ seen: false }, { uid: true });
      if (!uids || uids.length === 0) return;

      for (const uid of uids) {
        try {
          const message = await client.fetchOne(uid, { source: true }, { uid: true });
          if (!message) continue;

          const parsedMail = await simpleParser((message as any).source);
          const bodyText = parsedMail.text || '';

          await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });

          const parsed = parseFamPayEmailText(bodyText);
          if (!parsed) continue;
          if (globalProcessedFamPayTxnIds.has(parsed.transactionId)) continue;

          const now = Date.now();
          const candidates = (Object.values(globalPaymentRequestsMap) as any[]).filter((req) => {
            if (!req || req.status !== 'PENDING') return false;
            if (typeof req.uniqueAmount !== 'number') return false;
            if (req.reservedUntil && req.reservedUntil < now) return false;
            return Math.abs(req.uniqueAmount - parsed.amount) < 0.001;
          });

          if (candidates.length === 1) {
            await creditCoinsForFamPayPayment(candidates[0], parsed.utr);
            await markFamPayTxnProcessed(parsed.transactionId, parsed);
            console.log(`[FAMPAY] Auto-approved payment request #${candidates[0].id} via email match (₹${parsed.amount}).`);
          } else {
            await markFamPayTxnProcessed(parsed.transactionId, parsed);
            await logUnmatchedFamPayPayment({
              ...parsed,
              reason: candidates.length === 0 ? 'no_matching_pending_request' : 'multiple_matching_requests',
              matchCount: candidates.length
            });
          }
        } catch (innerErr) {
          console.warn('[FAMPAY] Failed to process one email:', innerErr);
        }
      }
    } finally {
      lock.release();
    }
  } catch (err) {
    console.warn('[FAMPAY] IMAP poll failed (will retry on next cycle):', err);
  } finally {
    try {
      await client.logout();
    } catch {}
  }
}

async function saveOrdersToFirestore(orders: any[] = globalOrders): Promise<boolean> {"""
),
(
r"""// 9. Get Payment Requests List (For Admin)
app.get('/api/payment/list', (req, res) => {""",
r"""// 8b. Reserve a unique QR amount for FamPay auto-detect (no UTR typing needed)
app.post('/api/payment/reserve-qr', (req, res) => {
  try {
    const { userMemberId, userName, packageId, coins, baseAmount } = req.body;
    if (!userMemberId || !coins || !baseAmount) {
      return res.status(400).json({ success: false, error: 'Member ID, Coins and Amount are required.' });
    }

    if (!globalAdminConfig?.paymentSettings?.famPayAutoDetect) {
      return res.json({ success: false, error: 'FamPay auto-detect is not enabled.' });
    }

    const roundedBase = Math.round(Number(baseAmount) * 100) / 100;
    const uniqueAmount = reserveUniqueFamPayAmount(roundedBase);
    if (uniqueAmount === null) {
      return res.json({ success: false, error: 'Abhi bahut saare users is amount ka payment kar rahe hain. Thodi der baad try karein.' });
    }

    const reqId = `pay_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const reservedUntil = Date.now() + 5 * 60 * 1000;

    const paymentRecord = {
      id: reqId,
      userMemberId: userMemberId.toString().trim(),
      userName: userName || `User #${userMemberId}`,
      packageId: packageId || 'custom_pkg',
      coins: Number(coins) || 0,
      amountINR: roundedBase.toString(),
      baseAmount: roundedBase,
      uniqueAmount,
      utrNumber: '',
      paymentMethod: 'UPI_QR',
      status: 'PENDING',
      reservedUntil,
      createdAt: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now()
    };

    globalPaymentRequestsMap[reqId] = paymentRecord;
    savePaymentRequestToFirestore(paymentRecord).catch(() => {});
    savePersistedState();

    res.json({
      success: true,
      reqId,
      uniqueAmount,
      reservedUntil,
      merchantUpiId: globalAdminConfig.paymentSettings.merchantUpiId,
      merchantName: globalAdminConfig.paymentSettings.merchantName
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to reserve QR amount' });
  }
});

// 8c. Poll Payment Status (for the QR auto-detect waiting screen)
app.get('/api/payment/status', (req, res) => {
  try {
    const reqId = (req.query.id || '').toString();
    const payReq = globalPaymentRequestsMap[reqId];
    if (!payReq) {
      return res.json({ success: false, error: 'Request not found' });
    }
    res.json({
      success: true,
      status: payReq.status,
      coins: payReq.coins,
      utrNumber: payReq.utrNumber || ''
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch status' });
  }
});

// 9. Get Payment Requests List (For Admin)
app.get('/api/payment/list', (req, res) => {"""
),
(
r"""      pollSmmOrderStatuses().catch((err) => console.warn('SMM status poller crashed:', err));
    }, 60000);
  }, 20000);
}""",
r"""      pollSmmOrderStatuses().catch((err) => console.warn('SMM status poller crashed:', err));
    }, 60000);
  }, 20000);

  // FamPay email auto-detect poller. This does nothing unless FAMPAY_GMAIL_USER /
  // FAMPAY_GMAIL_APP_PASSWORD are set as Render environment variables AND the admin
  // has turned the feature on in Admin Panel -> Payment Settings.
  setTimeout(() => {
    void loadProcessedFamPayTxnIdsFromFirestore().then(() => {
      void pollFamPayInbox();
      setInterval(() => {
        pollFamPayInbox().catch((err) => console.warn('FamPay inbox poller crashed:', err));
      }, 30000);
    });
  }, 20000);
}"""
),
])


# ============================================================
# 3. src/components/Admin/AdminPayment.tsx
# ============================================================
apply("src/components/Admin/AdminPayment.tsx", [
(
r"""    autoApproveUtr: false,
    instructionText:""",
r"""    autoApproveUtr: false,
    famPayAutoDetect: false,
    instructionText:"""
),
(
r"""            <p className="text-[10px] text-slate-500 mt-1">ON karne par UTR submit hote hi user ko coins mil jayenge.</p>
          </div>
        </div>""",
r"""            <p className="text-[10px] text-slate-500 mt-1">ON karne par UTR submit hote hi user ko coins mil jayenge.</p>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <label className="text-xs font-bold text-slate-300 block mb-1">
              FamPay Auto-Detect (Zero-Input QR Payment):
            </label>
            <div className="flex items-center gap-3 pt-1">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentConfig.famPayAutoDetect || false}
                  onChange={(e) => setPaymentConfig({ ...paymentConfig, famPayAutoDetect: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
              <span className="text-xs font-semibold text-slate-300">
                {paymentConfig.famPayAutoDetect ? '⚡ ON — Har QR ka amount unique hoga' : '🛡️ OFF — Normal static QR + UTR'}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              ON karne par har user ke QR mein amount ke saath kuch extra paise jud jaate hain (jaise ₹30.07), taaki server
              FamPay ke Gmail alert se exact payment pehchaan kar bina UTR maange automatically coins credit kar de.
              Iske liye Render par <code className="text-amber-400">FAMPAY_GMAIL_USER</code> aur{' '}
              <code className="text-amber-400">FAMPAY_GMAIL_APP_PASSWORD</code> environment variables set karna zaroori hai.
            </p>
          </div>
        </div>"""
),
])


# ============================================================
# 4. src/components/PaymentModal.tsx
# ============================================================
apply("src/components/PaymentModal.tsx", [
(
r"""import { submitPaymentRequest } from '../utils/storage';""",
r"""import { submitPaymentRequest, getApiUrl } from '../utils/storage';"""
),
(
r"""  // 5-Minute QR Code Timer (300 seconds)
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(300);

  useEffect(() => {
    if (isOpen) {
      setUtrNumber('');
      setStatusMsg(null);
      setIsSubmitting(false);
      setQrSecondsLeft(300); // Reset timer on modal open
    }
  }, [isOpen, pkg]);""",
r"""  // 5-Minute QR Code Timer (300 seconds)
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(300);

  // FamPay Auto-Detect: reserved unique-amount request (zero manual UTR typing)
  const [reservation, setReservation] = useState<{
    reqId: string;
    uniqueAmount: number;
    reservedUntil: number;
  } | null>(null);
  const [autoDetectStatus, setAutoDetectStatus] = useState<'idle' | 'waiting' | 'approved' | 'failed'>('idle');
  const [showManualFallback, setShowManualFallback] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUtrNumber('');
      setStatusMsg(null);
      setIsSubmitting(false);
      setQrSecondsLeft(300); // Reset timer on modal open
      setReservation(null);
      setAutoDetectStatus('idle');
      setShowManualFallback(false);
    }
  }, [isOpen, pkg]);"""
),
(
r"""    return () => clearInterval(timer);
  }, [isOpen, selectedMethod, qrSecondsLeft]);

  if (!isOpen || !pkg) return null;""",
r"""    return () => clearInterval(timer);
  }, [isOpen, selectedMethod, qrSecondsLeft]);

  // FamPay Auto-Detect: reserve a unique amount for this request the moment the modal opens.
  useEffect(() => {
    if (!isOpen || !pkg) return;
    if (!config?.paymentSettings?.famPayAutoDetect) return;

    let cancelled = false;
    const memberId = userWallet?.memberId || '100001';
    const baseAmount = pkg.priceNum || parseInt(pkg.priceINR.replace(/[^0-9]/g, '')) || 49;

    (async () => {
      try {
        const res = await fetch(getApiUrl('/api/payment/reserve-qr'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userMemberId: memberId,
            coins: pkg.coins,
            baseAmount,
            packageId: pkg.id
          })
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (data && data.success) {
          setReservation({ reqId: data.reqId, uniqueAmount: data.uniqueAmount, reservedUntil: data.reservedUntil });
          setAutoDetectStatus('waiting');
        } else {
          setAutoDetectStatus('failed');
          setShowManualFallback(true);
        }
      } catch (err) {
        if (!cancelled) {
          setAutoDetectStatus('failed');
          setShowManualFallback(true);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [isOpen, pkg, config?.paymentSettings?.famPayAutoDetect]);

  // FamPay Auto-Detect: poll payment status every 5 seconds while waiting for auto-approval.
  useEffect(() => {
    if (!isOpen || autoDetectStatus !== 'waiting' || !reservation?.reqId) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(getApiUrl(`/api/payment/status?id=${encodeURIComponent(reservation.reqId)}`), { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (cancelled || !data || !data.success) return;
        if (data.status === 'APPROVED') {
          setAutoDetectStatus('approved');
          setStatusMsg({ type: 'success', text: `🎉 Payment Auto-Detected! +${data.coins || (pkg ? pkg.coins : 0)} Coins credited!` });
          setTimeout(() => {
            if (pkg) onPaymentSuccess(data.coins || pkg.coins);
            onClose();
          }, 1500);
        }
      } catch (err) {
        // Silently retry on next interval; a transient network hiccup shouldn't block the modal.
      }
    };

    const interval = setInterval(poll, 5000);
    poll();

    return () => { cancelled = true; clearInterval(interval); };
  }, [isOpen, autoDetectStatus, reservation?.reqId]);

  if (!isOpen || !pkg) return null;"""
),
(
r"""  const amountNum = pkg.priceNum || parseInt(pkg.priceINR.replace(/[^0-9]/g, '')) || 49;
  const userMemberId = userWallet?.memberId || '100001';

  // Build standard UPI Pay URI string with timestamp to make QR unique per session
  const upiPayString = `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&pn=${encodeURIComponent(merchantName)}&am=${amountNum}&cu=INR&tn=${encodeURIComponent(`Buy_${pkg.coins}_Coins_Member_${userMemberId}`)}`;""",
r"""  const amountNum = pkg.priceNum || parseInt(pkg.priceINR.replace(/[^0-9]/g, '')) || 49;
  const userMemberId = userWallet?.memberId || '100001';

  // FamPay Auto-Detect: once a reservation is active, every payment surface (QR + direct
  // app-launch buttons) must use the exact reserved unique amount, not the plain package price,
  // otherwise the server can't tell which pending request a FamPay email belongs to.
  const famPayAutoDetectOn = !!config?.paymentSettings?.famPayAutoDetect;
  const effectiveAmount = famPayAutoDetectOn && reservation ? reservation.uniqueAmount : amountNum;
  const isWaitingForAutoDetect = famPayAutoDetectOn && autoDetectStatus === 'waiting' && !!reservation && !showManualFallback;

  // Build standard UPI Pay URI string with timestamp to make QR unique per session
  const upiPayString = `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&pn=${encodeURIComponent(merchantName)}&am=${effectiveAmount}&cu=INR&tn=${encodeURIComponent(`Buy_${pkg.coins}_Coins_Member_${userMemberId}`)}`;"""
),
(
r"""    // Standard NPCI UPI URI
    const upiUri = `upi://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${amountNum}&cu=INR&tn=${note}`;

    let targetUri = upiUri;
    if (method === 'PHONEPE') {
      targetUri = `phonepe://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${amountNum}&cu=INR&tn=${note}`;
    } else if (method === 'PAYTM') {
      targetUri = `paytmmp://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${amountNum}&cu=INR&tn=${note}`;
    } else if (method === 'GPAY') {
      targetUri = `gpay://upi/pay?pa=${encodedUpiId}&pn=${encodedName}&am=${amountNum}&cu=INR&tn=${note}`;
    }""",
r"""    // Standard NPCI UPI URI
    const upiUri = `upi://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${effectiveAmount}&cu=INR&tn=${note}`;

    let targetUri = upiUri;
    if (method === 'PHONEPE') {
      targetUri = `phonepe://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${effectiveAmount}&cu=INR&tn=${note}`;
    } else if (method === 'PAYTM') {
      targetUri = `paytmmp://pay?pa=${encodedUpiId}&pn=${encodedName}&am=${effectiveAmount}&cu=INR&tn=${note}`;
    } else if (method === 'GPAY') {
      targetUri = `gpay://upi/pay?pa=${encodedUpiId}&pn=${encodedName}&am=${effectiveAmount}&cu=INR&tn=${note}`;
    }"""
),
(
r"""              <span>Scan QR to Pay ₹{amountNum}</span>""",
r"""              <span>Scan QR to Pay ₹{effectiveAmount}</span>"""
),
(
r"""            1. QR Code का <strong className="text-white">Screenshot</strong> लें व <strong className="text-purple-300">PhonePe/Paytm/GPay</strong> से Scan करके ₹{amountNum} पे करें।
          </p>
          <p className="text-[10px] text-slate-300 font-medium leading-tight">
            2. पेमेंट के बाद मिला <strong className="text-amber-300">12-Digit UTR Number</strong> नीचे भरें।
          </p>
        </div>

        {/* Step 2: Submit UTR Number Form */}
        <form onSubmit={handleSubmitUtr} className="space-y-2 pt-0.5">
          <div>
            <label className="text-[11px] font-black text-white flex items-center gap-1 mb-1">
              <span>Enter 12-Digit UTR Number</span>
              <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={utrNumber}
              onChange={(e) => setUtrNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
              placeholder="e.g. 423819028371"
              required
              maxLength={16}
              className="w-full bg-slate-950 border border-purple-500/40 rounded-lg px-3 py-2 text-xs text-amber-300 font-mono font-bold placeholder:text-slate-600 focus:outline-none focus:border-purple-400 shadow-inner"
            />
          </div>

          {statusMsg && (
            <div className={`p-2 rounded-lg border text-[11px] flex items-start gap-1.5 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/70 border-red-500/40 text-red-200'
            }`}>
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              )}
              <span className="font-semibold leading-tight">{statusMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !utrNumber.trim()}
            className="w-full bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-black py-2.5 rounded-xl shadow-md active:scale-[0.99] transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Submitting Claim...</span>
            ) : (
              <>
                <span>Submit UTR & Claim +{pkg.coins} Coins</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>""",
r"""            1. QR Code का <strong className="text-white">Screenshot</strong> लें व <strong className="text-purple-300">PhonePe/Paytm/GPay</strong> से Scan करके ₹{effectiveAmount} पे करें।
          </p>
          {isWaitingForAutoDetect ? (
            <p className="text-[10px] text-slate-300 font-medium leading-tight">
              2. Payment hote hi coins <strong className="text-amber-300">automatically</strong> credit ho jayenge — kuch type karne ki zaroorat nahi.
            </p>
          ) : (
            <p className="text-[10px] text-slate-300 font-medium leading-tight">
              2. पेमेंट के बाद मिला <strong className="text-amber-300">12-Digit UTR Number</strong> नीचे भरें।
            </p>
          )}
        </div>

        {statusMsg && (
          <div className={`p-2 rounded-lg border text-[11px] flex items-start gap-1.5 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/70 border-red-500/40 text-red-200'
          }`}>
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            )}
            <span className="font-semibold leading-tight">{statusMsg.text}</span>
          </div>
        )}

        {/* Step 2: Either wait for FamPay auto-detect, or submit UTR manually */}
        {isWaitingForAutoDetect ? (
          <div className="space-y-2 pt-0.5">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
              <div className="text-left">
                <p className="text-[11px] font-black text-amber-300 leading-tight">Payment ka wait ho raha hai...</p>
                <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                  QR scan karke ₹{effectiveAmount} pay karein — coins khud-ba-khud credit honge.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowManualFallback(true)}
              className="w-full text-[10px] text-slate-400 hover:text-slate-300 font-semibold underline underline-offset-2"
            >
              Payment ho gaya par credit nahi hua? UTR manually daalein
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitUtr} className="space-y-2 pt-0.5">
            {famPayAutoDetectOn && (
              <button
                type="button"
                onClick={() => setShowManualFallback(false)}
                className="text-[10px] text-purple-400 hover:text-purple-300 font-semibold underline underline-offset-2"
              >
                ← Auto-detect ka wait karein
              </button>
            )}
            <div>
              <label className="text-[11px] font-black text-white flex items-center gap-1 mb-1">
                <span>Enter 12-Digit UTR Number</span>
                <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                placeholder="e.g. 423819028371"
                required
                maxLength={16}
                className="w-full bg-slate-950 border border-purple-500/40 rounded-lg px-3 py-2 text-xs text-amber-300 font-mono font-bold placeholder:text-slate-600 focus:outline-none focus:border-purple-400 shadow-inner"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !utrNumber.trim()}
              className="w-full bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-black py-2.5 rounded-xl shadow-md active:scale-[0.99] transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Submitting Claim...</span>
              ) : (
                <>
                  <span>Submit UTR & Claim +{pkg.coins} Coins</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        )}"""
),
])

print("\nAll files patched successfully. Ab 'npm install imapflow mailparser' chalao, phir 'npm run build' aur deploy karo.")
