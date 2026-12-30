/**
 * Utilities for fragrance product types (Attar, Combo, Perfume),
 * variant sizes (3ml, 6ml, 10ml, 20ml, 50ml), prices, stock, and sequence ordering.
 */

export const COMBO_PRODUCT_MARKER = '<!-- product-type:combo -->';
export const PERFUME_PRODUCT_MARKER = '<!-- product-type:perfume -->';
const COMBO_BASE_SIZE_REGEX = /<!--\s*combo-base-size:\s*([\s\S]*?)\s*-->/i;

export const isComboProduct = (product) => {
  return String(product?.description || '').includes(COMBO_PRODUCT_MARKER) || product?.product_type === 'combo';
};

export const getComboBaseSize = (product, fallback = '3ml') => {
  if (!product) return fallback;
  if (product.base_size && String(product.base_size).trim()) {
    return String(product.base_size).trim();
  }
  const desc = String(product.description || '');
  const match = desc.match(COMBO_BASE_SIZE_REGEX);
  if (match && match[1] && match[1].trim()) {
    return match[1].trim();
  }
  return fallback;
};

export const isPerfumeProduct = (product) => {
  return String(product?.description || '').includes(PERFUME_PRODUCT_MARKER) ||
    product?.product_type === 'perfume' ||
    ((product?.price10mloffer != null || product?.price20mloffer != null || product?.price50mloffer != null) &&
      (product?.price3mloffer == null || Number(product?.price3mloffer) === 0));
};

export const getProductType = (product) => {
  if (isPerfumeProduct(product)) return 'perfume';
  if (isComboProduct(product)) return 'combo';
  return 'regular';
};

export const getAvailableSizes = (product) => {
  if (!product) return ["3ml", "6ml"];
  if (isPerfumeProduct(product)) {
    if (Array.isArray(product.available_sizes) && product.available_sizes.length > 0) {
      return product.available_sizes;
    }
    const sizes = [];
    if (product.price10mloffer != null && Number(product.price10mloffer) > 0) sizes.push("10ml");
    if (product.price20mloffer != null && Number(product.price20mloffer) > 0) sizes.push("20ml");
    if (product.price50mloffer != null && Number(product.price50mloffer) > 0) sizes.push("50ml");
    return sizes.length > 0 ? sizes : ["50ml"];
  }
  if (isComboProduct(product)) {
    return ["Combo"];
  }
  return ["3ml", "6ml"];
};

export const getSizePrice = (product, size) => {
  if (!product) return 0;
  const s = String(size || "").toLowerCase();
  if (s === "10ml") {
    return Number(product.price10mloffer || 0);
  }
  if (s === "20ml") {
    return Number(product.price20mloffer || 0);
  }
  if (s === "50ml") {
    return Number(product.price50mloffer || 0);
  }
  if (s === "6ml") {
    const p6 = Number(product.price6mloffer || 0);
    if (p6 > 0) return p6;
    const p3 = Number(product.price3mloffer || product.price || 0);
    return p3 > 0 ? Math.round(p3 * 1.8) : 0;
  }
  return Number(product.price3mloffer || product.price || 0);
};

export const getSizePrices = (product, size) => {
  if (!product) return { offer: 0, orig: 0 };
  const s = String(size || "").toLowerCase();
  if (s === "10ml") {
    const offer = Number(product.price10mloffer || 0);
    const orig = Number(product.price10mlorig || offer);
    return { offer, orig };
  }
  if (s === "20ml") {
    const offer = Number(product.price20mloffer || 0);
    const orig = Number(product.price20mlorig || offer);
    return { offer, orig };
  }
  if (s === "50ml") {
    const offer = Number(product.price50mloffer || 0);
    const orig = Number(product.price50mlorig || offer);
    return { offer, orig };
  }
  if (s === "6ml") {
    const offer = Number(product.price6mloffer || 0);
    const orig = Number(product.price6mlorig || (offer > 0 ? offer : 0));
    return { offer, orig };
  }
  const offer = Number(product.price3mloffer || product.price || 0);
  const orig = Number(product.price3mlorig || product.originalPrice || offer);
  return { offer, orig };
};

export const getSizeStock = (product, size) => {
  if (!product) return null;
  const s = String(size || "").toLowerCase();
  if (s === "10ml") return product.stock_10ml;
  if (s === "20ml") return product.stock_20ml;
  if (s === "50ml") return product.stock_50ml;
  if (s === "6ml") return product.stock_6ml;
  return product.stock_3ml;
};

export const isSizeOutOfStock = (product, size) => {
  if (!product) return false;
  if (Boolean(product.is_out_of_stock || product.in_stock === false)) return true;
  const s = String(size || "").toLowerCase();
  const stock = getSizeStock(product, s);
  if (stock != null && Number(stock) <= 0) return true;
  if (s === "10ml") return Boolean(product.is_out_of_stock_10ml || product.in_stock_10ml === false);
  if (s === "20ml") return Boolean(product.is_out_of_stock_20ml || product.in_stock_20ml === false);
  if (s === "50ml") return Boolean(product.is_out_of_stock_50ml || product.in_stock_50ml === false);
  if (s === "6ml") return Boolean(product.is_out_of_stock_6ml || product.in_stock_6ml === false);
  return Boolean(product.is_out_of_stock_3ml || product.in_stock_3ml === false);
};

export const getBaseCost = (product, size) => {
  if (!product) return 0;
  const s = String(size || '').toLowerCase();
  if (s === '10ml') return product.base_cost_10ml ?? product.base_cost ?? 120;
  if (s === '20ml') return product.base_cost_20ml ?? product.base_cost ?? 220;
  if (s === '50ml') return product.base_cost_50ml ?? product.base_cost ?? 350;
  if (s === '6ml') return product.base_cost_6ml ?? product.base_cost ?? 156;
  return product.base_cost_3ml ?? product.base_cost ?? 100;
};

export const isProductFullyOutOfStock = (product) => {
  if (!product) return false;
  if (Boolean(product.is_out_of_stock || product.in_stock === false)) return true;
  const sizes = getAvailableSizes(product);
  if (sizes.length === 0 || (sizes.length === 1 && sizes[0] === 'Combo')) {
    return Boolean(product.is_out_of_stock || product.in_stock === false);
  }
  return sizes.every(size => isSizeOutOfStock(product, size));
};

function interleaveProducts(list) {
  const combos = [];
  const singles = [];
  list.forEach(p => {
    let categories = [];
    if (Array.isArray(p?.category)) {
      categories = p.category;
    } else if (typeof p?.category === 'string') {
      categories = p.category.split(',').map(c => c.trim());
    }
    if (categories.includes('combo-packs')) {
      combos.push(p);
    } else {
      singles.push(p);
    }
  });

  const result = [];
  let comboIdx = 0;
  let singleIdx = 0;
  while (singleIdx < singles.length || comboIdx < combos.length) {
    if (singleIdx < singles.length) {
      result.push(singles[singleIdx++]);
    }
    if (comboIdx < combos.length) {
      result.push(combos[comboIdx++]);
    }
    if (singleIdx < singles.length) {
      result.push(singles[singleIdx++]);
    }
  }
  return result;
}

export function sortProductsBySequence(items, { interleaveUnsequenced = false } = {}) {
  if (!items || !Array.isArray(items)) return [];

  const sequenced = [];
  const unsequenced = [];

  items.forEach(p => {
    const rawSeq = p?.sequence_order ?? p?.sequenceOrder;
    if (rawSeq !== null && rawSeq !== undefined && rawSeq !== '' && !isNaN(Number(rawSeq))) {
      sequenced.push({ ...p, _seq: Number(rawSeq) });
    } else {
      unsequenced.push(p);
    }
  });

  // Sort sequenced items strictly by sequence number ascending (1, 2, 3...)
  sequenced.sort((a, b) => {
    if (a._seq !== b._seq) return a._seq - b._seq;
    return new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime();
  });

  const cleanedSequenced = sequenced.map(({ _seq, ...rest }) => rest);

  if (unsequenced.length === 0) {
    return cleanedSequenced;
  }

  // Unsequenced items fallback to created_at DESC
  unsequenced.sort((a, b) => new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime());

  const processedUnsequenced = interleaveUnsequenced ? interleaveProducts(unsequenced) : unsequenced;

  return [...cleanedSequenced, ...processedUnsequenced];
}
