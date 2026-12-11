/**
 * @fileoverview What the About screen credits: the people behind EvilAlarm, the artwork still in
 * use (with its licence and where it came from) and the licence links. CREDITS.md at the repo root
 * says the same at more length; keep the two in step.
 */
import { APP_NAME, REPO_URL } from '@/constants/brand';

export interface CreditEntry {
  /** Stable id, used for test ids. */
  id: string;
  title: string;
  description: string;
  /** Material Community Icons name. */
  icon: string;
  url?: string;
}

export const UPSTREAM_URL = 'https://github.com/cpulvermacher/EvilAlarm';
export const PILPI_URL = 'http://www.pilpi.net/software/evilalarm/';
export const GPL_URL = 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html';

export const AUTHORS: readonly CreditEntry[] = [
  {
    id: 'pulvermacher',
    title: 'Christian Pulvermacher',
    description:
      'Wrote EvilAlarm for the Nokia N900 (2010 to 2016): the app, the alarm types and Blubbels.',
    icon: 'cellphone',
    url: UPSTREAM_URL,
  },
  {
    id: 'pilpi',
    title: 'Olli Savolainen (pilpi)',
    description:
      'UI design, development and user testing: the Wakedo clock interface and its artwork (2011).',
    icon: 'palette-outline',
    url: PILPI_URL,
  },
  {
    id: 'port',
    title: 'This port',
    description: `${APP_NAME}: EvilAlarm rebuilt with React Native and Expo for Android and the web.`,
    icon: 'source-branch',
    url: REPO_URL,
  },
];

export const ARTWORK: readonly CreditEntry[] = [
  {
    id: 'clock-photo',
    title: 'Alarm clock photo',
    description:
      '"Vintage Oversized Alarm Clock" by Julia at Winter\'s Moon, placed under the GPL with her ' +
      'permission.',
    icon: 'clock-outline',
    url: 'http://www.wintersmoon.bigcartel.com/',
  },
  {
    id: 'bell',
    title: 'Bell',
    description: "Drawn for this app in place of the original's photo, CC0 (public domain).",
    icon: 'bell-outline',
  },
  {
    id: 'paper-corner',
    title: 'Paper corner',
    description: 'Benjamin Bois, public domain (Openclipart).',
    icon: 'note-outline',
    url: 'http://www.openclipart.org/detail/7660/paper-corner-by-benbois',
  },
  {
    id: 'app-icon',
    title: 'App icon',
    description: 'A clock made of bubbles, drawn for this app, CC0 (public domain).',
    icon: 'image-outline',
  },
];

/** Code this app builds on that is not EvilAlarm's own. */
export const OTHER_CODE: readonly CreditEntry[] = [
  {
    id: 'qt-clock',
    title: 'Clock animation',
    description:
      'The Wakedo clock builds on the Qt clocks example, Copyright (C) 2011 Nokia Corporation and/or ' +
      'its subsidiary(-ies), BSD licence.',
    icon: 'clock-time-four-outline',
  },
];

export const LICENCE_LINKS: readonly CreditEntry[] = [
  {
    id: 'gpl',
    title: 'GNU General Public License, version 2',
    description: 'The full licence text',
    icon: 'scale-balance',
    url: GPL_URL,
  },
  {
    id: 'source',
    title: `${APP_NAME} source code`,
    description: REPO_URL.replace('https://', ''),
    icon: 'github',
    url: REPO_URL,
  },
  {
    id: 'upstream',
    title: 'EvilAlarm source code',
    description: 'github.com/cpulvermacher/EvilAlarm',
    icon: 'github',
    url: UPSTREAM_URL,
  },
];
