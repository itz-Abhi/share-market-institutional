import React from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Layouts
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { DisclaimerBanner } from '../components/common/DisclaimerBanner';
import { BrokerEnquiryModal } from '../components/common/BrokerEnquiryModal';
import { BlockedAccountNotice } from '../components/common/BlockedAccountNotice';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { AdminOperationsHubPage } from '../pages/admin/AdminOperationsHubPage';

// Public Pages
import { HomePage } from '../pages/public/HomePage';
import { MarketsPage } from '../pages/public/MarketsPage';
import { StockDetailPage } from '../pages/public/StockDetailPage';
import { ProductsPage } from '../pages/public/ProductsPage';
import { ServicesPage } from '../pages/public/ServicesPage';
import { AboutPage } from '../pages/public/AboutPage';
import { ContactPage } from '../pages/public/ContactPage';
import { FAQPage, TermsPage, PrivacyPage, DisclaimerPage, RiskDisclosurePage } from '../pages/public/LegalPages';

// Auth Pages
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';

// Dashboard Pages
import { DashboardOverview } from '../pages/dashboard/DashboardOverview';
import { WatchlistPage } from '../pages/dashboard/WatchlistPage';
import { MyEnquiriesPage } from '../pages/dashboard/MyEnquiriesPage';
import { MarketNewsPage } from '../pages/dashboard/MarketNewsPage';
import { ReportsPage } from '../pages/dashboard/ReportsPage';
import { FundsPage } from '../pages/dashboard/FundsPage';
import { TradesPage } from '../pages/dashboard/TradesPage';
import { ProfilePage } from '../pages/dashboard/ProfilePage';

// Admin Pages
import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { AdminOverview } from '../pages/admin/AdminOverview';
import { AdminKycPage } from '../pages/admin/AdminKycPage';
import { AdminEnquiriesPage } from '../pages/admin/AdminEnquiriesPage';
import { AdminBrokersPage } from '../pages/admin/AdminBrokersPage';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';
import { AdminFundsPage } from '../pages/admin/AdminFundsPage';
import { AdminTradesPage } from '../pages/admin/AdminTradesPage';
import { AdminStocksPage } from '../pages/admin/AdminStocksPage';
import { AdminMessagesPage } from '../pages/admin/AdminMessagesPage';
import { AdminLogsPage } from '../pages/admin/AdminLogsPage';

// Public Shell Component (Responsive website flow on mobile & desktop)
const PublicLayout = () => (
  <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#E8EDF5] text-slate-900 selection:bg-finblue-500 selection:text-white">
    <Navbar />
    <main className="flex-1 min-w-0">
      <Outlet />
    </main>
    <Footer />
  </div>
);

// Focused Auth Shell (Single-screen, zero scroll on mobile & desktop; scrollable inner pages handle own scroll)
const AuthLayout = () => (
  <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#E8EDF5] text-slate-900 selection:bg-finblue-500 selection:text-white">
    <Navbar />
    <main className="flex-1 flex flex-col min-h-0 min-w-0">
      <Outlet />
    </main>
  </div>
);

// Protected Route Guard for logged-in users
const ProtectedRoute = () => {
  const { user, blockedAccount, loading, logout } = useAuth();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 font-semibold">Loading session...</div>;
  }
  if (blockedAccount) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8EDF5] p-4">
        <BlockedAccountNotice
          blockedInfo={blockedAccount}
          onReset={logout}
          resetLabel="Sign Out & Back to Login"
        />
      </div>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
};

export const AppRoutes = () => {
  return (
    <>
      <Routes>
        {/* Public Website Flow */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/markets" element={<Navigate to="/products" replace />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/faq" element={<FAQPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/disclaimer" element={<DisclaimerPage />} />
          <Route path="/risk-disclosure" element={<RiskDisclosurePage />} />
        </Route>

        {/* Focused Flow (No-Scroll Single Viewport, No Footer) */}
        <Route element={<AuthLayout />}>
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* User Dashboard Flow */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardOverview />} />
            <Route path="/dashboard/markets" element={<MarketsPage />} />
            <Route path="/dashboard/stocks/:id" element={<StockDetailPage />} />
            <Route path="/dashboard/watchlist" element={<WatchlistPage />} />
            <Route path="/dashboard/enquiries" element={<MyEnquiriesPage />} />
            <Route path="/dashboard/funds" element={<FundsPage />} />
            <Route path="/dashboard/trades" element={<TradesPage />} />
            <Route path="/dashboard/reports" element={<ReportsPage />} />
            <Route path="/dashboard/news" element={<MarketNewsPage />} />
            <Route path="/dashboard/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Isolated Admin Login Gate & Protected Admin Console */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/kyc" element={<AdminKycPage />} />
          <Route path="/admin/enquiries" element={<AdminEnquiriesPage />} />
          <Route path="/admin/brokers" element={<AdminBrokersPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/funds" element={<AdminFundsPage />} />
          <Route path="/admin/trades" element={<AdminTradesPage />} />
          <Route path="/admin/stocks" element={<AdminStocksPage />} />
          <Route path="/admin/messages" element={<AdminMessagesPage />} />
          <Route path="/admin/logs" element={<AdminLogsPage />} />
          <Route path="/admin/promotions" element={<AdminOperationsHubPage section="promotions" />} />
          <Route path="/admin/market-insights" element={<AdminOperationsHubPage section="insights" />} />
          <Route path="/admin/tax-subscription" element={<AdminOperationsHubPage section="tax" />} />
          <Route path="/admin/bulk-email" element={<AdminOperationsHubPage section="bulkEmail" />} />
          <Route path="/admin/notifications" element={<AdminOperationsHubPage section="notifications" />} />
          <Route path="/admin/broker-support" element={<AdminOperationsHubPage section="support" />} />
          <Route path="/admin/feedback-tickets" element={<AdminOperationsHubPage section="feedback" />} />
          <Route path="/admin/account-closure" element={<AdminOperationsHubPage section="closure" />} />
        </Route>

        {/* 404 Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Global Interactive Broker Enquiry Modal */}
      <BrokerEnquiryModal />
    </>
  );
};
