import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const CART_SESSION_KEY = 'smart-qr-cart';

export const CartProvider = ({ children }) => {
  const [state, setState] = useState(() => {
    const raw = sessionStorage.getItem(CART_SESSION_KEY);
    return raw ? JSON.parse(raw) : { items: [], tableNumber: null };
  });

  useEffect(() => {
    sessionStorage.setItem(CART_SESSION_KEY, JSON.stringify(state));
  }, [state]);

  const addItem = (menuItem, quantity = 1) => {
    setState((prev) => {
      const existing = prev.items.find((item) => item._id === menuItem._id);
      if (existing) {
        return {
          ...prev,
          items: prev.items.map((item) =>
            item._id === menuItem._id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          ),
        };
      }
      return {
        ...prev,
        items: [...prev.items, { ...menuItem, quantity }],
      };
    });
  };

  const removeItem = (id) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item._id !== id),
    }));
  };

  const updateQuantity = (id, quantity) => {
    setState((prev) => ({
      ...prev,
      items: prev.items
        .map((item) =>
          item._id === id ? { ...item, quantity: Math.max(1, quantity) } : item
        )
        .filter((item) => item.quantity > 0),
    }));
  };

  const clearCart = () => {
    setState((prev) => ({ ...prev, items: [] }));
  };

  const setTable = (tableNumber) => {
    setState((prev) => ({ ...prev, tableNumber: Number(tableNumber) }));
  };

  const subtotal = state.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const value = useMemo(
    () => ({
      ...state,
      subtotal,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      setTable,
    }),
    [state, subtotal]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};