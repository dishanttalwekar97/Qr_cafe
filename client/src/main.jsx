import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import AppErrorBoundary from './components/AppErrorBoundary';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { OrderProvider } from './context/OrderContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AppErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <OrderProvider>
            <App />
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid #334155',
                },
              }}
            />
          </OrderProvider>
        </CartProvider>
      </AuthProvider>
    </AppErrorBoundary>
  </BrowserRouter>
);
