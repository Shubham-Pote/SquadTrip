import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedShell } from './components/Shell';
import ComparePlans from './pages/ComparePlans';
import { LoadingBlock } from './components/ui';
import Dashboard from './pages/Dashboard';
import Passage from './pages/Passage';
import History from './pages/History';
import Itinerary from './pages/Itinerary';
import JoinRoom from './pages/JoinRoom';
import PlanChanges from './pages/PlanChanges';
import Preferences from './pages/Preferences';
import Room from './pages/Room';
import Settings from './pages/Settings';
import SignIn from './pages/SignIn';
import VotePanel from './pages/VotePanel';

const desktop = window.matchMedia('(min-width: 960px)');
const CreateRoom = lazy(() => import('./pages/CreateRoom'));

export default function App() {
  const [showPassage, setShowPassage] = useState(desktop.matches);
  useEffect(() => {
    const update = () => setShowPassage(desktop.matches);
    desktop.addEventListener('change', update);
    return () => desktop.removeEventListener('change', update);
  }, []);

  return (
    <Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/join/:roomId" element={<JoinRoom />} />
      <Route element={<ProtectedShell showPassage={showPassage} />}>
        <Route path="/" element={<Passage showPassage={showPassage} />} />
        <Route path="/trips" element={<Dashboard />} />
        <Route path="/rooms/new" element={<Suspense fallback={<div className="page-center"><LoadingBlock label="Preparing your adventure…" /></div>}><CreateRoom /></Suspense>} />
        <Route path="/rooms/:roomId" element={<Room />} />
        <Route path="/rooms/:roomId/preferences" element={<Preferences />} />
        <Route path="/rooms/:roomId/compare" element={<ComparePlans />} />
        <Route path="/rooms/:roomId/vote" element={<VotePanel />} />
        <Route path="/rooms/:roomId/changes" element={<PlanChanges />} />
        <Route path="/rooms/:roomId/itinerary" element={<Itinerary />} />
        <Route path="/rooms/:roomId/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
