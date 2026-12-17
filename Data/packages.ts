import type { Origin, Paise, TravelMode } from '../Shared/types';

// Seeded destination catalogue. All rates are fictional samples, not live fares.

export type LegTemplate = {
  departTime: string; // HH:mm
  arriveTime: string; // HH:mm
  arriveDayOffset: 0 | 1;
  mode: TravelMode;
  overnight: boolean;
};

export type RouteOption = {
  id: string;
  origin: Origin;
  label: string;
  costPaise: Paise;
  outbound: LegTemplate;
  // null means no return leg is published for this route: the option is excluded, never guessed.
  returnLeg: LegTemplate | null;
  returnBufferMinutes: number;
};

export type StayOption = {
  id: string;
  name: string;
  capacity: number;
  nights: number;
  stayPaise: Paise;
  localTravelPaise: Paise;
};

export type Activity = { id: string; name: string; tags: string[]; outdoor: boolean };

export type DestinationPackage = {
  id: string;
  name: string;
  region: string;
  tagline: string;
  description: string;
  hubName: string;
  meetingPoint: string;
  extrasPaise: Paise; // personal expenses per traveller
  stays: StayOption[];
  routes: RouteOption[];
  activities: Activity[];
};

export type FirmNeedId = 'no-overnight-bus' | 'no-late-arrival' | 'no-flight';

export const FIRM_NEEDS: { id: FirmNeedId; label: string; description: string }[] = [
  { id: 'no-overnight-bus', label: 'No overnight bus', description: 'Exclude any bus leg marked overnight.' },
  { id: 'no-late-arrival', label: 'No late arrivals', description: 'Exclude legs that arrive between 10 pm and 5 am.' },
  { id: 'no-flight', label: 'No flights', description: 'Exclude flight legs.' },
];

export type Catalogue = {
  version: string;
  packages: DestinationPackage[];
  interests: string[];
  firmNeedIds: string[];
};

const leg = (
  departTime: string,
  arriveTime: string,
  mode: TravelMode,
  options: { overnight?: boolean; arriveDayOffset?: 0 | 1 } = {},
): LegTemplate => ({
  departTime,
  arriveTime,
  mode,
  overnight: options.overnight ?? false,
  arriveDayOffset: options.arriveDayOffset ?? 0,
});

const route = (
  id: string,
  origin: Origin,
  label: string,
  costPaise: Paise,
  outbound: LegTemplate,
  returnLeg: LegTemplate | null,
  returnBufferMinutes = 60,
): RouteOption => ({ id, origin, label, costPaise, outbound, returnLeg, returnBufferMinutes });

export const CATALOGUE_VERSION = 'cat-2026-12-18.1';

export const PACKAGES: DestinationPackage[] = [
  {
    id: 'mussoorie',
    name: 'Mussoorie',
    region: 'Uttarakhand',
    tagline: 'Pine forests, ridge walks and bonfire nights',
    description:
      'A hill-station escape with a guided ridge walk, sunrise viewpoints, a bonfire night and an easy cafe crawl on Mall Road. Sample rates only.',
    hubName: 'Dehradun',
    meetingPoint: 'Dehradun railway station, main exit',
    extrasPaise: 120_000, // ₹1,200 personal extras
    stays: [
      {
        id: 'oakwood-ridge',
        name: 'Oakwood Ridge Resort',
        capacity: 6,
        nights: 4,
        stayPaise: 1_260_000, // ₹12,600
        localTravelPaise: 300_000, // ₹3,000
      },
      {
        id: 'pinewood-lodge',
        name: 'Pinewood Lodge',
        capacity: 6,
        nights: 3,
        stayPaise: 1_100_000, // ₹11,000
        localTravelPaise: 280_000, // ₹2,800
      },
      {
        id: 'deodar-cottage',
        name: 'Deodar Cottage (smaller stay for five)',
        capacity: 5,
        nights: 3,
        stayPaise: 900_000, // ₹9,000
        localTravelPaise: 250_000, // ₹2,500
      },
      {
        id: 'cedar-house',
        name: 'Cedar House (smaller stay for five)',
        capacity: 5,
        nights: 4,
        stayPaise: 1_060_000, // ₹10,600
        localTravelPaise: 260_000, // ₹2,600
      },
    ],
    routes: [
      route(
        'mum-mussoorie-train',
        'Mumbai',
        'Mumbai → Dehradun express train',
        500_000, // ₹5,000
        leg('16:00', '09:00', 'train', { overnight: true, arriveDayOffset: 1 }),
        leg('12:00', '21:00', 'train'),
      ),
      route(
        'mum-mussoorie-bus-saver',
        'Mumbai',
        'Mumbai → Dehradun overnight bus (early return, saver)',
        300_000, // ₹3,000
        leg('20:00', '08:00', 'bus', { overnight: true, arriveDayOffset: 1 }),
        leg('20:00', '08:00', 'bus', { overnight: true, arriveDayOffset: 1 }),
      ),
      route(
        'pune-mussoorie-flight',
        'Pune',
        'Pune → Dehradun flight + shared cab',
        340_000, // ₹3,400
        leg('08:00', '10:30', 'flight'),
        leg('13:00', '15:30', 'flight'),
      ),
      route(
        'delhi-mussoorie-train',
        'Delhi',
        'Delhi → Dehradun Shatabdi + shared cab',
        500_000, // ₹5,000
        leg('07:00', '12:00', 'train'),
        leg('15:00', '20:30', 'train'),
      ),
    ],
    activities: [
      { id: 'mus-mountain-walk', name: 'Mountain walk to Gun Hill', tags: ['mountain-walk', 'nature', 'photography'], outdoor: true },
      { id: 'mus-sunrise-point', name: 'Sunrise at George Everest', tags: ['sunrise-point', 'photography', 'nature'], outdoor: true },
      { id: 'mus-bonfire', name: 'Bonfire & stargazing night', tags: ['bonfire', 'stargazing', 'music'], outdoor: true },
      { id: 'mus-cafe-crawl', name: 'Mall Road cafe crawl', tags: ['cafe-hopping', 'local-food', 'shopping'], outdoor: false },
    ],
  },
  {
    id: 'rishikesh',
    name: 'Rishikesh',
    region: 'Uttarakhand',
    tagline: 'Riverside camps, rafting and quiet ghats',
    description:
      'A riverside camp with a rafting session, evening Ganga aarti, yoga by the water and a bonfire cafe night. Sample rates only.',
    hubName: 'Rishikesh',
    meetingPoint: 'Rishikesh bus stand, near Tapovan',
    extrasPaise: 80_000, // ₹800 personal extras
    stays: [
      {
        id: 'ganga-view-camp',
        name: 'Ganga View Camp',
        capacity: 6,
        nights: 4,
        stayPaise: 1_020_000, // ₹10,200
        localTravelPaise: 300_000, // ₹3,000
      },
    ],
    routes: [
      route(
        'mum-rishikesh-bus',
        'Mumbai',
        'Mumbai → Rishikesh overnight bus',
        420_000, // ₹4,200
        leg('18:00', '07:00', 'bus', { overnight: true, arriveDayOffset: 1 }),
        leg('09:00', '20:00', 'bus'),
      ),
      route(
        'pune-rishikesh-train',
        'Pune',
        'Pune → Rishikesh train + shared cab',
        300_000, // ₹3,000
        leg('15:00', '08:00', 'train', { overnight: true, arriveDayOffset: 1 }),
        leg('11:00', '21:00', 'train'),
      ),
      route(
        'delhi-rishikesh-cab',
        'Delhi',
        'Delhi → Rishikesh shared cab',
        430_000, // ₹4,300
        leg('06:00', '12:00', 'cab'),
        leg('13:00', '19:30', 'cab'),
      ),
    ],
    activities: [
      { id: 'rsh-rafting', name: 'Ganga rafting session', tags: ['rafting', 'adventure'], outdoor: true },
      { id: 'rsh-aarti', name: 'Ganga aarti at Triveni Ghat', tags: ['temple-visit', 'local-food', 'culture'], outdoor: false },
      { id: 'rsh-yoga', name: 'Riverside yoga', tags: ['yoga', 'wellness', 'nature'], outdoor: true },
      { id: 'rsh-bonfire', name: 'Bonfire & cafe evening', tags: ['bonfire', 'cafe-hopping', 'music'], outdoor: false },
    ],
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    region: 'Rajasthan',
    tagline: 'Forts, bazaars and a heritage haveli',
    description:
      'A heritage haveli stay with an Amber Fort walk, bazaar shopping and street food, a sunset fort view and a block-print workshop. Sample rates only.',
    hubName: 'Jaipur',
    meetingPoint: 'Jaipur railway station, main gate',
    extrasPaise: 100_000, // ₹1,000 personal extras
    stays: [
      {
        id: 'hawa-haveli',
        name: 'Hawa Mahal Haveli',
        capacity: 6,
        nights: 4,
        stayPaise: 1_400_000, // ₹14,000
        localTravelPaise: 280_000, // ₹2,800
      },
    ],
    routes: [
      route(
        'mum-jaipur-train',
        'Mumbai',
        'Mumbai → Jaipur train',
        460_000, // ₹4,600
        leg('16:30', '06:30', 'train', { overnight: true, arriveDayOffset: 1 }),
        leg('14:00', '21:30', 'train'),
        30,
      ),
      route(
        'pune-jaipur-train',
        'Pune',
        'Pune → Jaipur train',
        380_000, // ₹3,800
        leg('17:00', '07:30', 'train', { overnight: true, arriveDayOffset: 1 }),
        leg('14:00', '21:30', 'train'),
      ),
      route(
        'delhi-jaipur-cab',
        'Delhi',
        'Delhi → Jaipur shared cab',
        280_000, // ₹2,800
        leg('07:00', '12:00', 'cab'),
        leg('14:00', '19:30', 'cab'),
      ),
    ],
    activities: [
      { id: 'jai-amber-fort', name: 'Amber Fort heritage walk', tags: ['heritage-walk', 'history', 'photography'], outdoor: true },
      { id: 'jai-bazaar-food', name: 'Bazaar shopping & street food', tags: ['shopping', 'local-food', 'cafe-hopping'], outdoor: false },
      { id: 'jai-nahargarh', name: 'Sunset at Nahargarh Fort', tags: ['sunset-point', 'photography'], outdoor: true },
      { id: 'jai-block-print', name: 'Block-print workshop', tags: ['craft', 'culture'], outdoor: false },
    ],
  },
  {
    id: 'manali',
    name: 'Manali',
    region: 'Himachal Pradesh',
    tagline: 'Snow days and Old Manali cafes',
    description:
      'A chalet stay with a snow-point day trip, Old Manali cafe trail, bonfire and hot springs. Sample rates only.',
    hubName: 'Manali',
    meetingPoint: 'Manali Volvo bus stand',
    extrasPaise: 110_000, // ₹1,100 personal extras
    stays: [
      {
        id: 'snowline-chalet',
        name: 'Snowline Chalet',
        capacity: 6,
        nights: 4,
        stayPaise: 1_440_000, // ₹14,400
        localTravelPaise: 300_000, // ₹3,000
      },
    ],
    routes: [
      route(
        'mum-manali-flight',
        'Mumbai',
        'Mumbai → Kullu flight + shared cab',
        540_000, // ₹5,400
        leg('07:00', '09:30', 'flight'),
        leg('13:00', '15:30', 'flight'),
      ),
      route(
        'pune-manali-bus',
        'Pune',
        'Pune → Manali overnight bus',
        460_000, // ₹4,600
        leg('18:00', '09:00', 'bus', { overnight: true, arriveDayOffset: 1 }),
        leg('15:00', '22:30', 'bus'),
      ),
      route(
        'delhi-manali-train-cab',
        'Delhi',
        'Delhi → Chandigarh train + shared cab',
        520_000, // ₹5,200
        leg('06:00', '14:00', 'train'),
        leg('13:00', '21:00', 'train'),
      ),
    ],
    activities: [
      { id: 'man-snow-point', name: 'Snow point day trip', tags: ['snow', 'adventure', 'photography'], outdoor: true },
      { id: 'man-cafe-trail', name: 'Old Manali cafe trail', tags: ['cafe-hopping', 'local-food'], outdoor: false },
      { id: 'man-bonfire', name: 'Bonfire & stargazing', tags: ['bonfire', 'stargazing'], outdoor: true },
      { id: 'man-hot-springs', name: 'Vashisht hot springs', tags: ['wellness', 'nature'], outdoor: true },
    ],
  },
  {
    id: 'goa',
    name: 'Goa',
    region: 'Goa',
    tagline: 'Beach mornings, water sports and night markets',
    description:
      'A beach-side hostel with slow mornings, water sports, cafe hopping and a night market. Sample rates only.',
    hubName: 'Goa',
    meetingPoint: 'Thivim railway station, outside the main exit',
    extrasPaise: 120_000, // ₹1,200 personal extras
    stays: [
      {
        id: 'anjuna-beach-hostel',
        name: 'Anjuna Beach Hostel',
        capacity: 6,
        nights: 4,
        stayPaise: 1_500_000, // ₹15,000
        localTravelPaise: 300_000, // ₹3,000
      },
    ],
    routes: [
      route(
        'mum-goa-train',
        'Mumbai',
        'Mumbai → Goa Konkan train',
        400_000, // ₹4,000
        leg('08:00', '14:00', 'train'),
        leg('14:00', '20:30', 'train'),
      ),
      route(
        'pune-goa-train',
        'Pune',
        'Pune → Goa Konkan train',
        440_000, // ₹4,400
        leg('17:00', '06:00', 'train', { overnight: true, arriveDayOffset: 1 }),
        leg('12:00', '22:00', 'train'),
        30,
      ),
      route(
        'delhi-goa-flight',
        'Delhi',
        'Delhi → Goa flight',
        640_000, // ₹6,400
        leg('07:00', '10:00', 'flight'),
        leg('16:00', '19:00', 'flight'),
      ),
    ],
    activities: [
      { id: 'goa-beach', name: 'Anjuna beach morning', tags: ['beach', 'sunrise-point'], outdoor: true },
      { id: 'goa-water-sports', name: 'Water sports afternoon', tags: ['adventure', 'water-sports'], outdoor: true },
      { id: 'goa-cafe-hop', name: 'Beach cafe hopping', tags: ['cafe-hopping', 'local-food'], outdoor: false },
      { id: 'goa-night-market', name: 'Night market & live music', tags: ['shopping', 'music', 'nightlife'], outdoor: false },
    ],
  },
];

function collectInterestTags(packages: DestinationPackage[]): string[] {
  const tags = new Set<string>();
  for (const pkg of packages) {
    for (const activity of pkg.activities) {
      for (const tag of activity.tags) tags.add(tag);
    }
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

export function interestLabel(tag: string): string {
  const text = tag.replace(/-/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function buildCatalogue(
  packages: DestinationPackage[] = PACKAGES,
  version: string = CATALOGUE_VERSION,
): Catalogue {
  return {
    version,
    packages,
    interests: collectInterestTags(packages),
    firmNeedIds: FIRM_NEEDS.map((need) => need.id),
  };
}

export const CATALOGUE: Catalogue = buildCatalogue();

export function getPackage(destinationId: string, catalogue: Catalogue = CATALOGUE): DestinationPackage | undefined {
  return catalogue.packages.find((pkg) => pkg.id === destinationId);
}
