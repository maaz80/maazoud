"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../utils/supabase";
import { trackGAEvent } from "../utils/analytics";
import {
  sortProductsBySequence,
  isPerfumeProduct,
  getAvailableSizes,
  getSizePrice,
  getSizeStock,
  isSizeOutOfStock
} from "../utils/productHelper";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [user, setUser] = useState(null); // null means guest

  const [globalBanners, setGlobalBanners] = useState([]);
  const [globalCategories, setGlobalCategories] = useState([]);
  const [globalProducts, setGlobalProducts] = useState([]);
  const [bannersLoading, setBannersLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);

  const hydrateCatalog = ({ banners, categories, products } = {}) => {
    if (Array.isArray(banners) && banners.length > 0 && globalBanners.length === 0) {
      setGlobalBanners(banners);
    }
    if (Array.isArray(categories) && categories.length > 0 && globalCategories.length === 0) {
      setGlobalCategories(categories);
    }
    if (Array.isArray(products) && products.length > 0 && globalProducts.length === 0) {
      setGlobalProducts(products);
    }
  };

  const fetchGlobalBanners = async (force = false) => {
    if (globalBanners.length > 0 && !force) return globalBanners;
    setBannersLoading(true);
    try {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (data) setGlobalBanners(data);
      return data || [];
    } catch (e) {
      console.error("Error fetching banners:", e.message);
      return [];
    } finally {
      setBannersLoading(false);
    }
  };

  const fetchGlobalCategories = async (force = false) => {
    if (globalCategories.length > 0 && !force) return globalCategories;
    setCategoriesLoading(true);
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("name");
      if (error) throw error;
      if (data) setGlobalCategories(data);
      return data || [];
    } catch (e) {
      console.error("Error fetching categories:", e.message);
      return [];
    } finally {
      setCategoriesLoading(false);
    }
  };

  const fetchGlobalProducts = async (force = false) => {
    if (globalProducts.length > 0 && !force) return globalProducts;
    setProductsLoading(true);
    try {
      let { data, error } = await supabase
        .from("products")
        .select("*")
        .order("sequence_order", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false });

      if (error && error.message && error.message.includes("sequence_order")) {
        const fallback = await supabase
          .from("products")
          .select("*")
          .order("created_at", { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }
      if (error) throw error;

      let formatted = (data || []).map(p => {
        const availSizes = getAvailableSizes(p);
        const defaultSize = availSizes[0] || (isPerfumeProduct(p) ? '50ml' : '3ml');
        const offerPrice = getSizePrice(p, defaultSize);
        const origPrice = p[`price${defaultSize}orig`] || (p.price3mlorig && !isPerfumeProduct(p) ? p.price3mlorig : offerPrice);

        return {
          ...p,
          id: p.id,
          slug: p.id,
          price: offerPrice,
          originalPrice: origPrice,
          discount: origPrice > offerPrice 
            ? Math.round(((origPrice - offerPrice) / origPrice) * 100)
            : 0,
          size: defaultSize,
          category: p.category || "top-selling"
        };
      });

      const finalProducts = sortProductsBySequence(formatted, { interleaveUnsequenced: true });

      setGlobalProducts(finalProducts);
      return finalProducts;
    } catch (e) {
      console.error("Error fetching products:", e.message);
      return [];
    } finally {
      setProductsLoading(false);
    }
  };

  // Load orders from localStorage on mount, cart loading is managed in auth hook
  useEffect(() => {
    const savedOrders = localStorage.getItem("maazoud_orders");
    if (savedOrders) setOrders(JSON.parse(savedOrders));
  }, []);

  // Listen to Supabase auth state changes and sync user cart from DB
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          name: session.user.email.split("@")[0],
        });
        fetchAndMergeCart(session.user.id);
        syncGuestOrders(session.user.id).then(() => {
          fetchUserOrders(session.user.id);
        });
      } else {
        setUser(null);
        // Load guest cart from local storage if no user logged in
        const savedCart = localStorage.getItem("maazoud_cart");
        if (savedCart) setCart(JSON.parse(savedCart));
        fetchUserOrders(null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          name: session.user.email.split("@")[0],
        });
        fetchAndMergeCart(session.user.id);
        syncGuestOrders(session.user.id).then(() => {
          fetchUserOrders(session.user.id);
        });
      } else {
        setUser(null);
        setCart([]); // Clear cart state on logout
        setOrders([]);
        localStorage.removeItem("maazoud_cart");
        localStorage.removeItem("maazoud_orders");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch from DB and Merge local guest cart items on login
  const fetchAndMergeCart = async (userId) => {
    try {
      // 1. Read local guest items first and immediately clear from localStorage to prevent concurrent race condition loops
      const guestCartStr = localStorage.getItem("maazoud_cart");
      localStorage.removeItem("maazoud_cart"); // Clear immediately
      const guestCart = guestCartStr ? JSON.parse(guestCartStr) : [];

      // 2. Fetch user's cart items from DB
      const { data: dbItems, error } = await supabase
        .from("cart_items")
        .select("*, product:products(*)")
        .eq("user_id", userId);

      if (error) throw error;

      let mergedCart = (dbItems || []).map(item => {
        const p = item.product || {};
        const availSizes = getAvailableSizes(p);
        const defaultSize = item.selected_size || availSizes[0] || (isPerfumeProduct(p) ? '50ml' : '3ml');
        const offerPrice = getSizePrice(p, defaultSize);
        const origPrice = p[`price${defaultSize}orig`] || (p.price3mlorig && !isPerfumeProduct(p) ? p.price3mlorig : offerPrice);

        return {
          cartItemId: item.cart_item_id,
          product: {
            ...p,
            id: p.id,
            slug: p.id,
            price: offerPrice,
            originalPrice: origPrice,
            discount: origPrice > offerPrice 
              ? Math.round(((origPrice - offerPrice) / origPrice) * 100)
              : 0,
            size: defaultSize,
            category: p.category || "top-selling"
          },
          quantity: item.quantity,
          selectedSize: item.selected_size || defaultSize,
          price: item.price
        };
      });

      // Merge local guest items if present
      if (guestCart.length > 0) {
        for (const guestItem of guestCart) {
          const existingIndex = mergedCart.findIndex(item => item.cartItemId === guestItem.cartItemId);
          if (existingIndex > -1) {
            mergedCart[existingIndex].quantity += guestItem.quantity;
          } else {
            mergedCart.push(guestItem);
          }

          // Upload guest items to DB
          await supabase
            .from("cart_items")
            .upsert({
              user_id: userId,
              cart_item_id: guestItem.cartItemId,
              product_id: guestItem.product.id,
              quantity: existingIndex > -1 ? mergedCart[existingIndex].quantity : guestItem.quantity,
              selected_size: guestItem.selectedSize,
              price: guestItem.price
            }, { onConflict: "user_id,cart_item_id" });
        }
      }

      setCart(mergedCart);
    } catch (err) {
      console.error("Error fetching/merging cart:", err.message);
      // fallback
      const savedCart = localStorage.getItem("maazoud_cart");
      if (savedCart) setCart(JSON.parse(savedCart));
    }
  };

  const fetchUserOrders = async (userId) => {
    try {
      if (userId) {
        const { data: dbOrders, error } = await supabase
          .from("orders")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        
        // Ensure local orders from current session are safely merged without dropping anything
        const savedOrders = localStorage.getItem("maazoud_orders");
        const localOrders = savedOrders ? JSON.parse(savedOrders) : [];
        
        const ordersMap = new Map();
        (dbOrders || []).forEach(o => ordersMap.set(o.id, o));
        localOrders.forEach(o => {
          if (!ordersMap.has(o.id)) {
            ordersMap.set(o.id, o);
          }
        });

        const mergedOrders = Array.from(ordersMap.values()).sort((a, b) => {
          const dateA = new Date(a.created_at || a.date || 0).getTime();
          const dateB = new Date(b.created_at || b.date || 0).getTime();
          return dateB - dateA;
        });

        setOrders(mergedOrders);
        localStorage.setItem("maazoud_orders", JSON.stringify(mergedOrders));
      } else {
        const savedOrders = localStorage.getItem("maazoud_orders");
        if (savedOrders) {
          const localOrders = JSON.parse(savedOrders);
          const localOrderIds = localOrders.map(o => o.id).filter(Boolean);
          if (localOrderIds.length > 0) {
            const { data: dbOrders, error } = await supabase
              .from("orders")
              .select("*")
              .in("id", localOrderIds)
              .order("created_at", { ascending: false });

            if (error) throw error;
            if (dbOrders) {
              setOrders(dbOrders);
              localStorage.setItem("maazoud_orders", JSON.stringify(dbOrders));
            }
          }
        }
      }
    } catch (err) {
      console.error("Error loading user orders:", err.message);
    }
  };

  const syncGuestOrders = async (userId) => {
    try {
      const savedOrders = localStorage.getItem("maazoud_orders");
      if (!savedOrders) return;
      const localOrders = JSON.parse(savedOrders);
      const unlinkedOrderIds = localOrders
        .map(o => o.id)
        .filter(Boolean);

      if (unlinkedOrderIds.length > 0) {
        await fetch("/api/orders/sync-guest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: userId,
            orderIds: unlinkedOrderIds
          })
        });
      }
    } catch (err) {
      console.error("Error syncing guest orders on login:", err);
    }
  };

  const saveOrders = (newOrders) => {
    setOrders(newOrders);
    localStorage.setItem("maazoud_orders", JSON.stringify(newOrders));
  };

  const addToCart = async (product, quantity = 1, selectedSize = null, customPrice = null) => {
    const availSizes = getAvailableSizes(product);
    const defaultSize = availSizes[0] || (isPerfumeProduct(product) ? "50ml" : "3ml");
    const size = selectedSize || product.size || defaultSize;

    // Stock check
    const isVariantOOS = isSizeOutOfStock(product, size);
    const availableStock = getSizeStock(product, size);

    if (isVariantOOS) {
      alert(`Sorry, ${product.name} (${size}) is currently out of stock.`);
      return;
    }

    const existingIndex = cart.findIndex((item) => item.cartItemId === `${product.id}-${size}`);
    const requestedQuantity = (existingIndex > -1 ? cart[existingIndex].quantity : 0) + quantity;
    if (availableStock != null && requestedQuantity > Number(availableStock)) {
      alert(`Only ${availableStock} piece(s) of ${product.name} (${size}) are left.`);
      return;
    }

    const price = customPrice !== null ? customPrice : product.price;
    const cartItemId = `${product.id}-${size}`;

    let newCart = [...cart];
    if (existingIndex > -1) {
      newCart[existingIndex].quantity += quantity;
      newCart[existingIndex].product = product;
    } else {
      newCart.push({ cartItemId, product, quantity, selectedSize: size, price });
    }

    setCart(newCart);
    if (!user) {
      localStorage.setItem("maazoud_cart", JSON.stringify(newCart));
    }

    // Google Analytics Event Tracking
    trackGAEvent("add_to_cart", {
      currency: "INR",
      value: price * quantity,
      items: [{
        item_id: product.id,
        item_name: product.name,
        price: price,
        quantity: quantity
      }]
    });

    // Upload to database if logged in
    if (user?.id) {
      try {
        const { error } = await supabase
          .from("cart_items")
          .upsert({
            user_id: user.id,
            cart_item_id: cartItemId,
            product_id: product.id,
            quantity: existingIndex > -1 ? newCart[existingIndex].quantity : quantity,
            selected_size: size,
            price: price
          }, { onConflict: "user_id,cart_item_id" });
        if (error) throw error;
      } catch (err) {
        console.error("Error upserting cart item:", err.message);
      }
    }

    setIsCartOpen(true); // Open cart drawer on add
  };

  const triggerBuyNow = (product, quantity = 1, selectedSize = null, customPrice = null) => {
    addToCart(product, quantity, selectedSize, customPrice);
    setShowCheckout(true);
    setIsCartOpen(true);
  };

  const logoutUser = async () => {
    await supabase.auth.signOut();
  };

  const sendOtp = async (email) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email,
      options: {
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      }
    });
    if (error) throw error;
  };

  const verifyOtp = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email,
      token: token,
      type: "email",
    });
    if (error) throw error;
    return data;
  };

  const updateQuantity = async (cartItemId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }

    const cartItem = cart.find((item) => item.cartItemId === cartItemId);
    const availableStock = cartItem ? getSizeStock(cartItem.product, cartItem.selectedSize) : null;
    if (availableStock != null && quantity > Number(availableStock)) {
      alert(`Only ${availableStock} piece(s) of ${cartItem.product.name} (${cartItem.selectedSize}) are left.`);
      return;
    }

    const newCart = cart.map((item) =>
      item.cartItemId === cartItemId ? { ...item, quantity } : item
    );
    setCart(newCart);
    if (!user) {
      localStorage.setItem("maazoud_cart", JSON.stringify(newCart));
    }

    if (user?.id) {
      try {
        const { error } = await supabase
          .from("cart_items")
          .update({ quantity })
          .match({ user_id: user.id, cart_item_id: cartItemId });
        if (error) throw error;
      } catch (err) {
        console.error("Error updating cart quantity:", err.message);
      }
    }
  };

  const removeFromCart = async (cartItemId) => {
    const item = cart.find((i) => i.cartItemId === cartItemId);
    const newCart = cart.filter((i) => i.cartItemId !== cartItemId);
    setCart(newCart);
    if (!user) {
      localStorage.setItem("maazoud_cart", JSON.stringify(newCart));
    }

    // Google Analytics Event Tracking
    if (item) {
      trackGAEvent("remove_from_cart", {
        currency: "INR",
        value: item.price * item.quantity,
        items: [{
          item_id: item.product.id,
          item_name: item.product.name,
          price: item.price,
          quantity: item.quantity
        }]
      });
    }

    if (user?.id) {
      try {
        const { error } = await supabase
          .from("cart_items")
          .delete()
          .match({ user_id: user.id, cart_item_id: cartItemId });
        if (error) throw error;
      } catch (err) {
        console.error("Error removing cart item:", err.message);
      }
    }
  };

  const clearCart = async () => {
    setCart([]);
    localStorage.removeItem("maazoud_cart");

    if (user?.id) {
      try {
        const { error } = await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", user.id);
        if (error) throw error;
      } catch (err) {
        console.error("Error clearing cart items:", err.message);
      }
    }
  };

  const placeOrder = async (orderDetails) => {
    const formattedItems = cart.map(item => ({
      cartItemId: item.cartItemId,
      product: {
        id: item.product?.id || "unknown",
        name: item.product?.name || "Attar",
        image: item.product?.image || ""
      },
      quantity: item.quantity,
      selectedSize: item.selectedSize || "3ml",
      price: item.price
    }));

    // Try server API route first
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: orderDetails.name,
          phone: orderDetails.phone,
          address: orderDetails.address,
          city: orderDetails.city || "N/A",
          state: orderDetails.state || "N/A",
          pincode: orderDetails.pincode || "N/A",
          payment_method: orderDetails.paymentMethod || "Cash on Delivery (COD)",
          total_amount: orderDetails.totalAmount || cartTotal,
          items: formattedItems,
          user_id: user?.id || null,
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.orderId) {
        const newOrders = [data.order, ...orders];
        saveOrders(newOrders);
        await clearCart();
        return data.orderId;
      }
    } catch (apiErr) {
      console.warn("Direct API route unavailable, using direct Supabase insert:", apiErr);
    }

    // Direct fallback insert
    const orderId = "ORD-" + Math.floor(100000 + Math.random() * 900000);
    const orderPayload = {
      id: orderId,
      customer_name: orderDetails.name,
      phone: orderDetails.phone,
      address: orderDetails.address,
      city: orderDetails.city || "N/A",
      state: orderDetails.state || "N/A",
      pincode: orderDetails.pincode || "N/A",
      payment_method: orderDetails.paymentMethod || "Cash on Delivery (COD)",
      total_amount: orderDetails.totalAmount || cartTotal,
      status: "Processing",
      items: formattedItems,
      user_id: user?.id || null,
      created_at: new Date().toISOString()
    };

    const { error } = await supabase
      .from("orders")
      .insert([orderPayload]);

    if (error) {
      console.error("Error inserting order:", error.message);
      throw new Error("Failed to place order in database: " + error.message);
    }

    const newOrders = [orderPayload, ...orders];
    saveOrders(newOrders);
    await clearCart();
    return orderId;
  };

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  const deliveryCharge = cart.length > 0 ? 40 : 0;
  const cartTotal = cartSubtotal + deliveryCharge;

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        deliveryCharge,
        cartTotal,
        orders,
        isCartOpen,
        isOrdersOpen,
        isLoginOpen,
        showCheckout,
        user,
        setIsCartOpen,
        setIsOrdersOpen,
        setIsLoginOpen,
        setShowCheckout: (val) => {
          setShowCheckout(val);
        },
        setUser,
        addToCart,
        triggerBuyNow,
        logoutUser,
        sendOtp,
        verifyOtp,
        updateQuantity,
        removeFromCart,
        clearCart,
        placeOrder,
        saveOrders,
        globalBanners,
        globalCategories,
        globalProducts,
        bannersLoading,
        categoriesLoading,
        productsLoading,
        fetchGlobalBanners,
        fetchGlobalCategories,
        fetchGlobalProducts,
        hydrateCatalog,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
