import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import AnnouncementBar from './components/AnnouncementBar'
import Footer from './components/Footer'
import WhatsappButton from './components/WhatsappButton'
import CartPanel from './components/CartPanel'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import { FiltersProvider } from './context/FiltersContext'
import Home from './pages/Home'
import Category from './pages/Category'
import Subcategory from './pages/Subcategory'
import Product from './pages/Product'
import CMStore from './pages/CMStore'
import PortraitOrder from './pages/PortraitOrder'
import AccountPage from './pages/Account'
import ArtStore from './pages/ArtStore'
import AdminList from './pages/admin/AdminList'
import AdminNew from './pages/admin/AdminNew'
import AdminEdit from './pages/admin/AdminEdit'
import AdminLogin from './pages/admin/AdminLogin'
import RequireAdmin from './components/RequireAdmin'
import Success from './pages/checkout/Success'
import Failure from './pages/checkout/Failure'
import Pending from './pages/checkout/Pending'

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <FiltersProvider>
      <AnnouncementBar />
      <Navbar />
      <WhatsappButton />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/c/:category" element={<Category />} />
            <Route path="/c/:category/:subcategory" element={<Subcategory />} />
            <Route path="/ropa" element={<CMStore />} />
            <Route path="/arte" element={<ArtStore />} />
            <Route path="/retratos/:kind" element={<PortraitOrder />} />
            <Route path="/p/:id" element={<Product />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/checkout/success" element={<Success />} />
            <Route path="/checkout/failure" element={<Failure />} />
            <Route path="/checkout/pending" element={<Pending />} />
            <Route path="/admin/products" element={<RequireAdmin><AdminList /></RequireAdmin>} />
            <Route path="/admin/products/new" element={<RequireAdmin><AdminNew /></RequireAdmin>} />
            <Route path="/admin/products/:id" element={<RequireAdmin><AdminEdit /></RequireAdmin>} />
            <Route path="/disiento/admin" element={<AdminLogin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <CartPanel />
          <Footer />
        </FiltersProvider>
      </CartProvider>
    </AuthProvider>
  )
}
