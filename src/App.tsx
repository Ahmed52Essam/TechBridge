import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Navbar } from './components/sections/Navbar';
import { Footer } from './components/sections/Footer';
import { WhatsAppButton } from './components/ui/WhatsAppButton';
import { apiUrl } from './lib/api';
import Home from './pages/Home';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Signup from './pages/Signup';
import Login from './pages/Login';

type User = {
  id    : number;
  name  : string;
  email : string;
}
function App() {
const [user, setUser] = useState<User | null>(null);

  async function loadUser() {
    try{
      const response = await fetch(apiUrl('/me'), { credentials: 'include' });
      if (!response.ok){
        setUser(null);
        return;
      }
      const data : User = await response.json();
      setUser(data);
    }catch{
      setUser(null);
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
  useEffect(() => {
    loadUser();
  }, []); 

  return (
    <Router>
      <div className="min-h-screen bg-background font-sans text-dark antialiased selection:bg-secondary/20 selection:text-secondary">
        <Navbar user={user} onLogout={handleLogout}  />

        <main id="main-content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login onLogin={loadUser} />} />
          </Routes>
        </main>

        <Footer />
        <WhatsAppButton />
      </div>
    </Router>
  );
}

export default App;
