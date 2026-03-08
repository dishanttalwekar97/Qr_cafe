import { createContext, useContext, useMemo, useState } from 'react';
import { getOrders as getOrdersApi, updateOrderStatus } from '../services/orderService';

const OrderContext = createContext(null);

export const OrderProvider = ({ children }) => {
  const [currentOrder, setCurrentOrder] = useState(null);
  const [orders, setOrders] = useState([]);

  const fetchOrders = async (filters = {}) => {
    const data = await getOrdersApi(filters);
    setOrders(data);
    return data;
  };

  const updateStatus = async (orderId, status) => {
    const updatedOrder = await updateOrderStatus(orderId, status);
    setOrders((prev) =>
      prev.map((order) => (order._id === updatedOrder._id ? updatedOrder : order))
    );
    if (currentOrder?._id === updatedOrder._id) {
      setCurrentOrder(updatedOrder);
    }
    return updatedOrder;
  };

  const value = useMemo(
    () => ({
      currentOrder,
      orders,
      setCurrentOrder,
      fetchOrders,
      updateStatus,
      setOrders,
    }),
    [currentOrder, orders]
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
};

export const useOrder = () => {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error('useOrder must be used within OrderProvider');
  }
  return context;
};