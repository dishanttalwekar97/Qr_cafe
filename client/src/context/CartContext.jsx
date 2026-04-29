import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const CART_SESSION_KEY = 'smart-qr-cart';
const EMPTY_CART_STATE = { items: [], tableNumber: null, cafeCode: '', qrToken: '' };

const readStoredCart = () => {
  try {
    const raw = sessionStorage.getItem(CART_SESSION_KEY);
    return raw ? JSON.parse(raw) : EMPTY_CART_STATE;
  } catch (error) {
    console.warn('Failed to parse stored cart session, clearing it.', error);
    sessionStorage.removeItem(CART_SESSION_KEY);
    return EMPTY_CART_STATE;
  }
};

export const CartProvider = ({ children }) => {
  const [state, setState] = useState(readStoredCart);

  useEffect(() => {
    sessionStorage.setItem(CART_SESSION_KEY, JSON.stringify(state));
  }, [state]);

  const addItem = useCallback((menuItem, quantity = 1) => {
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
  }, []);

  const removeItem = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item._id !== id),
    }));
  }, []);

  const updateQuantity = useCallback((id, quantity) => {
    setState((prev) => ({
      ...prev,
      items: prev.items
        .map((item) =>
          item._id === id ? { ...item, quantity: Math.max(1, quantity) } : item
        )
        .filter((item) => item.quantity > 0),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => (
      prev.items.length ? { ...prev, items: [] } : prev
    ));
  }, []);

  const setTable = useCallback((tableNumber) => {
    const normalizedTableNumber = Number(tableNumber);
    setState((prev) => (
      prev.tableNumber === normalizedTableNumber
        ? prev
        : { ...prev, tableNumber: normalizedTableNumber }
    ));
  }, []);

  const setQrToken = useCallback((qrToken) => {
    const normalizedQrToken = String(qrToken || '').trim();
    setState((prev) =>
      prev.qrToken === normalizedQrToken
        ? prev
        : {
            ...prev,
            qrToken: normalizedQrToken,
            items: normalizedQrToken && prev.qrToken && prev.qrToken !== normalizedQrToken ? [] : prev.items,
            tableNumber:
              normalizedQrToken && prev.qrToken && prev.qrToken !== normalizedQrToken
                ? null
                : prev.tableNumber,
          }
    );
  }, []);

  const setCafeCode = useCallback((cafeCode) => {
    const normalizedCafeCode = String(cafeCode || '').trim().toLowerCase();
    setState((prev) => (
      prev.cafeCode === normalizedCafeCode
        ? prev
        : { ...prev, cafeCode: normalizedCafeCode }
    ));
  }, []);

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
      setQrToken,
      setCafeCode,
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
