import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Outlet, type RouteObject } from 'react-router-dom'
import { PageLoader } from '@/components/ui'
import { PublicLayout } from '@/layouts/PublicLayout'
import { BookingLayout } from '@/layouts/BookingLayout'
import { AccountLayout } from '@/layouts/AccountLayout'
import { AdminLayout } from '@/layouts/AdminLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { RequireAuth, RequireStaff } from './guards'
import { ScrollManager } from './ScrollManager'
import { RouteError } from './RouteError'

const page = (loader: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(loader)
  return <Suspense fallback={<PageLoader />}><C /></Suspense>
}
const Root = () => (<><ScrollManager /><Outlet /></>)

const routes: RouteObject[] = [{
  element: <Root />, errorElement: <RouteError />,
  children: [
    { element: <PublicLayout />, children: [
      { index: true, element: page(() => import('@/pages/public/HomePage')) },
      { path: 'accommodation', element: page(() => import('@/pages/public/AccommodationPage')) },
      { path: 'accommodation/:slug', element: page(() => import('@/pages/public/AccommodationDetailPage')) },
      { path: 'experiences', element: page(() => import('@/pages/public/ExperiencesPage')) },
      { path: 'experiences/:slug', element: page(() => import('@/pages/public/ExperienceDetailPage')) },
      { path: 'packages', element: page(() => import('@/pages/public/PackagesPage')) },
      { path: 'packages/:slug', element: page(() => import('@/pages/public/PackageDetailPage')) },
      { path: 'dining', element: page(() => import('@/pages/public/DiningPage')) },
      { path: 'events', element: page(() => import('@/pages/public/EventsPage')) },
      { path: 'gallery', element: page(() => import('@/pages/public/GalleryPage')) },
      { path: 'about', element: page(() => import('@/pages/public/AboutPage')) },
      { path: 'contact', element: page(() => import('@/pages/public/ContactPage')) },
      { path: 'faq', element: page(() => import('@/pages/public/FaqPage')) },
      { path: 'policies/:type', element: page(() => import('@/pages/public/PolicyPage')) },
      { path: '*', element: page(() => import('@/pages/public/NotFoundPage')) },
    ] },
    { element: <BookingLayout />, children: [
      { path: 'booking', element: page(() => import('@/pages/booking/BookingPage')) },
      { path: 'booking/review', element: page(() => import('@/pages/booking/ReviewPage')) },
      { path: 'booking/payment', element: page(() => import('@/pages/booking/PaymentPage')) },
      { path: 'booking/confirmation/:reference', element: page(() => import('@/pages/booking/ConfirmationPage')) },
    ] },
    { element: <AuthLayout />, children: [
      { path: 'login', element: page(() => import('@/pages/auth/LoginPage')) },
      { path: 'register', element: page(() => import('@/pages/auth/RegisterPage')) },
      { path: 'forgot-password', element: page(() => import('@/pages/auth/ForgotPasswordPage')) },
    ] },
    { element: <RequireAuth />, children: [{ element: <AccountLayout />, children: [
      { path: 'account', element: page(() => import('@/pages/account/AccountHome')) },
      { path: 'account/profile', element: page(() => import('@/pages/account/ProfilePage')) },
      { path: 'account/bookings', element: page(() => import('@/pages/account/BookingsPage')) },
      { path: 'account/bookings/:id', element: page(() => import('@/pages/account/BookingDetailPage')) },
      { path: 'account/payments', element: page(() => import('@/pages/account/PaymentsPage')) },
      { path: 'account/favourites', element: page(() => import('@/pages/account/FavouritesPage')) },
    ] }] },
    { element: <RequireStaff />, children: [{ path: 'admin', element: <AdminLayout />, children: [
      { index: true, element: page(() => import('@/pages/admin/DashboardPage')) },
      { path: 'bookings', element: page(() => import('@/pages/admin/BookingsAdmin')) },
      { path: 'accommodation', element: page(() => import('@/pages/admin/AccommodationAdmin')) },
      { path: 'experiences', element: page(() => import('@/pages/admin/ExperiencesAdmin')) },
      { path: 'packages', element: page(() => import('@/pages/admin/PackagesAdmin')) },
      { path: 'events', element: page(() => import('@/pages/admin/EventsAdmin')) },
      { path: 'dining', element: page(() => import('@/pages/admin/DiningAdmin')) },
      { path: 'customers', element: page(() => import('@/pages/admin/CustomersAdmin')) },
      { path: 'payments', element: page(() => import('@/pages/admin/PaymentsAdmin')) },
      { path: 'promotions', element: page(() => import('@/pages/admin/PromotionsAdmin')) },
      { path: 'content', element: page(() => import('@/pages/admin/ContentAdmin')) },
      { path: 'reports', element: page(() => import('@/pages/admin/ReportsAdmin')) },
      { path: 'staff', element: page(() => import('@/pages/admin/StaffAdmin')) },
      { path: 'settings', element: page(() => import('@/pages/admin/SettingsAdmin')) },
    ] }] },
  ],
}]
export const router = createBrowserRouter(routes)
