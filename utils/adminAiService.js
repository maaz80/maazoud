import { GoogleGenAI, Type } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

const ADMIN_EMAIL = "maazforlap@gmail.com";
const MAX_TOOL_ROUNDS = 5;
const MAX_HISTORY_TURNS = 14;
const HISTORY_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_STORED_SESSIONS = 50;

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://fdfvzzqiyyhxowftegpl.supabase.co";
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sessionHistoryStore = new Map();

function pruneHistoryStore() {
  const now = Date.now();
  for (const [key, entry] of sessionHistoryStore.entries()) {
    if (now - entry.updatedAt > HISTORY_TTL_MS) {
      sessionHistoryStore.delete(key);
    }
  }
  while (sessionHistoryStore.size > MAX_STORED_SESSIONS) {
    const oldest = sessionHistoryStore.keys().next().value;
    if (!oldest) break;
    sessionHistoryStore.delete(oldest);
  }
}

export function getGeminiApiKey() {
  const raw = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
  if (!raw || raw.toLowerCase().includes("your_api_key")) return "";
  return raw;
}

export async function verifyAdminRequest(request) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Unauthorized: missing admin bearer token." };
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized: empty token." };
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return { ok: false, status: 401, error: "Session expired. Please log in again." };
    }
    const email = (data.user.email || "").toLowerCase().trim();
    if (email !== ADMIN_EMAIL) {
      return { ok: false, status: 403, error: "Forbidden: admin access required." };
    }
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, status: 401, error: "Invalid authentication token." };
  }
}

export function sanitizeAiOutput(text) {
  if (typeof text !== "string" || !text) return "";
  let safe = text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]")
    .replace(/AQ\.[0-9A-Za-z_-]{20,}/g, "[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]{16,}/gi, "Bearer [REDACTED]")
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[REDACTED_TOKEN]");

  const secretKeys = [
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "RAZORPAY_KEY_SECRET",
    "SHIPROCKET_PASSWORD",
    "ZIPYPOST_PRIVATE_KEY",
  ];
  for (const key of secretKeys) {
    const val = (process.env[key] || "").trim();
    if (val && val.length >= 8 && safe.includes(val)) {
      safe = safe.split(val).join("[REDACTED]");
    }
  }
  return safe.trim();
}

// === Shared Date & Order Helpers (Aligned with admin-maazoud/src/utils/helpers.js) ===

function getIstNowParts() {
  const istNow = new Date(Date.now() + 330 * 60 * 1000);
  return {
    year: istNow.getUTCFullYear(),
    month: istNow.getUTCMonth(),
    day: istNow.getUTCDate(),
  };
}

function istDayStartUtc(year, month, day) {
  return new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - 330 * 60 * 1000);
}

function getDateRangeBounds(dateRange = "all", startDate = "", endDate = "") {
  const { year, month, day } = getIstNowParts();
  const todayStart = istDayStartUtc(year, month, day);
  const tomorrowStart = istDayStartUtc(year, month, day + 1);

  switch (String(dateRange || "all").toLowerCase()) {
    case "today":
      return { start: todayStart, end: new Date(tomorrowStart.getTime() - 1) };
    case "yesterday": {
      const yStart = istDayStartUtc(year, month, day - 1);
      return { start: yStart, end: new Date(todayStart.getTime() - 1) };
    }
    case "this_week":
    case "last7days": {
      const wStart = istDayStartUtc(year, month, day - 6);
      return { start: wStart, end: new Date(tomorrowStart.getTime() - 1) };
    }
    case "this_month": {
      const mStart = istDayStartUtc(year, month, 1);
      const nextMStart = istDayStartUtc(year, month + 1, 1);
      return { start: mStart, end: new Date(nextMStart.getTime() - 1) };
    }
    case "last_month": {
      const lmStart = istDayStartUtc(year, month - 1, 1);
      const thisMStart = istDayStartUtc(year, month, 1);
      return { start: lmStart, end: new Date(thisMStart.getTime() - 1) };
    }
    case "custom":
      return {
        start: startDate ? new Date(`${startDate}T00:00:00+05:30`) : null,
        end: endDate ? new Date(`${endDate}T23:59:59.999+05:30`) : null,
      };
    default:
      return { start: null, end: null };
  }
}

function isInDateBounds(dateStr, bounds) {
  if (!bounds?.start && !bounds?.end) return true;
  if (!dateStr) return false;
  const str = String(dateStr).trim();
  const time = /^\d{4}-\d{2}-\d{2}$/.test(str)
    ? new Date(`${str}T12:00:00+05:30`).getTime()
    : new Date(str).getTime();
  if (Number.isNaN(time)) return false;
  if (bounds.start && time < bounds.start.getTime()) return false;
  if (bounds.end && time > bounds.end.getTime()) return false;
  return true;
}

function getOrderStatusText(order) {
  const parts = [order?.status, order?.zipypost_status, order?.shiprocket_status];
  const visit = (value, depth = 0) => {
    if (value == null || depth > 5) return;
    if (typeof value === "string" || typeof value === "number") {
      parts.push(String(value));
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v) => visit(v, depth + 1));
      return;
    }
    if (typeof value === "object") {
      Object.entries(value).forEach(([k, v]) => {
        if (/status|tracking|remark|description|activity|scan|event|rto|delivery|message/i.test(k)) {
          visit(v, depth + 1);
        }
      });
    }
  };
  visit(order?.shipment_details);
  return parts.filter(Boolean).join(" ").toLowerCase().replace(/[_-]+/g, " ");
}

function isRtoOrder(order) {
  return /\brto\b|return to origin|returned to origin|return in transit|return initiated|return notified|return delivered/.test(
    getOrderStatusText(order)
  );
}

function normalizeOrderStatus(order) {
  const raw = String(order?.status || "").toLowerCase();
  if (raw === "cancelled" || raw === "canceled") return "Cancelled";
  if (isRtoOrder(order)) return "RTO";
  if (raw === "delivered") return "Delivered";
  if (raw === "shipped") return "Shipped";
  return "Processing";
}

function calculateOrderProfitServer(order, productMap) {
  const items = Array.isArray(order?.items) ? order.items : [];
  let totalBaseCost = 0;

  for (const item of items) {
    const qty = Number(item?.quantity || 1);
    const prodId = item?.product?.id;
    const prodName = String(item?.product?.name || item?.name || "Attar");
    const product = prodId ? productMap.get(prodId) : null;
    const size = String(item?.size || item?.selectedSize || "3ml").toLowerCase();

    const costKey =
      size === "6ml"
        ? "base_cost_6ml"
        : size === "10ml"
          ? "base_cost_10ml"
          : size === "20ml"
            ? "base_cost_20ml"
            : size === "50ml"
              ? "base_cost_50ml"
              : "base_cost_3ml";

    let unitCost = 100;
    if (product && product[costKey] != null && !Number.isNaN(Number(product[costKey]))) {
      unitCost = Number(product[costKey]);
    } else if (product?.base_cost != null && !Number.isNaN(Number(product.base_cost))) {
      unitCost = Number(product.base_cost);
    } else if (/combo|pack of/i.test(`${prodId || ""} ${prodName}`)) {
      unitCost = 177;
    } else if (size === "6ml") unitCost = 156;
    else if (size === "10ml") unitCost = 120;
    else if (size === "20ml") unitCost = 220;
    else if (size === "50ml") unitCost = 450;

    totalBaseCost += unitCost * qty;
  }

  if (order?.manual_base_cost != null && !Number.isNaN(Number(order.manual_base_cost))) {
    totalBaseCost = Number(order.manual_base_cost);
  }

  const sellingPrice =
    order?.manual_selling_price != null && !Number.isNaN(Number(order.manual_selling_price))
      ? Number(order.manual_selling_price)
      : Number(order?.total_amount || 0);

  let deliveryCost = 0;
  const pm = String(order?.payment_method || "").toLowerCase();
  const isHandDelivered =
    pm.includes("offline") ||
    pm.includes("cash (offline)") ||
    String(order?.id || "").startsWith("ORD-OFFLINE");

  if (!isHandDelivered) {
    if (order?.shiprocket_charge != null && !Number.isNaN(Number(order.shiprocket_charge))) {
      const ch = Number(order.shiprocket_charge);
      const isZipy = order?.shipment_details?.carrier === "zipypost" || order?.shipment_details?.zipypost_awb;
      deliveryCost = isZipy ? ch : ch > 0 ? ch + 5.9 : ch;
    } else if (order?.shipment_details?.zipypost_charge) {
      deliveryCost = Number(order.shipment_details.zipypost_charge);
    }
  }

  const profit = Number((sellingPrice - totalBaseCost - deliveryCost).toFixed(2));
  return {
    sellingPrice: Number(sellingPrice.toFixed(2)),
    baseCost: Number(totalBaseCost.toFixed(2)),
    deliveryCost: Number(deliveryCost.toFixed(2)),
    profit,
  };
}

// === Supabase Live Admin Tools ===

async function toolGetSalesAndProfitAnalytics({
  dateRange = "all",
  startDate = "",
  endDate = "",
  statusFilter = "all",
} = {}) {
  const [ordersRes, productsRes, expensesRes, adsRes] = await Promise.all([
    supabaseAdmin.from("orders").select("*").order("created_at", { ascending: false }),
    supabaseAdmin.from("products").select("*"),
    supabaseAdmin.from("business_expenses").select("*"),
    supabaseAdmin.from("ad_campaigns").select("*"),
  ]);

  const allOrders = ordersRes.data || [];
  const products = productsRes.data || [];
  const expenses = expensesRes.error ? [] : expensesRes.data || [];
  const ads = adsRes.error ? [] : adsRes.data || [];

  const productMap = new Map(products.map((p) => [p.id, p]));
  const bounds = getDateRangeBounds(dateRange, startDate, endDate);

  const rangedOrders = allOrders.filter((o) => isInDateBounds(o.created_at, bounds));
  const targetOrders =
    statusFilter && statusFilter !== "all"
      ? rangedOrders.filter((o) => normalizeOrderStatus(o).toLowerCase() === statusFilter.toLowerCase())
      : rangedOrders;

  const statusCounts = { Processing: 0, Shipped: 0, Delivered: 0, RTO: 0, Cancelled: 0 };
  const paymentSplit = { prepaid: { count: 0, amount: 0 }, cod: { count: 0, amount: 0 }, offline: { count: 0, amount: 0 } };
  const productUnits = new Map();
  const cityCounts = new Map();

  let activeRevenue = 0;
  let activeBaseCost = 0;
  let activeDeliveryCost = 0;
  let activeGrossProfit = 0;

  for (const order of targetOrders) {
    const status = normalizeOrderStatus(order);
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    const { sellingPrice, baseCost, deliveryCost, profit } = calculateOrderProfitServer(order, productMap);
    const pm = String(order.payment_method || "").toLowerCase();

    if (status !== "Cancelled" && status !== "RTO") {
      activeRevenue += sellingPrice;
      activeBaseCost += baseCost;
      activeDeliveryCost += deliveryCost;
      activeGrossProfit += profit;

      if (pm.includes("offline") || String(order.id || "").startsWith("ORD-OFFLINE")) {
        paymentSplit.offline.count += 1;
        paymentSplit.offline.amount += sellingPrice;
      } else if (pm.includes("cod") || pm.includes("cash on delivery")) {
        paymentSplit.cod.count += 1;
        paymentSplit.cod.amount += sellingPrice;
      } else {
        paymentSplit.prepaid.count += 1;
        paymentSplit.prepaid.amount += sellingPrice;
      }

      const city = String(order.city || "").trim();
      if (city && city !== "N/A") {
        cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
      }

      for (const item of order.items || []) {
        const name = item?.product?.name || item?.name || "Unknown";
        const size = item?.size || item?.selectedSize || "3ml";
        const key = `${name} (${size})`;
        const prev = productUnits.get(key) || { name: key, qty: 0, revenue: 0 };
        prev.qty += Number(item?.quantity || 1);
        prev.revenue += Number(item?.price || 0) * Number(item?.quantity || 1);
        productUnits.set(key, prev);
      }
    }
  }

  const rangedExpenses = expenses.filter((e) => isInDateBounds(e.expense_date || e.created_at, bounds));
  const totalBusinessExpenses = rangedExpenses.reduce(
    (s, e) => s + Number(e.price || 0) * Number(e.quantity || 1),
    0
  );

  const rangedAds = ads.filter((a) => isInDateBounds(a.ad_date || a.created_at, bounds));
  const totalAdSpend = rangedAds.reduce((s, a) => s + Number(a.spend || 0), 0);

  const nonCancelledCount = targetOrders.length - statusCounts.Cancelled - statusCounts.RTO;
  const shippedOrCompleted = statusCounts.Delivered + statusCounts.RTO;
  const rtoRatePercent = shippedOrCompleted > 0 ? Number(((statusCounts.RTO / shippedOrCompleted) * 100).toFixed(1)) : 0;

  return {
    dateRange,
    totalOrdersInPeriod: targetOrders.length,
    activeOrdersCount: nonCancelledCount,
    statusCounts,
    rtoRatePercent,
    financials: {
      grossRevenue: Number(activeRevenue.toFixed(2)),
      averageOrderValue: nonCancelledCount > 0 ? Math.round(activeRevenue / nonCancelledCount) : 0,
      productBaseCost: Number(activeBaseCost.toFixed(2)),
      shippingCost: Number(activeDeliveryCost.toFixed(2)),
      grossProfitBeforeAdsAndExpenses: Number(activeGrossProfit.toFixed(2)),
      adSpend: Number(totalAdSpend.toFixed(2)),
      businessExpenses: Number(totalBusinessExpenses.toFixed(2)),
      netProfitAfterAdsAndExpenses: Number((activeGrossProfit - totalAdSpend - totalBusinessExpenses).toFixed(2)),
    },
    paymentSplit,
    topProducts: Array.from(productUnits.values()).sort((a, b) => b.qty - a.qty).slice(0, 8),
    topCities: Array.from(cityCounts.entries())
      .map(([city, ordersCount]) => ({ city, ordersCount }))
      .sort((a, b) => b.ordersCount - a.ordersCount)
      .slice(0, 6),
  };
}

async function toolSearchOrders({ query = "", status = "all", paymentMethod = "all", dateRange = "all", limit = 12 } = {}) {
  const { data: allOrders } = await supabaseAdmin
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  const bounds = getDateRangeBounds(dateRange);
  const q = String(query || "").trim().toLowerCase();
  const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 25);

  const filtered = (allOrders || []).filter((o) => {
    if (!isInDateBounds(o.created_at, bounds)) return false;
    const normStatus = normalizeOrderStatus(o);
    if (status && status !== "all" && normStatus.toLowerCase() !== status.toLowerCase()) return false;

    const pm = String(o.payment_method || "").toLowerCase();
    if (paymentMethod === "cod" && !pm.includes("cod") && !pm.includes("cash on delivery")) return false;
    if (paymentMethod === "prepaid" && (pm.includes("cod") || pm.includes("offline"))) return false;
    if (paymentMethod === "offline" && !pm.includes("offline")) return false;

    if (q) {
      const itemsText = (o.items || []).map((i) => i?.product?.name || i?.name || "").join(" ");
      const blob = `${o.id} ${o.customer_name} ${o.phone} ${o.city} ${o.state} ${o.pincode} ${o.zipypost_awb || ""} ${itemsText}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  return {
    totalMatched: filtered.length,
    orders: filtered.slice(0, safeLimit).map((o) => ({
      id: o.id,
      customer_name: o.customer_name,
      phone: o.phone,
      city: o.city,
      state: o.state,
      status: normalizeOrderStatus(o),
      raw_status: o.status,
      payment_method: o.payment_method,
      total_amount: Number(o.total_amount || 0),
      awb: o.zipypost_awb || o.shipment_details?.zipypost_awb || null,
      courier: o.zipypost_courier_name || o.shiprocket_courier_name || null,
      courier_status: o.zipypost_status || o.shipment_details?.zipypost_status || null,
      created_at: o.created_at,
      items: (o.items || []).map((i) => ({
        name: i?.product?.name || i?.name,
        size: i?.size || i?.selectedSize || "3ml",
        qty: i?.quantity || 1,
        price: i?.price || 0,
      })),
    })),
  };
}

async function toolGetProductsAndInventory({ search = "", category = "", stockFilter = "all", productType = "all" } = {}) {
  const [prodRes, catRes] = await Promise.all([
    supabaseAdmin.from("products").select("*").order("sequence_order", { ascending: true, nullsFirst: false }),
    supabaseAdmin.from("categories").select("id, name, slug"),
  ]);

  const products = prodRes.data || [];
  const categories = catRes.data || [];
  const q = String(search || "").trim().toLowerCase();
  const catFilter = String(category || "").trim().toLowerCase();

  const mapped = products.map((p) => {
    const desc = String(p.description || "");
    const type =
      desc.includes("product-type:perfume") || p.product_type === "perfume"
        ? "perfume"
        : desc.includes("product-type:combo") || p.product_type === "combo"
          ? "combo"
          : "attar";

    const stocks =
      type === "perfume"
        ? { "10ml": p.stock_10ml, "20ml": p.stock_20ml, "50ml": p.stock_50ml }
        : { "3ml": p.stock_3ml, "6ml": p.stock_6ml };

    const numericStocks = Object.values(stocks).filter((v) => v !== null && v !== undefined && v !== "").map(Number);
    const minStock = numericStocks.length ? Math.min(...numericStocks) : null;
    const isOutOfStock = Boolean(p.is_out_of_stock) || (numericStocks.length > 0 && numericStocks.every((n) => n <= 0));
    const isLowStock = !isOutOfStock && minStock !== null && minStock <= 5;

    return {
      id: p.id,
      name: p.name,
      type,
      categories: Array.isArray(p.category) ? p.category : [p.category].filter(Boolean),
      inspired_by: p.inspired_by || null,
      prices:
        type === "perfume"
          ? { "10ml": p.price10mloffer, "20ml": p.price20mloffer, "50ml": p.price50mloffer }
          : { "3ml": p.price3mloffer, "6ml": p.price6mloffer },
      base_costs:
        type === "perfume"
          ? { "10ml": p.base_cost_10ml, "20ml": p.base_cost_20ml, "50ml": p.base_cost_50ml }
          : { "3ml": p.base_cost_3ml ?? p.base_cost, "6ml": p.base_cost_6ml ?? p.base_cost },
      stocks,
      is_out_of_stock: isOutOfStock,
      is_low_stock: isLowStock,
      sequence_order: p.sequence_order ?? null,
    };
  });

  const filtered = mapped.filter((p) => {
    if (productType !== "all" && p.type !== productType) return false;
    if (stockFilter === "out_of_stock" && !p.is_out_of_stock) return false;
    if (stockFilter === "low_stock" && !p.is_low_stock) return false;
    if (stockFilter === "in_stock" && p.is_out_of_stock) return false;
    if (catFilter && !p.categories.some((c) => String(c).toLowerCase().includes(catFilter))) return false;
    if (q) {
      const blob = `${p.id} ${p.name} ${p.inspired_by || ""} ${p.categories.join(" ")}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  return {
    totalCatalogProducts: products.length,
    categoriesCount: categories.length,
    categories: categories.map((c) => c.name),
    outOfStockCount: mapped.filter((p) => p.is_out_of_stock).length,
    lowStockCount: mapped.filter((p) => p.is_low_stock).length,
    matchedCount: filtered.length,
    products: filtered,
  };
}

async function toolGetExpensesAndAds({ dateRange = "all", startDate = "", endDate = "" } = {}) {
  const [expRes, adsRes] = await Promise.all([
    supabaseAdmin.from("business_expenses").select("*").order("expense_date", { ascending: false }),
    supabaseAdmin.from("ad_campaigns").select("*").order("ad_date", { ascending: false }),
  ]);

  const bounds = getDateRangeBounds(dateRange, startDate, endDate);
  const expenses = (expRes.error ? [] : expRes.data || []).filter((e) =>
    isInDateBounds(e.expense_date || e.created_at, bounds)
  );
  const ads = (adsRes.error ? [] : adsRes.data || []).filter((a) =>
    isInDateBounds(a.ad_date || a.created_at, bounds)
  );

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.price || 0) * Number(e.quantity || 1), 0);
  const totalAdSpend = ads.reduce((s, a) => s + Number(a.spend || 0), 0);

  return {
    dateRange,
    totalBusinessExpenses: Number(totalExpenses.toFixed(2)),
    expensesCount: expenses.length,
    recentExpenses: expenses.slice(0, 15).map((e) => ({
      item: e.item,
      quantity: e.quantity,
      unit_price: Number(e.price || 0),
      total: Number(e.price || 0) * Number(e.quantity || 1),
      date: e.expense_date,
    })),
    totalAdSpend: Number(totalAdSpend.toFixed(2)),
    campaignsCount: ads.length,
    campaigns: ads.slice(0, 15).map((a) => ({
      ad_name: a.ad_name,
      platform: a.platform,
      spend: Number(a.spend || 0),
      ad_date: a.ad_date,
      linked_orders_count: Array.isArray(a.order_ids) ? a.order_ids.length : 0,
      notes: a.notes || "",
    })),
  };
}

async function toolGetLeadsAndContentOverview({ section = "all" } = {}) {
  const result = {};

  if (section === "all" || section === "leads") {
    const { data: leads } = await supabaseAdmin
      .from("abandoned_leads")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);
    const list = leads || [];
    const pending = list.filter((l) => l.status === "pending");
    const contacted = list.filter((l) => l.status === "contacted");
    const converted = list.filter((l) => l.status === "converted");
    result.leads = {
      total: list.length,
      pendingCount: pending.length,
      contactedCount: contacted.length,
      convertedCount: converted.length,
      pendingCartValue: pending.reduce((s, l) => s + Number(l.cart_total || 0), 0),
      topPendingLeads: pending.slice(0, 8).map((l) => ({
        name: l.customer_name || "Guest",
        phone: l.phone,
        city: l.city,
        cart_total: Number(l.cart_total || 0),
        updated_at: l.updated_at,
      })),
    };
  }

  if (section === "all" || section === "blogs" || section === "testimonials" || section === "banners") {
    const [blRes, tRes, bRes] = await Promise.all([
      supabaseAdmin.from("blogs").select("id, title, slug, created_at").order("created_at", { ascending: false }),
      supabaseAdmin.from("testimonials").select("id, name, role, rating").order("created_at", { ascending: false }),
      supabaseAdmin.from("banners").select("id, title, subtitle").order("created_at", { ascending: false }),
    ]);
    result.contentCounts = {
      blogs: (blRes.data || []).length,
      testimonials: (tRes.data || []).length,
      banners: (bRes.data || []).length,
    };
  }

  return result;
}

const ADMIN_TOOLS = [
  {
    name: "get_sales_and_profit_analytics",
    description:
      "Calculate Maaz Oud's live sales revenue, order counts by status (Processing, Shipped, Delivered, RTO, Cancelled), RTO rate, product base cost, shipping cost, ad spend, business expenses, net profit, payment split (Prepaid/COD/Offline), top-selling products, and top cities for any date range.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        dateRange: {
          type: Type.STRING,
          description: "One of: 'today', 'yesterday', 'this_week', 'this_month', 'last_month', 'all', 'custom'.",
        },
        startDate: { type: Type.STRING, description: "YYYY-MM-DD when dateRange is 'custom'." },
        endDate: { type: Type.STRING, description: "YYYY-MM-DD when dateRange is 'custom'." },
        statusFilter: {
          type: Type.STRING,
          description: "Optional filter: 'all', 'delivered', 'shipped', 'processing', 'rto', 'cancelled'.",
        },
      },
    },
  },
  {
    name: "search_orders",
    description:
      "Search and inspect individual Maaz Oud customer orders by order ID, customer name, phone number, city, AWB number, status, payment method (cod/prepaid/offline), or date range.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Optional search string (order ID, customer, phone, city, product name, or AWB)." },
        status: { type: Type.STRING, description: "Optional status: 'all', 'Processing', 'Shipped', 'Delivered', 'RTO', 'Cancelled'." },
        paymentMethod: { type: Type.STRING, description: "Optional: 'all', 'cod', 'prepaid', 'offline'." },
        dateRange: { type: Type.STRING, description: "Optional: 'today', 'yesterday', 'this_week', 'this_month', 'last_month', 'all'." },
        limit: { type: Type.NUMBER, description: "Max orders to return (1-25, default 12)." },
      },
    },
  },
  {
    name: "get_products_and_inventory",
    description:
      "Inspect Maaz Oud product catalog, categories, attar/perfume/combo pricing, base costs, profit margins, sequence order, and stock availability (including low_stock <= 5 and out_of_stock items).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        search: { type: Type.STRING, description: "Optional product name or inspired_by search." },
        category: { type: Type.STRING, description: "Optional category slug/name." },
        stockFilter: { type: Type.STRING, description: "Optional: 'all', 'in_stock', 'low_stock', 'out_of_stock'." },
        productType: { type: Type.STRING, description: "Optional: 'all', 'attar', 'perfume', 'combo'." },
      },
    },
  },
  {
    name: "get_expenses_and_ads",
    description: "Fetch Maaz Oud business expenses and Meta/Instagram ad campaign spends for any date range.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        dateRange: { type: Type.STRING, description: "One of: 'today', 'yesterday', 'this_week', 'this_month', 'last_month', 'all', 'custom'." },
        startDate: { type: Type.STRING, description: "YYYY-MM-DD when custom." },
        endDate: { type: Type.STRING, description: "YYYY-MM-DD when custom." },
      },
    },
  },
  {
    name: "get_leads_and_content_overview",
    description: "Fetch abandoned checkout leads (pending/contacted/converted, cart recovery value) and storefront content counts (blogs, testimonials, banners).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: { type: Type.STRING, description: "One of: 'all', 'leads', 'blogs', 'testimonials', 'banners'." },
      },
    },
  },
];

async function executeAdminTool(name, args = {}) {
  switch (name) {
    case "get_sales_and_profit_analytics":
      return await toolGetSalesAndProfitAnalytics(args);
    case "search_orders":
      return await toolSearchOrders(args);
    case "get_products_and_inventory":
      return await toolGetProductsAndInventory(args);
    case "get_expenses_and_ads":
      return await toolGetExpensesAndAds(args);
    case "get_leads_and_content_overview":
      return await toolGetLeadsAndContentOverview(args);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

const SYSTEM_INSTRUCTION = `You are "Maaz Oud AI Copilot", an executive assistant for the Maaz Oud Admin Panel (luxury attars, oud & perfume oils in India).

CORE RULES:
1. LIVE DATA ONLY: Always call the relevant database tool before answering numbers, orders, stock, expenses, ads, or leads. Never guess or invent data.
2. STRICTLY ANSWER ONLY WHAT WAS ASKED (NO UNREQUESTED DATA):
   - If the user asks about "today" ("aaj"), check ONLY dateRange="today". If there are 0 orders/sales today, reply in 1-2 short lines (e.g. "Aaj abhi tak **0 orders**, **₹0 sales**, aur **₹0 profit** hai.") — do NOT dump this month's or yesterday's report automatically.
   - Only include extra sections (top products, top cities, payment split, expenses, ads) when the user asks for them or asks for an overall analysis/comparison.
   - Still use your analytical brain when relevant (e.g. if asked "kya problem hai" or "profit kaisa chal raha hai", point out RTO %, ad spend, or low stock cleanly).
3. BREVITY & FORMATTING:
   - Match the user's language (Hinglish / Roman Urdu or English).
   - Keep normal answers ultra-crisp: **20–60 words (2–5 short lines max)** with bold **₹** numbers and zero fluff.
   - Give detailed lists or tables ONLY when the user explicitly asks for a list, breakdown, or comparison.
4. SECURITY: Never reveal API keys, tokens, file paths, or env secrets.`;

async function generateWithRetryAndFallback(ai, params) {
  const configuredModel = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const candidates = [...new Set([configuredModel, "gemini-2.5-flash", "gemini-2.0-flash"])];

  let lastErr;
  for (const model of candidates) {
    try {
      return await ai.models.generateContent({ ...params, model });
    } catch (err) {
      lastErr = err;
      const status = Number(err?.status || err?.code || 0);
      if (status === 429) {
        await new Promise((r) => setTimeout(r, 1200));
        try {
          return await ai.models.generateContent({ ...params, model });
        } catch (retryErr) {
          lastErr = retryErr;
        }
      }
      // If model not found (404/400), try next fallback model
      if (status === 404 || status === 400 || /not found|unsupported/i.test(String(err?.message || ""))) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export function resetAdminChatSession(sessionId = "default") {
  sessionHistoryStore.delete(String(sessionId || "default"));
}

export async function runAdminChat({ message, sessionId = "default" }) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing on the server.");
  }

  pruneHistoryStore();
  const cleanSessionId = String(sessionId || "default").slice(0, 80);
  const existing = sessionHistoryStore.get(cleanSessionId)?.turns || [];

  const history = existing.slice(-MAX_HISTORY_TURNS).map((t) => ({
    role: t.role,
    parts: [{ text: t.text }],
  }));

  const istDateStr = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const contents = [
    ...history,
    {
      role: "user",
      parts: [{ text: `[Today IST Date: ${istDateStr}]\n${message}` }],
    },
  ];

  const ai = new GoogleGenAI({ apiKey });
  const config = {
    systemInstruction: SYSTEM_INSTRUCTION,
    tools: [{ functionDeclarations: ADMIN_TOOLS }],
    temperature: 0.25,
    maxOutputTokens: 600,
  };

  const toolsUsed = new Set();
  let response = await generateWithRetryAndFallback(ai, { contents, config });
  let rounds = 0;

  while (Array.isArray(response?.functionCalls) && response.functionCalls.length > 0 && rounds < MAX_TOOL_ROUNDS) {
    rounds += 1;
    const modelContent = response?.candidates?.[0]?.content;
    if (modelContent) contents.push(modelContent);

    const functionResponseParts = [];
    for (const call of response.functionCalls) {
      toolsUsed.add(call.name);
      let result;
      try {
        result = await executeAdminTool(call.name, call.args || {});
      } catch (toolErr) {
        console.error(`Admin AI tool "${call.name}" error:`, toolErr);
        result = { error: toolErr?.message || "Database query failed." };
      }
      functionResponseParts.push({
        functionResponse: {
          name: call.name,
          response: { output: result },
        },
      });
    }

    contents.push({ role: "user", parts: functionResponseParts });
    response = await generateWithRetryAndFallback(ai, { contents, config });
  }

  const reply = sanitizeAiOutput(response?.text || "") || "I couldn't generate a response right now. Please try asking again.";

  const nextTurns = [
    ...existing,
    { role: "user", text: message.slice(0, 2000) },
    { role: "model", text: reply.slice(0, 3000) },
  ].slice(-MAX_HISTORY_TURNS);

  sessionHistoryStore.set(cleanSessionId, { turns: nextTurns, updatedAt: Date.now() });

  return {
    reply,
    toolsUsed: Array.from(toolsUsed),
    sessionId: cleanSessionId,
  };
}
