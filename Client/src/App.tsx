import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedShell } from './components/Shell';
import ComparePlans from './pages/ComparePlans';
import CreateRoom from './pages/CreateRoom';
import Dashboard from './pages/Dashboard';
import History from './pages/History';
import Itinerary from './pages/Itinerary';
import JoinRoom from './pages/JoinRoom';
import PlanChanges from './pages/PlanChanges';
import Preferences from './pages/Preferences';
import Room from './pages/Room';
import Settings from './pages/Settings';
import SignIn from './pages/SignIn';
import VotePanel from './pages/VotePanel';

export default function App() {
  return (
    <Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/join/:roomId" element={<JoinRoom />} />
      <Route element={<ProtectedShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/rooms/new" element={<CreateRoom />} />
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
