import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, MapPin, Plus } from 'lucide-react';
import { PACKAGES } from '../../../Data/packages';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, Dialog } from '../components/ui';
import { InviteLinkForm } from '../components/InviteLinkForm';
import { PublicTrips } from '../components/PublicTrips';
import TravelScene from '../components/TravelScene';
import Dashboard from './Dashboard';
import '../styles/passage.css';

export default function Passage({ showPassage }: { showPassage: boolean }) {
  const { user } = useAuth();
  const [dialog, setDialog] = useState<'join' | 'find' | null>(null);

  return (
    <>
      {showPassage ? (
        <div className="passage travel-theme">
          <TravelScene paused={!!dialog} />
          <h1>SquadTrip</h1>
          <div className="passage-actions">
            <button className="passage-join" onClick={() => setDialog('join')} aria-haspopup="dialog">
              <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                <path className="mail-lid" d="M2 7 14 15 26 7Z" fill="#f5d8ab" />
                <g className="invitation">
                  <rect x="5" y="10" width="18" height="11" rx="1" fill="#fff6df" strokeWidth="1.3" />
                  <path d="M9 13h10m-10 3h6" strokeWidth="1.2" />
                </g>
                <path fill="#fffaf1" d="M2 7 14 15 26 7v13q0 2-2 2H4q-2 0-2-2Z" />
              </svg>
              Join Trip
            </button>
            <Link className="passage-create" to="/rooms/new">
              <Plus aria-hidden="true" /> Create Trip
            </Link>
            <Link className="passage-explore" to="/trips"
              onPointerMove={event => {
                const link = event.currentTarget;
                const { left, width } = link.getBoundingClientRect();
                link.style.setProperty('--bearing', `${10 + (event.clientX - left) / width * 36}deg`);
              }}
              onPointerLeave={event => event.currentTarget.style.removeProperty('--bearing')}>
              <Compass aria-hidden /> Explore Trips
            </Link>
          </div>
          <div className="passage-tools">
            <Link to="/settings" aria-label="Open profile" title={user?.name}>
              <Avatar name={user?.name ?? ''} avatarId={user?.avatarId ?? 'explorer'} size="md" />
            </Link>
          </div>
        </div>
      ) : (
        <Dashboard onFindTrips={() => setDialog('find')} />
      )}
      {dialog === 'join' && (
        <Dialog title="Join Trip" size="sm" appearance="invitation" onClose={() => setDialog(null)}>
          <InviteLinkForm invitation />
        </Dialog>
      )}
      {dialog === 'find' && (
        <Dialog title="Find Trips" appearance="travel" onClose={() => setDialog(null)}
          footer={<Button to="/rooms/new" icon={Plus}>Create Trip</Button>}>
          <PublicTrips />
          <section className="passage-destinations" aria-labelledby="destination-ideas">
            <h3 id="destination-ideas">Destination ideas</h3>
            <p className="muted small">Explore sample destinations for your next trip.</p>
            {PACKAGES.map(place => (
              <details key={place.id} className="passage-place">
                <summary><MapPin size={18} aria-hidden="true" /><span><strong>{place.name}</strong><small>{place.region}</small></span></summary>
                <p>{place.description}</p>
              </details>
            ))}
          </section>
        </Dialog>
      )}
    </>
  );
}
