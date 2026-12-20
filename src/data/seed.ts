import type { ProjectItem, TrustedProfile } from '../types';
import { LINKS } from '../config/brand';

export const TRUSTED_PROFILES: TrustedProfile[] = [
  {
    id: 'nox',
    displayName: 'Nox',
    handle: '@noxogu',
    uid: '8258524753',
    role: 'Verified Trusted Middleman',
    avatarUrl: '/assets/aistudio/IMG_20260401_163343_099_91859d72.jpg',
    telegramUrl: 'https://t.me/noxogu',
    initials: 'NX',
  },
];

export const OUR_PROJECTS: ProjectItem[] = [
  {
    id: 'notex',
    handle: '@Notex',
    title: 'Notex Network',
    description:
      'This channel is dedicated to providing regular updates and network details about https://t.me/notexnetwork/29',
    url: LINKS.NETWORK,
    logoUrl: '/assets/aistudio/IMG_20261220_092021_181_c98cde14.jpg',
    badgeText: 'NX',
    accentColor: '#1DA1F2',
  },
];
