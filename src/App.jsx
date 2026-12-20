import { useEffect, useState } from 'react';
import { Route, Routes, useLocation, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Toast from './components/Toast';
import HomePage from './pages/HomePage';
import ListingsPage from './pages/ListingsPage';
import DetailsPage from './pages/DetailsPage';
import PlaceholderPage from './pages/PlaceholderPage';
import NotFoundPage from './pages/NotFoundPage';
import StudentDashboard from './Abjora User Dashboard/StudentDashboard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return null;
}

function DetailRoute({ notify }) {
  const { id } = useParams();
  return <DetailsPage key={id} notify={notify} />;
}

export default function App() {
  const [toast, setToast] = useState('');
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 3600); };
  return <><a className="skip-link" href="#main-content">Skip to main content</a><ScrollToTop /><Navbar /><div id="main-content"><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/opportunities" element={<ListingsPage />} />
    <Route path="/jobs" element={<ListingsPage listingType="jobs" />} />
    <Route path="/internships" element={<ListingsPage listingType="internships" />} />
    <Route path="/dashboard" element={<StudentDashboard />} />
    <Route path="/opportunities/:id" element={<DetailRoute notify={notify} />} />
    <Route path="/apply" element={<PlaceholderPage type="apply" />} />
    <Route path="/login" element={<PlaceholderPage type="login" />} />
    <Route path="/register" element={<PlaceholderPage type="register" />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></div><Footer /><Toast message={toast} onClose={() => setToast('')} /></>;
}
