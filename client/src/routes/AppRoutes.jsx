// Central application route configuration component.
import { Navigate, Route, Routes } from 'react-router'
import DashboardLayout from '../layouts/DashboardLayout.jsx'
import PublicLayout from '../layouts/PublicLayout.jsx'
import Comparison from '../pages/buyer/Comparison.jsx'
import DealsReceived from '../pages/buyer/DealsReceived.jsx'
import MyListings from '../pages/buyer/MyListings.jsx'
import NewListing from '../pages/buyer/NewListing.jsx'
import ListingDetail from '../pages/dealer/ListingDetail.jsx'
import MyDeals from '../pages/dealer/MyDeals.jsx'
import OpenListings from '../pages/dealer/OpenListings.jsx'
import Landing from '../pages/public/Landing.jsx'
import Login from '../pages/public/Login.jsx'
import Signup from '../pages/public/Signup.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
      </Route>

      <Route element={<ProtectedRoute roles={['BUYER']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/buyer" element={<MyListings />} />
          <Route path="/buyer/new" element={<NewListing />} />
          <Route path="/buyer/listings/:id" element={<DealsReceived />} />
          <Route path="/buyer/listings/:id/compare" element={<Comparison />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['DEALER']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dealer" element={<OpenListings />} />
          <Route path="/dealer/listings/:id" element={<ListingDetail />} />
          <Route path="/dealer/deals" element={<MyDeals />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
