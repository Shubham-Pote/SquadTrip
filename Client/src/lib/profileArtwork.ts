import type { ProfileAvatar } from '../../../Shared/types';

export const CHARACTER_NAMES: Record<ProfileAvatar, string> = {
  explorer: 'The Explorer', navigator: 'The Navigator', fox: 'The Trail Fox', elephant: 'The Gentle Giant',
  sketcher: 'The Sketcher', storyteller: 'The Storyteller', peacock: 'The Wanderbird', tiger: 'The Wild Tracker',
};

export function characterImage(id: ProfileAvatar) {
  return `/profile/characters/${id}.webp`;
}

export function destinationStamp(id: string) {
  const stamp = ['mussoorie', 'rishikesh', 'jaipur', 'manali', 'goa'].includes(id) ? id : 'india';
  return `/profile/stamps/${stamp}.webp`;
}
