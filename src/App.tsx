import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Navbar } from './components/sections/Navbar';
import { Footer } from './components/sections/Footer';
import { WhatsAppButton } from './components/ui/WhatsAppButton';
import { AiBuddyWidget } from './components/ui/AiBuddyWidget';
import { apiUrl } from './lib/api';
import {
  addToCart,
  getCartCount,
  loadCart,
  removeFromCart,
  saveCart,
  updateCartQuantity,
  type CartItem,
} from './lib/store';
import Home from './pages/Home';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Signup from './pages/Signup';
import Login from './pages/Login';
import Store from './pages/Store';
import Cart from './pages/Cart';
import MyRequests from './pages/MyRequests';
import AdminRequests from './pages/AdminRequests';

type User = {
  id       : number;
  name     : string;
  email    : string;
  is_admin?: boolean;
}
function App() {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [isAiBuddyOpen, setIsAiBuddyOpen] = useState(false);

  async function loadUser(): Promise<boolean> {
    try{
      const response = await fetch(apiUrl('/me'), { credentials: 'include' });
      if (!response.ok){
        setUser(null);
        return false;
      }
      const data : User = await response.json();
      setUser(data);
      return true;
    }catch{
      setUser(null);
      return false;
    }
  }
  async function handleLogout() {
    const response = await fetch(apiUrl('/logout'), {
      method: 'POST',
      credentials: 'include',
    });
    if(response.ok){
      setUser(null);
    }
  }
  function handleAddToCart(productId: number, quantity: number) {
    setCart((prev) => addToCart(prev, productId, quantity));
  }
  function handleUpdateCartQuantity(productId: number, quantity: number) {
    setCart((prev) => updateCartQuantity(prev, productId, quantity));
  }
  function handleRemoveCartItem(productId: number) {
    setCart((prev) => removeFromCart(prev, productId));
  }
  function handleClearCart() {
    setCart([]);
  }

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const cartCount = getCartCount(cart);

  return (
    <Router>
      <div className="min-h-screen bg-background font-sans text-dark antialiased selection:bg-secondary/20 selection:text-secondary">
        <Navbar user={user} onLogout={handleLogout} cartCount={cartCount} />

        <main id="main-content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route
              path="/store"
              element={
                <Store
                  cartCount={cartCount}
                  onAddToCart={handleAddToCart}
                  onOpenAiBuddy={() => setIsAiBuddyOpen(true)}
                />
              }
            />
            <Route
              path="/cart"
              element={
                <Cart
                  user={user}
                  cart={cart}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  onRemoveItem={handleRemoveCartItem}
                  onClearCart={handleClearCart}
                />
              }
            />
            <Route path="/my-requests" element={<MyRequests user={user} />} />
            <Route path="/admin/requests" element={<AdminRequests user={user} />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login onLogin={loadUser} />} />
          </Routes>
        </main>

        <Footer />
        <AiBuddyWidget
          isOpen={isAiBuddyOpen}
          onToggle={() => setIsAiBuddyOpen((prev) => !prev)}
          onClose={() => setIsAiBuddyOpen(false)}
          onAddToCart={handleAddToCart}
        />
        <WhatsAppButton />
      </div>
    </Router>
  );
}

export default App;
