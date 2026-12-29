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
# 1. src/screens/OrdersScreen.tsx — hide a fresh, untouched PENDING
#    payment request (just reserved by clicking "Buy Now") from the
#    user's own payment history for its first 6 minutes, so browsing
#    the QR screen without paying doesn't look like a stuck payment.
# ============================================================
apply("src/screens/OrdersScreen.tsx", [
(
r"""import { fetchPaymentRequests, subscribeToPaymentRequests, subscribeToUserOrders } from '../utils/storage';

interface OrdersScreenProps {""",
r"""import { fetchPaymentRequests, subscribeToPaymentRequests, subscribeToUserOrders } from '../utils/storage';

// A brand-new PENDING payment request (just reserved by clicking "Buy Now", no UTR
// submitted yet) is hidden from this list for its first few minutes. This avoids
// showing a confusing "pending payment" entry the instant someone opens the QR screen,
// even if they never actually pay. If it's still PENDING after this grace period, or the
// user manually submits a UTR, it becomes visible as normal so it can get real attention.
const PAYMENT_VISIBILITY_GRACE_MS = 6 * 60 * 1000;
function isVisiblePaymentRequest(p: PaymentRequest): boolean {
  if (p.status !== 'PENDING') return true;
  if (p.utrNumber && p.utrNumber.trim() !== '') return true;
  return Date.now() - p.timestamp > PAYMENT_VISIBILITY_GRACE_MS;
}

interface OrdersScreenProps {"""
),
(
r"""    const data = await fetchPaymentRequests();
    const userReqs = data.filter((r) => r.userMemberId === currentMemberId);
    setPaymentRequests(userReqs);
    setLoadingPayments(false);
  };

  useEffect(() => {
    loadPayments();
    const unsub = subscribeToPaymentRequests((allReqs) => {
      const userReqs = allReqs.filter((r) => r.userMemberId === currentMemberId);
      setPaymentRequests(userReqs);
    });""",
r"""    const data = await fetchPaymentRequests();
    const userReqs = data.filter((r) => r.userMemberId === currentMemberId && isVisiblePaymentRequest(r));
    setPaymentRequests(userReqs);
    setLoadingPayments(false);
  };

  useEffect(() => {
    loadPayments();
    const unsub = subscribeToPaymentRequests((allReqs) => {
      const userReqs = allReqs.filter((r) => r.userMemberId === currentMemberId && isVisiblePaymentRequest(r));
      setPaymentRequests(userReqs);
    });"""
),
])


# ============================================================
# 2. src/components/Admin/AdminPayment.tsx — same grace-period hide
#    in the admin's default payment-requests list/count.
# ============================================================
apply("src/components/Admin/AdminPayment.tsx", [
(
r"""import { actionPaymentRequest, fetchPaymentRequests, subscribeToPaymentRequests } from '../../utils/storage';

interface AdminPaymentProps {""",
r"""import { actionPaymentRequest, fetchPaymentRequests, subscribeToPaymentRequests } from '../../utils/storage';

// A brand-new PENDING request (just reserved the instant a user clicked "Buy Now", no
// UTR submitted yet) is hidden from the default list for its first few minutes, so the
// panel doesn't fill up with entries for people who were just browsing the QR screen and
// never actually paid. If it's still PENDING after this grace period, or a UTR gets
// manually submitted, it becomes visible right away so it gets real attention.
const PAYMENT_VISIBILITY_GRACE_MS = 6 * 60 * 1000;
function isVisiblePaymentRequest(p: PaymentRequest): boolean {
  if (p.status !== 'PENDING') return true;
  if (p.utrNumber && p.utrNumber.trim() !== '') return true;
  return Date.now() - p.timestamp > PAYMENT_VISIBILITY_GRACE_MS;
}

interface AdminPaymentProps {"""
),
(
r"""  const filteredRequests = requests.filter(r => {
    const matchesFilter = filterStatus === 'ALL' || r.status === filterStatus;
    const matchesQuery = !searchQuery || 
      r.userMemberId.includes(searchQuery) || 
      r.utrNumber.includes(searchQuery) ||
      (r.userName && r.userName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesQuery;
  });

  const pendingCount = requests.filter(r => r.status === 'PENDING').length;""",
r"""  const filteredRequests = requests.filter(r => {
    if (!isVisiblePaymentRequest(r)) return false;
    const matchesFilter = filterStatus === 'ALL' || r.status === filterStatus;
    const matchesQuery = !searchQuery ||
      r.userMemberId.includes(searchQuery) ||
      r.utrNumber.includes(searchQuery) ||
      (r.userName && r.userName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesQuery;
  });

  const pendingCount = requests.filter(r => r.status === 'PENDING' && isVisiblePaymentRequest(r)).length;"""
),
])

print("\nAll files patched successfully. Ab 'npm run build' chalao aur deploy karo.")
