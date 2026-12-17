import type { RoomMeView, RoomView } from '../../../Shared/types';
import { api } from './api';

/**
 * Load the shared room view and the caller's private view together. If another member's write
 * lands between the two requests, refetch until both report the same revision (up to 4 tries).
 */
export async function fetchRoomAndMe(roomId: string): Promise<{ room: RoomView; me: RoomMeView }> {
  let room: RoomView | null = null;
  let me: RoomMeView | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    room = await api.get<RoomView>(`/rooms/${roomId}`);
    me = await api.get<RoomMeView>(`/rooms/${roomId}/me`);
    if (room.revision === me.revision) return { room, me };
  }
  return { room: room as RoomView, me: me as RoomMeView };
}
