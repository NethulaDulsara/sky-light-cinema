import React, { lazy, Suspense } from 'react';
import { HashRouter as Router, Switch, Route } from 'react-router-dom';

import Loading from './components/Loading';
import ScrollToTop from './components/ScrollToTop';
import { ProtectedRoute, WithLayoutRoute, StaffRoute } from './routers';

import { AdminLayout, PublicLayout, POSLayout } from './layouts';

// Admin
const DashboardPage = lazy(() => import('./pages/Admin/Dashboard'));
const MovieList = lazy(() => import('./pages/Admin/MovieList'));
const CinemaList = lazy(() => import('./pages/Admin/CinemaList'));
const ShowtimeList = lazy(() => import('./pages/Admin/ShowtimeList'));
const ReservationList = lazy(() => import('./pages/Admin/ReservationList'));
const User = lazy(() => import('./pages/Admin/User'));
const Account = lazy(() => import('./pages/Admin/Account'));
const AdminSettings = lazy(() => import('./pages/Admin/Settings'));
const AdminNotifyRequests = lazy(() => import('./pages/Admin/NotifyRequests'));
const AdminReports = lazy(() => import('./pages/Admin/Reports'));
const AdminCashiers = lazy(() => import('./pages/Admin/Cashiers'));

// Box office (POS) — staff-only
const POSPage = lazy(() => import('./pages/POS'));

// Register - Login
const Register = lazy(() => import('./pages/Public/Register'));
const Login = lazy(() => import('./pages/Public/Login'));

// Public
const HomePage = lazy(() => import('./pages/Public/HomePage'));
const MoviePage = lazy(() => import('./pages/Public/MoviePage'));
const MyDashboard = lazy(() => import('./pages/Public/MyDashboard'));
const MovieCategoryPage = lazy(() =>
  import('./pages/Public/MovieCategoryPage')
);
const CinemasPage = lazy(() => import('./pages/Public/CinemasPage'));
const SearchPage = lazy(() => import('./pages/Public/SearchPage'));
const PrivacyPolicy = lazy(() => import('./pages/Public/PrivacyPolicy'));
const TermsConditions = lazy(() => import('./pages/Public/TermsConditions'));
const Disclaimer = lazy(() => import('./pages/Public/Disclaimer'));
const BookingPage = lazy(() => import('./pages/Public/BookingPage'));
const PaymentPage = lazy(() => import('./pages/Public/PaymentPage'));
const ETicketPage = lazy(() => import('./pages/Public/ETicketPage'));
const InfoPage = lazy(() => import('./pages/Public/InfoPage'));

const Checkin = lazy(() => import('./pages/Public/Checkin'));

const Routes = () => {
  return (
    <Suspense fallback={<Loading />}>
      <Router>
        <ScrollToTop />
        <Switch>
          <Route exact path="/login" component={Login} />
          <Route exact path="/register" component={Register} />

          <WithLayoutRoute
            exact
            path="/checkin/:reservationId"
            component={Checkin}
            layout={PublicLayout}
          />

          <WithLayoutRoute
            exact
            path="/"
            layout={PublicLayout}
            component={HomePage}
          />
          <WithLayoutRoute
            exact
            path="/mydashboard"
            layout={PublicLayout}
            component={MyDashboard}
          />
          <WithLayoutRoute
            exact
            path="/cinemas"
            layout={PublicLayout}
            component={CinemasPage}
          />
          <WithLayoutRoute
            exact
            path="/search"
            layout={PublicLayout}
            component={SearchPage}
          />
          <WithLayoutRoute
            exact
            path="/privacy"
            layout={PublicLayout}
            component={PrivacyPolicy}
          />
          <WithLayoutRoute
            exact
            path="/terms"
            layout={PublicLayout}
            component={TermsConditions}
          />
          <WithLayoutRoute
            exact
            path="/disclaimer"
            layout={PublicLayout}
            component={Disclaimer}
          />
          <WithLayoutRoute
            exact
            path={[
              '/about',
              '/experiences',
              '/offers',
              '/privilege',
              '/careers',
              '/advertise',
              '/contact'
            ]}
            layout={PublicLayout}
            component={InfoPage}
          />
          <WithLayoutRoute
            exact
            path="/movie/category/:category"
            layout={PublicLayout}
            component={MovieCategoryPage}
          />
          <WithLayoutRoute
            exact
            path="/movie/:id"
            layout={PublicLayout}
            layoutProps={{ withFooter: false }}
            component={MoviePage}
          />
          <WithLayoutRoute
            exact
            path="/movie/booking/:id"
            layout={PublicLayout}
            layoutProps={{ withFooter: false }}
            component={BookingPage}
          />
          <WithLayoutRoute
            exact
            path="/payment/:reservationId"
            layout={PublicLayout}
            layoutProps={{ withFooter: false }}
            component={PaymentPage}
          />
          <WithLayoutRoute
            exact
            path="/ticket/:reservationId"
            layout={PublicLayout}
            layoutProps={{ withFooter: false }}
            component={ETicketPage}
          />
          <StaffRoute
            exact
            path="/pos"
            layout={POSLayout}
            component={POSPage}
          />
          <ProtectedRoute
            exact
            path="/admin/dashboard"
            layout={AdminLayout}
            component={DashboardPage}
          />
          <ProtectedRoute
            exact
            path="/admin/users"
            layout={AdminLayout}
            component={User}
          />
          <ProtectedRoute
            exact
            path="/admin/showtimes"
            layout={AdminLayout}
            component={ShowtimeList}
          />
          <ProtectedRoute
            exact
            path="/admin/reservations"
            layout={AdminLayout}
            component={ReservationList}
          />
          <ProtectedRoute
            exact
            path="/admin/cinemas"
            layout={AdminLayout}
            component={CinemaList}
          />
          <ProtectedRoute
            exact
            path="/admin/movies"
            layout={AdminLayout}
            component={MovieList}
          />
          <ProtectedRoute
            exact
            path="/admin/account"
            layout={AdminLayout}
            component={Account}
          />
          <ProtectedRoute
            exact
            path="/admin/settings"
            layout={AdminLayout}
            component={AdminSettings}
          />
          <ProtectedRoute
            exact
            path="/admin/notify"
            layout={AdminLayout}
            component={AdminNotifyRequests}
          />
          <ProtectedRoute
            exact
            path="/admin/reports"
            layout={AdminLayout}
            component={AdminReports}
          />
          <ProtectedRoute
            exact
            path="/admin/cashiers"
            layout={AdminLayout}
            component={AdminCashiers}
          />
          <Route path="*" component={() => '404 NOT FOUND'} />
        </Switch>
      </Router>
    </Suspense>
  );
};

export default Routes;
